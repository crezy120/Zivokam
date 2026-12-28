import {
  CancelCutoffStage,
  CartItem,
  LifecycleConfig,
  MarketplaceConfig,
  OrderRecord,
  Product,
  ProductColorVariant,
  ReturnRequest,
  SellerAccount,
  SellerHelpTicket,
  SellerLedgerEntry,
  SellerOrderFulfillment,
  SellerOrderFulfillmentMap,
  StructuredAddress,
  SupportTicket,
  TicketChatMessage,
} from '../types/store';

export const STORAGE_KEYS = {
  CATEGORIES: 'zivora_cats_v2',
  PRODUCTS: 'zivora_prods_v2',
  ORDERS: 'zivora_orders_v2',
  COUPONS: 'zivora_coupons_v2',
  SETTINGS: 'zivora_settings_v2',
  CART: 'zivora_cart_v2',
  USER: 'zivora_user_v2',
  ADDRESS_OBJ: 'zivora_addr_struct_v2',
  LIFECYCLE_CONFIG: 'zivora_order_lifecycle_config_v1',
  SUPPORT_TICKETS: 'zivora_support_tickets_v1',
  RETURN_REQUESTS: 'zivora_return_requests_v1',
  VISITED_CUSTOMERS: 'zivora_visited_customers',
  DELETED_CUSTOMERS: 'zivora_deleted_customers',
  ORDER_TRACKING: 'zivora_order_tracking_v1',
  PRODUCT_VARIANTS: 'zivora_product_variants_v1',
  NO_COUPON_PRODUCTS: 'zivora_no_coupon_products_v1',
  PRODUCT_SALE_ENDS: 'zivora_product_sale_ends_v1',
  SAVED_ADDRESSES: 'zivora_customer_addresses_v1',
  STOCK_NOTIFY_REQUESTS: 'zivora_stock_notify_v1',
  MARKETPLACE_CONFIG: 'zivora_marketplace_cfg_v1',
  SELLERS: 'zivora_sellers_v1',
  SELLER_SESSION: 'zivora_seller_session_v1',
  PRODUCT_SELLER_META: 'zivora_product_seller_meta_v1',
  CATEGORY_REQUESTS: 'zivora_seller_cat_reqs_v1',
  SELLER_FULFILLMENTS: 'zivora_seller_fulfillments_v1',
  SELLER_LEDGER: 'zivora_seller_ledger_v1',
  SELLER_HELP_TICKETS: 'zivora_seller_help_tickets_v1',
  ORDER_META: 'zivora_order_meta_v1',
  WALLETS: 'zivora_wallets_v1',
  REFERRALS: 'zivora_referrals_v1',
  PENDING_REF: 'zivora_pending_ref_v1',
  DEVICE_ID: 'zivora_device_id_v1',
  DEVICE_REF_LOCK: 'zivora_device_ref_lock_v1',
  DEVICE_PHONES: 'zivora_device_phones_v1',
  SB_URL: 'zivora_sb_url',
  SB_KEY: 'zivora_sb_key',
} as const;

const IDB_DB_NAME = 'zivora_media_vault_v1';
const IDB_STORE_NAME = 'return_proofs';

