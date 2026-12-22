import type { IncomingMessage, ServerResponse } from 'node:http';

interface ShareProductRow {
  id?: string;
  title?: string;
  price?: number | string;
  mrp?: number | string;
  description?: string;
  images?: unknown;
}

interface ShareVariantEntry {
  images?: unknown;
}

interface StoreStateRow {
  payload?: {
    productVariantsMap?: Record<string, ShareVariantEntry[]>;
  };
}

const DEFAULT_SITE_NAME = 'ZIVOKAM';
const DEFAULT_TITLE = "ZIVOKAM — India's Wholesale & Retail Shopping Store";
const DEFAULT_DESC =
  "Shop affordable men's fashion, women's kurtis, electronics, beauty & home deals at wholesale prices on ZIVOKAM with Pan-India delivery, COD & UPI.";
const DEFAULT_ORIGIN = 'https://zivokam.vercel.app';

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getRequestOrigin(req: IncomingMessage): string {
  const fwdProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim();
  const fwdHost = String(req.headers['x-forwarded-host'] || '')
    .split(',')[0]
    .trim();
  const host = fwdHost || String(req.headers.host || '').trim();
  if (!host) return DEFAULT_ORIGIN;
  const proto = fwdProto === 'http' || fwdProto === 'https' ? fwdProto : host.startsWith('localhost') ? 'http' : 'https';
  return `${proto}://${host}`;
}

function extractFirstImageCandidate(raw: unknown): string {
  if (!Array.isArray(raw)) return '';
  for (const entry of raw) {
    if (typeof entry === 'string') {
      const s = entry.trim().replace(/&amp;/g, '&');
      if (s) return s;
    }
  }
  return '';
}

function isHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

function isDataImageUrl(url: string): boolean {
  return /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(url);
}

