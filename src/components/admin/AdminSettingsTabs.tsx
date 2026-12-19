import React, { useEffect, useRef, useState } from 'react';
import { Copy, Download, Gift, ImagePlus, MessageCircle, Pencil, Trash2, X } from 'lucide-react';
import {
  CouponCode,
  OrderRecord,
  Product,
  ReferralRecord,
  StoreSettings,
  VisitedCustomer,
} from '../../types/store';
import {
  DEFAULT_PRIVACY_POLICY,
  DEFAULT_TERMS_POLICY,
  INITIAL_SETTINGS,
  STORAGE_BUCKET_SQL,
  SUPABASE_FULL_WITH_STORAGE_SQL,
} from '../../data/defaults';
import { RichHighlightText } from '../../utils/richText';
import {
  compressProductPhotoToDataUrl,
  copyTextToClipboard,
  downloadCsvFile,
  formatDateTimeIN,
  normalizePhone10,
} from '../../utils/vault';

/* =========================
 * 1. COUPONS TAB
 * ========================= */
interface AdminCouponsTabProps {
  coupons: CouponCode[];
  onAddCoupon: (coupon: CouponCode) => void;
  onUpdateCoupon?: (coupon: CouponCode) => void;
  onToggleCoupon: (code: string) => void;
  onDeleteCoupon: (code: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminCouponsTab: React.FC<AdminCouponsTabProps> = ({
  coupons,
  onAddCoupon,
  onUpdateCoupon,
  onToggleCoupon,
  onDeleteCoupon,
  onToast,
}) => {
  const [code, setCode] = useState('');
  const [discount, setDiscount] = useState('');
  const [minOrder, setMinOrder] = useState('99');
  const [paymentScope, setPaymentScope] = useState<'ALL' | 'UPI'>('ALL');
  const [oncePerCustomer, setOncePerCustomer] = useState(true);
  const [firstOrderOnly, setFirstOrderOnly] = useState(false);
  const [compatibleCodes, setCompatibleCodes] = useState<string[]>([]);

  // Inline Edit state for any existing coupon card
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editDiscount, setEditDiscount] = useState('');
  const [editMinOrder, setEditMinOrder] = useState('');
  const [editScope, setEditScope] = useState<'ALL' | 'UPI'>('ALL');
  const [editOnce, setEditOnce] = useState(false);
  const [editFirstOrder, setEditFirstOrder] = useState(false);
  const [editCompat, setEditCompat] = useState<string[]>([]);

  const hasWelcome20 = coupons.some((c) => c.code.trim().toUpperCase() === 'WELCOME20');
  const hasZivo50 = coupons.some((c) => c.code.trim().toUpperCase() === 'ZIVO50');

  const toggleCreateCompat = (targetCode: string) => {
    const upper = targetCode.trim().toUpperCase();
    setCompatibleCodes((prev) =>
      prev.includes(upper) ? prev.filter((x) => x !== upper) : [...prev, upper]
    );
  };

  const toggleEditCompat = (targetCode: string) => {
    const upper = targetCode.trim().toUpperCase();
    setEditCompat((prev) =>
      prev.includes(upper) ? prev.filter((x) => x !== upper) : [...prev, upper]
    );
  };

  const startEditCoupon = (c: CouponCode) => {
    setEditingCode(c.code);
    setEditDiscount(String(c.discount ?? ''));
    setEditMinOrder(String(c.minOrder ?? 0));
    setEditScope(c.paymentScope === 'UPI' ? 'UPI' : 'ALL');
    setEditOnce(Boolean(c.oncePerCustomer));
    setEditFirstOrder(Boolean(c.firstOrderOnly));
    setEditCompat(
      Array.isArray(c.compatibleCodes)
        ? c.compatibleCodes.map((x) => x.trim().toUpperCase()).filter(Boolean)
        : []
    );
  };

  const saveEditCoupon = (original: CouponCode) => {
    const discVal = Number(editDiscount);
    const minVal = Math.max(0, Number(editMinOrder) || 0);
    if (!discVal || discVal <= 0) {
      onToast('Enter a valid flat discount amount (₹)', 'error');
      return;
    }
    const cleanCompat = Array.from(
      new Set(
        editCompat
          .map((x) => x.trim().toUpperCase())
          .filter((x) => x && x !== original.code.trim().toUpperCase())
      )
    );
    onUpdateCoupon?.({
      ...original,
      discount: discVal,
      minOrder: minVal,
      paymentScope: editScope,
      oncePerCustomer: editOnce || editFirstOrder,
      firstOrderOnly: editFirstOrder,
      compatibleCodes: cleanCompat,
      stackable: cleanCompat.length > 0,
    });
    setEditingCode(null);
  };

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
    const cleanCompat = Array.from(
      new Set(
        compatibleCodes
          .map((x) => x.trim().toUpperCase())
          .filter((x) => x && x !== cleanCode)
      )
    );
    onAddCoupon({
      code: cleanCode,
      discount: discVal,
      minOrder: minVal,
      active: true,
      paymentScope,
      oncePerCustomer: oncePerCustomer || firstOrderOnly,
      firstOrderOnly,
      compatibleCodes: cleanCompat,
      stackable: cleanCompat.length > 0,
      usedByPhones: [],
    });
    setCode('');
    setDiscount('');
    setMinOrder('99');
    setPaymentScope('ALL');
    setOncePerCustomer(true);
    setFirstOrderOnly(false);
    setCompatibleCodes([]);
  };