export function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function openMediaDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      resolve(null);
      return;
    }
    const req = window.indexedDB.open(IDB_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
        db.createObjectStore(IDB_STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

export async function saveReturnProofToVault(reqObj: ReturnRequest): Promise<boolean> {
  const db = await openMediaDb();
  if (!db) return false;
  return new Promise((resolve) => {
    const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
    tx.objectStore(IDB_STORE_NAME).put(reqObj);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

export async function deleteReturnProofFromVault(retId: string): Promise<boolean> {
  const db = await openMediaDb();
  if (!db) return false;
  return new Promise((resolve) => {
    const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
    tx.objectStore(IDB_STORE_NAME).delete(String(retId));
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

export async function loadAllReturnProofsFromVault(): Promise<ReturnRequest[]> {
  const db = await openMediaDb();
  if (!db) return [];
  return new Promise((resolve) => {
    const tx = db.transaction(IDB_STORE_NAME, 'readonly');
    const req = tx.objectStore(IDB_STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as ReturnRequest[]) || []);
    req.onerror = () => resolve([]);
  });
}

export function stripMediaForLocalStorage(requests: ReturnRequest[]): ReturnRequest[] {
  return requests.map((r) => ({
    ...r,
    photoPreviews: (r.photoPreviews || []).map((p) => ({
      ...p,
      dataUrl: '',
    })),
    videoDataUrl: '',
  }));
}

export function formatDateTimeIN(isoStr?: string): string {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateIN(isoStr?: string): string {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function addDaysIso(isoStr?: string, days = 0): string {
  const base = isoStr ? new Date(isoStr) : new Date();
  const safeBase = Number.isNaN(base.getTime()) ? new Date() : base;
  const next = new Date(safeBase.getTime() + days * 24 * 60 * 60 * 1000);
  return next.toISOString();
}

export function formatDayMonthIN(isoStr?: string): string {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
}

export function formatWeekdayDateIN(isoStr?: string): string {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function getRelatedProducts(
  currentProduct: Product,
  allProducts: Product[],
  limit = 10
): { similarStrict: Product[]; relatedAll: Product[] } {
  const stopWords = new Set([
    'with',
    'for',
    'and',
    'the',
    'pack',
    'set',
    'combo',
    'best',
    'quality',
    'free',
    'size',
    'pcs',
    'piece',
    'new',
  ]);
  const extractWords = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !stopWords.has(w));

  const targetWords = new Set(extractWords(currentProduct.title || ''));
  const targetSub = (currentProduct.sub_category || '').trim().toLowerCase();
  const targetMain = (currentProduct.main_category || '').trim().toLowerCase();

  const scored = allProducts
    .filter((p) => String(p.id) !== String(currentProduct.id))
    .map((p) => {
      let score = 0;
      const pSub = (p.sub_category || '').trim().toLowerCase();
      const pMain = (p.main_category || '').trim().toLowerCase();
      if (targetSub && pSub && pSub === targetSub) score += 12;
      if (targetMain && pMain && pMain === targetMain) score += 5;

      const pWords = extractWords(p.title || '');
      let wordHits = 0;
      pWords.forEach((w) => {
        if (targetWords.has(w)) wordHits += 1;
      });
      score += wordHits * 4;

      if (Number(p.stock) > 0) score += 1;
      return { product: p, score, isStrict: (targetSub && pSub === targetSub) || wordHits > 0 };
    })
    .sort((a, b) => b.score - a.score);

  const similarStrict = scored
    .filter((x) => x.isStrict)
    .slice(0, 6)
    .map((x) => x.product);

  const relatedAll = scored.slice(0, limit).map((x) => x.product);
  return { similarStrict, relatedAll };
}

const STAGE_RANK: Record<string, number> = {
  Pending: 1,
  Confirmed: 2,
  Shipped: 3,
  Delivered: 4,
};

export function canCustomerCancelOrder(
  order: OrderRecord,
  cutoff: CancelCutoffStage
): boolean {
  if (!order) return false;
  if (
    order.status === 'Cancelled' ||
    order.status === 'Return Requested' ||
    order.status === 'Return Approved' ||
    order.cancelled_by === 'Admin'
  ) {
    return false;
  }
  if (!cutoff || cutoff === 'None') return false;

  const currentRank = STAGE_RANK[order.status] ?? 0;
  if (!currentRank) return false;

  if (cutoff === 'Pending') {
    return currentRank === 1;
  }

  const cutoffRank = STAGE_RANK[cutoff] ?? 0;
  if (!cutoffRank) return false;

  // Block cancel once order reaches the configured stage or beyond
  return currentRank < cutoffRank;
}

export function getReturnEligibility(
  order: OrderRecord,
  config: LifecycleConfig,
  lang: 'en' | 'hi' = 'en'
): { eligible: boolean; daysLeft: number; reason: string } {
  const daysLimit = Math.max(0, Number(config.returnWindowDays ?? 7));
  if (!order || order.status !== 'Delivered') {
    return {
      eligible: false,
      daysLeft: 0,
      reason:
        lang === 'hi'
          ? 'ऑर्डर डिलीवर होने के बाद ही रिटर्न विकल्प खुलेगा।'
          : 'Return option opens after the order is marked Delivered.',
    };
  }

  const baseDateStr = order.delivered_at || order.updated_at || order.created_at;
  const deliveredTime = baseDateStr ? new Date(baseDateStr).getTime() : Date.now();
  const elapsedDays = Math.floor((Date.now() - deliveredTime) / (1000 * 60 * 60 * 24));

  if (elapsedDays > daysLimit) {
    return {
      eligible: false,
      daysLeft: 0,
      reason:
        lang === 'hi'
          ? `नीति सूचना: रिटर्न का समय समाप्त हो गया है (डिलीवरी के ${daysLimit} दिनों की रिटर्न नीति पूरी हो चुकी है)।`
          : `Policy Note: Return window closed (${daysLimit}-day return policy from delivery has expired).`,
    };
  }

  const daysLeft = Math.max(0, daysLimit - elapsedDays);
  return {
    eligible: true,
    daysLeft,
    reason:
      lang === 'hi'
        ? `रिटर्न विंडो सक्रिय है (${daysLeft} दिन शेष)।`
        : `Return window is active (${daysLeft} day${daysLeft === 1 ? '' : 's'} left).`,
  };
}

export function formatStructuredAddress(addr: StructuredAddress): string {
  const parts = [
    addr.contactName && addr.contactPhone
      ? `${addr.contactName.trim()} (${addr.contactPhone.trim()})`
      : addr.contactName.trim() || addr.contactPhone.trim(),
    addr.house.trim(),
    addr.street.trim(),
    addr.landmark.trim() ? `Near ${addr.landmark.trim()}` : '',
    [addr.city.trim(), addr.state.trim()].filter(Boolean).join(', '),
    addr.pincode.trim() ? `PIN - ${addr.pincode.trim()}` : '',
  ].filter(Boolean);
  return parts.join(', ');
}

export function isSameStructuredAddress(a: StructuredAddress, b: StructuredAddress): boolean {
  const norm = (s?: string) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return (
    norm(a.contactName) === norm(b.contactName) &&
    norm(a.contactPhone) === norm(b.contactPhone) &&
    norm(a.house) === norm(b.house) &&
    norm(a.street) === norm(b.street) &&
    norm(a.city) === norm(b.city) &&
    norm(a.state) === norm(b.state) &&
    norm(a.pincode) === norm(b.pincode)
  );
}

export function parseFormattedAddress(
  raw: string,
  fallbackName = '',
  fallbackPhone = ''
): StructuredAddress | null {
  const clean = String(raw || '').trim();
  if (!clean) return null;

  const parts = clean.split(',').map((p) => p.trim()).filter(Boolean);
  let contactName = fallbackName;
  let contactPhone = fallbackPhone;
  let pincode = '';

  const remaining: string[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (i === 0) {
      const contactMatch = part.match(/^(.+?)\s*\((\d{10})\)$/);
      if (contactMatch) {
        contactName = contactMatch[1].trim();
        contactPhone = contactMatch[2].trim();
        continue;
      }
    }
    const pinMatch = part.match(/PIN\s*-\s*(\d{6})/i);
    if (pinMatch) {
      pincode = pinMatch[1];
      continue;
    }
    remaining.push(part);
  }

  let landmark = '';
  const withoutLandmark: string[] = [];
  remaining.forEach((p) => {
    if (!landmark && /^Near\s+/i.test(p)) {
      landmark = p.replace(/^Near\s+/i, '').trim();
    } else {
      withoutLandmark.push(p);
    }
  });

  const state = withoutLandmark.length >= 2 ? withoutLandmark.pop() || '' : '';
  const city = withoutLandmark.length >= 1 ? withoutLandmark.pop() || '' : '';
  const house = withoutLandmark[0] || '';
  const street = withoutLandmark.slice(1).join(', ') || '';

  return {
    contactName,
    contactPhone,
    house: house || clean,
    street,
    landmark,
    city,
    state,
    pincode,
  };
}

export function downloadCsvFile(filename: string, rows: Array<Array<string | number>>): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = '\uFEFF' + rows.map((row) => row.map(escapeCell).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

export async function resizeIconFileToDataUrl(file: File, maxSize = 96): Promise<string> {
  const rawUrl = await readFileAsDataUrl(file);
  if (!rawUrl) return '';
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxSize / Math.max(img.width || maxSize, img.height || maxSize));
        const w = Math.max(1, Math.round((img.width || maxSize) * scale));
        const h = Math.max(1, Math.round((img.height || maxSize) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png', 0.85));
      } catch {
        resolve(rawUrl);
      }
    };
    img.onerror = () => resolve(rawUrl);
    img.src = rawUrl;
  });
}

export async function compressReviewPhotoToDataUrl(file: File, maxDim = 640): Promise<string> {
  const rawUrl = await readFileAsDataUrl(file);
  if (!rawUrl) return '';
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
        const w = Math.max(1, Math.round((img.width || maxDim) * scale));
        const h = Math.max(1, Math.round((img.height || maxDim) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.68));
      } catch {
        resolve(rawUrl);
      }
    };
    img.onerror = () => resolve(rawUrl);
    img.src = rawUrl;
  });
}

export function buildStoreBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${window.location.pathname}`;
}

export function buildProductShareUrl(productId: string): string {
  if (typeof window === 'undefined') return '';
  const origin = window.location.origin;
  const pathname = window.location.pathname || '/';
  const encodedId = encodeURIComponent(productId);
  if (pathname === '/' || pathname === '/index.html') {
    return `${origin}/p/${encodedId}`;
  }
  return `${origin}${pathname}?product=${encodedId}`;
}

export function normalizePhone10(raw?: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
}

const REF_CODE_OFFSET = 1_000_000_000;

export function getReferralCodeForPhone(phone?: string): string {
  const p10 = normalizePhone10(phone);
  if (!p10) return '';
  const num = Number(p10);
  if (!Number.isFinite(num)) return '';
  return `ZIV${(num + REF_CODE_OFFSET).toString(36).toUpperCase()}`;
}

export function decodePhoneFromReferralCode(code?: string): string {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean.startsWith('ZIV') || clean.length < 7 || clean.length > 14) return '';
  const body = clean.slice(3);
  if (!/^[0-9A-Z]+$/.test(body)) return '';
  const parsed = parseInt(body, 36);
  if (!Number.isFinite(parsed)) return '';
  const orig = parsed - REF_CODE_OFFSET;
  const str = String(orig);
  return /^\d{10}$/.test(str) ? str : '';
}

export function buildReferralShareUrl(code: string): string {
  const clean = String(code || '').trim().toUpperCase();
  const base = buildStoreBaseUrl();
  const root = base || 'https://zivokam.vercel.app/';
  return clean ? `${root}?ref=${encodeURIComponent(clean)}` : root;
}

export async function shareWithFriend(payload: {
  title: string;
  text: string;
  url?: string;
}): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const shareUrl = payload.url || buildStoreBaseUrl();
  const fullText = shareUrl ? `${payload.text}\n${shareUrl}` : payload.text;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: shareUrl,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(fullText);
      return 'copied';
    } catch {
      // Fallback for restricted iframe environments
    }
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = fullText;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    if (ok) return 'copied';
  } catch {
    // Ignore
  }

  return 'failed';
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function buildCourierTrackingUrl(
  courierName?: string,
  trackingId?: string,
  customUrl?: string
): string {
  const cleanCustom = (customUrl || '').trim();
  if (/^https?:\/\//i.test(cleanCustom)) {
    return cleanCustom;
  }

  const id = (trackingId || '').trim();
  const courier = (courierName || '').trim().toLowerCase();
  if (!id) return '';

  const encId = encodeURIComponent(id);
  if (courier.includes('shiprocket')) {
    return `https://shiprocket.co/tracking/${encId}`;
  }
  if (courier.includes('delhivery')) {
    return `https://www.delhivery.com/track-v2/package/${encId}`;
  }
  if (courier.includes('bluedart') || courier.includes('blue dart')) {
    return `https://www.bluedart.com/tracking?trackFor=0&trackNo=${encId}`;
  }
  if (courier.includes('xpressbees')) {
    return `https://www.xpressbees.com/shipment/tracking?awbNo=${encId}`;
  }
  if (courier.includes('ekart')) {
    return `https://ekartlogistics.com/track/${encId}`;
  }
  if (courier.includes('shadowfax')) {
    return `https://tracker.shadowfax.in/#/track/${encId}`;
  }
  if (courier.includes('ecom')) {
    return `https://ecomexpress.in/tracking/?awb_field=${encId}`;
  }
  if (courier.includes('nimbus')) {
    return `https://ship.nimbuspost.com/shipping/tracking/${encId}`;
  }
  if (courier.includes('dtdc')) {
    return `https://www.dtdc.in/trace.asp`;
  }
  if (courier.includes('valmo')) {
    return `https://www.valmo.in/track`;
  }
  if (courier.includes('india post') || courier.includes('indiapost')) {
    return `https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx`;
  }
  return `https://www.google.com/search?q=${encodeURIComponent(
    `${courierName || ''} tracking ${id}`.trim()
  )}`;
}

const SPEC_PREFIX = '__ZVSPEC__:';

export function encodeProductSpec(label: string, value: string, defaultLabel: string): string {
  const cleanVal = String(value || '').trim();
  const cleanLbl = String(label || '').trim();
  if (!cleanVal && !cleanLbl) return '';
  if (!cleanLbl || cleanLbl === defaultLabel) {
    return cleanVal;
  }
  return `${SPEC_PREFIX}${cleanLbl}\n${cleanVal}`;
}

export function decodeProductSpec(
  raw: string | undefined,
  defaultLabel: string
): { label: string; value: string; hasCustomLabel: boolean } {
  const str = String(raw || '');
  if (str.startsWith(SPEC_PREFIX)) {
    const body = str.slice(SPEC_PREFIX.length);
    const nlIdx = body.indexOf('\n');
    if (nlIdx >= 0) {
      const lbl = body.slice(0, nlIdx).trim() || defaultLabel;
      const val = body.slice(nlIdx + 1).trim();
      return { label: lbl, value: val, hasCustomLabel: true };
    }
    return { label: body.trim() || defaultLabel, value: '', hasCustomLabel: true };
  }
  return { label: defaultLabel, value: str.trim(), hasCustomLabel: false };
}

export async function compressImageToBlob(
  file: File,
  maxDim = 900,
  quality = 0.8
): Promise<{ blob: Blob; ext: string; mime: string } | null> {
  const rawUrl = await readFileAsDataUrl(file);
  if (!rawUrl) return null;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w0 = img.naturalWidth || img.width || maxDim;
        const h0 = img.naturalHeight || img.height || maxDim;
        const scale = Math.min(1, maxDim / Math.max(w0, h0));
        const w = Math.max(1, Math.round(w0 * scale));
        const h = Math.max(1, Math.round(h0 * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ blob: file, ext: 'jpg', mime: file.type || 'image/jpeg' });
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve({ blob, ext: 'jpg', mime: 'image/jpeg' });
            } else {
              resolve({ blob: file, ext: 'jpg', mime: file.type || 'image/jpeg' });
            }
          },
          'image/jpeg',
          quality
        );
      } catch {
        resolve({ blob: file, ext: 'jpg', mime: file.type || 'image/jpeg' });
      }
    };
    img.onerror = () => resolve({ blob: file, ext: 'jpg', mime: file.type || 'image/jpeg' });
    img.src = rawUrl;
  });
}

