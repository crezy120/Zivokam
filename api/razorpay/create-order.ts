import type { IncomingMessage, ServerResponse } from 'node:http';

interface RequestWithBody extends IncomingMessage {
  body?: unknown;
}

const MAX_BODY_BYTES = 32 * 1024;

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

  const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();

  if (!keyId || !keySecret) {
    sendJson(res, 503, {
      error: 'RAZORPAY_NOT_CONFIGURED',
      message:
        'Razorpay server keys are not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Vercel Environment Variables.',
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

  const amountInRupees = Number(body.amountInRupees);
  if (!Number.isFinite(amountInRupees) || amountInRupees < 1 || amountInRupees > 500000) {
    sendJson(res, 400, {
      error: 'INVALID_AMOUNT',
      message: 'Payable amount must be between ₹1 and ₹5,00,000.',
    });
    return;
  }

  const amountPaise = Math.round(amountInRupees * 100);
  const rawReceipt = String(body.receipt || `ZIV-${Date.now()}`)
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 40);
  const receipt = rawReceipt || `ZIV-${Date.now()}`;

  const customerName = String(body.customerName || '').trim().slice(0, 80);
  const customerPhone = String(body.customerPhone || '')
    .replace(/\D/g, '')
    .slice(0, 12);

  try {
    const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt,
        notes: {
          store: 'ZIVOKAM',
          customer_name: customerName || 'Customer',
          customer_phone: customerPhone || '',
        },
      }),
      signal: AbortSignal.timeout(12000),
    });

    const data = (await rzpRes.json().catch(() => ({}))) as Record<string, unknown>;
    if (!rzpRes.ok || !data.id) {
      const errObj = data.error as Record<string, unknown> | undefined;
      const errDesc =
        typeof errObj?.description === 'string'
          ? errObj.description
          : 'Failed to create Razorpay order.';
      sendJson(res, 502, {
        error: 'RAZORPAY_ORDER_FAILED',
        message: errDesc,
      });
      return;
    }

    sendJson(res, 200, {
      orderId: String(data.id),
      amount: Number(data.amount || amountPaise),
      currency: String(data.currency || 'INR'),
      keyId,
    });
  } catch {
    sendJson(res, 502, {
      error: 'RAZORPAY_NETWORK_ERROR',
      message: 'Unable to reach Razorpay payment gateway. Please try again.',
    });
  }
}
