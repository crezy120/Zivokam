import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  BarChart3,
  Check,
  Copy,
  Database,
  EyeOff,
  Link2,
  MousePointerClick,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Store,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  buildTrackedSellerUrl,
  buildTrackedStoreUrl,
  clearLocalAnalyticsEvents,
  fetchLinkAnalytics,
  getEventDisplayLabel,
  getSourceDisplayLabel,
  isSelfDeviceExcluded,
  LINK_CLICKS_TABLE_SQL,
  LinkClickRecord,
  setSelfDeviceExcluded,
  TrafficSource,
} from '../../utils/linkAnalytics';
import { copyTextToClipboard, formatDateTimeIN } from '../../utils/vault';

type TimeRangeKey = 'today' | '7d' | '30d' | 'all';

interface AdminAnalyticsTabProps {
  supabaseClient: SupabaseClient | null;
  cloudConnected: boolean;
  storeName: string;
  sellerCount: number;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const SHORT_DEVICE = (id: string): string => {
  const clean = String(id || '').replace(/^DEV-/i, '');
  return clean.slice(0, 8) || 'unknown';
};

const DATE_KEY = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
};

export const AdminAnalyticsTab: React.FC<AdminAnalyticsTabProps> = ({
  supabaseClient,
  cloudConnected,
  storeName,
  sellerCount,
  onToast,
}) => {
  const [events, setEvents] = useState<LinkClickRecord[]>([]);
  const [storageMode, setStorageMode] = useState<'supabase' | 'local'>('local');
  const [tableMissing, setTableMissing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [range, setRange] = useState<TimeRangeKey>('7d');
  const [excludeSelf, setExcludeSelf] = useState<boolean>(() => isSelfDeviceExcluded());
  const [copiedKey, setCopiedKey] = useState<string>('');

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await fetchLinkAnalytics(supabaseClient, 2000);
    setEvents(res.events);
    setStorageMode(res.storageMode);
    setTableMissing(res.tableMissing);
    setErrorMsg(res.errorMessage);
    setLoading(false);
  }, [supabaseClient]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleToggleExcludeSelf = () => {
    const next = !excludeSelf;
    setSelfDeviceExcluded(next);
    setExcludeSelf(next);
    onToast(
      next
        ? 'Your own device will NOT be counted as a visitor'
        : 'Your own device visits will now be counted (test mode)',
      'info'
    );
  };

  const handleCopy = async (key: string, text: string, label: string) => {
    await copyTextToClipboard(text);
    setCopiedKey(key);
    onToast(`Copied: ${label}`, 'success');
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? '' : prev));
    }, 1800);
  };

  const filteredEvents = useMemo(() => {
    if (range === 'all') return events;
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const cutoff =
      range === 'today'
        ? startOfToday.getTime()
        : range === '7d'
        ? now - 7 * 24 * 60 * 60 * 1000
        : now - 30 * 24 * 60 * 60 * 1000;
    return events.filter((ev) => {
      const ts = new Date(ev.created_at).getTime();
      return Number.isFinite(ts) && ts >= cutoff;
    });
  }, [events, range]);

  const metrics = useMemo(() => {
    const uniqueDevices = new Set<string>();
    const newDevices = new Set<string>();
    const uniqueProductDevices = new Set<string>();
    const uniqueSellerDevices = new Set<string>();
    const uniqueSellerRegDevices = new Set<string>();

    let productViews = 0;
    let sellerClicks = 0;
    let sellerSubmits = 0;

    for (const ev of filteredEvents) {
      const dev = ev.device_id || ev.id;
      uniqueDevices.add(dev);
      if (ev.is_new_device) newDevices.add(dev);
      if (ev.event_type === 'product_view') {
        productViews += 1;
        uniqueProductDevices.add(dev);
      }
      if (ev.event_type === 'seller_link_visit' || ev.event_type === 'seller_cta_click') {
        sellerClicks += 1;
        uniqueSellerDevices.add(dev);
      }
      if (ev.event_type === 'seller_register_submit') {
        sellerSubmits += 1;
        uniqueSellerRegDevices.add(dev);
      }
    }

    return {
      totalEvents: filteredEvents.length,
      uniqueDevices: uniqueDevices.size,
      newDevices: newDevices.size,
      productViews,
      uniqueProductDevices: uniqueProductDevices.size,
      sellerClicks,
      uniqueSellerDevices: uniqueSellerDevices.size,
      sellerSubmits,
      uniqueSellerRegDevices: uniqueSellerRegDevices.size,
    };
  }, [filteredEvents]);

  const sourceBreakdown = useMemo(() => {
    const map = new Map<string, { total: number; devices: Set<string>; sellerHits: number }>();
    for (const ev of filteredEvents) {
      const key = ev.source || 'direct';
      const entry = map.get(key) || { total: 0, devices: new Set<string>(), sellerHits: 0 };
      entry.total += 1;
      entry.devices.add(ev.device_id || ev.id);
      if (
        ev.event_type === 'seller_link_visit' ||
        ev.event_type === 'seller_cta_click' ||
        ev.event_type === 'seller_register_submit'
      ) {
        entry.sellerHits += 1;
      }
      map.set(key, entry);
    }
    return Array.from(map.entries())
      .map(([source, v]) => ({
        source,
        label: getSourceDisplayLabel(source),
        total: v.total,
        unique: v.devices.size,
        sellerHits: v.sellerHits,
      }))
      .sort((a, b) => b.unique - a.unique || b.total - a.total);
  }, [filteredEvents]);

  const topTargets = useMemo(() => {
    const map = new Map<
      string,
      { label: string; kind: string; total: number; devices: Set<string>; lastAt: string }
    >();
    for (const ev of filteredEvents) {
      const key =
        ev.event_type === 'seller_link_visit' || ev.event_type === 'seller_cta_click'
          ? '__SELL_PAGE__'
          : ev.event_type === 'product_view' && ev.target_id
          ? `P:${ev.target_id}`
          : '__HOME__';
      const label =
        key === '__SELL_PAGE__'
          ? 'Become a Seller (/sell)'
          : key === '__HOME__'
          ? 'Store Homepage (/)'
          : ev.target_label || `Product ${ev.target_id}`;
      const kind =
        key === '__SELL_PAGE__' ? 'Seller' : key === '__HOME__' ? 'Store' : 'Product';
      const existing = map.get(key) || {
        label,
        kind,
        total: 0,
        devices: new Set<string>(),
        lastAt: ev.created_at,
      };
      existing.total += 1;
      existing.devices.add(ev.device_id || ev.id);
      if (ev.created_at > existing.lastAt) existing.lastAt = ev.created_at;
      map.set(key, existing);
    }
    return Array.from(map.values())
      .map((item) => ({ ...item, unique: item.devices.size }))
      .sort((a, b) => b.unique - a.unique || b.total - a.total)
      .slice(0, 8);
  }, [filteredEvents]);

  const dailyTrend = useMemo(() => {
    const days: Array<{ key: string; label: string; unique: number; total: number }> = [];
    const dayMap = new Map<string, { devices: Set<string>; total: number }>();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      dayMap.set(key, { devices: new Set<string>(), total: 0 });
      days.push({ key, label, unique: 0, total: 0 });
    }
    for (const ev of events) {
      const k = DATE_KEY(ev.created_at);
      const bucket = dayMap.get(k);
      if (bucket) {
        bucket.total += 1;
        bucket.devices.add(ev.device_id || ev.id);
      }
    }
    return days.map((d) => {
      const bucket = dayMap.get(d.key);
      return {
        ...d,
        unique: bucket?.devices.size || 0,
        total: bucket?.total || 0,
      };
    });
  }, [events]);

  const maxDailyUnique = Math.max(1, ...dailyTrend.map((d) => d.unique));
  const maxSourceUnique = Math.max(1, ...sourceBreakdown.map((s) => s.unique));

  const sellerFbUrl = buildTrackedSellerUrl('facebook');
  const sellerIgUrl = buildTrackedSellerUrl('instagram');
  const sellerWaUrl = buildTrackedSellerUrl('whatsapp');
  const storeFbUrl = buildTrackedStoreUrl('facebook');
  const storeIgUrl = buildTrackedStoreUrl('instagram');
  const storeWaUrl = buildTrackedStoreUrl('whatsapp');

  const sellerPromoCaption = `Apni Dukaan ya Wholesale Business ko Online laao — BILKUL FREE!

${storeName} ab naye Sellers, Wholesalers aur Manufacturers ko invite kar raha hai. Sirf T-shirt hi nahi — in sabhi categories mein product list karein:
- Sarees, Kurtis & Women's Fashion
- Men's Wear, Footwear & Watches
- Bags, Accessories & Jewellery
- Home, Kitchen & Daily Use Items
- Beauty, Grooming & Electronics

Free Seller Account Setup
Pan-India Delivery & COD Orders
Direct Bank / UPI Payouts
No Heavy Fees — Simple Dashboard

Abhi register karein (2 minute mein shop live):
${sellerFbUrl}

#Zivokam #BecomeASeller #SellOnlineIndia #WholesaleIndia #SmallBusinessIndia #MeeshoSellerAlternative #OnlineDukaan #MumbaiWholesale`;

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-brand" />
              <span>Unique Link Clicks & Traffic</span>
            </h2>
            <span
              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                storageMode === 'supabase'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {storageMode === 'supabase' ? 'Supabase Cloud Live' : 'Local Mode (Setup SQL)'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Counts unique devices (same phone/browser refreshing is NOT counted twice as a new visitor). Preview bots are automatically ignored.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleExcludeSelf}
            className={`px-3 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition ${
              excludeSelf
                ? 'bg-slate-900 text-emerald-300 border-slate-800'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
            title="Prevents your own admin phone/laptop from inflating visitor counts"
          >
            {excludeSelf ? (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <EyeOff className="w-3.5 h-3.5 text-slate-500" />
            )}
            <span>{excludeSelf ? 'My Device Excluded' : 'Counting My Device'}</span>
          </button>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            {(
              [
                ['today', 'Today'],
                ['7d', '7 Days'],
                ['30d', '30 Days'],
                ['all', 'All'],
              ] as Array<[TimeRangeKey, string]>
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setRange(k)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
                  range === k
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Supabase Table Setup Notice (only if SQL table hasn't been created yet) */}
      {(tableMissing || !cloudConnected) && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Database className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-xs sm:text-sm font-extrabold text-amber-950">
                  {!cloudConnected
                    ? 'Connect Supabase to track clicks across all customer phones'
                    : '1-Time SQL Setup Required for Cross-Device Cloud Tracking'}
                </h3>
                <p className="text-xs text-amber-900 leading-relaxed">
                  {!cloudConnected
                    ? 'Right now only clicks inside this browser are visible. Connect Supabase in the "Supabase Live Cloud" tab to collect real clicks from Facebook, Instagram, and WhatsApp.'
                    : 'Click "Copy SQL" below, open Supabase → SQL Editor → Paste & Run once. Immediately after that, every new customer device clicking your links will show up here live.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  void handleCopy('sql', LINK_CLICKS_TABLE_SQL, 'Supabase tracking table SQL')
                }
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                {copiedKey === 'sql' ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === 'sql' ? 'SQL Copied!' : 'Copy SQL'}</span>
              </button>
              {storageMode === 'local' && events.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    clearLocalAnalyticsEvents();
                    void loadData();
                    onToast('Cleared local browser tracking records', 'info');
                  }}
                  className="p-2 rounded-xl border border-amber-300 bg-white text-amber-800 hover:bg-amber-100"
                  title="Clear local test events"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-2.5 text-xs font-semibold">
          Analytics load note: {errorMsg}
        </div>
      )}

      {/* 5 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wide">Unique Devices</span>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
            {metrics.uniqueDevices}
          </p>
          <p className="text-[11px] text-emerald-700 font-semibold mt-0.5 tabular-nums">
            {metrics.newDevices} brand-new devices
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wide">Total Clicks</span>
            <MousePointerClick className="w-4 h-4 text-slate-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
            {metrics.totalEvents}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Includes repeat visits</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wide">Product Views</span>
            <Smartphone className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
            {metrics.uniqueProductDevices}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {metrics.productViews} total opens
          </p>
        </div>

        <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 p-4">
          <div className="flex items-center justify-between text-amber-300">
            <span className="text-[11px] font-bold uppercase tracking-wide">Seller Clicks</span>
            <Store className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-extrabold text-white mt-1.5 tabular-nums">
            {metrics.uniqueSellerDevices}
          </p>
          <p className="text-[11px] text-slate-300 mt-0.5 tabular-nums">
            {metrics.sellerClicks} clicks on /sell & CTA
          </p>
        </div>

        <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-4 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-emerald-700">
            <span className="text-[11px] font-bold uppercase tracking-wide">Seller Signups</span>
            <UserCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-900 mt-1.5 tabular-nums">
            {metrics.uniqueSellerRegDevices}
          </p>
          <p className="text-[11px] text-emerald-700 mt-0.5 tabular-nums">
            {sellerCount} total sellers in hub
          </p>
        </div>
      </div>

      {/* Become a Seller Tracked Links & Recruitment Kit */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Link2 className="w-4 h-4 text-brand" />
              <span>Trackable Links — Share These to Know Exact Click Source</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Sharing the dedicated <code className="bg-slate-100 px-1 py-0.5 rounded font-semibold">/sell</code> link opens the Become a Seller registration popup automatically and tracks unique devices.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              void handleCopy('caption', sellerPromoCaption, 'Become a Seller post caption')
            }
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            {copiedKey === 'caption' ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>
              {copiedKey === 'caption' ? 'Caption Copied!' : 'Copy Seller Recruitment Caption'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
              Become a Seller Links (Best Priority)
            </p>
            {(
              [
                ['sell-fb', 'Facebook', sellerFbUrl],
                ['sell-ig', 'Instagram Bio', sellerIgUrl],
                ['sell-wa', 'WhatsApp Groups', sellerWaUrl],
              ] as Array<[string, string, string]>
            ).map(([k, label, url]) => (
              <div
                key={k}
                className="flex items-center justify-between gap-2 bg-white border border-amber-200/80 rounded-lg px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <span className="text-[11px] font-bold text-slate-900 block">{label}</span>
                  <span className="text-[11px] text-slate-500 truncate block font-mono">{url}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopy(k, url, `Seller ${label} link`)}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-bold shrink-0 inline-flex items-center gap-1"
                >
                  {copiedKey === k ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === k ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
              Storefront Links (All Products)
            </p>
            {(
              [
                ['store-fb', 'Facebook', storeFbUrl],
                ['store-ig', 'Instagram Bio', storeIgUrl],
                ['store-wa', 'WhatsApp Status', storeWaUrl],
              ] as Array<[string, string, string]>
            ).map(([k, label, url]) => (
              <div
                key={k}
                className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <span className="text-[11px] font-bold text-slate-900 block">{label}</span>
                  <span className="text-[11px] text-slate-500 truncate block font-mono">{url}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopy(k, url, `Store ${label} link`)}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold shrink-0 inline-flex items-center gap-1"
                >
                  {copiedKey === k ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === k ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Breakdown Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900">
            Unique Devices by Source
          </h3>
          {sourceBreakdown.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              No visits recorded in this date range yet. Share a tracked link above to test!
            </p>
          ) : (
            <div className="space-y-2.5">
              {sourceBreakdown.map((row) => {
                const widthPct = Math.max(6, Math.round((row.unique / maxSourceUnique) * 100));
                return (
                  <div key={row.source} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800">{row.label}</span>
                      <span className="text-slate-600 tabular-nums font-semibold">
                        {row.unique} unique · {row.total} total
                        {row.sellerHits > 0 ? ` · ${row.sellerHits} seller` : ''}
                      </span>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-brand rounded-full transition-all"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900">
            Last 7 Days Unique Visitors Trend
          </h3>
          <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4">
            {dailyTrend.map((d) => {
              const barPct = d.unique > 0 ? Math.max(12, Math.round((d.unique / maxDailyUnique) * 100)) : 4;
              return (
                <div key={d.key} className="flex flex-col items-center gap-1 h-full justify-end">
                  <span className="text-[11px] font-extrabold text-slate-800 tabular-nums">
                    {d.unique}
                  </span>
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      className={`w-full max-w-[34px] rounded-t-lg transition-all ${
                        d.unique > 0 ? 'bg-slate-900' : 'bg-slate-200'
                      }`}
                      style={{ height: `${barPct}%` }}
                      title={`${d.label}: ${d.unique} unique, ${d.total} total clicks`}
                    />
                  </div>
                  <span className="text-[10px] font-semibold text-slate-500 whitespace-nowrap">
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Top Clicked Links / Products */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">Top Clicked Links & Products</h3>
          <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
            {topTargets.length} items
          </span>
        </div>
        {topTargets.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">No clicks recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-4 py-2.5">Page / Product</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5 text-right">Unique Devices</th>
                  <th className="px-4 py-2.5 text-right">Total Clicks</th>
                  <th className="px-4 py-2.5 text-right">Last Visit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topTargets.map((item) => (
                  <tr key={`${item.kind}-${item.label}`} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-bold text-slate-900 max-w-[260px] truncate">
                      {item.label}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          item.kind === 'Seller'
                            ? 'bg-amber-100 text-amber-900'
                            : item.kind === 'Product'
                            ? 'bg-sky-50 text-sky-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.kind}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-extrabold text-slate-900 tabular-nums">
                      {item.unique}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-600 tabular-nums">
                      {item.total}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-500 whitespace-nowrap">
                      {formatDateTimeIN(item.lastAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Clicks Log */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">Recent Clicks Log</h3>
          <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
            Showing latest {Math.min(40, filteredEvents.length)}
          </span>
        </div>
        {filteredEvents.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">Waiting for first visitor click...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-4 py-2.5">Device</th>
                  <th className="px-4 py-2.5">Visitor</th>
                  <th className="px-4 py-2.5">Source</th>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Target</th>
                  <th className="px-4 py-2.5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEvents.slice(0, 40).map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                      #{SHORT_DEVICE(ev.device_id)} · {ev.device_type}
                    </td>
                    <td className="px-4 py-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          ev.is_new_device
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {ev.is_new_device ? 'NEW' : 'REPEAT'}
                      </span>
                    </td>
                    <td className="px-4 py-2 font-semibold text-slate-800 whitespace-nowrap">
                      {getSourceDisplayLabel(ev.source)}
                    </td>
                    <td className="px-4 py-2 text-slate-700 whitespace-nowrap">
                      {getEventDisplayLabel(ev.event_type)}
                    </td>
                    <td className="px-4 py-2 text-slate-500 max-w-[200px] truncate">
                      {ev.target_label || ev.path || '/'}
                    </td>
                    <td className="px-4 py-2 text-right text-slate-500 whitespace-nowrap">
                      {formatDateTimeIN(ev.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