function stripTagsAndCollapse(raw: string, maxLen = 160): string {
  const cleaned = String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1).trim()}…` : cleaned;
}

function sendHtml(res: ServerResponse, statusCode: number, html: string, cacheSeconds = 300): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    `public, max-age=60, s-maxage=${cacheSeconds}, stale-while-revalidate=600`
  );
  res.end(html);
}

async function fetchProductFromSupabase(
  productId: string
): Promise<{ product: ShareProductRow | null; firstImage: string }> {
  const sbUrl = String(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const sbKey = String(process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim();

  if (!sbUrl || !sbKey || !productId) {
    return { product: null, firstImage: '' };
  }

  const headers: Record<string, string> = {
    apikey: sbKey,
    Authorization: `Bearer ${sbKey}`,
    Accept: 'application/json',
  };

  try {
    const prodRes = await fetch(
      `${sbUrl}/rest/v1/zivora_products?id=eq.${encodeURIComponent(productId)}&select=id,title,price,mrp,description,images&limit=1`,
      {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(4500),
      }
    );

    if (!prodRes.ok) {
      return { product: null, firstImage: '' };
    }

    const rows = (await prodRes.json()) as ShareProductRow[];
    const product = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    if (!product) {
      return { product: null, firstImage: '' };
    }

    let firstImage = extractFirstImageCandidate(product.images);

    // If main gallery images are empty, fall back to the first color variant image in store state
    if (!firstImage) {
      try {
        const stateRes = await fetch(
          `${sbUrl}/rest/v1/zivora_store_state?id=eq.1&select=payload&limit=1`,
          {
            method: 'GET',
            headers,
            signal: AbortSignal.timeout(3500),
          }
        );
        if (stateRes.ok) {
          const stateRows = (await stateRes.json()) as StoreStateRow[];
          const variants = stateRows?.[0]?.payload?.productVariantsMap?.[productId];
          if (Array.isArray(variants)) {
            for (const v of variants) {
              const cand = extractFirstImageCandidate(v?.images);
              if (cand) {
                firstImage = cand;
                break;
              }
            }
          }
        }
      } catch {
        // Ignore secondary variant fetch failures
      }
    }

    return { product, firstImage };
  } catch {
    return { product: null, firstImage: '' };
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Method Not Allowed');
    return;
  }

  const origin = getRequestOrigin(req);
  const reqUrl = new URL(req.url || '/', origin);
  const pageKind = (reqUrl.searchParams.get('page') || '').trim().toLowerCase();
  const isSellerPage = pageKind === 'sell';
  const rawId =
    reqUrl.searchParams.get('id') ||
    reqUrl.searchParams.get('product') ||
    '';
  const productId = isSellerPage ? '' : rawId.trim().slice(0, 120);
  const wantImage = reqUrl.searchParams.get('img') === '1';

  // Preserve safe attribution params when forwarding browsers into the SPA
  const forwardParams = new URLSearchParams();
  for (const key of ['src', 'utm_source', 'utm_medium', 'utm_campaign', 'fbclid', 'igshid', 'gclid']) {
    const val = (reqUrl.searchParams.get(key) || '').trim();
    if (val) forwardParams.set(key, val.slice(0, 120));
  }

  const { product, firstImage } = isSellerPage
    ? { product: null, firstImage: '' }
    : await fetchProductFromSupabase(productId);

  // Binary image endpoint when a product photo is stored as base64 data URI
  if (wantImage) {
    if (firstImage && isDataImageUrl(firstImage)) {
      const m = firstImage.match(/^data:(image\/(?:png|jpe?g|webp|gif));base64,(.+)$/i);
      if (m) {
        const mime = m[1].toLowerCase();
        const buf = Buffer.from(m[2], 'base64');
        res.statusCode = 200;
        res.setHeader('Content-Type', mime);
        res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
        res.end(buf);
        return;
      }
    }
    if (firstImage && isHttpUrl(firstImage)) {
      res.statusCode = 302;
      res.setHeader('Location', firstImage);
      res.end();
      return;
    }
    res.statusCode = 302;
    res.setHeader('Location', `${origin}/pwa-512x512.png`);
    res.end();
    return;
  }

  if (isSellerPage) {
    forwardParams.set('sell', '1');
  } else if (productId) {
    forwardParams.set('product', productId);
  }
  const qs = forwardParams.toString();
  const redirectPath = qs ? `/?${qs}` : '/';
  const canonicalShareUrl = isSellerPage
    ? `${origin}/sell`
    : productId
    ? `${origin}/p/${encodeURIComponent(productId)}`
    : `${origin}/`;

  let ogTitle = DEFAULT_TITLE;
  let ogDesc = DEFAULT_DESC;
  let ogImage = `${origin}/pwa-512x512.png`;

  if (isSellerPage) {
    ogTitle = `Become a Seller on ${DEFAULT_SITE_NAME} — Free Registration & Pan-India Orders`;
    ogDesc =
      'List sarees, kurtis, footwear, watches, bags, home & kitchen, beauty and electronics on ZIVOKAM. Free setup, COD orders & direct UPI/Bank payouts.';
  } else if (product) {
    const cleanTitle = String(product.title || '').trim() || DEFAULT_SITE_NAME;
    const priceNum = Math.round(Number(product.price) || 0);
    const mrpNum = Math.round(Number(product.mrp) || 0);

    if (priceNum > 0 && mrpNum > priceNum) {
      const offPct = Math.round(((mrpNum - priceNum) / mrpNum) * 100);
      ogTitle = `${cleanTitle} — ₹${priceNum} (MRP ₹${mrpNum}, ${offPct}% OFF) | ${DEFAULT_SITE_NAME}`;
    } else if (priceNum > 0) {
      ogTitle = `${cleanTitle} — ₹${priceNum} | ${DEFAULT_SITE_NAME}`;
    } else {
      ogTitle = `${cleanTitle} | ${DEFAULT_SITE_NAME}`;
    }

    const descSnippet = stripTagsAndCollapse(String(product.description || ''), 145);
    ogDesc =
      descSnippet ||
      `Buy ${cleanTitle} at ₹${priceNum || 'wholesale price'} on ${DEFAULT_SITE_NAME} with Pan-India Delivery, COD & UPI.`;

    if (firstImage) {
      if (isHttpUrl(firstImage)) {
        ogImage = firstImage;
      } else if (firstImage.startsWith('/')) {
        ogImage = `${origin}${firstImage}`;
      } else if (isDataImageUrl(firstImage) && productId) {
        ogImage = `${origin}/api/share?id=${encodeURIComponent(productId)}&img=1`;
      }
    }
  }

  const eTitle = escapeHtml(ogTitle);
  const eDesc = escapeHtml(ogDesc);
  const eImage = escapeHtml(ogImage);
  const eUrl = escapeHtml(canonicalShareUrl);
  const eRedirectAttr = escapeHtml(redirectPath);
  const redirectJson = JSON.stringify(redirectPath);

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${eTitle}</title>
    <meta name="description" content="${eDesc}" />
    <link rel="canonical" href="${eUrl}" />
    <meta property="og:type" content="${product ? 'product' : 'website'}" />
    <meta property="og:site_name" content="${DEFAULT_SITE_NAME}" />
    <meta property="og:url" content="${eUrl}" />
    <meta property="og:title" content="${eTitle}" />
    <meta property="og:description" content="${eDesc}" />
    <meta property="og:image" content="${eImage}" />
    <meta property="og:image:secure_url" content="${eImage}" />
    <meta property="og:image:width" content="800" />
    <meta property="og:image:height" content="800" />
    <meta property="og:image:alt" content="${eTitle}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${eTitle}" />
    <meta name="twitter:description" content="${eDesc}" />
    <meta name="twitter:image" content="${eImage}" />
    <meta http-equiv="refresh" content="0;url=${eRedirectAttr}" />
  </head>
  <body style="font-family:system-ui,-apple-system,sans-serif;background:#0f172a;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px;text-align:center;">
    <div>
      <p style="font-size:15px;font-weight:700;margin:0 0 8px;">${eTitle}</p>
      <p style="font-size:13px;color:#94a3b8;margin:0 0 16px;">Opening product on ${DEFAULT_SITE_NAME}...</p>
      <a href="${eRedirectAttr}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#f97316;color:#fff;text-decoration:none;font-weight:700;font-size:13px;">View Product</a>
    </div>
    <script>window.location.replace(${redirectJson});</script>
  </body>
</html>`;

  sendHtml(res, 200, html, product ? 300 : 60);
}