export async function compressProductPhotoToDataUrl(
  file: File,
  maxDim = 900
): Promise<string> {
  const rawUrl = await readFileAsDataUrl(file);
  if (!rawUrl) return '';
  if (rawUrl.length <= 135_000) return rawUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w0 = img.naturalWidth || img.width || maxDim;
        const h0 = img.naturalHeight || img.height || maxDim;
        const scale = Math.min(1, maxDim / Math.max(w0, h0));
        const w = Math.max(1, Math.round(w0 * scale));
        const h = Math.max(1, Math.round(h0 * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        resolve(compressed.length < rawUrl.length ? compressed : rawUrl);
      } catch {
        resolve(rawUrl);
      }
    };
    img.onerror = () => resolve(rawUrl);
    img.src = rawUrl;
  });
}

function cleanSingleImageUrl(raw: string): string {
  let s = String(raw || '')
    .trim()
    .replace(/&amp;/g, '&');
  if (!s) return '';

  // Unwrap Google Images redirect links (?imgurl=...)
  if (/^https?:\/\/([^/]+\.)?google\.[a-z.]+\/(imgres|url)\?/i.test(s)) {
    try {
      const u = new URL(s);
      const inner = u.searchParams.get('imgurl') || u.searchParams.get('url') || u.searchParams.get('q');
      if (inner && /^https?:\/\//i.test(inner)) {
        s = inner.trim();
      }
    } catch {
      // Keep original if URL parsing fails
    }
  }
  return s;
}

