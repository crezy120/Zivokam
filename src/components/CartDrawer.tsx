import React, { useState, useEffect } from 'react';
import { CheckCircle2, MapPin, ShoppingBag, X } from 'lucide-react';
import {
  CartItem,
  CouponCode,
  CustomerUser,
  StoreSettings,
  StructuredAddress,
} from '../types/store';
import { formatStructuredAddress } from '../utils/vault';
import { AppLang, UI_DICT } from '../utils/i18n';
import { SafeImage } from './SafeImage';
import { UpiQrCode } from './UpiQrCode';

interface CartDrawerProps {
  open: boolean;
  cart: CartItem[];
  user: CustomerUser | null;
  address: StructuredAddress;
  coupons: CouponCode[];
  appliedCoupon: CouponCode | null;
  settings: StoreSettings;
  lang?: AppLang;
  onClose: () => void;
  onChangeQty: (productId: string, delta: number) => void;
  onOpenLogin: () => void;
  onUpdateAddress: (addr: StructuredAddress) => void;
  onApplyCoupon: (coupon: CouponCode | null) => void;
  onPlaceOrder: (payload: {
    paymentMode: 'UPI' | 'COD';
    utrRef: string;
    fullAddress: string;
    subtotal: number;
    shipping: number;
    discount: number;
    total: number;
  }) => Promise<boolean>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  cart,
  user,
  address,
  coupons,
  appliedCoupon,
  settings,
  lang = 'en',
  onClose,
  onChangeQty,
  onOpenLogin,
  onUpdateAddress,
  onApplyCoupon,
  onPlaceOrder,
  onToast,
}) => {
  const t = UI_DICT[lang];
  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [paymentMode, setPaymentMode] = useState<'UPI' | 'COD'>('UPI');
  const [utrRef, setUtrRef] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const subtotal = cart.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
  const baseShipping = Math.max(0, Number(settings.shippingCharge ?? 0));
  const freeAbove = Math.max(0, Number(settings.freeDeliveryAbove ?? 0));
  const shipping = subtotal > 0 ? (freeAbove > 0 && subtotal >= freeAbove ? 0 : baseShipping) : 0;

  const activeCoupons = coupons.filter((c) => c.active !== false);
  const bestUpiCoupon = activeCoupons.find(
    (c) => c.paymentScope === 'UPI' && subtotal >= Number(c.minOrder || 0)
  ) || activeCoupons.find((c) => c.paymentScope === 'UPI');

  let discount = 0;
  if (
    appliedCoupon &&
    appliedCoupon.active !== false &&
    subtotal >= Number(appliedCoupon.minOrder || 0) &&
    !(appliedCoupon.paymentScope === 'UPI' && paymentMode !== 'UPI')
  ) {
    discount = Number(appliedCoupon.discount || 0);
  }
  const total = Math.max(0, subtotal + shipping - discount);

  const rawCodMin = Number(settings.codMinAmount ?? 299);
  const codMin = Number.isFinite(rawCodMin) ? Math.max(0, rawCodMin) : 299;
  const codEligible = subtotal > 0 && subtotal >= codMin;

  useEffect(() => {
    if (!codEligible && paymentMode === 'COD') {
      setPaymentMode('UPI');
    }
  }, [codEligible, paymentMode]);

  useEffect(() => {
    if (paymentMode === 'COD' && appliedCoupon?.paymentScope === 'UPI') {
      setCouponMsg({
        text: t.codPausedUpiCoupon(appliedCoupon.code, appliedCoupon.discount),
        ok: false,
      });
      onApplyCoupon(null);
    }
  }, [paymentMode, appliedCoupon, onApplyCoupon, t]);

  useEffect(() => {
    if (user && (!address.contactName || !address.contactPhone)) {
      onUpdateAddress({
        ...address,
        contactName: address.contactName || user.name,
        contactPhone: address.contactPhone || user.phone,
      });
    }
  }, [user, address, onUpdateAddress]);

  if (!open) return null;

  const applyCouponCandidate = (match: CouponCode | undefined, forceSwitchUpi = false) => {
    if (!match) {
      onApplyCoupon(null);
      setCouponMsg({ text: t.invalidCoupon, ok: false });
      return;
    }
    if (subtotal < Number(match.minOrder || 0)) {
      onApplyCoupon(null);
      setCouponMsg({ text: t.minOrderCoupon(match.minOrder, match.code), ok: false });
      return;
    }
    if (match.paymentScope === 'UPI' && paymentMode !== 'UPI') {
      if (forceSwitchUpi) {
        setPaymentMode('UPI');
      } else {
        onApplyCoupon(null);
        setCouponMsg({ text: t.upiOnlyCouponErr(match.code), ok: false });
        return;
      }
    }
    onApplyCoupon(match);
    setCouponMsg({ text: t.appliedCouponMsg(match.code, match.discount), ok: true });
  };

  const handleApplyCouponClick = () => {
    const code = couponInput.trim().toUpperCase();
    const match = activeCoupons.find((c) => c.code.toUpperCase() === code);
    applyCouponCandidate(match, false);
  };

  const handleSubmitOrder = async () => {
    if (!cart.length || submitting) return;

    if (!user) {
      onToast(
        lang === 'hi'
          ? 'कृपया पहले अपना नाम और 10-अंकों का मोबाइल नंबर डालकर लॉगिन करें'
          : 'Please login with your Name & 10-digit Mobile first',
        'error'
      );
      onOpenLogin();
      return;
    }

    if (
      !address.contactName.trim() ||
      !/^\d{10}$/.test(address.contactPhone.trim()) ||
      !address.house.trim() ||
      !address.street.trim() ||
      !address.city.trim() ||
      !address.state.trim() ||
      !/^\d{6}$/.test(address.pincode.trim())
    ) {
      onToast(
        lang === 'hi'
          ? 'कृपया डिलीवरी का पूरा पता, 10-अंकों का मोबाइल और 6-अंकों का पिनकोड भरें'
          : 'Please complete all required delivery address fields (with 10-digit mobile & 6-digit pincode)',
        'error'
      );
      return;
    }

    if (paymentMode === 'UPI' && utrRef.trim().length < 6) {
      onToast(
        lang === 'hi'
          ? 'QR स्कैन करने के बाद कृपया अपना UPI UTR / ट्रांजेक्शन आईडी दर्ज करें'
          : 'Please enter your UPI UTR / Transaction ID after scanning QR',
        'error'
      );
      return;
    }

    setSubmitting(true);
    const fullAddress = formatStructuredAddress(address);
    const ok = await onPlaceOrder({
      paymentMode,
      utrRef: paymentMode === 'UPI' ? utrRef.trim() : 'COD',
      fullAddress,
      subtotal,
      shipping,
      discount,
      total,
    });
    setSubmitting(false);
    if (ok) {
      setUtrRef('');
      setCouponInput('');
      setCouponMsg(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl animate-slide-right">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-900 text-white">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-amber-400" />
            <h3 className="font-bold text-base">{t.cartTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {cart.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <ShoppingBag className="w-10 h-10 mx-auto text-slate-300" />
              <p className="text-sm font-bold text-slate-700">{t.cartEmpty}</p>
              <p className="text-xs text-slate-400">{t.cartEmptyHint}</p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {cart.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <SafeImage
                      src={item.image}
                      alt={item.title}
                      className="w-14 h-14 rounded-lg object-contain p-0.5 bg-white border border-slate-200 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs font-bold text-slate-900 truncate">{item.title}</h4>
                      <p className="text-xs font-bold text-brand mt-0.5 tabular-nums">
                        ₹{item.price} × {item.qty} = ₹{item.price * item.qty}
                      </p>
                    </div>
                    <div className="flex items-center border border-slate-200 rounded-lg bg-white">
                      <button
                        type="button"
                        onClick={() => onChangeQty(item.id, -1)}
                        className="px-2.5 py-1 text-xs font-bold hover:text-brand"
                      >
                        −
                      </button>
                      <span className="px-2 text-xs font-bold tabular-nums">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => onChangeQty(item.id, 1)}
                        className="px-2.5 py-1 text-xs font-bold hover:text-brand"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-4 border-t border-slate-200 pt-4">
                {/* Customer Login Box */}
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                  {user ? (
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold text-emerald-700">
                          {t.loggedInCustomer}
                        </span>
                        <p className="text-xs font-bold text-slate-900 mt-0.5">
                          {user.name} · +91 {user.phone}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenLogin}
                        className="text-xs font-bold text-brand hover:underline"
                      >
                        {t.switchUser}
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-rose-700">{t.nameMobileRequired}</p>
                        <p className="text-[11px] text-slate-600">{t.quickLoginToOrder}</p>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenLogin}
                        className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold"
                      >
                        {t.login}
                      </button>
                    </div>
                  )}
                </div>

                {/* Delivery Structured Address */}
                <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2.5">
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-brand" />
                    <span>{t.deliveryContactAddress}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={address.contactName}
                      onChange={(e) => onUpdateAddress({ ...address, contactName: e.target.value })}
                      placeholder={t.receiverName}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg outline-none focus:border-brand"
                    />
                    <input
                      type="tel"
                      maxLength={10}
                      value={address.contactPhone}
                      onChange={(e) =>
                        onUpdateAddress({
                          ...address,
                          contactPhone: e.target.value.replace(/[^0-9]/g, ''),
                        })
                      }
                      placeholder={t.mobile10Digit}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg outline-none focus:border-brand"
                    />
                  </div>

                  <input
                    type="text"
                    value={address.house}
                    onChange={(e) => onUpdateAddress({ ...address, house: e.target.value })}
                    placeholder={t.flatHouse}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg outline-none focus:border-brand"
                  />

                  <input
                    type="text"
                    value={address.street}
                    onChange={(e) => onUpdateAddress({ ...address, street: e.target.value })}
                    placeholder={t.streetArea}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg outline-none focus:border-brand"
                  />

                  <input
                    type="text"
                    value={address.landmark}
                    onChange={(e) => onUpdateAddress({ ...address, landmark: e.target.value })}
                    placeholder={t.landmarkOptional}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg outline-none focus:border-brand"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={address.city}
                      onChange={(e) => onUpdateAddress({ ...address, city: e.target.value })}
                      placeholder={t.cityTown}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg outline-none focus:border-brand"
                    />
                    <input
                      type="text"
                      value={address.state}
                      onChange={(e) => onUpdateAddress({ ...address, state: e.target.value })}
                      placeholder={t.state}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg outline-none focus:border-brand"
                    />
                    <input
                      type="text"
                      maxLength={6}
                      value={address.pincode}
                      onChange={(e) =>
                        onUpdateAddress({
                          ...address,
                          pincode: e.target.value.replace(/[^0-9]/g, ''),
                        })
                      }
                      placeholder={t.pincode6Digit}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg outline-none focus:border-brand"
                    />
                  </div>
                </div>

                {/* Coupon Code */}
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
                  <label className="text-xs font-bold text-slate-700 block">
                    {t.applyCouponCode}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="e.g. ZIVOKAM10"
                      className="flex-1 px-3 py-2 text-xs font-bold uppercase bg-white border border-slate-200 rounded-lg outline-none focus:border-brand"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCouponClick}
                      className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold"
                    >
                      {t.applyBtn}
                    </button>
                  </div>
                  {activeCoupons.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {activeCoupons.map((c) => {
                        const isApplied = appliedCoupon?.code.toUpperCase() === c.code.toUpperCase();
                        return (
                          <button
                            key={c.code}
                            type="button"
                            onClick={() => {
                              setCouponInput(c.code);
                              applyCouponCandidate(c, true);
                            }}
                            className={`text-left px-2.5 py-1 rounded-lg border text-[10px] font-bold transition ${
                              isApplied
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-brand'
                            }`}
                          >
                            <span className="font-mono">{c.code}</span> · ₹{c.discount} OFF
                            {c.paymentScope === 'UPI' && (
                              <span className="ml-1 text-amber-700">({t.upiOnlyCouponTag})</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {couponMsg && (
                    <p
                      className={`text-[11px] font-semibold ${
                        couponMsg.ok ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {couponMsg.text}
                    </p>
                  )}
                </div>

                {/* Bill Summary */}
                <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2 text-xs tabular-nums">
                  <div className="flex justify-between text-slate-600">
                    <span>{t.itemsSubtotal}</span>
                    <span className="font-semibold">₹{subtotal}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>{t.shippingCharge}</span>
                    <span className="font-semibold">
                      {shipping === 0 ? (
                        <span className="text-emerald-700 font-bold">{t.free}</span>
                      ) : (
                        `₹${shipping}`
                      )}
                    </span>
                  </div>
                  {freeAbove > 0 && shipping > 0 && (
                    <p className="text-[11px] text-slate-500">
                      {t.addMoreForFreeDelivery(freeAbove - subtotal)}
                    </p>
                  )}
                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>{t.couponDiscount}</span>
                      <span>-₹{discount}</span>
                    </div>
                  )}
                  <div className="border-t border-slate-100 pt-2 flex justify-between text-base font-extrabold text-slate-900">
                    <span>{t.payableAmount}</span>
                    <span className="text-brand">₹{total}</span>
                  </div>
                </div>

                {/* Payment Mode */}
                <div className="space-y-2.5">
                  <label className="text-xs font-bold text-slate-800 block">
                    {t.selectPaymentMode}
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition ${
                      paymentMode === 'UPI'
                        ? 'border-brand bg-brand-soft'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment-mode"
                      checked={paymentMode === 'UPI'}
                      onChange={() => setPaymentMode('UPI')}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900">{t.upiQrPayment}</span>
                        <span className="text-[11px] font-semibold text-emerald-700">
                          GPay · PhonePe · Paytm
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">{t.upiQrHint}</p>
                      {bestUpiCoupon && (
                        <p className="text-[11px] font-bold text-emerald-700 mt-1">
                          {t.upiCouponHint(bestUpiCoupon.code, bestUpiCoupon.discount)}
                        </p>
                      )}
                    </div>
                  </label>

                  {paymentMode === 'UPI' && (
                    <div className="space-y-3">
                      <UpiQrCode
                        upiId={settings.upiId}
                        upiName={settings.upiName}
                        amount={total}
                        lang={lang}
                        onCopySuccess={(msg) => onToast(msg, 'info')}
                      />
                      <div>
                        <label className="text-[11px] font-bold text-slate-700 block mb-1">
                          {t.enterUtrLabel}
                        </label>
                        <input
                          type="text"
                          value={utrRef}
                          onChange={(e) => setUtrRef(e.target.value)}
                          placeholder="e.g. 632891045612"
                          className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg outline-none focus:border-brand"
                        />
                      </div>
                    </div>
                  )}

                  <label
                    className={`flex items-start gap-3 p-3 rounded-xl border-2 transition ${
                      !codEligible ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      paymentMode === 'COD'
                        ? 'border-brand bg-brand-soft'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment-mode"
                      disabled={!codEligible}
                      checked={paymentMode === 'COD'}
                      onChange={() => setPaymentMode('COD')}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900">{t.codLabel}</span>
                        <span
                          className={`text-[11px] font-semibold ${
                            codEligible ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {codEligible ? t.unlocked : `${t.minPrefix} ₹${codMin}`}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {codEligible
                          ? t.codEligibleText(subtotal, codMin)
                          : t.codIneligibleText(codMin - subtotal)}
                      </p>
                    </div>
                  </label>
                </div>
              </div>
            </>
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-4 border-t border-slate-200 bg-white">
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmitOrder}
              className="w-full py-3.5 px-4 rounded-xl bg-brand text-white font-bold text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submitting ? t.placingOrder : `${t.placeOrder} · ₹${total}`}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