  return (
    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Manage Discount Coupon Codes</h2>
          <p className="text-xs text-slate-500">
            Lock coupons to 1 use per mobile number or First Order Only so the same customer cannot reuse them on multiple orders
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!hasWelcome20 && (
            <button
              type="button"
              onClick={() =>
                onAddCoupon({
                  code: 'WELCOME20',
                  discount: 20,
                  minOrder: 199,
                  active: true,
                  paymentScope: 'ALL',
                  oncePerCustomer: true,
                  firstOrderOnly: true,
                  compatibleCodes: hasZivo50 ? ['ZIVO50'] : [],
                  stackable: hasZivo50,
                  usedByPhones: [],
                })
              }
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <span>+ Quick Add WELCOME20 (₹20 · 1st Order)</span>
            </button>
          )}
          {!hasZivo50 && (
            <button
              type="button"
              onClick={() =>
                onAddCoupon({
                  code: 'ZIVO50',
                  discount: 50,
                  minOrder: 499,
                  active: true,
                  paymentScope: 'ALL',
                  oncePerCustomer: false,
                  firstOrderOnly: false,
                  compatibleCodes: hasWelcome20 ? ['WELCOME20'] : [],
                  stackable: hasWelcome20,
                  usedByPhones: [],
                })
              }
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <span>+ Quick Add ZIVO50 (₹50 · Min ₹499)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (!coupons.length) {
                onToast('No coupons to export', 'error');
                return;
              }
              const headers = [
                'Coupon Code',
                'Discount (INR)',
                'Min Order (INR)',
                'Payment Scope',
                '1x Per Customer',
                'First Order Only',
                'Used By Count',
                'Status',
              ];
              const rows = coupons.map((c) => [
                c.code,
                c.discount,
                c.minOrder,
                c.paymentScope === 'UPI' ? 'Online UPI Only' : 'All (UPI + COD)',
                c.oncePerCustomer ? 'Yes (Locked 1x)' : 'No (Multiple)',
                c.firstOrderOnly ? 'Yes (1st Order Only)' : 'No',
                (c.usedByPhones || []).length,
                c.active ? 'Active' : 'Paused',
              ]);
              downloadCsvFile(
                `ZIVOKAM_Coupons_${new Date().toISOString().slice(0, 10)}.csv`,
                [headers, ...rows]
              );
              onToast(`Downloaded ${coupons.length} coupons CSV`, 'success');
            }}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            <span>Download CSV</span>
          </button>
        </div>
      </div>

      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Coupon Code *</label>
            <input
              type="text"
              value={code}
              onChange={(e) => {
                const next = e.target.value.toUpperCase();
                setCode(next);
                if (next.startsWith('WELCOME') || next.startsWith('FIRST')) {
                  setOncePerCustomer(true);
                  setFirstOrderOnly(true);
                }
              }}
              placeholder="e.g. WELCOME20"
              className="w-full px-3.5 py-2.5 text-sm font-bold uppercase border border-slate-300 bg-white rounded-xl outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Flat Discount (₹) *</label>
            <input
              type="number"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              placeholder="20"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 bg-white rounded-xl outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Min Order Value (₹)</label>
            <input
              type="number"
              value={minOrder}
              onChange={(e) => setMinOrder(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 bg-white rounded-xl outline-none focus:border-brand"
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

        <div className="flex flex-wrap items-center gap-4 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={oncePerCustomer || firstOrderOnly}
              onChange={(e) => setOncePerCustomer(e.target.checked)}
              className="w-4 h-4 accent-brand rounded"
            />
            <span>Lock 1x Per Mobile Number (Customer can redeem only once)</span>
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-indigo-800 cursor-pointer">
            <input
              type="checkbox"
              checked={firstOrderOnly}
              onChange={(e) => {
                setFirstOrderOnly(e.target.checked);
                if (e.target.checked) setOncePerCustomer(true);
              }}
              className="w-4 h-4 accent-indigo-600 rounded"
            />
            <span>First Order Only (Blocks customers who already ordered before)</span>
          </label>
        </div>

        {coupons.length > 0 && (
          <div className="pt-2 border-t border-slate-200 space-y-1.5">
            <p className="text-xs font-bold text-emerald-800">
              Combine With Specific Coupons (Select which codes can work together with this new coupon):
            </p>
            <div className="flex flex-wrap gap-2">
              {coupons
                .filter((c) => c.code.trim().toUpperCase() !== code.trim().toUpperCase())
                .map((other) => {
                  const upper = other.code.trim().toUpperCase();
                  const checked = compatibleCodes.includes(upper);
                  return (
                    <label
                      key={upper}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer transition ${
                        checked
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCreateCompat(upper)}
                        className="w-3.5 h-3.5 accent-emerald-600 rounded"
                      />
                      <span className="font-mono">{upper}</span>
                      <span className="text-[10px] font-normal">(₹{other.discount} off)</span>
                    </label>
                  );
                })}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {coupons.map((c, idx) => {
          const isUpiOnly = c.paymentScope === 'UPI';
          const usedCount = (c.usedByPhones || []).length;
          const isEditing = editingCode === c.code;
          const compatList = Array.isArray(c.compatibleCodes)
            ? c.compatibleCodes.filter(Boolean)
            : [];
          const otherCoupons = coupons.filter(
            (x) => x.code.trim().toUpperCase() !== c.code.trim().toUpperCase()
          );

          return (
            <div
              key={`${c.code}-${idx}`}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between gap-3"
            >
              {isEditing ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono font-extrabold text-sm text-slate-900">
                      Editing: {c.code}
                    </p>
                    <button
                      type="button"
                      onClick={() => setEditingCode(null)}
                      aria-label="Cancel coupon edit"
                      className="p-1 rounded-lg text-slate-500 hover:bg-slate-200"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-0.5">
                        Discount (₹)
                      </label>
                      <input
                        type="number"
                        value={editDiscount}
                        onChange={(e) => setEditDiscount(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs font-bold bg-white border border-slate-300 rounded-lg outline-none focus:border-brand"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-0.5">
                        Min Order (₹)
                      </label>
                      <input
                        type="number"
                        value={editMinOrder}
                        onChange={(e) => setEditMinOrder(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs font-bold bg-white border border-slate-300 rounded-lg outline-none focus:border-brand"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-0.5">
                      Valid On Payment
                    </label>
                    <select
                      value={editScope}
                      onChange={(e) => setEditScope(e.target.value as 'ALL' | 'UPI')}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg outline-none focus:border-brand"
                    >
                      <option value="ALL">All (UPI + COD)</option>
                      <option value="UPI">Online UPI Only</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap gap-3 text-[11px] font-bold">
                    <label className="inline-flex items-center gap-1.5 text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editOnce || editFirstOrder}
                        onChange={(e) => setEditOnce(e.target.checked)}
                        className="w-3.5 h-3.5 accent-brand rounded"
                      />
                      <span>1x / Number</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-indigo-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editFirstOrder}
                        onChange={(e) => {
                          setEditFirstOrder(e.target.checked);
                          if (e.target.checked) setEditOnce(true);
                        }}
                        className="w-3.5 h-3.5 accent-indigo-600 rounded"
                      />
                      <span>1st Order Only</span>
                    </label>
                  </div>

                  {otherCoupons.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 space-y-1.5">
                      <p className="text-[11px] font-bold text-emerald-800">
                        Can Combine With:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {otherCoupons.map((other) => {
                          const upper = other.code.trim().toUpperCase();
                          const checked = editCompat.includes(upper);
                          return (
                            <label
                              key={upper}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold cursor-pointer ${
                                checked
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                  : 'bg-white border-slate-200 text-slate-600'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleEditCompat(upper)}
                                className="w-3 h-3 accent-emerald-600 rounded"
                              />
                              <span className="font-mono">{upper}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => saveEditCoupon(c)}
                      className="flex-1 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                    >
                      Save Changes
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCode(null)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-bold"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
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
                        {c.oncePerCustomer && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 text-rose-800">
                            1x / Number
                          </span>
                        )}
                        {c.firstOrderOnly && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-100 text-indigo-800">
                            1st Order Only
                          </span>
                        )}
                        {compatList.length > 0 && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            Combines: {compatList.join(', ')}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 tabular-nums mt-1">
                        ₹{c.discount} OFF on Min ₹{c.minOrder}
                        {usedCount > 0 && (
                          <span className="ml-2 text-slate-500 font-semibold">
                            · Used: {usedCount} {usedCount === 1 ? 'customer' : 'customers'}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {onUpdateCoupon && (
                        <button
                          type="button"
                          onClick={() => startEditCoupon(c)}
                          aria-label={`Edit coupon ${c.code}`}
                          title="Edit discount, min order & combine codes"
                          className="p-1.5 rounded-lg text-slate-700 hover:bg-slate-200"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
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

                  {onUpdateCoupon && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCoupon({
                            ...c,
                            oncePerCustomer: !c.oncePerCustomer,
                            firstOrderOnly: !c.oncePerCustomer ? c.firstOrderOnly : false,
                          })
                        }
                        className={`px-2 py-1 rounded-md text-[10px] font-bold border transition ${
                          c.oncePerCustomer
                            ? 'bg-rose-50 border-rose-200 text-rose-700'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {c.oncePerCustomer ? '🔒 1x Lock: ON' : '🔓 1x Lock: OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCoupon({
                            ...c,
                            firstOrderOnly: !c.firstOrderOnly,
                            oncePerCustomer: !c.firstOrderOnly ? true : c.oncePerCustomer,
                          })
                        }
                        className={`px-2 py-1 rounded-md text-[10px] font-bold border transition ${
                          c.firstOrderOnly
                            ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {c.firstOrderOnly ? '✨ 1st Order: ON' : 'All Orders'}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditCoupon(c)}
                        className="px-2 py-1 rounded-md text-[10px] font-bold border bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                      >
                        ✏️ Edit / Combine ({compatList.length})
                      </button>
                    </div>
                  )}
                </>
              )}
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
  cloudConnected?: boolean;
  onUploadMedia?: (
    file: File,
    folder?: string,
    maxDim?: number
  ) => Promise<{
    url: string;
    viaCloud: boolean;
    bucketSetupNeeded?: boolean;
    errorMsg?: string;
  }>;
  onSaveSettings: (next: StoreSettings) => void;
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminStoreEditorTab: React.FC<AdminStoreEditorTabProps> = ({
  settings,
  cloudConnected = false,
  onUploadMedia,
  onSaveSettings,
  onToast,
}) => {
  const [draft, setDraft] = useState<StoreSettings>(settings);
  const [isDirty, setIsDirty] = useState(false);
  const lastSettingsJsonRef = useRef<string>(JSON.stringify(settings));
  const announcementRef = useRef<HTMLInputElement | null>(null);
  const promoBannerRef = useRef<HTMLInputElement | null>(null);
  const [highlightPickerColor, setHighlightPickerColor] = useState('#fde047');
  const [uploadingBanner, setUploadingBanner] = useState(false);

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

  const applyFormatToField = (
    field: 'announcement' | 'promoBannerText',
    ref: React.RefObject<HTMLInputElement | null>,
    mode: 'bold' | 'color',
    hexColor?: string
  ) => {
    const current = String(draft[field] || '');
    const el = ref.current;
    const start = el && typeof el.selectionStart === 'number' ? el.selectionStart : current.length;
    const end = el && typeof el.selectionEnd === 'number' ? el.selectionEnd : current.length;
    const hasSelection = end > start;
    const selected = hasSelection ? current.slice(start, end) : 'ZIVOKAM10';
    const wrapped =
      mode === 'bold'
        ? `**${selected}**`
        : `[c=${hexColor || highlightPickerColor}]**${selected}**[/c]`;
    const nextValue = hasSelection
      ? current.slice(0, start) + wrapped + current.slice(end)
      : current
      ? `${current} ${wrapped}`
      : wrapped;
    setField(field, nextValue);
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
        {/* Top Announcement Ticker + Bold/Color Formatter */}
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="font-bold text-slate-800">
              Top Announcement Ticker Text (Select text &amp; click Bold / Color to highlight Promo Codes)
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyFormatToField('announcement', announcementRef, 'bold')}
                className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-extrabold text-[11px]"
                title="Make selected text Bold"
              >
                B Bold
              </button>
              {[
                { label: 'Yellow', hex: '#fde047' },
                { label: 'Green', hex: '#4ade80' },
                { label: 'Orange', hex: '#fb923c' },
                { label: 'Pink', hex: '#fb7185' },
                { label: 'Cyan', hex: '#22d3ee' },
                { label: 'White', hex: '#ffffff' },
              ].map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  onClick={() =>
                    applyFormatToField('announcement', announcementRef, 'color', sw.hex)
                  }
                  title={`Bold + ${sw.label}`}
                  className="w-6 h-6 rounded-md border border-slate-300 shadow-xs shrink-0"
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
              <input
                type="color"
                value={highlightPickerColor}
                onChange={(e) => setHighlightPickerColor(e.target.value)}
                title="Custom Highlight Text Color"
                className="w-7 h-6 rounded border border-slate-300 cursor-pointer"
              />
              <button
                type="button"
                onClick={() =>
                  applyFormatToField('announcement', announcementRef, 'color', highlightPickerColor)
                }
                className="px-2 py-1 rounded-lg bg-white border border-slate-300 font-bold text-[11px] text-slate-700 hover:border-brand"
              >
                Apply Color
              </button>
            </div>
          </div>

          <input
            ref={announcementRef}
            type="text"
            value={draft.announcement}
            onChange={(e) => setField('announcement', e.target.value)}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl font-mono"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-600">Ticker Background:</span>
              <input
                type="color"
                value={draft.announcementBgColor || '#0f172a'}
                onChange={(e) => setField('announcementBgColor', e.target.value)}
                className="h-7 w-11 rounded border border-slate-300 cursor-pointer"
              />
              <span className="font-mono text-[11px] text-slate-600">
                {draft.announcementBgColor || '#0f172a'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-600">Ticker Base Text Color:</span>
              <input
                type="color"
                value={draft.announcementTextColor || '#fcd34d'}
                onChange={(e) => setField('announcementTextColor', e.target.value)}
                className="h-7 w-11 rounded border border-slate-300 cursor-pointer"
              />
              <span className="font-mono text-[11px] text-slate-600">
                {draft.announcementTextColor || '#fcd34d'}
              </span>
            </div>
          </div>

          <div
            className="px-3 py-2 rounded-xl text-xs font-semibold text-center border border-slate-700/30"
            style={{
              backgroundColor: draft.announcementBgColor || '#0f172a',
              color: draft.announcementTextColor || '#fcd34d',
            }}
          >
            <span className="text-[10px] uppercase tracking-wider opacity-70 mr-2">Live Preview:</span>
            <RichHighlightText text={draft.announcement} />
          </div>
        </div>

        {/* Highlighted Storefront Promo Offer Strip */}
        <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="font-bold text-amber-950">
              Promo / New Offer Highlight Strip (Shown prominently on Storefront)
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyFormatToField('promoBannerText', promoBannerRef, 'bold')}
                className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-extrabold text-[11px]"
              >
                B Bold
              </button>
              {['#fde047', '#4ade80', '#fb923c', '#fb7185', '#22d3ee', '#ffffff'].map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => applyFormatToField('promoBannerText', promoBannerRef, 'color', hex)}
                  title={`Highlight with ${hex}`}
                  className="w-6 h-6 rounded-md border border-slate-300 shadow-xs shrink-0"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
          <input
            ref={promoBannerRef}
            type="text"
            value={draft.promoBannerText ?? ''}
            onChange={(e) => setField('promoBannerText', e.target.value)}
            placeholder="Leave blank to hide, or write e.g. 🔥 NEW OFFER: Use [c=#fde047]**ZIVOKAM10**[/c]!"
            className="w-full px-3 py-2 text-xs bg-white border border-amber-300 rounded-xl font-mono"
          />
          {draft.promoBannerText?.trim() && (
            <div className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold text-center">
              <RichHighlightText text={draft.promoBannerText} />
            </div>
          )}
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
              Hero Right-Side Image (Optional Photo or URL)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={draft.heroImg}
                onChange={(e) => setField('heroImg', e.target.value)}
                placeholder="Paste URL or upload side banner"
                className="flex-1 min-w-0 px-3 py-2 border border-slate-300 rounded-xl"
              />
              <label className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer inline-flex items-center gap-1 shrink-0">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Upload</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setUploadingBanner(true);
                    if (onUploadMedia) {
                      const res = await onUploadMedia(file, 'banners', 1000);
                      setUploadingBanner(false);
                      if (res.url) setField('heroImg', res.url);
                      if (res.bucketSetupNeeded) {
                        onToast?.(
                          'Run Storage Bucket SQL once in Supabase Live Cloud tab for auto-link!',
                          'info'
                        );
                      } else if (res.viaCloud) {
                        onToast?.('Side image uploaded → Supabase Link ready!', 'success');
                      }
                    } else {
                      const dataUrl = await compressProductPhotoToDataUrl(file, 1000);
                      setUploadingBanner(false);
                      if (dataUrl) setField('heroImg', dataUrl);
                    }
                  }}
                />
              </label>
              {draft.heroImg?.trim() && (
                <button
                  type="button"
                  onClick={() => setField('heroImg', '')}
                  title="Remove Side Image"
                  className="p-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Full Hero Background Image & Theme Selector */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-extrabold text-slate-900">
                Hero Full Background Image / Banner Theme (Behind Headline)
              </p>
              <p className="text-[11px] text-slate-500">
                Upload a custom banner photo from Phone/PC, paste an image link, or choose a rich background color.
              </p>
            </div>
            {draft.heroBgImg?.trim() && (
              <button
                type="button"
                onClick={() => setField('heroBgImg', '')}
                className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[11px] inline-flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                <span>Remove Background Photo</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={draft.heroBgImg ?? ''}
              onChange={(e) => setField('heroBgImg', e.target.value)}
              placeholder="Paste Hero Background Banner URL (https://...) or click Upload Banner Photo →"
              className="flex-1 min-w-[220px] px-3 py-2 bg-white border border-slate-300 rounded-xl"
            />
            <label className="px-3.5 py-2 rounded-xl bg-brand hover:opacity-95 text-white font-bold cursor-pointer inline-flex items-center gap-1.5 shrink-0">
              <ImagePlus className="w-4 h-4" />
              <span>{uploadingBanner ? 'Compressing...' : 'Upload Banner Photo'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setUploadingBanner(true);
                  if (onUploadMedia) {
                    const res = await onUploadMedia(file, 'banners', 1400);
                    setUploadingBanner(false);
                    if (res.url) setField('heroBgImg', res.url);
                    if (res.bucketSetupNeeded) {
                      onToast?.(
                        'Run Storage Bucket SQL once in Supabase Live Cloud tab for auto-link!',
                        'info'
                      );
                    } else if (res.viaCloud) {
                      onToast?.('Hero Banner uploaded → Supabase Auto-Link ready!', 'success');
                    }
                  } else {
                    const dataUrl = await compressProductPhotoToDataUrl(file, 1400);
                    setUploadingBanner(false);
                    if (dataUrl) setField('heroBgImg', dataUrl);
                  }
                }}
              />
            </label>
          </div>
          {cloudConnected && (
            <p className="text-[11px] font-semibold text-emerald-700">
              ✨ Supabase Auto-Link Active: Uploaded banner photos automatically become lightweight URLs.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <span className="font-semibold text-slate-600">Or Pick Banner Color Theme:</span>
            {[
              { label: 'Midnight Slate', hex: '#0f172a' },
              { label: 'Royal Indigo', hex: '#1e1b4b' },
              { label: 'Emerald Luxury', hex: '#064e3b' },
              { label: 'Festive Maroon', hex: '#4c0519' },
              { label: 'Deep Ocean', hex: '#0c4a6e' },
            ].map((preset) => (
              <button
                key={preset.hex}
                type="button"
                onClick={() => setField('heroBgColor', preset.hex)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 transition ${
                  (draft.heroBgColor || '#0f172a') === preset.hex
                    ? 'border-brand ring-1 ring-brand bg-white text-slate-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-white shadow-xs"
                  style={{ backgroundColor: preset.hex }}
                />
                <span>{preset.label}</span>
              </button>
            ))}
            <input
              type="color"
              value={draft.heroBgColor || '#0f172a'}
              onChange={(e) => setField('heroBgColor', e.target.value)}
              title="Custom Hero Background Color"
              className="w-8 h-7 rounded border border-slate-300 cursor-pointer"
            />
          </div>

          {/* Live Hero Banner Mini Preview */}
          <div
            className="relative overflow-hidden rounded-2xl p-4 sm:p-5 text-white border border-slate-700/50"
            style={{
              backgroundColor: draft.heroBgColor || '#0f172a',
              backgroundImage: draft.heroBgImg?.trim()
                ? undefined
                : `linear-gradient(135deg, ${draft.heroBgColor || '#0f172a'} 0%, #1e293b 55%, ${draft.heroBgColor || '#0f172a'} 100%)`,
            }}
          >
            {draft.heroBgImg?.trim() && (
              <>
                <img
                  src={draft.heroBgImg.trim()}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover object-center blur-xl opacity-45 scale-110 pointer-events-none"
                />
                <img
                  src={draft.heroBgImg.trim()}
                  alt="Hero Background Preview"
                  className="absolute inset-0 w-full h-full object-contain object-center pointer-events-none"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-slate-950/88 via-slate-900/50 via-45% to-transparent pointer-events-none" />
              </>
            )}
            <div className="relative z-10 flex items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <span className="inline-block px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[10px] font-bold">
                  {draft.heroBadge}
                </span>
                <p className="text-sm sm:text-base font-extrabold truncate">{draft.heroTitle}</p>
                <p className="text-[11px] text-slate-200 line-clamp-1">{draft.heroSubtitle}</p>
              </div>
              {draft.heroImg?.trim() && (
                <img
                  src={draft.heroImg.trim()}
                  alt="Hero Side Preview"
                  className="w-20 h-14 rounded-lg object-contain bg-slate-950/40 border border-white/25 shrink-0"
                />
              )}
            </div>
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
          3. UPI QR Settings, Open COD + Extra Fee, Shipping &amp; Admin Password
        </h3>
        <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <label className="flex items-center gap-2 font-bold text-slate-900 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.codUnlockAll !== false}
              onChange={(e) => {
                const unlock = e.target.checked;
                setDraft((prev) => ({
                  ...prev,
                  codUnlockAll: unlock,
                  codMinAmount: unlock ? 0 : Math.max(99, prev.codMinAmount || 299),
                  trust3:
                    unlock && prev.trust3 === 'COD Above ₹299'
                      ? 'COD on All Orders'
                      : prev.trust3,
                }));
              }}
            />
            <span>Open COD for All Orders (No Minimum Cart Lock)</span>
          </label>
          <span className="text-[11px] text-amber-900">
            Anyone can choose COD, and your COD Extra Fee below is added automatically!
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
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
            <label className="font-bold text-slate-700 block mb-1">
              COD Extra Fee (₹) <span className="text-emerald-700 font-semibold">(Auto-Added)</span>
            </label>
            <input
              type="number"
              min={0}
              value={draft.codExtraFee ?? 29}
              onChange={(e) => {
                const n = Number(e.target.value);
                setField('codExtraFee', Number.isFinite(n) ? Math.max(0, n) : 0);
              }}
              className="w-full px-3 py-2 border border-amber-300 bg-amber-50/40 rounded-xl tabular-nums font-bold"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">
              COD Minimum Lock (₹) {draft.codUnlockAll !== false && '(Disabled)'}
            </label>
            <input
              type="number"
              min={0}
              disabled={draft.codUnlockAll !== false}
              value={draft.codUnlockAll !== false ? 0 : draft.codMinAmount}
              onChange={(e) => {
                const n = Number(e.target.value);
                setField('codMinAmount', Number.isFinite(n) ? Math.max(0, n) : 0);
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl tabular-nums disabled:bg-slate-100 disabled:text-slate-400"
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
            <label className="font-bold text-slate-700 block mb-1">
              WhatsApp Deals Group / Channel Link
            </label>
            <input
              type="url"
              value={draft.whatsappGroupUrl || ''}
              onChange={(e) => setField('whatsappGroupUrl', e.target.value)}
              placeholder="https://whatsapp.com/channel/... or https://chat.whatsapp.com/..."
              className="w-full px-3 py-2 border border-emerald-300 bg-emerald-50/30 rounded-xl"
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
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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

      {/* Refer & Earn ₹100 Wallet Program */}
      <div className="space-y-3 border-t border-slate-100 pt-4 text-xs">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand">
          7. Refer &amp; Earn Shopping Wallet Program
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
          <label className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center gap-2 font-bold text-emerald-950 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.referralEnabled !== false}
              onChange={(e) => setField('referralEnabled', e.target.checked)}
              className="w-4 h-4 accent-emerald-600 rounded"
            />
            <span>Enable Refer &amp; Earn ₹{draft.referralRewardAmount ?? 100} Banner &amp; Wallet</span>
          </label>
          <div>
            <label className="font-bold text-slate-700 block mb-1">
              Referrer Shopping Wallet Reward on Delivery (₹)
            </label>
            <input
              type="number"
              min={0}
              value={draft.referralRewardAmount ?? 100}
              onChange={(e) => {
                const n = Number(e.target.value);
                setField('referralRewardAmount', Number.isFinite(n) ? Math.max(0, n) : 100);
              }}
              className="w-full px-3 py-2 border border-emerald-300 bg-emerald-50/30 rounded-xl tabular-nums font-bold"
            />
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
  deletedCustomers?: string[];
  orders: OrderRecord[];
  products: Product[];
  walletBalances?: Record<string, number>;
  referralRecords?: ReferralRecord[];
  onDeleteCustomer: (customerKey: string) => void;
  onJumpToReviews: () => void;
  onJumpToReferrals?: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminCustomersTab: React.FC<AdminCustomersTabProps> = ({
  visitedCustomers,
  deletedCustomers = [],
  orders,
  products,
  walletBalances = {},
  referralRecords = [],
  onDeleteCustomer,
  onJumpToReviews,
  onJumpToReferrals,
  onToast,
}) => {
  const deletedSet = new Set(
    (deletedCustomers || []).map((k) => String(k || '').trim()).filter(Boolean)
  );

  // Merge visited customers + ordered customers cleanly, hiding any deleted customers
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
    if (
      deletedSet.has(String(key).trim()) ||
      (v.phone && deletedSet.has(String(v.phone).trim())) ||
      (v.visitorId && deletedSet.has(String(v.visitorId).trim()))
    ) {
      return;
    }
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
    if (
      deletedSet.has(String(key).trim()) ||
      (o.customer_phone && deletedSet.has(String(o.customer_phone).trim())) ||
      (o.customer_name && deletedSet.has(String(o.customer_name).trim()))
    ) {
      return;
    }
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
      'Wallet Balance (INR)',
      'Friends Referred (Total)',
      'Referred By',
      'Offer Eligible',
      'Last Activity',
      'Device',
    ];
    const rows = customerList.map((c) => {
      const p10 = normalizePhone10(c.phone);
      const walletBal = p10 ? Number(walletBalances[p10] || 0) : 0;
      const totalReferred = p10
        ? referralRecords.filter((r) => normalizePhone10(r.referrerPhone) === p10).length
        : 0;
      const referredBy = p10
        ? referralRecords.find((r) => normalizePhone10(r.referredPhone) === p10)
        : undefined;
      return [
        c.name,
        c.phone || 'N/A',
        c.orderCount,
        c.totalSpent,
        c.visitCount,
        walletBal,
        totalReferred,
        referredBy ? `+91 ${normalizePhone10(referredBy.referrerPhone)} (${referredBy.status})` : '',
        c.orderCount === 0 ? 'Yes (New Visitor)' : 'Repeat Buyer',
        formatDateTimeIN(c.lastSeen),
        c.device,
      ];
    });
    downloadCsvFile(`ZIVOKAM_Customers_${new Date().toISOString().slice(0, 10)}.csv`, [
      headers,
      ...rows,
    ]);
    onToast(`Downloaded ${customerList.length} customer records`, 'success');
  };

  const [broadcastMsg, setBroadcastMsg] = useState(
    '🔥 Namaste! ZIVOKAM par naye ₹9 & ₹29 Loot Deals aur Wholesale Offers live hain! Abhi store visit karein aur Code ZIVOKAM10 se extra discount paayein 🛍️'
  );

  const phoneNumbers = Array.from(
    new Set(
      customerList
        .map((c) => String(c.phone || '').replace(/\D/g, '').slice(-10))
        .filter((p) => p.length === 10)
    )
  );

  const handleCopyBroadcastNumbers = async () => {
    if (!phoneNumbers.length) {
      onToast('No 10-digit customer mobile numbers yet', 'error');
      return;
    }
    const ok = await copyTextToClipboard(phoneNumbers.map((p) => `+91${p}`).join(', '));
    onToast(
      ok
        ? `Copied ${phoneNumbers.length} customer mobile numbers for WhatsApp Broadcast!`
        : 'Copy failed — download CSV instead',
      ok ? 'success' : 'error'
    );
  };

  return (
    <div className="space-y-5">
      {/* Quick Shortcut to Full Referral Tracking & Offer Outreach */}
      <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
            <Gift className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold">
              Referral Network &amp; Wallet Tracker ({referralRecords.length} Referrals)
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Kisne kisko refer kiya, kiska ₹100 pending/credited hai, aur sabko WhatsApp Offer bhejne ke liye Referrals &amp; Wallet tab kholein.
            </p>
          </div>
        </div>
        {onJumpToReferrals && (
          <button
            type="button"
            onClick={onJumpToReferrals}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold shrink-0"
          >
            Open Referrals &amp; Offers ({referralRecords.length}) &rarr;
          </button>
        )}
      </div>

      {/* Built-in WhatsApp Broadcast & Repeat Order Sender */}
      <div className="bg-emerald-50/70 p-5 rounded-2xl border border-emerald-200 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-emerald-950 flex items-center gap-1.5">
              <MessageCircle className="w-4 h-4 text-emerald-700" />
              <span>WhatsApp Broadcast &amp; Repeat-Order Offer Sender ({phoneNumbers.length} Numbers)</span>
            </h3>
            <p className="text-[11px] text-emerald-800 mt-0.5">
              Apna offer message yahan likhein, phone numbers copy karein (WhatsApp Broadcast list ke liye), ya niche kisi bhi customer ko 1-click mein Offer bhejein!
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyBroadcastNumbers}
            className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy All Numbers ({phoneNumbers.length})</span>
          </button>
        </div>
        <textarea
          rows={2}
          value={broadcastMsg}
          onChange={(e) => setBroadcastMsg(e.target.value)}
          placeholder="Write your WhatsApp offer or deal message..."
          className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white text-xs outline-none focus:border-emerald-600"
        />
      </div>

      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Visited &amp; Registered Customers ({customerList.length})
            </h2>
            <p className="text-xs text-slate-500">
              Track customer visits, repeat orders, referrals made, and wallet balances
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
            {customerList.map((c) => {
              const cleanPhone = normalizePhone10(c.phone);
              const walletBal = cleanPhone ? Number(walletBalances[cleanPhone] || 0) : 0;
              const custAllRefs = cleanPhone
                ? referralRecords.filter((r) => normalizePhone10(r.referrerPhone) === cleanPhone)
                : [];
              const custCreditedRefs = custAllRefs.filter((r) => r.status === 'Credited').length;
              const referredByRec = cleanPhone
                ? referralRecords.find((r) => normalizePhone10(r.referredPhone) === cleanPhone)
                : undefined;
              const referrerCust = referredByRec
                ? customerList.find(
                    (x) => normalizePhone10(x.phone) === normalizePhone10(referredByRec.referrerPhone)
                  )
                : undefined;
              return (
                <div
                  key={c.key}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-bold text-slate-900 truncate">
                        {c.name}{' '}
                        {c.phone && <span className="text-slate-500 font-medium">(+91 {c.phone})</span>}
                      </p>
                      {walletBal > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-extrabold text-[10px] tabular-nums">
                          Wallet: ₹{walletBal}
                        </span>
                      )}
                      {custAllRefs.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold text-[10px] tabular-nums">
                          Referred {custAllRefs.length} ({custCreditedRefs} credited)
                        </span>
                      )}
                      {referredByRec && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                          Referred by:{' '}
                          {referrerCust?.name || `+91 ${normalizePhone10(referredByRec.referrerPhone)}`}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                      Orders: <strong>{c.orderCount}</strong> · Spent:{' '}
                      <strong>₹{c.totalSpent}</strong> · Visits: <strong>{c.visitCount}</strong>
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {c.orderCount === 0 ? 'New Customer Offer Eligible' : 'Ordered Customer'} ·{' '}
                      {formatDateTimeIN(c.lastSeen)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {cleanPhone.length === 10 && (
                      <a
                        href={`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(broadcastMsg)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-[11px] inline-flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Send Offer</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteCustomer(c.key)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px]"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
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
      await navigator.clipboard.writeText(SUPABASE_FULL_WITH_STORAGE_SQL);
      onToast('Full Supabase Schema + Storage Bucket SQL copied!', 'success');
    } catch {
      onToast('Copy failed — please select and copy manually', 'error');
    }
  };

  const handleCopyStorageOnlySql = async () => {
    try {
      await navigator.clipboard.writeText(STORAGE_BUCKET_SQL);
      onToast('Storage Bucket Auto-Link SQL copied!', 'success');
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-amber-400">
            One-Time Supabase SQL Schema + Auto-Link Storage Bucket (Run in SQL Editor)
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyStorageOnlySql}
              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              Copy Bucket SQL Only
            </button>
            <button
              type="button"
              onClick={handleCopySql}
              className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold"
            >
              Copy Full SQL
            </button>
          </div>
        </div>
        <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto leading-relaxed">
          {SUPABASE_FULL_WITH_STORAGE_SQL}
        </pre>
      </div>
    </div>
  );
};
