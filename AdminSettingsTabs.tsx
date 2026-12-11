import React, { useEffect, useRef, useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import {
  CouponCode,
  OrderRecord,
  Product,
  StoreSettings,
  VisitedCustomer,
} from '../../types/store';
import {
  DEFAULT_PRIVACY_POLICY,
  DEFAULT_TERMS_POLICY,
  INITIAL_SETTINGS,
  SUPABASE_SQL_SCHEMA,
} from '../../data/defaults';
import { downloadCsvFile, formatDateTimeIN } from '../../utils/vault';

/* =========================
 * 1. COUPONS TAB
 * ========================= */
interface AdminCouponsTabProps {
  coupons: CouponCode[];
  onAddCoupon: (coupon: CouponCode) => void;
  onToggleCoupon: (code: string) => void;
  onDeleteCoupon: (code: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminCouponsTab: React.FC<AdminCouponsTabProps> = ({
  coupons,
  onAddCoupon,
  onToggleCoupon,
  onDeleteCoupon,
  onToast,
}) => {
  const [code, setCode] = useState('');
  const [discount, setDiscount] = useState('');
  const [minOrder, setMinOrder] = useState('99');
  const [paymentScope, setPaymentScope] = useState<'ALL' | 'UPI'>('ALL');

  const handleAdd = () => {
    const cleanCode = code.trim().toUpperCase();
    const discVal = Number(discount);
    const minVal = Math.max(0, Number(minOrder) || 0);
    if (!cleanCode || !discVal || discVal <= 0) {
      onToast('Enter a valid coupon code and discount amount', 'error');
      return;
    }
    if (coupons.some((c) => c.code.toUpperCase() === cleanCode)) {
      onToast('Coupon code already exists', 'error');
      return;
    }
    onAddCoupon({
      code: cleanCode,
      discount: discVal,
      minOrder: minVal,
      active: true,
      paymentScope,
    });
    setCode('');
    setDiscount('');
    setMinOrder('99');
    setPaymentScope('ALL');
  };

  return (
    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-5">
      <div>
        <h2 className="text-lg font-extrabold text-slate-900">Manage Discount Coupon Codes</h2>
        <p className="text-xs text-slate-500">
          Create promo codes for all payments or exclusive Online UPI discounts (automatically blocked on COD)
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">Coupon Code *</label>
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="e.g. UPI20"
            className="w-full px-3.5 py-2.5 text-sm font-bold uppercase border border-slate-300 rounded-xl outline-none focus:border-brand"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">Flat Discount (₹) *</label>
          <input
            type="number"
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
            placeholder="20"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-brand"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">Min Order Value (₹)</label>
          <input
            type="number"
            value={minOrder}
            onChange={(e) => setMinOrder(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-brand"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">Valid On Payment</label>
          <select
            value={paymentScope}
            onChange={(e) => setPaymentScope(e.target.value as 'ALL' | 'UPI')}
            className="w-full px-3 py-2.5 text-sm font-semibold border border-slate-300 rounded-xl bg-white outline-none focus:border-brand"
          >
            <option value="ALL">All (UPI + COD)</option>
            <option value="UPI">Online UPI Only</option>
          </select>
        </div>
        <button
          type="button"
          onClick={handleAdd}
          className="py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold"
        >
          + Add Coupon
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {coupons.map((c) => {
          const isUpiOnly = c.paymentScope === 'UPI';
          return (
            <div
              key={c.code}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2"
            >
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="font-mono font-extrabold text-sm text-slate-900">{c.code}</p>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      isUpiOnly
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {isUpiOnly ? 'Online UPI Only' : 'UPI + COD'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                  ₹{c.discount} OFF on Min ₹{c.minOrder}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onToggleCoupon(c.code)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                    c.active
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {c.active ? 'Active' : 'Paused'}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteCoupon(c.code)}
                  aria-label={`Delete coupon ${c.code}`}
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* =========================
 * 2. A-TO-Z STORE EDITOR TAB
 * ========================= */
interface AdminStoreEditorTabProps {
  settings: StoreSettings;
  onSaveSettings: (next: StoreSettings) => void;
}

export const AdminStoreEditorTab: React.FC<AdminStoreEditorTabProps> = ({
  settings,
  onSaveSettings,
}) => {
  const [draft, setDraft] = useState<StoreSettings>(settings);
  const [isDirty, setIsDirty] = useState(false);
  const lastSettingsJsonRef = useRef<string>(JSON.stringify(settings));

  useEffect(() => {
    const nextJson = JSON.stringify(settings);
    if (nextJson === lastSettingsJsonRef.current) return;
    lastSettingsJsonRef.current = nextJson;
    if (!isDirty) {
      setDraft(settings);
    }
  }, [settings, isDirty]);

  const setField = <K extends keyof StoreSettings>(key: K, val: StoreSettings[K]) => {
    setIsDirty(true);
    setDraft((prev) => ({ ...prev, [key]: val }));
  };

  const handleSaveSettings = () => {
    lastSettingsJsonRef.current = JSON.stringify(draft);
    setIsDirty(false);
    onSaveSettings(draft);
  };

  return (
    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            A-to-Z Full Storefront &amp; Content Editor
          </h2>
          <p className="text-xs text-slate-500">
            Edit store name, logo, colors, banner, UPI QR, COD limit, policies, budget zones, and footer fields live.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isDirty && (
            <button
              type="button"
              onClick={() => {
                setDraft(settings);
                setIsDirty(false);
              }}
              className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
            >
              Discard Edits
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveSettings}
            className="px-5 py-2.5 rounded-xl bg-brand text-white text-xs sm:text-sm font-bold shadow-sm"
          >
            {isDirty ? 'Save All Store Settings *' : 'Save All Store Settings'}
          </button>
        </div>
      </div>

      {/* Branding, Theme & Header */}
      <div className="space-y-3">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand">
          1. Store Brand Identity, Logo &amp; Announcement Bar
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Store Brand Name</label>
            <input
              type="text"
              value={draft.storeName}
              onChange={(e) => setField('storeName', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Brand Tagline</label>
            <input
              type="text"
              value={draft.storeTagline}
              onChange={(e) => setField('storeTagline', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Logo Image URL (Optional)</label>
            <input
              type="text"
              value={draft.logoUrl}
              onChange={(e) => setField('logoUrl', e.target.value)}
              placeholder="Leave blank for styled icon"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Primary Theme Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={draft.brandColor}
                onChange={(e) => setField('brandColor', e.target.value)}
                className="h-9 w-14 rounded-lg border border-slate-300 cursor-pointer"
              />
              <span className="font-mono font-bold text-slate-700">{draft.brandColor}</span>
            </div>
          </div>
        </div>
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">
            Top Announcement Ticker Text
          </label>
          <input
            type="text"
            value={draft.announcement}
            onChange={(e) => setField('announcement', e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
          />
        </div>
      </div>

      {/* Hero Banner */}
      <div className="space-y-3 border-t border-slate-100 pt-4">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand">
          2. Hero Banner Text &amp; Feature Cards
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Hero Badge</label>
            <input
              type="text"
              value={draft.heroBadge}
              onChange={(e) => setField('heroBadge', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Hero Headline</label>
            <input
              type="text"
              value={draft.heroTitle}
              onChange={(e) => setField('heroTitle', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Hero CTA Button</label>
            <input
              type="text"
              value={draft.heroCta}
              onChange={(e) => setField('heroCta', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Hero Subtitle</label>
            <input
              type="text"
              value={draft.heroSubtitle}
              onChange={(e) => setField('heroSubtitle', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">
              Hero Side Image URL (Optional)
            </label>
            <input
              type="text"
              value={draft.heroImg}
              onChange={(e) => setField('heroImg', e.target.value)}
              placeholder="Optional banner photo URL"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-1">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Trust Badge 1 (Delivery)</label>
            <input
              type="text"
              value={draft.trust2}
              onChange={(e) => setField('trust2', e.target.value)}
              placeholder="Pan-India Fast Delivery"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Trust Badge 2 (COD)</label>
            <input
              type="text"
              value={draft.trust3}
              onChange={(e) => setField('trust3', e.target.value)}
              placeholder="COD Above ₹299"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Trust Badge 3 (Lowest Price)</label>
            <input
              type="text"
              value={draft.trust4 ?? 'Lowest Price'}
              onChange={(e) => setField('trust4', e.target.value)}
              placeholder="Lowest Price"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Trust Badge 4 (Easy Return)</label>
            <input
              type="text"
              value={draft.trust5 ?? '7 Days Easy Return'}
              onChange={(e) => setField('trust5', e.target.value)}
              placeholder="7 Days Easy Return"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
        </div>
      </div>

      {/* Payment, Shipping & Password */}
      <div className="space-y-3 border-t border-slate-100 pt-4">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand">
          3. UPI QR Settings, COD Minimum, Shipping &amp; Admin Password
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Merchant UPI ID (QR)</label>
            <input
              type="text"
              value={draft.upiId}
              onChange={(e) => setField('upiId', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Merchant Display Name</label>
            <input
              type="text"
              value={draft.upiName}
              onChange={(e) => setField('upiName', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">COD Minimum Cart (₹)</label>
            <input
              type="number"
              min={0}
              value={draft.codMinAmount}
              onChange={(e) => {
                const n = Number(e.target.value);
                setField('codMinAmount', Number.isFinite(n) ? Math.max(0, n) : 0);
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl tabular-nums"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Standard Shipping Charge (₹)</label>
            <input
              type="number"
              min={0}
              value={draft.shippingCharge}
              onChange={(e) => {
                const n = Number(e.target.value);
                setField('shippingCharge', Number.isFinite(n) ? Math.max(0, n) : 0);
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl tabular-nums"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Free Delivery Above (₹)</label>
            <input
              type="number"
              min={0}
              value={draft.freeDeliveryAbove}
              onChange={(e) => {
                const n = Number(e.target.value);
                setField('freeDeliveryAbove', Number.isFinite(n) ? Math.max(0, n) : 0);
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl tabular-nums"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Admin Panel Password</label>
            <input
              type="text"
              value={draft.adminPassword}
              onChange={(e) => setField('adminPassword', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
            />
          </div>
        </div>
      </div>

      {/* Budget Price Zones */}
      <div className="space-y-3 border-t border-slate-100 pt-4">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand">
          4. Budget Price Zones (Dynamic Filter Buttons)
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs tabular-nums">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Tier 1 Max (₹)</label>
            <input
              type="number"
              value={draft.priceZoneUnder1}
              onChange={(e) => setField('priceZoneUnder1', Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Tier 2 Max (₹)</label>
            <input
              type="number"
              value={draft.priceZoneUnder2}
              onChange={(e) => setField('priceZoneUnder2', Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Tier 3 Max (₹)</label>
            <input
              type="number"
              value={draft.priceZoneUnder3}
              onChange={(e) => setField('priceZoneUnder3', Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Tier 4 Max (₹)</label>
            <input
              type="number"
              value={draft.priceZoneUnder4}
              onChange={(e) => setField('priceZoneUnder4', Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Wholesale Min (₹)</label>
            <input
              type="number"
              value={draft.priceZoneWholesaleMin}
              onChange={(e) =>
                setField('priceZoneWholesaleMin', Math.max(1, Number(e.target.value) || 1))
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
            />
          </div>
        </div>
        <div className="pt-1 text-xs">
          <label className="font-bold text-slate-700 block mb-1">
            Main Catalog Section Heading (Default: All Wholesale &amp; ₹9 Deals)
          </label>
          <input
            type="text"
            value={draft.catalogHeading ?? 'All Wholesale & ₹9 Deals'}
            onChange={(e) => setField('catalogHeading', e.target.value)}
            placeholder="All Wholesale & ₹9 Deals"
            className="w-full md:max-w-md px-3 py-2 border border-slate-300 rounded-xl font-semibold"
          />
        </div>
      </div>

      {/* Policies & Footer */}
      <div className="space-y-3 border-t border-slate-100 pt-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand">
            5. Store Policies, Legal Terms, Warehouse Contact &amp; Footer Information
          </h3>
          <button
            type="button"
            onClick={() => {
              setField('returnPolicy', INITIAL_SETTINGS.returnPolicy);
              setField('shippingPolicy', INITIAL_SETTINGS.shippingPolicy);
              setField('privacyPolicy', DEFAULT_PRIVACY_POLICY);
              setField('termsPolicy', DEFAULT_TERMS_POLICY);
            }}
            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] transition"
          >
            Restore Standard Indian E-Commerce Policies
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="font-bold text-slate-700 block mb-1">
              Global Return &amp; Replacement Policy
            </label>
            <textarea
              rows={3}
              value={draft.returnPolicy}
              onChange={(e) => setField('returnPolicy', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Global Shipping Policy</label>
            <textarea
              rows={3}
              value={draft.shippingPolicy}
              onChange={(e) => setField('shippingPolicy', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="font-bold text-slate-700 block mb-1">
              Privacy Policy (Shown on Storefront &amp; #privacy-policy)
            </label>
            <textarea
              rows={7}
              value={draft.privacyPolicy ?? DEFAULT_PRIVACY_POLICY}
              onChange={(e) => setField('privacyPolicy', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl leading-relaxed"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">
              Terms &amp; Conditions (Shown on Storefront &amp; #terms)
            </label>
            <textarea
              rows={7}
              value={draft.termsPolicy ?? DEFAULT_TERMS_POLICY}
              onChange={(e) => setField('termsPolicy', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl leading-relaxed"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Support Call Phone</label>
            <input
              type="text"
              value={draft.phone}
              onChange={(e) => setField('phone', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">
              WhatsApp Number (Optional)
            </label>
            <input
              type="text"
              value={draft.whatsappNumber || ''}
              onChange={(e) => setField('whatsappNumber', e.target.value)}
              placeholder="Uses Support Phone if blank"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Support Email</label>
            <input
              type="text"
              value={draft.email}
              onChange={(e) => setField('email', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">
              Footer Copyright (4-Click Admin Trigger)
            </label>
            <input
              type="text"
              value={draft.copyright}
              onChange={(e) => setField('copyright', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Warehouse Address</label>
            <input
              type="text"
              value={draft.address}
              onChange={(e) => setField('address', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Footer About Text</label>
            <input
              type="text"
              value={draft.footerAbout}
              onChange={(e) => setField('footerAbout', e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">
              Footer Popular Categories (Optional CSV)
            </label>
            <input
              type="text"
              value={draft.footerCategories}
              onChange={(e) => setField('footerCategories', e.target.value)}
              placeholder="Auto-syncs if empty"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl"
            />
          </div>
        </div>
      </div>

      {/* Facebook & Instagram Ads Tracking (Meta Pixel) */}
      <div className="space-y-3 border-t border-slate-100 pt-4 text-xs">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand">
          6. Facebook &amp; Instagram Ads Tracking (Meta Pixel)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
          <div>
            <label className="font-bold text-slate-700 block mb-1">
              Meta Pixel ID (Optional)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={draft.metaPixelId || ''}
              onChange={(e) => setField('metaPixelId', e.target.value.replace(/\D/g, ''))}
              placeholder="e.g. 1234567890123456"
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
            />
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-600 leading-relaxed">
            Paste your Meta Pixel ID from <span className="font-semibold">Facebook Events Manager</span> and save. The storefront automatically sends{' '}
            <span className="font-semibold text-slate-800">PageView</span>,{' '}
            <span className="font-semibold text-slate-800">ViewContent</span>,{' '}
            <span className="font-semibold text-slate-800">AddToCart</span>,{' '}
            <span className="font-semibold text-slate-800">InitiateCheckout</span>, and{' '}
            <span className="font-semibold text-slate-800">Purchase</span> events to optimize your Instagram &amp; Facebook Sales Ads.
          </div>
        </div>
      </div>

      <div className="pt-2">
        <button
          type="button"
          onClick={handleSaveSettings}
          className="px-6 py-2.5 rounded-xl bg-brand text-white text-xs sm:text-sm font-bold"
        >
          {isDirty ? 'Save All Store Settings *' : 'Save All Store Settings'}
        </button>
      </div>
    </div>
  );
};

/* =========================
 * 3. CUSTOMERS & FEEDBACK TAB
 * ========================= */
interface AdminCustomersTabProps {
  visitedCustomers: VisitedCustomer[];
  orders: OrderRecord[];
  products: Product[];
  onDeleteCustomer: (customerKey: string) => void;
  onJumpToReviews: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminCustomersTab: React.FC<AdminCustomersTabProps> = ({
  visitedCustomers,
  orders,
  products,
  onDeleteCustomer,
  onJumpToReviews,
  onToast,
}) => {
  // Merge visited customers + ordered customers cleanly
  const customerMap = new Map<
    string,
    {
      key: string;
      name: string;
      phone: string;
      visitCount: number;
      lastSeen: string;
      device: string;
      orderCount: number;
      totalSpent: number;
    }
  >();

  visitedCustomers.forEach((v) => {
    const key = v.phone || v.visitorId || v.name;
    if (!key) return;
    customerMap.set(key, {
      key,
      name: v.name || 'Visitor',
      phone: v.phone || '',
      visitCount: v.visitCount || 1,
      lastSeen: v.visitedAt || v.firstVisitAt,
      device: v.device || 'Web',
      orderCount: 0,
      totalSpent: 0,
    });
  });

  orders.forEach((o) => {
    const key = o.customer_phone || o.customer_name;
    if (!key) return;
    const existing = customerMap.get(key) || {
      key,
      name: o.customer_name,
      phone: o.customer_phone,
      visitCount: 1,
      lastSeen: o.created_at,
      device: 'Order',
      orderCount: 0,
      totalSpent: 0,
    };
    existing.orderCount += 1;
    if (o.status !== 'Cancelled') {
      existing.totalSpent += Number(o.total || 0);
    }
    customerMap.set(key, existing);
  });

  const customerList = Array.from(customerMap.values());
  const allReviews = products.flatMap((p) =>
    (p.reviews || []).map((r, idx) => ({
      productId: p.id,
      productTitle: p.title,
      reviewIndex: idx,
      ...r,
    }))
  );

  const handleDownloadCsv = () => {
    if (!customerList.length) {
      onToast('No customer data to export', 'error');
      return;
    }
    const headers = [
      'Name',
      'Mobile',
      'Total Orders',
      'Total Spent (INR)',
      'Visit Count',
      'Offer Eligible',
      'Last Activity',
      'Device',
    ];
    const rows = customerList.map((c) => [
      c.name,
      c.phone || 'N/A',
      c.orderCount,
      c.totalSpent,
      c.visitCount,
      c.orderCount === 0 ? 'Yes (New Visitor)' : 'Repeat Buyer',
      formatDateTimeIN(c.lastSeen),
      c.device,
    ]);
    downloadCsvFile(`ZIVOKAM_Customers_${new Date().toISOString().slice(0, 10)}.csv`, [
      headers,
      ...rows,
    ]);
    onToast(`Downloaded ${customerList.length} customer records`, 'success');
  };

  return (
    <div className="space-y-5">
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Visited &amp; Registered Customers ({customerList.length})
            </h2>
            <p className="text-xs text-slate-500">
              Track customer visits, repeat orders, and new-visitor offer eligibility
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            <span>Download Customers CSV</span>
          </button>
        </div>

        {customerList.length === 0 ? (
          <p className="text-xs text-slate-500">No customers logged in or visited yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {customerList.map((c) => (
              <div
                key={c.key}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 truncate">
                    {c.name}{' '}
                    {c.phone && <span className="text-slate-500 font-medium">(+91 {c.phone})</span>}
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                    Orders: <strong>{c.orderCount}</strong> · Spent:{' '}
                    <strong>₹{c.totalSpent}</strong> · Visits: <strong>{c.visitCount}</strong>
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {c.orderCount === 0 ? 'New Customer Offer Eligible' : 'Ordered Customer'} ·{' '}
                    {formatDateTimeIN(c.lastSeen)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteCustomer(c.key)}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] shrink-0"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Link to Dedicated Product Reviews Tab */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-slate-900">
            Customer Product Photo Reviews ({allReviews.length})
          </h3>
          <p className="text-xs text-slate-500">
            Manage delivered-order photo reviews and customer ratings in the dedicated Product Reviews tab.
          </p>
        </div>
        <button
          type="button"
          onClick={onJumpToReviews}
          className="px-4 py-2 rounded-xl bg-brand text-white text-xs font-bold"
        >
          Open Product Reviews ({allReviews.length})
        </button>
      </div>
    </div>
  );
};

/* =========================
 * 4. SUPABASE LIVE CLOUD TAB
 * ========================= */
interface AdminSupabaseTabProps {
  supabaseUrl: string;
  supabaseKey: string;
  cloudConnected: boolean;
  cloudError: string;
  onConnect: (url: string, key: string) => Promise<void>;
  onPushToCloud: () => Promise<void>;
  onPullFromCloud: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminSupabaseTab: React.FC<AdminSupabaseTabProps> = ({
  supabaseUrl,
  supabaseKey,
  cloudConnected,
  cloudError,
  onConnect,
  onPushToCloud,
  onPullFromCloud,
  onToast,
}) => {
  const [url, setUrl] = useState(supabaseUrl);
  const [key, setKey] = useState(supabaseKey);
  const [credsDirty, setCredsDirty] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!credsDirty) setUrl(supabaseUrl);
  }, [supabaseUrl, credsDirty]);

  useEffect(() => {
    if (!credsDirty) setKey(supabaseKey);
  }, [supabaseKey, credsDirty]);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SQL_SCHEMA);
      onToast('Supabase SQL Schema copied to clipboard', 'success');
    } catch {
      onToast('Copy failed — please select and copy manually', 'error');
    }
  };

  return (
    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Supabase Real-Time Cloud Database Sync
          </h2>
          <p className="text-xs text-slate-500">
            Connect Supabase for live sync across mobile and desktop devices
          </p>
        </div>
        <span
          className={`px-3 py-1 rounded-lg text-xs font-bold ${
            cloudConnected ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {cloudConnected ? 'Connected' : 'Local Mode'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div>
          <label className="font-bold text-slate-700 block mb-1">Supabase Project URL</label>
          <input
            type="url"
            value={url}
            onChange={(e) => {
              setCredsDirty(true);
              setUrl(e.target.value);
            }}
            placeholder="https://xyzcompany.supabase.co"
            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl font-mono outline-none focus:border-brand"
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="font-bold text-slate-700">Supabase Anon Public Key</label>
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              className="text-[11px] font-bold text-brand hover:underline"
            >
              {showKey ? 'Hide Key' : 'Show Key'}
            </button>
          </div>
          <input
            type={showKey ? 'text' : 'password'}
            value={key}
            onChange={(e) => {
              setCredsDirty(true);
              setKey(e.target.value);
            }}
            placeholder="eyJhbGciOiJIUzI1NiIsInR5..."
            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl font-mono outline-none focus:border-brand"
          />
        </div>
      </div>

      {cloudError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1">
          <p className="font-bold">Connection Diagnostic Details:</p>
          <p className="font-mono break-all">{cloudError}</p>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setCredsDirty(false);
            await onConnect(url.trim().replace(/\/+$/, ''), key.trim());
            setBusy(false);
          }}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
        >
          {busy ? 'Connecting...' : 'Test & Connect Live Database'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onPushToCloud();
            setBusy(false);
          }}
          className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-60"
        >
          Push Local Store to Cloud
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onPullFromCloud();
            setBusy(false);
          }}
          className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold disabled:opacity-60"
        >
          Pull Cloud Data Now
        </button>
      </div>

      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
        <p className="font-bold">Important for Netlify, Facebook &amp; Instagram Live Traffic:</p>
        <p className="leading-relaxed">
          To ensure every customer opening your link on Facebook/Instagram sees your new products
          and sends orders directly to your Supabase database, add{' '}
          <code className="font-mono font-bold bg-white px-1.5 py-0.5 rounded">VITE_SUPABASE_URL</code>{' '}
          and{' '}
          <code className="font-mono font-bold bg-white px-1.5 py-0.5 rounded">VITE_SUPABASE_ANON_KEY</code>{' '}
          inside <strong>Netlify → Site configuration → Environment variables</strong> before deploying.
        </p>
      </div>

      <div className="p-4 rounded-xl bg-slate-900 text-slate-100 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-amber-400">
            One-Time Supabase SQL Schema Setup (Run in Supabase SQL Editor)
          </span>
          <button
            type="button"
            onClick={handleCopySql}
            className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold"
          >
            Copy SQL
          </button>
        </div>
        <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto leading-relaxed">
          {SUPABASE_SQL_SCHEMA}
        </pre>
      </div>
    </div>
  );
};
