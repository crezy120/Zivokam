import React, { useState, useEffect } from 'react';
import {
  Briefcase,
  CheckCircle2,
  CreditCard,
  Home,
  Lock,
  MapPin,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import {
  CartItem,
  CouponCode,
  CustomerUser,
  Product,
  SavedCustomerAddress,
  StoreSettings,
  StructuredAddress,
} from '../types/store';
import { EMPTY_STRUCTURED_ADDRESS } from '../data/defaults';
import { formatStructuredAddress, getCartItemKey, isSameStructuredAddress } from '../utils/vault';
import { AppLang, UI_DICT } from '../utils/i18n';
import { loadRazorpayCheckoutScript, startRazorpayCheckout } from '../utils/razorpay';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  open: boolean;
  cart: CartItem[];
  products: Product[];
  user: CustomerUser | null;
  address: StructuredAddress;
  savedAddresses?: SavedCustomerAddress[];
  coupons: CouponCode[];
  appliedCoupon: CouponCode | null;
  settings: StoreSettings;
  lang?: AppLang;
  onClose: () => void;
  onChangeQty: (productId: string, delta: number) => void;
  onOpenLogin: () => void;
  onUpdateAddress: (addr: StructuredAddress) => void;
  onSelectSavedAddress?: (addr: SavedCustomerAddress) => void;
  onSaveAddress?: (addr: StructuredAddress & { label?: string }) => void;
  onDeleteAddress?: (addressId: string) => void;
  onApplyCoupon: (coupon: CouponCode | null) => void;
  onValidateLiveStock?: (items: CartItem[]) => Promise<{ ok: boolean; message?: string }>;
  onPlaceOrder: (payload: {
    paymentMode: 'RAZORPAY' | 'COD';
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
  products,
  user,
  address,
  savedAddresses = [],
  coupons,
  appliedCoupon,
  settings,
  lang = 'en',
  onClose,
  onChangeQty,
  onOpenLogin,
  onUpdateAddress,
  onSelectSavedAddress,
  onSaveAddress,
  onDeleteAddress,
  onApplyCoupon,
  onValidateLiveStock,
  onPlaceOrder,
  onToast,
}) => {
  const t = UI_DICT[lang];
  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [paymentMode, setPaymentMode] = useState<'RAZORPAY' | 'COD'>('RAZORPAY');
  const [submitting, setSubmitting] = useState(false);
  const [addingNewAddress, setAddingNewAddress] = useState(false);
  const [addressLabel, setAddressLabel] = useState<'Home' | 'Work' | 'Other'>('Home');

  const subtotal = cart.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
  const baseShipping = Math.max(0, Number(settings.shippingCharge ?? 0));
  const freeAbove = Math.max(0, Number(settings.freeDeliveryAbove ?? 0));
  const shipping = subtotal > 0 ? (freeAbove > 0 && subtotal >= freeAbove ? 0 : baseShipping) : 0;

  const activeCoupons = coupons.filter((c) => c.active !== false);
  const bestOnlineCoupon =
    activeCoupons.find((c) => c.paymentScope === 'UPI' && subtotal >= Number(c.minOrder || 0)) ||
    activeCoupons.find((c) => c.paymentScope === 'UPI');

  let discount = 0;
  if (
    appliedCoupon &&
    appliedCoupon.active !== false &&
    subtotal >= Number(appliedCoupon.minOrder || 0) &&
    !(appliedCoupon.paymentScope === 'UPI' && paymentMode !== 'RAZORPAY')
  ) {
    discount = Number(appliedCoupon.discount || 0);
  }
  const configuredCodFee = Math.max(0, Number(settings.codExtraFee ?? 29));
  const codFee = paymentMode === 'COD' && subtotal > 0 ? configuredCodFee : 0;
  const total = Math.max(0, subtotal + shipping + codFee - discount);

  const rawCodMin = Number(settings.codMinAmount ?? 0);
  const codMin =
    settings.codUnlockAll !== false
      ? 0
      : Number.isFinite(rawCodMin)
      ? Math.max(0, rawCodMin)
      : 0;
  const codEligible = subtotal > 0 && subtotal >= codMin;

  const cartQtyByProdId = new Map<string, number>();
  cart.forEach((it) => {
    cartQtyByProdId.set(it.id, (cartQtyByProdId.get(it.id) || 0) + Number(it.qty || 0));
  });

  const stockIssues = cart.filter((item) => {
    const prod = products.find((p) => p.id === item.id);
    if (!prod) return false;
    const totalForProd = cartQtyByProdId.get(item.id) || Number(item.qty || 0);
    return Number(prod.stock) <= 0 || totalForProd > Number(prod.stock);
  });

  useEffect(() => {
    if (open && cart.length > 0) {
      void loadRazorpayCheckoutScript();
    }
  }, [open, cart.length]);

  useEffect(() => {
    if (!codEligible && paymentMode === 'COD') {
      setPaymentMode('RAZORPAY');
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

  useEffect(() => {
    if (!open) {
      setAddingNewAddress(false);
    }
  }, [open]);

  if (!open) return null;

  const showAddressForm = !user || savedAddresses.length === 0 || addingNewAddress;

  const handleStartNewAddress = () => {
    setAddressLabel('Home');
    setAddingNewAddress(true);
    onUpdateAddress({
      ...EMPTY_STRUCTURED_ADDRESS,
      contactName: user?.name || '',
      contactPhone: user?.phone || '',
    });
  };

  const handleCancelNewAddress = () => {
    setAddingNewAddress(false);
    if (savedAddresses.length > 0) {
      const fallback = savedAddresses.find((a) => a.isDefault) || savedAddresses[0];
      if (onSelectSavedAddress) {
        onSelectSavedAddress(fallback);
      } else {
        onUpdateAddress({
          contactName: fallback.contactName,
          contactPhone: fallback.contactPhone,
          house: fallback.house,
          street: fallback.street,
          landmark: fallback.landmark,
          city: fallback.city,
          state: fallback.state,
          pincode: fallback.pincode,
        });
      }
    }
  };

  const handleSaveAddressForm = () => {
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
          ? 'कृपया पूरा पता, 10-अंकों का मोबाइल और 6-अंकों का पिनकोड भरें'
          : 'Please complete all required address fields (10-digit mobile & 6-digit pincode)',
        'error'
      );
      return;
    }
    onSaveAddress?.({ ...address, label: addressLabel });
    setAddingNewAddress(false);
  };

  const applyCouponCandidate = (match: CouponCode | undefined, forceSwitchOnline = false) => {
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
    if (match.paymentScope === 'UPI' && paymentMode !== 'RAZORPAY') {
      if (forceSwitchOnline) {
        setPaymentMode('RAZORPAY');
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

    if (stockIssues.length > 0) {
      onToast(
        lang === 'hi'
          ? 'कृपया कार्ट से Out of Stock आइटम हटाएं या स्टॉक के अनुसार मात्रा कम करें'
          : 'Please remove Out of Stock items or reduce quantity to available stock before ordering.',
        'error'
      );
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

    setSubmitting(true);
    try {
      if (onValidateLiveStock) {
        const liveCheck = await onValidateLiveStock(cart);
        if (!liveCheck.ok) {
          onToast(
            liveCheck.message ||
              (lang === 'hi'
                ? 'कुछ प्रोडक्ट अभी आउट ऑफ स्टॉक हो गए हैं, कृपया कार्ट चेक करें।'
                : 'Some products just went out of stock. Please check your cart.'),
            'error'
          );
          setSubmitting(false);
          return;
        }
      }

      const fullAddress = formatStructuredAddress(address);

      if (paymentMode === 'RAZORPAY') {
        if (total < 1) {
          // ₹0 free order fallback
          const ok = await onPlaceOrder({
            paymentMode: 'RAZORPAY',
            utrRef: 'FREE-ORDER',
            fullAddress,
            subtotal,
            shipping,
            discount,
            total,
          });
          if (ok) {
            setCouponInput('');
            setCouponMsg(null);
          }
          setSubmitting(false);
          return;
        }

        const receipt = `ZIV-${Date.now().toString().slice(-6)}`;
        const outcome = await startRazorpayCheckout({
          amountInRupees: total,
          receipt,
          storeName: settings.storeName || 'ZIVOKAM',
          brandColor: settings.brandColor,
          customerName: address.contactName.trim() || user.name,
          customerPhone: address.contactPhone.trim() || user.phone,
        });

        if (outcome.status === 'cancelled') {
          onToast(
            lang === 'hi'
              ? 'पेमेंट रद्द किया गया। आप दोबारा प्रयास कर सकते हैं या COD चुन सकते हैं।'
              : 'Payment popup closed. You can retry online payment or choose COD.',
            'info'
          );
          setSubmitting(false);
          return;
        }

        if (outcome.status === 'error') {
          onToast(outcome.message, 'error');
          setSubmitting(false);
          return;
        }

        const ok = await onPlaceOrder({
          paymentMode: 'RAZORPAY',
          utrRef: outcome.paymentId,
          fullAddress,
          subtotal,
          shipping,
          discount,
          total,
        });
        if (ok) {
          setCouponInput('');
          setCouponMsg(null);
        }
        setSubmitting(false);
        return;
      }

      const ok = await onPlaceOrder({
        paymentMode: 'COD',
        utrRef: 'COD',
        fullAddress,
        subtotal,
        shipping: shipping + codFee,
        discount,
        total,
      });
      if (ok) {
        setCouponInput('');
        setCouponMsg(null);
      }
    } finally {
      setSubmitting(false);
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
                {cart.map((item, idx) => {
                  const cartKey = getCartItemKey(item);
                  const liveProd = products.find((p) => p.id === item.id);
                  const liveStock = liveProd ? Number(liveProd.stock) : item.qty;
                  const totalForProd = cartQtyByProdId.get(item.id) || item.qty;
                  const outOfStock = liveProd ? liveStock <= 0 : false;
                  const overStock = liveProd ? !outOfStock && totalForProd > liveStock : false;
                  return (
                    <div
                      key={`${cartKey}-${idx}`}
                      className={`flex items-center gap-3 p-2.5 rounded-xl border ${
                        outOfStock || overStock
                          ? 'bg-rose-50 border-rose-300'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <SafeImage
                        src={item.image}
                        alt={item.title}
                        className="w-14 h-14 rounded-lg object-contain p-0.5 bg-white border border-slate-200 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-bold text-slate-900 truncate">{item.title}</h4>
                        {(item.selectedColor || item.selectedSize) && (
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600 mt-0.5">
                            {item.selectedColor && (
                              <span className="inline-flex items-center gap-1">
                                {item.selectedColorHex && (
                                  <span
                                    className="w-2.5 h-2.5 rounded-full border border-slate-300 shrink-0"
                                    style={{ backgroundColor: item.selectedColorHex }}
                                  />
                                )}
                                <span>{item.selectedColor}</span>
                              </span>
                            )}
                            {item.selectedColor && item.selectedSize && (
                              <span aria-hidden="true" className="text-slate-300">·</span>
                            )}
                            {item.selectedSize && (
                              <span>
                                {t.sizeLabel}: <strong className="text-slate-800">{item.selectedSize}</strong>
                              </span>
                            )}
                          </div>
                        )}
                        <p className="text-xs font-bold text-brand mt-0.5 tabular-nums">
                          ₹{item.price} × {item.qty} = ₹{item.price * item.qty}
                        </p>
                        {outOfStock ? (
                          <p className="text-[10px] font-extrabold text-rose-700 mt-0.5">
                            {lang === 'hi' ? 'आउट ऑफ स्टॉक — इसे हटाएं' : 'Out of Stock — remove to continue'}
                          </p>
                        ) : overStock ? (
                          <p className="text-[10px] font-extrabold text-rose-700 mt-0.5">
                            {lang === 'hi'
                              ? `केवल ${liveStock} पीस स्टॉक में हैं`
                              : `Only ${liveStock} left in stock`}
                          </p>
                        ) : liveProd && liveStock <= 5 ? (
                          <p className="text-[10px] font-bold text-amber-700 mt-0.5">
                            {lang === 'hi' ? `जल्दी करें! सिर्फ ${liveStock} बचे हैं` : `Only ${liveStock} left in stock`}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex items-center border border-slate-200 rounded-lg bg-white">
                        <button
                          type="button"
                          onClick={() => onChangeQty(cartKey, -1)}
                          className="px-2.5 py-1 text-xs font-bold hover:text-brand"
                        >
                          −
                        </button>
                        <span className="px-2 text-xs font-bold tabular-nums">{item.qty}</span>
                        <button
                          type="button"
                          disabled={outOfStock || (liveProd ? totalForProd >= liveStock : false)}
                          onClick={() => onChangeQty(cartKey, 1)}
                          className="px-2.5 py-1 text-xs font-bold hover:text-brand disabled:opacity-35"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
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
                <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-brand" />
                      <span>
                        {user && savedAddresses.length > 0 && !addingNewAddress
                          ? `${t.savedAddressesTitle} (${savedAddresses.length})`
                          : t.deliveryContactAddress}
                      </span>
                    </div>
                    {user && savedAddresses.length > 0 && !addingNewAddress && (
                      <button
                        type="button"
                        onClick={handleStartNewAddress}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold flex items-center gap-1 shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{t.addNewAddressBtn.replace(/^\+\s*/, '')}</span>
                      </button>
                    )}
                    {user && savedAddresses.length > 0 && addingNewAddress && (
                      <button
                        type="button"
                        onClick={handleCancelNewAddress}
                        className="text-[11px] font-bold text-slate-500 hover:text-slate-800"
                      >
                        {t.cancelBtn}
                      </button>
                    )}
                  </div>

                  {user && savedAddresses.length > 0 && !addingNewAddress && (
                    <div className="space-y-2">
                      {savedAddresses.map((sa, idx) => {
                        const isSelected = isSameStructuredAddress(sa, address);
                        const lbl = sa.label || 'Home';
                        return (
                          <div
                            key={`${sa.id}-${idx}`}
                            onClick={() => {
                              if (onSelectSavedAddress) {
                                onSelectSavedAddress(sa);
                              } else {
                                onUpdateAddress({
                                  contactName: sa.contactName,
                                  contactPhone: sa.contactPhone,
                                  house: sa.house,
                                  street: sa.street,
                                  landmark: sa.landmark,
                                  city: sa.city,
                                  state: sa.state,
                                  pincode: sa.pincode,
                                });
                              }
                            }}
                            className={`p-3 rounded-xl border cursor-pointer transition flex items-start justify-between gap-2.5 ${
                              isSelected
                                ? 'border-brand bg-brand-soft/60 ring-1 ring-brand/20'
                                : 'border-slate-200 bg-slate-50/70 hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                              <div
                                className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 ${
                                  isSelected ? 'border-brand bg-brand' : 'border-slate-300 bg-white'
                                }`}
                              >
                                {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                              </div>
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-extrabold text-slate-700">
                                    {lbl.toLowerCase().includes('work') ? (
                                      <Briefcase className="w-2.5 h-2.5 text-slate-500" />
                                    ) : (
                                      <Home className="w-2.5 h-2.5 text-slate-500" />
                                    )}
                                    {lbl}
                                  </span>
                                  {isSelected && (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                      <CheckCircle2 className="w-2.5 h-2.5" />
                                      {t.deliverHereTag}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs font-bold text-slate-900">
                                  {sa.contactName} · +91 {sa.contactPhone}
                                </p>
                                <p className="text-[11px] text-slate-600 leading-relaxed break-words">
                                  {formatStructuredAddress(sa)}
                                </p>
                              </div>
                            </div>
                            {onDeleteAddress && !sa.id.startsWith('ord-') && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteAddress(sa.id);
                                }}
                                aria-label="Delete saved address"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {showAddressForm && (
                    <div className="space-y-2.5 pt-1">
                      {user && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(
                            [
                              { id: 'Home', label: t.homeLabel },
                              { id: 'Work', label: t.workLabel },
                              { id: 'Other', label: t.otherLabel },
                            ] as const
                          ).map((chip) => (
                            <button
                              key={chip.id}
                              type="button"
                              onClick={() => setAddressLabel(chip.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                                addressLabel === chip.id
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {chip.label}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={address.contactName}
                          onChange={(e) =>
                            onUpdateAddress({ ...address, contactName: e.target.value })
                          }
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

                      {user && onSaveAddress && (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={handleSaveAddressForm}
                            className="flex-1 py-2 rounded-lg bg-brand text-white text-xs font-bold hover:opacity-95 transition"
                          >
                            {t.saveAddressBtn}
                          </button>
                          {savedAddresses.length > 0 && (
                            <button
                              type="button"
                              onClick={handleCancelNewAddress}
                              className="px-3.5 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition"
                            >
                              {t.cancelBtn}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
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
                      {activeCoupons.map((c, idx) => {
                        const isApplied = appliedCoupon?.code.toUpperCase() === c.code.toUpperCase();
                        return (
                          <button
                            key={`${c.code}-${idx}`}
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
                  {codFee > 0 && (
                    <div className="flex justify-between text-amber-800 font-semibold">
                      <span>{t.codHandlingFee}</span>
                      <span>+₹{codFee}</span>
                    </div>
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

                {/* Payment Mode: Razorpay Online + COD */}
                <div className="space-y-2.5">
                  <label className="text-xs font-bold text-slate-800 block">
                    {t.selectPaymentMode}
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition ${
                      paymentMode === 'RAZORPAY'
                        ? 'border-brand bg-brand-soft'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment-mode"
                      checked={paymentMode === 'RAZORPAY'}
                      onChange={() => setPaymentMode('RAZORPAY')}
                      className="mt-1"
                    />
                    <div className="flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-xs font-extrabold text-slate-900 inline-flex items-center gap-1.5">
                          <CreditCard className="w-3.5 h-3.5 text-brand" />
                          <span>{t.upiQrPayment}</span>
                        </span>
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                          {configuredCodFee > 0
                            ? t.saveOnOnlineBadge(configuredCodFee)
                            : 'UPI · Cards · NetBanking'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-snug">{t.upiQrHint}</p>
                      {bestOnlineCoupon && (
                        <p className="text-[11px] font-bold text-emerald-700">
                          {t.upiCouponHint(bestOnlineCoupon.code, bestOnlineCoupon.discount)}
                        </p>
                      )}
                      {paymentMode === 'RAZORPAY' && (
                        <div className="pt-1 flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>
                            {lang === 'hi'
                              ? 'ऑर्डर कन्फर्म बटन दबाते ही सुरक्षित Razorpay पेमेंट विंडो खुलेगी'
                              : 'Secure Razorpay popup opens automatically when you click Pay & Place Order'}
                          </span>
                        </div>
                      )}
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 p-3.5 rounded-xl border-2 transition ${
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
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-900">{t.codLabel}</span>
                        <div className="flex items-center gap-1.5">
                          {configuredCodFee > 0 && codEligible && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-extrabold tabular-nums">
                              {t.codExtraFeeBadge(configuredCodFee)}
                            </span>
                          )}
                          <span
                            className={`text-[11px] font-semibold ${
                              codEligible ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {codEligible ? t.unlocked : `${t.minPrefix} ₹${codMin}`}
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {codEligible
                          ? t.codEligibleText(subtotal, codMin, configuredCodFee)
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
          <div className="p-4 border-t border-slate-200 bg-white space-y-1.5">
            {stockIssues.length > 0 && (
              <p className="text-[11px] font-bold text-rose-600 text-center">
                {lang === 'hi'
                  ? 'कार्ट में कुछ आइटम आउट ऑफ स्टॉक हैं — कृपया ऊपर हटाएं'
                  : 'Resolve Out of Stock items above to place order'}
              </p>
            )}
            <button
              type="button"
              disabled={submitting || stockIssues.length > 0}
              onClick={handleSubmitOrder}
              className="w-full py-3.5 px-4 rounded-xl bg-brand text-white font-bold text-sm shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {paymentMode === 'RAZORPAY' ? (
                <Lock className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>
                {submitting
                  ? t.placingOrder
                  : paymentMode === 'RAZORPAY'
                  ? `${t.payOnlineBtn} · ₹${total}`
                  : `${t.placeOrder} · ₹${total}`}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
