import type { IncomingMessage, ServerResponse } from 'node:http';

interface RequestWithBody extends IncomingMessage {
  body?: unknown;
}

const MAX_BODY_BYTES = 16 * 1024;
const ALLOWED_NTFY_PROTO = /^https:\/\//i;

function sendJson(res: ServerResponse, statusCode: number, data: Record<string, unknown>): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function cleanText(raw: unknown, maxLen: number): string {
  return String(raw ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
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

function getAlertConfig() {
  const ntfyTopic = String(process.env.NTFY_TOPIC || '').trim().replace(/^\/+|\/+$/g, '');
  const rawNtfyServer = String(process.env.NTFY_SERVER || 'https://ntfy.sh').trim().replace(/\/+$/g, '');
  const ntfyServer = ALLOWED_NTFY_PROTO.test(rawNtfyServer) ? rawNtfyServer : 'https://ntfy.sh';
  const telegramToken = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const telegramChatId = String(process.env.TELEGRAM_CHAT_ID || '').trim();
  return {
    ntfyTopic,
    ntfyServer,
    ntfyEnabled: Boolean(ntfyTopic && /^[A-Za-z0-9_-]{6,80}$/.test(ntfyTopic)),
    telegramToken,
    telegramChatId,
    telegramEnabled: Boolean(telegramToken && telegramChatId),
  };
}

async function verifyOrderExistsInSupabase(orderId: string): Promise<boolean> {
  const sbUrl = String(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const sbKey = String(process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  if (!sbUrl || !sbKey || !orderId) return true;

  try {
    const resp = await fetch(
      `${sbUrl}/rest/v1/zivora_orders?id=eq.${encodeURIComponent(orderId)}&select=id&limit=1`,
      {
        method: 'GET',
        headers: {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!resp.ok) return true;
    const rows = (await resp.json()) as Array<{ id?: string }>;
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return true;
  }
}

async function sendNtfyAlert(
  server: string,
  topic: string,
  title: string,
  body: string,
  clickUrl: string
): Promise<boolean> {
  try {
    const headers: Record<string, string> = {
      Title: title,
      Priority: '5',
      Tags: 'bell,shopping_bags,moneybag',
      'Content-Type': 'text/plain; charset=utf-8',
    };
    if (/^https:\/\//i.test(clickUrl)) {
      headers.Click = clickUrl;
    }
    const resp = await fetch(`${server}/${encodeURIComponent(topic)}`, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(5000),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

async function sendTelegramAlert(
  token: string,
  chatId: string,
  message: string
): Promise<boolean> {
  try {
    const resp = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(5000),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export default async function handler(req: RequestWithBody, res: ServerResponse): Promise<void> {
  const cfg = getAlertConfig();

  if (req.method === 'GET') {
    sendJson(res, 200, {
      configured: cfg.ntfyEnabled || cfg.telegramEnabled,
      channels: {
        ntfy: cfg.ntfyEnabled,
        telegram: cfg.telegramEnabled,
      },
    });
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED', message: 'Only GET and POST are allowed.' });
    return;
  }

  if (!cfg.ntfyEnabled && !cfg.telegramEnabled) {
    sendJson(res, 200, {
      sent: false,
      configured: false,
      message: 'Set NTFY_TOPIC or TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID in Vercel Environment Variables.',
    });
    return;
  }

  let body: Record<string, unknown> = {};
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, {
      sent: false,
      error: err instanceof Error ? err.message : 'Invalid request body',
    });
    return;
  }

  const isTest = body.test === true;
  const fwdHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const siteUrl = fwdHost && !fwdHost.startsWith('localhost') ? `https://${fwdHost}` : 'https://zivokam.vercel.app';

  let title = '';
  let text = '';

  if (isTest) {
    title = 'ZIVOKAM TEST ORDER RING!';
    text = [
      'Background order alerts are WORKING!',
      'Jab bhi naya order aayega, app band hone par bhi phone bajega.',
      `Open Store: ${siteUrl}`,
    ].join('\n');
  } else {
    const orderId = cleanText(body.orderId, 48);
    if (!orderId) {
      sendJson(res, 400, { sent: false, error: 'Missing orderId' });
      return;
    }

    // Confirm real order exists in Supabase to block spoofed alert spam
    const exists = await verifyOrderExistsInSupabase(orderId);
    if (!exists) {
      sendJson(res, 404, { sent: false, error: 'Order not verified yet' });
      return;
    }

    const customerName = cleanText(body.customerName, 80) || 'Customer';
    const customerPhone = cleanText(body.customerPhone, 20);
    const totalNum = Math.max(0, Math.round(Number(body.total) || 0));
    const paymentMode = cleanText(body.paymentMode, 24) || 'COD';
    const itemsSummary = cleanText(body.itemsSummary, 160);
    const city = cleanText(body.city, 60);

    title = `NEW ORDER ${orderId} - Rs ${totalNum}!`;
    text = [
      `Order ID: ${orderId}`,
      `Amount: Rs ${totalNum} (${paymentMode})`,
      `Customer: ${customerName}${customerPhone ? ` (+91 ${customerPhone})` : ''}`,
      city ? `City: ${city}` : '',
      itemsSummary ? `Items: ${itemsSummary}` : '',
      `Open Admin: ${siteUrl}`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  const results = await Promise.all([
    cfg.ntfyEnabled ? sendNtfyAlert(cfg.ntfyServer, cfg.ntfyTopic, title, text, siteUrl) : Promise.resolve(false),
    cfg.telegramEnabled ? sendTelegramAlert(cfg.telegramToken, cfg.telegramChatId, `${title}\n\n${text}`) : Promise.resolve(false),
  ]);

  const ntfySent = results[0];
  const telegramSent = results[1];

  sendJson(res, 200, {
    sent: ntfySent || telegramSent,
    configured: true,
    channels: {
      ntfy: cfg.ntfyEnabled ? ntfySent : false,
      telegram: cfg.telegramEnabled ? telegramSent : false,
    },
  });
}
