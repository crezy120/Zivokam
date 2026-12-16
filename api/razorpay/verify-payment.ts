import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

interface RequestWithBody extends IncomingMessage {
  body?: unknown;
}

const MAX_BODY_BYTES = 32 * 1024;
const SAFE_ID_REGEX = /^[a-zA-Z0-9_.-]{6,100}$/;
const HEX_SIG_REGEX = /^[a-f0-9]{64}$/i;

function sendJson(res: ServerResponse, statusCode: number, data: Record<string, unknown>): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

async function readJsonBody(req: RequestWithBody): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    const parsed = JSON.parse(req.body);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer | string) => {
      const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
      total += buf.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8').trim();
        if (!raw) {
          resolve({});
          return;
        }
        const parsed = JSON.parse(raw);
        resolve(parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });

    req.on('error', (err) => reject(err));
  });
}

export default async function handler(req: RequestWithBody, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED', message: 'Only POST requests are allowed.' });
    return;
  }

  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!keySecret) {
    sendJson(res, 503, {
      error: 'RAZORPAY_NOT_CONFIGURED',
      message: 'Razorpay verification secret is not configured on the server.',
    });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid request body';
    sendJson(res, 400, { error: 'INVALID_BODY', message: msg });
    return;
  }

  const orderId = String(body.razorpay_order_id || '').trim();
  const paymentId = String(body.razorpay_payment_id || '').trim();
  const signature = String(body.razorpay_signature || '').trim();

  if (
    !SAFE_ID_REGEX.test(orderId) ||
    !SAFE_ID_REGEX.test(paymentId) ||
    !HEX_SIG_REGEX.test(signature)
  ) {
    sendJson(res, 400, {
      verified: false,
      error: 'INVALID_PAYMENT_PARAMS',
      message: 'Invalid Razorpay payment verification parameters.',
    });
    return;
  }

  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const sigBuf = Buffer.from(signature.toLowerCase(), 'utf8');
  const expectedBuf = Buffer.from(expectedSignature.toLowerCase(), 'utf8');
  const verified =
    sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);

  if (!verified) {
    sendJson(res, 400, {
      verified: false,
      error: 'SIGNATURE_MISMATCH',
      message: 'Razorpay payment signature verification failed.',
    });
    return;
  }

  sendJson(res, 200, {
    verified: true,
    orderId,
    paymentId,
  });
}