export function parseProductImageUrls(raw: string): {
  urls: string[];
  rejectedBlob: number;
  rejectedInvalid: number;
} {
  const input = String(raw || '').trim();
  if (!input) return { urls: [], rejectedBlob: 0, rejectedInvalid: 0 };

  if (input.startsWith('data:image/')) {
    return { urls: [input], rejectedBlob: 0, rejectedInvalid: 0 };
  }

  const tokens = input
    .split(/[\s,]+/)
    .map((t) => cleanSingleImageUrl(t))
    .filter(Boolean);

  const urls: string[] = [];
  let rejectedBlob = 0;
  let rejectedInvalid = 0;

  for (const tok of tokens) {
    if (tok.startsWith('blob:')) {
      rejectedBlob += 1;
      continue;
    }
    if (
      /^https?:\/\//i.test(tok) ||
      tok.startsWith('data:image/') ||
      tok.startsWith('/')
    ) {
      if (!urls.includes(tok)) urls.push(tok);
    } else {
      rejectedInvalid += 1;
    }
  }

  return { urls, rejectedBlob, rejectedInvalid };
}

export function normalizeImageList(raw: unknown): string[] {
  let arr: unknown[] = [];
  if (Array.isArray(raw)) {
    arr = raw;
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) arr = parsed;
      } catch {
        arr = [trimmed];
      }
    } else {
      arr = [trimmed];
    }
  }

  const out: string[] = [];
  for (const item of arr) {
    const cleaned = cleanSingleImageUrl(String(item || ''));
    if (cleaned && !cleaned.startsWith('blob:') && !out.includes(cleaned)) {
      out.push(cleaned);
    }
  }
  return out;
}

