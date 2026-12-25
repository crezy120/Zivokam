import type { SupabaseClient } from '@supabase/supabase-js';
import { getDeviceGuardState } from './vault';

export type LinkEventType =
  | 'store_visit'
  | 'product_view'
  | 'seller_link_visit'
  | 'seller_cta_click'
  | 'seller_register_submit';

export type TrafficSource =
  | 'facebook'
  | 'instagram'
  | 'whatsapp'
  | 'youtube'
  | 'google'
  | 'telegram'
  | 'direct'
  | 'other';

export interface LinkClickRecord {
  id: string;
  device_id: string;
  event_type: LinkEventType;
  source: TrafficSource;
  path: string;
  target_id: string;
  target_label: string;
  device_type: 'mobile' | 'desktop' | 'tablet';
  is_new_device: boolean;
  referrer: string;
  created_at: string;
}

const LOCAL_EVENTS_KEY = 'zivora_link_clicks_local_v1';
const SEEN_DEVICE_KEY = 'zivora_analytics_device_seen_v1';
const EXCLUDE_SELF_KEY = 'zivora_analytics_exclude_self_v1';
const MAX_LOCAL_EVENTS = 400;

export const LINK_CLICKS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS zivora_link_clicks (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL CHECK (char_length(device_id) <= 80),
  event_type TEXT NOT NULL CHECK (event_type IN ('store_visit','product_view','seller_link_visit','seller_cta_click','seller_register_submit')),
  source TEXT NOT NULL DEFAULT 'direct' CHECK (char_length(source) <= 40),
  path TEXT NOT NULL DEFAULT '/' CHECK (char_length(path) <= 180),
  target_id TEXT NOT NULL DEFAULT '' CHECK (char_length(target_id) <= 120),
  target_label TEXT NOT NULL DEFAULT '' CHECK (char_length(target_label) <= 180),
  device_type TEXT NOT NULL DEFAULT 'mobile' CHECK (device_type IN ('mobile','desktop','tablet')),
  is_new_device BOOLEAN NOT NULL DEFAULT false,
  referrer TEXT NOT NULL DEFAULT '' CHECK (char_length(referrer) <= 160),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_zivora_link_clicks_created_at ON zivora_link_clicks (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_zivora_link_clicks_device_id ON zivora_link_clicks (device_id);

ALTER TABLE zivora_link_clicks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow Public Insert Link Clicks" ON zivora_link_clicks;
CREATE POLICY "Allow Public Insert Link Clicks" ON zivora_link_clicks FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow Read Link Clicks" ON zivora_link_clicks;
CREATE POLICY "Allow Read Link Clicks" ON zivora_link_clicks FOR SELECT USING (true);

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.zivora_link_clicks TO anon, authenticated;

NOTIFY pgrst, 'reload schema';`;

// Block only true headless link-preview crawlers, NEVER real mobile in-app WebViews (WhatsApp/Instagram/Facebook/Telegram)
const REAL_CRAWLER_REGEX =
  /facebookexternalhit|facebot|twitterbot|slackbot|linkedinbot|pinterestbot|discordbot|googlebot|bingbot|yandexbot|duckduckbot|headlesschrome|phantomjs|puppeteer|playwright/i;
const RAW_PREVIEW_BOT_REGEX = /^(WhatsApp|TelegramBot|curl|wget|python-requests)\//i;

const recentSessionDedup = new Map<string, number>();

export function isBotUserAgent(): boolean {
  if (typeof navigator === 'undefined') return true;
  const ua = String(navigator.userAgent || '').trim();
  if (!ua) return true;
  if (RAW_PREVIEW_BOT_REGEX.test(ua)) return true;
  if (REAL_CRAWLER_REGEX.test(ua)) return true;
  return false;
}

export function detectDeviceType(): 'mobile' | 'desktop' | 'tablet' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = (navigator.userAgent || '').toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(ua)) return 'tablet';
  if (/mobi|android|iphone|ipod|blackberry|opera mini|iemobile/.test(ua)) return 'mobile';
  return 'desktop';
}

export function normalizeSourceToken(raw: string): TrafficSource {
  const s = raw.trim().toLowerCase();
  if (!s) return 'direct';
  if (s.includes('fb') || s.includes('facebook') || s.includes('meta')) return 'facebook';
  if (s.includes('ig') || s.includes('insta')) return 'instagram';
  if (s.includes('wa') || s.includes('whatsapp')) return 'whatsapp';
  if (s.includes('yt') || s.includes('youtube') || s.includes('youtu.be')) return 'youtube';
  if (s.includes('google') || s.includes('gclid')) return 'google';
  if (s.includes('tg') || s.includes('telegram') || s === 't.me') return 'telegram';
  if (s === 'direct' || s === 'app') return 'direct';
  return 'other';
}

export function detectTrafficSource(): { source: TrafficSource; referrer: string } {
  if (typeof window === 'undefined') {
    return { source: 'direct', referrer: '' };
  }

  const params = new URLSearchParams(window.location.search);
  const explicit =
    params.get('src') || params.get('utm_source') || params.get('source') || '';
  let refHost = '';

  try {
    if (document.referrer) {
      const refUrl = new URL(document.referrer);
      if (refUrl.hostname !== window.location.hostname) {
        refHost = refUrl.hostname.replace(/^www\./i, '').slice(0, 140);
      }
    }
  } catch {
    refHost = '';
  }

  if (explicit) {
    return { source: normalizeSourceToken(explicit), referrer: refHost || explicit.slice(0, 120) };
  }
  if (params.get('fbclid')) return { source: 'facebook', referrer: refHost || 'fbclid' };
  if (params.get('igshid')) return { source: 'instagram', referrer: refHost || 'igshid' };
  if (params.get('gclid')) return { source: 'google', referrer: refHost || 'gclid' };

  if (refHost) {
    return { source: normalizeSourceToken(refHost), referrer: refHost };
  }

  return { source: 'direct', referrer: '' };
}

export function isSelfDeviceExcluded(): boolean {
  try {
    return localStorage.getItem(EXCLUDE_SELF_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSelfDeviceExcluded(excluded: boolean): void {
  try {
    if (excluded) {
      localStorage.setItem(EXCLUDE_SELF_KEY, '1');
    } else {
      localStorage.removeItem(EXCLUDE_SELF_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function loadLocalEvents(): LinkClickRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LinkClickRecord[]) : [];
  } catch {
    return [];
  }
}

function saveLocalEvent(rec: LinkClickRecord): void {
  try {
    const prev = loadLocalEvents();
    const next = [rec, ...prev].slice(0, MAX_LOCAL_EVENTS);
    localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLocalAnalyticsEvents(): void {
  try {
    localStorage.removeItem(LOCAL_EVENTS_KEY);
  } catch {
    // Ignore storage errors
  }
}

function createEventId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `CLK-${crypto.randomUUID()}`;
    }
  } catch {
    // Fallback
  }
  return `CLK-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface TrackEventOptions {
  eventType: LinkEventType;
  targetId?: string;
  targetLabel?: string;
  path?: string;
  sourceOverride?: TrafficSource;
  supabaseClient?: SupabaseClient | null;
  supabaseUrl?: string;
  supabaseKey?: string;
  forceIgnoreExclude?: boolean;
}

function resolveSupabaseRestCreds(
  explicitUrl?: string,
  explicitKey?: string
): { url: string; key: string } {
  const envUrl = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
  const envKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  let storedUrl = '';
  let storedKey = '';
  try {
    storedUrl = localStorage.getItem('zivora_sb_url') || '';
    storedKey = localStorage.getItem('zivora_sb_key') || '';
  } catch {
    // Ignore storage read errors
  }
  const url = String(explicitUrl || envUrl || storedUrl || '')
    .trim()
    .replace(/\/+$/, '');
  const key = String(explicitKey || envKey || storedKey || '').trim();
  return { url, key };
}

export async function trackLinkEvent(opts: TrackEventOptions): Promise<void> {
  if (typeof window === 'undefined') return;
  if (isBotUserAgent()) return;
  if (!opts.forceIgnoreExclude && isSelfDeviceExcluded()) return;

  const dedupKey = `${opts.eventType}::${opts.targetId || ''}::${opts.path || window.location.pathname}`;
  const now = Date.now();
  const prevTs = recentSessionDedup.get(dedupKey) || 0;
  // Prevent React StrictMode / rapid re-renders from double-counting the same action
  if (now - prevTs < 4000) return;
  recentSessionDedup.set(dedupKey, now);

  const dg = getDeviceGuardState();
  const deviceId = String(dg.deviceId || 'DEV-unknown').slice(0, 80);

  let isNewDevice = false;
  try {
    if (localStorage.getItem(SEEN_DEVICE_KEY) !== '1') {
      isNewDevice = true;
      localStorage.setItem(SEEN_DEVICE_KEY, '1');
    }
  } catch {
    isNewDevice = false;
  }

  const detected = detectTrafficSource();
  const record: LinkClickRecord = {
    id: createEventId(),
    device_id: deviceId,
    event_type: opts.eventType,
    source: opts.sourceOverride || detected.source,
    path: String(opts.path || window.location.pathname || '/').slice(0, 180),
    target_id: String(opts.targetId || '').slice(0, 120),
    target_label: String(opts.targetLabel || '').slice(0, 180),
    device_type: detectDeviceType(),
    is_new_device: isNewDevice,
    referrer: String(detected.referrer || '').slice(0, 160),
    created_at: new Date().toISOString(),
  };

  saveLocalEvent(record);

  // Instant keepalive REST POST works immediately on load and even if visitor closes tab right away
  const { url: sbUrl, key: sbKey } = resolveSupabaseRestCreds(opts.supabaseUrl, opts.supabaseKey);
  if (sbUrl && sbKey) {
    try {
      await fetch(`${sbUrl}/rest/v1/zivora_link_clicks`, {
        method: 'POST',
        keepalive: true,
        headers: {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify(record),
      });
      return;
    } catch {
      // Fall through to Supabase JS client fallback below
    }
  }

  if (opts.supabaseClient) {
    try {
      await opts.supabaseClient.from('zivora_link_clicks').insert(record);
    } catch {
      // Silently ignore if SQL table is not created yet; local fallback stays intact
    }
  }
}

export interface FetchAnalyticsResult {
  events: LinkClickRecord[];
  storageMode: 'supabase' | 'local';
  tableMissing: boolean;
  errorMessage: string;
}

export async function fetchLinkAnalytics(
  supabaseClient: SupabaseClient | null,
  limit = 1500
): Promise<FetchAnalyticsResult> {
  const localEvents = loadLocalEvents();
  if (!supabaseClient) {
    return {
      events: localEvents,
      storageMode: 'local',
      tableMissing: false,
      errorMessage: '',
    };
  }

  try {
    const safeLimit = Math.min(Math.max(50, limit), 3000);
    const { data, error } = await supabaseClient
      .from('zivora_link_clicks')
      .select(
        'id,device_id,event_type,source,path,target_id,target_label,device_type,is_new_device,referrer,created_at'
      )
      .order('created_at', { ascending: false })
      .limit(safeLimit);

    if (error) {
      const msg = String(error.message || error.details || '');
      const isMissing =
        error.code === '42P01' ||
        error.code === 'PGRST205' ||
        /zivora_link_clicks|does not exist|schema cache/i.test(msg);
      return {
        events: localEvents,
        storageMode: 'local',
        tableMissing: isMissing,
        errorMessage: isMissing ? '' : msg,
      };
    }

    const rows = Array.isArray(data) ? (data as LinkClickRecord[]) : [];
    return {
      events: rows,
      storageMode: 'supabase',
      tableMissing: false,
      errorMessage: '',
    };
  } catch (err) {
    return {
      events: localEvents,
      storageMode: 'local',
      tableMissing: false,
      errorMessage: err instanceof Error ? err.message : 'Unable to load analytics',
    };
  }
}

export function buildTrackedStoreUrl(source: TrafficSource): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://zivokam.vercel.app';
  return `${origin}/?src=${encodeURIComponent(source)}`;
}

export function buildTrackedSellerUrl(source?: TrafficSource): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://zivokam.vercel.app';
  return source ? `${origin}/sell?src=${encodeURIComponent(source)}` : `${origin}/sell`;
}

export function getSourceDisplayLabel(source: string): string {
  switch (source) {
    case 'facebook':
      return 'Facebook';
    case 'instagram':
      return 'Instagram';
    case 'whatsapp':
      return 'WhatsApp';
    case 'youtube':
      return 'YouTube';
    case 'google':
      return 'Google';
    case 'telegram':
      return 'Telegram';
    case 'direct':
      return 'Direct / App';
    default:
      return 'Other Website';
  }
}

export function getEventDisplayLabel(eventType: LinkEventType): string {
  switch (eventType) {
    case 'store_visit':
      return 'Store Visit';
    case 'product_view':
      return 'Product Click';
    case 'seller_link_visit':
      return 'Seller Link (/sell)';
    case 'seller_cta_click':
      return 'Become a Seller Click';
    case 'seller_register_submit':
      return 'Seller Form Submit';
    default:
      return eventType;
  }
}