export function getCartItemKey(
  item: Pick<CartItem, 'id' | 'selectedColor' | 'selectedSize'>
): string {
  const pid = String(item.id || '').trim();
  const color = String(item.selectedColor || '').trim().toLowerCase();
  const size = String(item.selectedSize || '').trim().toLowerCase();
  return `${pid}__${color}__${size}`;
}

export function normalizeColorVariants(raw: unknown): ProductColorVariant[] {
  if (!Array.isArray(raw)) return [];
  const out: ProductColorVariant[] = [];
  raw.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const obj = entry as Record<string, unknown>;
    const name = String(obj.name || '').trim();
    const hexRaw = String(obj.hex || '#111827').trim();
    const hex = /^#[0-9a-f]{3,8}$/i.test(hexRaw) ? hexRaw : '#111827';
    const images = normalizeImageList(obj.images);
    if (!name && images.length === 0) return;
    const id =
      String(obj.id || '').trim() ||
      `clr_${idx + 1}_${(name || 'color').toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
    out.push({
      id,
      name: name || `Color ${idx + 1}`,
      hex,
      images,
      ...(obj.autoTint === true ? { autoTint: true } : {}),
    });
  });
  return out;
}

export interface SellerPayoutBreakdown {
  sellingPrice: number;
  commissionPct: number;
  commissionAmount: number;
  shippingDeduction: number;
  totalDeductions: number;
  netPayout: number;
}

export function calculateSellerPayoutBreakdown(
  sellingPrice: number,
  commissionPct: number,
  minCommissionRs: number,
  shippingDeduction: number
): SellerPayoutBreakdown {
  const price = Math.max(0, Math.round(Number(sellingPrice) || 0));
  const pct = Math.max(0, Number(commissionPct) || 0);
  const minComm = Math.max(0, Math.round(Number(minCommissionRs) || 0));
  const ship = price > 0 ? Math.max(0, Math.round(Number(shippingDeduction) || 0)) : 0;
  const rawComm = Math.round((price * pct) / 100);
  const commissionAmount = price > 0 ? Math.max(minComm, rawComm) : 0;
  const totalDeductions = commissionAmount + ship;
  const netPayout = price - totalDeductions;
  return {
    sellingPrice: price,
    commissionPct: pct,
    commissionAmount,
    shippingDeduction: ship,
    totalDeductions,
    netPayout,
  };
}

export function getFulfillmentKey(orderId: string, sellerId: string): string {
  return `${String(orderId).trim()}__${String(sellerId).trim()}`;
}

export function getEffectiveSellerCommissionPct(
  seller: Pick<SellerAccount, 'customCommissionPct'>,
  config: MarketplaceConfig
): number {
  if (
    seller.customCommissionPct !== undefined &&
    seller.customCommissionPct !== null &&
    Number.isFinite(Number(seller.customCommissionPct))
  ) {
    return Math.max(0, Number(seller.customCommissionPct));
  }
  return Math.max(0, Number(config.defaultCommissionPct) || 0);
}

export function getSellerItemsInOrder(
  order: OrderRecord,
  sellerId: string,
  products: Product[]
): CartItem[] {
  const prodSellerMap = new Map<string, string>();
  products.forEach((p) => {
    if (p.sellerId) prodSellerMap.set(String(p.id), String(p.sellerId));
  });
  return (order.items || []).filter((item) => {
    const itemSeller = item.sellerId || prodSellerMap.get(String(item.id));
    return String(itemSeller || '') === String(sellerId);
  });
}

export function getOrderSellers(
  order: OrderRecord,
  products: Product[],
  sellers: SellerAccount[]
): Array<{
  sellerId: string;
  sellerShopName: string;
  seller?: SellerAccount;
  items: CartItem[];
  grossAmount: number;
  totalWeightGrams: number;
}> {
  const prodMap = new Map(products.map((p) => [String(p.id), p]));
  const sellerMap = new Map(sellers.map((s) => [String(s.id), s]));
  const grouped = new Map<
    string,
    {
      sellerId: string;
      sellerShopName: string;
      seller?: SellerAccount;
      items: CartItem[];
      grossAmount: number;
      totalWeightGrams: number;
    }
  >();

  (order.items || []).forEach((item) => {
    const prod = prodMap.get(String(item.id));
    const sid = item.sellerId || prod?.sellerId;
    if (!sid) return;
    const sellerObj = sellerMap.get(String(sid));
    const shopName = item.sellerShopName || sellerObj?.shopName || prod?.sellerShopName || 'Seller';
    const qty = Math.max(1, Number(item.qty) || 1);
    const gross = Number(item.price || 0) * qty;
    const w = (Number(item.weightGrams || prod?.weightGrams || 250) || 250) * qty;

    const existing = grouped.get(sid);
    if (existing) {
      existing.items.push(item);
      existing.grossAmount += gross;
      existing.totalWeightGrams += w;
    } else {
      grouped.set(sid, {
        sellerId: sid,
        sellerShopName: shopName,
        seller: sellerObj,
        items: [item],
        grossAmount: gross,
        totalWeightGrams: w,
      });
    }
  });

  return Array.from(grouped.values());
}

export interface SellerWalletOrderRow {
  order: OrderRecord;
  items: CartItem[];
  grossAmount: number;
  netPayout: number;
  fulfillment?: SellerOrderFulfillment;
  stage: 'in_transit' | 'on_hold' | 'available' | 'settled' | 'rto' | 'cancelled';
  holdReleaseAt?: string;
}

export interface SellerWalletSummary {
  commissionPct: number;
  inTransitAmount: number;
  onHoldAmount: number;
  grossAvailableBeforeRto: number;
  rtoDueAmount: number;
  unpaidRtoCount: number;
  autoRecoverableRto: number;
  netPayableBalance: number; // Positive = Admin owes seller; Negative = Seller owes ZIVOKAM (RTO due)
  totalSettledAmount: number;
  orderRows: SellerWalletOrderRow[];
}

export function computeSellerWalletSummary(
  seller: SellerAccount,
  orders: OrderRecord[],
  products: Product[],
  fulfillments: SellerOrderFulfillmentMap,
  ledger: SellerLedgerEntry[],
  config: MarketplaceConfig
): SellerWalletSummary {
  const commissionPct = getEffectiveSellerCommissionPct(seller, config);
  const nowMs = Date.now();
  const returnDays = Math.max(0, Number(config.returnWindowDays ?? 7));

  let inTransitAmount = 0;
  let onHoldAmount = 0;
  let grossAvailableBeforeRto = 0;
  let rtoDueAmount = 0;
  let unpaidRtoCount = 0;
  let totalSettledFromOrders = 0;
  const orderRows: SellerWalletOrderRow[] = [];

  orders.forEach((order) => {
    const sItems = getSellerItemsInOrder(order, seller.id, products);
    if (!sItems.length) return;

    const grossAmount = sItems.reduce(
      (sum, it) => sum + Number(it.price || 0) * Number(it.qty || 1),
      0
    );
    // Calculate commission on total seller gross for this order + single order shipping deduction
    const breakdown = calculateSellerPayoutBreakdown(
      grossAmount,
      commissionPct,
      config.minCommissionRs,
      config.defaultShippingDeduction
    );
    const netPayout = Math.max(0, breakdown.netPayout);
    const fKey = getFulfillmentKey(order.id, seller.id);
    const ful = fulfillments[fKey];

    if (ful?.rtoMarked) {
      if (!ful.rtoCleared) {
        const charge = Math.max(0, Number(ful.rtoCharge || config.defaultRtoCharge));
        rtoDueAmount += charge;
        unpaidRtoCount += 1;
      }
      orderRows.push({
        order,
        items: sItems,
        grossAmount,
        netPayout,
        fulfillment: ful,
        stage: 'rto',
      });
      return;
    }

    if (order.status === 'Cancelled' || order.status === 'Return Approved') {
      orderRows.push({
        order,
        items: sItems,
        grossAmount,
        netPayout: 0,
        fulfillment: ful,
        stage: 'cancelled',
      });
      return;
    }

    if (ful?.settled) {
      totalSettledFromOrders += Number(ful.settledAmount ?? netPayout);
      orderRows.push({
        order,
        items: sItems,
        grossAmount,
        netPayout,
        fulfillment: ful,
        stage: 'settled',
      });
      return;
    }

    if (order.status === 'Delivered') {
      const deliveredRef = order.delivered_at || order.updated_at || order.created_at;
      const deliveredMs = new Date(deliveredRef).getTime();
      const holdReleaseMs = Number.isNaN(deliveredMs)
        ? nowMs
        : deliveredMs + returnDays * 24 * 60 * 60 * 1000;
      const holdReleaseAt = new Date(holdReleaseMs).toISOString();

      if (returnDays > 0 && nowMs < holdReleaseMs) {
        onHoldAmount += netPayout;
        orderRows.push({
          order,
          items: sItems,
          grossAmount,
          netPayout,
          fulfillment: ful,
          stage: 'on_hold',
          holdReleaseAt,
        });
      } else {
        grossAvailableBeforeRto += netPayout;
        orderRows.push({
          order,
          items: sItems,
          grossAmount,
          netPayout,
          fulfillment: ful,
          stage: 'available',
          holdReleaseAt,
        });
      }
      return;
    }

    // Pending / Confirmed / Shipped / Return Requested
    inTransitAmount += netPayout;
    orderRows.push({
      order,
      items: sItems,
      grossAmount,
      netPayout,
      fulfillment: ful,
      stage: 'in_transit',
    });
  });

  // Factor manual adjustments from ledger (if any)
  const sellerManualAdj = ledger
    .filter((e) => e.sellerId === seller.id && e.type === 'manual_adjustment')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  const settledFromLedger = ledger
    .filter((e) => e.sellerId === seller.id && e.type === 'order_settled')
    .reduce((sum, e) => sum + Math.abs(Number(e.amount || 0)), 0);

  const autoRecoverableRto = Math.min(grossAvailableBeforeRto, rtoDueAmount);
  const netPayableBalance = Math.round(grossAvailableBeforeRto - rtoDueAmount + sellerManualAdj);

  return {
    commissionPct,
    inTransitAmount,
    onHoldAmount,
    grossAvailableBeforeRto,
    rtoDueAmount,
    unpaidRtoCount,
    autoRecoverableRto,
    netPayableBalance,
    totalSettledAmount: Math.max(totalSettledFromOrders, settledFromLedger),
    orderRows,
  };
}

export function getSellerTicketThread(ticket: SellerHelpTicket): TicketChatMessage[] {
  if (ticket.messages && ticket.messages.length > 0) {
    return ticket.messages;
  }
  const thread: TicketChatMessage[] = [];
  if (ticket.message?.trim()) {
    thread.push({
      id: `${ticket.id}-init`,
      sender: 'seller',
      senderName: ticket.sellerShopName || 'Seller',
      text: ticket.message,
      createdAt: ticket.createdAt,
    });
  }
  if (ticket.adminReply?.trim()) {
    thread.push({
      id: `${ticket.id}-rep`,
      sender: 'admin',
      senderName: 'ZIVOKAM Support',
      text: ticket.adminReply,
      createdAt: ticket.repliedAt || ticket.createdAt,
    });
  }
  return thread;
}

export function getCustomerTicketThread(ticket: SupportTicket): TicketChatMessage[] {
  if (ticket.messages && ticket.messages.length > 0) {
    return ticket.messages;
  }
  const thread: TicketChatMessage[] = [];
  if (ticket.message?.trim()) {
    thread.push({
      id: `${ticket.id}-init`,
      sender: 'customer',
      senderName: ticket.customerName || 'Customer',
      text: ticket.message,
      createdAt: ticket.createdAt,
    });
  }
  if (ticket.adminReply?.trim()) {
    thread.push({
      id: `${ticket.id}-rep`,
      sender: 'admin',
      senderName: 'ZIVOKAM Support',
      text: ticket.adminReply,
      createdAt: ticket.repliedAt || ticket.createdAt,
    });
  }
  return thread;
}

/* =========================
 * MULTI-LAYER DEVICE REFERRAL GUARD (ANTI-FAKE-ID LOCK)
 * Persists deviceId, used phones, and referral claim lock across
 * localStorage, document.cookie, and IndexedDB so the same phone cannot
 * create multiple fake mobile IDs to claim repeat referral rewards.
 * ========================= */
export interface DeviceGuardState {
  deviceId: string;
  refLocked: boolean;
  knownPhones: string[];
}

const IDB_DEVICE_GUARD_KEY = '__ziv_device_guard__';
const COOKIE_DEVICE_ID = 'ziv_dev_id';
const COOKIE_REF_LOCK = 'ziv_ref_lock';
const COOKIE_DEV_PHONES = 'ziv_dev_phones';

function readCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : '';
}

function writeCookie(name: string, value: string): void {
  if (typeof document === 'undefined') return;
  try {
    document.cookie = `${name}=${encodeURIComponent(value)}; max-age=34560000; path=/; SameSite=Lax`;
  } catch {
    // Ignore cookie errors
  }
}

function generateDeviceId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `DEV-${crypto.randomUUID()}`;
    }
  } catch {
    // Fallback
  }
  return `DEV-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizePhoneList10(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const out = new Set<string>();
  list.forEach((raw) => {
    const digits = String(raw || '').replace(/\D/g, '');
    if (digits.length >= 10) out.add(digits.slice(-10));
  });
  return Array.from(out);
}

function persistDeviceGuardSync(state: DeviceGuardState): void {
  try {
    localStorage.setItem(STORAGE_KEYS.DEVICE_ID, state.deviceId);
    if (state.refLocked) {
      localStorage.setItem(STORAGE_KEYS.DEVICE_REF_LOCK, '1');
    }
    localStorage.setItem(STORAGE_KEYS.DEVICE_PHONES, JSON.stringify(state.knownPhones));
  } catch {
    // Ignore storage quota errors
  }
  writeCookie(COOKIE_DEVICE_ID, state.deviceId);
  if (state.refLocked) {
    writeCookie(COOKIE_REF_LOCK, '1');
  }
  if (state.knownPhones.length > 0) {
    writeCookie(COOKIE_DEV_PHONES, state.knownPhones.slice(0, 12).join(','));
  }
}

async function saveDeviceGuardToIdb(state: DeviceGuardState): Promise<void> {
  const db = await openMediaDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      tx.objectStore(IDB_STORE_NAME).put({ id: IDB_DEVICE_GUARD_KEY, ...state });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function loadDeviceGuardFromIdb(): Promise<Partial<DeviceGuardState> | null> {
  const db = await openMediaDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, 'readonly');
      const req = tx.objectStore(IDB_STORE_NAME).get(IDB_DEVICE_GUARD_KEY);
      req.onsuccess = () => resolve((req.result as Partial<DeviceGuardState>) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function getDeviceGuardState(): DeviceGuardState {
  let lsId = '';
  let lsLock = false;
  let lsPhones: string[] = [];
  try {
    lsId = localStorage.getItem(STORAGE_KEYS.DEVICE_ID) || '';
    lsLock = localStorage.getItem(STORAGE_KEYS.DEVICE_REF_LOCK) === '1';
    lsPhones = normalizePhoneList10(
      JSON.parse(localStorage.getItem(STORAGE_KEYS.DEVICE_PHONES) || '[]')
    );
  } catch {
    // Ignore storage read errors
  }

  const ckId = readCookie(COOKIE_DEVICE_ID);
  const ckLock = readCookie(COOKIE_REF_LOCK) === '1';
  const ckPhones = normalizePhoneList10(readCookie(COOKIE_DEV_PHONES).split(',').filter(Boolean));

  const deviceId = lsId || ckId || generateDeviceId();
  const refLocked = lsLock || ckLock;
  const knownPhones = Array.from(new Set([...lsPhones, ...ckPhones]));

  const merged: DeviceGuardState = { deviceId, refLocked, knownPhones };
  persistDeviceGuardSync(merged);
  return merged;
}

export async function hydrateDeviceGuardFromVault(): Promise<DeviceGuardState> {
  const current = getDeviceGuardState();
  const idb = await loadDeviceGuardFromIdb();
  const idbPhones = normalizePhoneList10(idb?.knownPhones || []);
  const merged: DeviceGuardState = {
    deviceId: String(idb?.deviceId || current.deviceId || generateDeviceId()),
    refLocked: Boolean(current.refLocked || idb?.refLocked),
    knownPhones: Array.from(new Set([...current.knownPhones, ...idbPhones])),
  };
  persistDeviceGuardSync(merged);
  void saveDeviceGuardToIdb(merged);
  return merged;
}

export function recordPhoneOnDevice(phone?: string): DeviceGuardState {
  const digits = String(phone || '').replace(/\D/g, '');
  const phone10 = digits.length >= 10 ? digits.slice(-10) : '';
  const current = getDeviceGuardState();
  if (!phone10 || current.knownPhones.includes(phone10)) {
    return current;
  }
  const next: DeviceGuardState = {
    ...current,
    knownPhones: [...current.knownPhones, phone10],
  };
  persistDeviceGuardSync(next);
  void saveDeviceGuardToIdb(next);
  return next;
}

export function lockDeviceForReferral(extraPhones: string[] = []): DeviceGuardState {
  const current = getDeviceGuardState();
  const normalizedExtras = normalizePhoneList10(extraPhones);
  const next: DeviceGuardState = {
    deviceId: current.deviceId,
    refLocked: true,
    knownPhones: Array.from(new Set([...current.knownPhones, ...normalizedExtras])),
  };
  persistDeviceGuardSync(next);
  void saveDeviceGuardToIdb(next);
  return next;
}

