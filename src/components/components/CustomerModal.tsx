import React, { useState } from 'react';
import {
  Briefcase,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  ExternalLink,
  Gift,
  Home,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  Send,
  Share2,
  Star,
  Trash2,
  Truck,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import {
  CustomerUser,
  LifecycleConfig,
  OrderRecord,
  Product,
  ReturnPhotoPreview,
  ReturnRequest,
  SavedCustomerAddress,
  StructuredAddress,
  SupportTicket,
} from '../types/store';
import { EMPTY_STRUCTURED_ADDRESS } from '../data/defaults';
import {
  addDaysIso,
  buildCourierTrackingUrl,
  buildProductShareUrl,
  buildStoreBaseUrl,
  canCustomerCancelOrder,
  compressReviewPhotoToDataUrl,
  copyTextToClipboard,
  formatDateIN,
  formatDateTimeIN,
  formatDayMonthIN,
  formatStructuredAddress,
  formatWeekdayDateIN,
  getCustomerTicketThread,
  getReturnEligibility,
  readFileAsDataUrl,
  shareWithFriend,
} from '../utils/vault';
import { AppLang, localizeOrderStatus, UI_DICT } from '../utils/i18n';
import { SafeImage } from './SafeImage';

interface CustomerModalProps {
  open: boolean;
  storeName?: string;
  lang?: AppLang;
  user: CustomerUser | null;
  orders: OrderRecord[];
  products: Product[];
  tickets: SupportTicket[];
  returnRequests: ReturnRequest[];
  lifecycleConfig: LifecycleConfig;
  savedAddresses?: SavedCustomerAddress[];
  onSaveAddress?: (addr: StructuredAddress & { label?: string }) => void;
  onDeleteAddress?: (addressId: string) => void;
  onSelectSavedAddress?: (addr: SavedCustomerAddress) => void;
  onClose: () => void;
  onLogin: (user: CustomerUser) => void;
  onLogout: () => void;
  onOpenInvoice: (order: OrderRecord) => void;
  onCustomerCancelOrder: (orderId: string, reason: string) => void;
  onRaiseTicket: (ticket: SupportTicket) => void;
  onCustomerReplyTicket?: (ticketId: string, replyText: string) => void;
  onSubmitReturnProof: (req: ReturnRequest) => void;
  onRateProduct: (
    productId: string,
    rating: number,
    comment: string,
    photos?: string[],
    orderId?: string
  ) => void;
  onOpenProduct?: (product: Product) => void;
  walletBalance?: number;
  referralEnabled?: boolean;
  referralRewardAmount?: number;
  onOpenReferEarn?: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type HelpSubModalState =
  | { type: 'closed' }
  | { type: 'menu'; order: OrderRecord }
  | { type: 'ticket'; order: OrderRecord }
  | { type: 'return'; order: OrderRecord };

export const CustomerModal: React.FC<CustomerModalProps> = ({
  open,
  storeName = 'ZIVOKAM',
  lang = 'en',
  user,
  orders,
  products,
  tickets,
  returnRequests,
  lifecycleConfig,
  savedAddresses = [],
  onSaveAddress,
  onDeleteAddress,
  onSelectSavedAddress,
  onClose,
  onLogin,
  onLogout,
  onOpenInvoice,
  onCustomerCancelOrder,
  onRaiseTicket,
  onCustomerReplyTicket,
  onSubmitReturnProof,
  onRateProduct,
  onOpenProduct,
  walletBalance = 0,
  referralEnabled = true,
  referralRewardAmount = 100,
  onOpenReferEarn,
  onToast,
}) => {
  const t = UI_DICT[lang];
  const [loginName, setLoginName] = useState('');
  const [loginPhone, setLoginPhone] = useState('');

  const [showAddAddress, setShowAddAddress] = useState(false);
  const [addrLabel, setAddrLabel] = useState<'Home' | 'Work' | 'Other'>('Home');
  const [addrForm, setAddrForm] = useState<StructuredAddress>({ ...EMPTY_STRUCTURED_ADDRESS });

  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const [ratingOrderId, setRatingOrderId] = useState<string | null>(null);
  const [rateProductId, setRateProductId] = useState<string>('');
  const [rateStars, setRateStars] = useState(5);
  const [rateNote, setRateNote] = useState('');
  const [ratePhotos, setRatePhotos] = useState<string[]>([]);
  const [compressingReviewPhotos, setCompressingReviewPhotos] = useState(false);

  const handleReviewPhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const remaining = Math.max(0, 3 - ratePhotos.length);
    if (remaining <= 0) {
      onToast(t.photoLimitMsg, 'info');
      return;
    }
    setCompressingReviewPhotos(true);
    const chosen = files.slice(0, remaining);
    const compressed = await Promise.all(chosen.map((f) => compressReviewPhotoToDataUrl(f, 640)));
    setRatePhotos((prev) => [...prev, ...compressed.filter(Boolean)].slice(0, 3));
    setCompressingReviewPhotos(false);
    if (files.length > remaining) {
      onToast(t.photoLimitMsg, 'info');
    }
  };

  const [helpModal, setHelpModal] = useState<HelpSubModalState>({ type: 'closed' });
  const [ticketTopic, setTicketTopic] = useState('Delivery / Package Issue');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketReplyDrafts, setTicketReplyDrafts] = useState<Record<string, string>>({});

  const [retReason, setRetReason] = useState('');
  const [retNote, setRetNote] = useState('');
  const [retPhotos, setRetPhotos] = useState<(File | null)[]>([null, null, null, null]);
  const [retVideo, setRetVideo] = useState<File | null>(null);
  const [retError, setRetError] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);

  if (!open) return null;

  const handleLoginSubmit = () => {
    const cleanName = loginName.trim();
    const cleanPhone = loginPhone.trim();
    if (!cleanName) {
      onToast(
        lang === 'hi' ? 'कृपया अपना पूरा नाम लिखें' : 'Please enter your Full Name',
        'error'
      );
      return;
    }
    if (!/^\d{10}$/.test(cleanPhone)) {
      onToast(
        lang === 'hi'
          ? 'कृपया सही 10-अंकों का मोबाइल नंबर दर्ज करें'
          : 'Please enter a valid 10-digit Mobile Number',
        'error'
      );
      return;
    }
    onLogin({ name: cleanName, phone: cleanPhone });
    setLoginName('');
    setLoginPhone('');
  };

  const myOrders = user
    ? orders.filter((o) => o.customer_phone === user.phone)
    : [];

  const handleConfirmCancel = (orderId: string) => {
    const reason =
      cancelReason.trim() ||
      (lang === 'hi' ? 'ग्राहक द्वारा रद्द किया गया' : 'Cancelled by customer');
    onCustomerCancelOrder(orderId, reason);
    setCancellingOrderId(null);
    setCancelReason('');
  };

  const handleTicketFormSubmit = (e: React.FormEvent, ord: OrderRecord) => {
    e.preventDefault();
    if (!ticketMessage.trim()) return;
    const newTicket: SupportTicket = {
      id: 'TKT-' + Date.now().toString().slice(-6),
      orderId: ord.id,
      customerName: user?.name || ord.customer_name || 'Customer',
      customerPhone: user?.phone || ord.customer_phone || '',
      topic: ticketTopic,
      message: ticketMessage.trim(),
      status: 'Open',
      createdAt: new Date().toISOString(),
    };
    onRaiseTicket(newTicket);
    setTicketMessage('');
    setHelpModal({ type: 'closed' });
  };

  const handleReturnFormSubmit = async (e: React.FormEvent, ord: OrderRecord) => {
    e.preventDefault();
    if (!retReason) {
      setRetError(t.selectReturnReasonErr);
      return;
    }
    const validPhotos = retPhotos.filter((f): f is File => Boolean(f));
    if (validPhotos.length < 4 || !retVideo) {
      setRetError(t.proofRequiredErr);
      return;
    }

    setRetError('');
    setSubmittingReturn(true);

    const photoPreviews: ReturnPhotoPreview[] = await Promise.all(
      validPhotos.map(async (f, idx) => ({
        label: `Photo ${idx + 1}`,
        name: f.name,
        sizeKB: Math.round(f.size / 1024),
        dataUrl: await readFileAsDataUrl(f),
      }))
    );

    let videoDataUrl = '';
    if (retVideo.size <= 15 * 1024 * 1024) {
      videoDataUrl = await readFileAsDataUrl(retVideo);
    }

    const reqObj: ReturnRequest = {
      id: 'RET-' + Date.now().toString().slice(-6),
      orderId: ord.id,
      customerName: user?.name || ord.customer_name || 'Customer',
      customerPhone: user?.phone || ord.customer_phone || '',
      reason: retReason,
      note: retNote.trim(),
      photosCount: validPhotos.length,
      photoPreviews,
      videoName: retVideo.name,
      videoSizeMB: (retVideo.size / (1024 * 1024)).toFixed(2),
      videoDataUrl,
      status: 'Return Requested',
      rejectReason: '',
      createdAt: new Date().toISOString(),
    };

    onSubmitReturnProof(reqObj);
    setSubmittingReturn(false);
    setRetReason('');
    setRetNote('');
    setRetPhotos([null, null, null, null]);
    setRetVideo(null);
    setHelpModal({ type: 'closed' });
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="bg-white rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl animate-modal my-auto max-h-[92vh] flex flex-col border border-slate-200">
          <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-amber-400" />
              <h3 className="font-bold text-base">
                {user ? t.myAccountOrders : t.quickLoginTitle}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close customer modal"
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 overflow-y-auto space-y-5">
            {!user ? (
              <div className="space-y-4">
                <div className="p-3 rounded-xl bg-brand-soft border border-orange-200 text-xs text-slate-800">
                  {t.quickLoginInfo}
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      {t.fullName}
                    </label>
                    <input
                      type="text"
                      value={loginName}
                      onChange={(e) => setLoginName(e.target.value)}
                      placeholder={t.enterFullName}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-brand"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      {t.mobileNumberLabel}
                    </label>
                    <input
                      type="tel"
                      maxLength={10}
                      value={loginPhone}
                      onChange={(e) => setLoginPhone(e.target.value.replace(/[^0-9]/g, ''))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleLoginSubmit();
                      }}
                      placeholder="9876543210"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-brand"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLoginSubmit}
                  className="w-full py-3 rounded-xl bg-brand text-white font-bold text-sm"
                >
                  {t.continueBtn}
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-semibold text-emerald-700">
                        {t.loggedInLabel}
                      </span>
                      <h4 className="font-bold text-slate-900 text-base mt-0.5">{user.name}</h4>
                      <p className="text-xs text-slate-500 font-medium">+91 {user.phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={onLogout}
                      className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{t.logout}</span>
                    </button>
                  </div>

                  {/* Shopping Wallet & Refer & Earn Card */}
                  <div className="p-3 rounded-xl bg-gradient-to-r from-emerald-950 to-slate-900 text-white flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                        <Wallet className="w-4 h-4 text-emerald-300" />
                      </div>
                      <div className="tabular-nums">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 block">
                          {t.walletBalanceLabel}
                        </span>
                        <span className="text-base font-extrabold text-white">₹{walletBalance}</span>
                      </div>
                    </div>
                    {referralEnabled && onOpenReferEarn && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenReferEarn();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[11px] inline-flex items-center gap-1.5 shrink-0"
                      >
                        <Gift className="w-3.5 h-3.5" />
                        <span>
                          {lang === 'hi'
                            ? `रेफर करें और ₹${referralRewardAmount} कमाएं`
                            : `Refer & Earn ₹${referralRewardAmount}`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Saved Addresses Section */}
                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-brand" />
                      <span>
                        {t.savedAddressesTitle} ({savedAddresses.length})
                      </span>
                    </h4>
                    {onSaveAddress && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!showAddAddress) {
                            setAddrLabel('Home');
                            setAddrForm({
                              ...EMPTY_STRUCTURED_ADDRESS,
                              contactName: user.name,
                              contactPhone: user.phone,
                            });
                          }
                          setShowAddAddress((v) => !v);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold flex items-center gap-1"
                      >
                        {showAddAddress ? (
                          <span>{t.cancelBtn}</span>
                        ) : (
                          <>
                            <Plus className="w-3 h-3" />
                            <span>{t.addNewAddressBtn.replace(/^\+\s*/, '')}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {showAddAddress && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                      <div className="flex flex-wrap gap-1.5">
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
                            onClick={() => setAddrLabel(chip.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                              addrLabel === chip.id
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={addrForm.contactName}
                          onChange={(e) =>
                            setAddrForm((p) => ({ ...p, contactName: e.target.value }))
                          }
                          placeholder={t.receiverName}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg outline-none focus:border-brand"
                        />
                        <input
                          type="tel"
                          maxLength={10}
                          value={addrForm.contactPhone}
                          onChange={(e) =>
                            setAddrForm((p) => ({
                              ...p,
                              contactPhone: e.target.value.replace(/[^0-9]/g, ''),
                            }))
                          }
                          placeholder={t.mobile10Digit}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg outline-none focus:border-brand"
                        />
                      </div>

                      <input
                        type="text"
                        value={addrForm.house}
                        onChange={(e) => setAddrForm((p) => ({ ...p, house: e.target.value }))}
                        placeholder={t.flatHouse}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg outline-none focus:border-brand"
                      />

                      <input
                        type="text"
                        value={addrForm.street}
                        onChange={(e) => setAddrForm((p) => ({ ...p, street: e.target.value }))}
                        placeholder={t.streetArea}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg outline-none focus:border-brand"
                      />

                      <input
                        type="text"
                        value={addrForm.landmark}
                        onChange={(e) => setAddrForm((p) => ({ ...p, landmark: e.target.value }))}
                        placeholder={t.landmarkOptional}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg outline-none focus:border-brand"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={addrForm.city}
                          onChange={(e) => setAddrForm((p) => ({ ...p, city: e.target.value }))}
                          placeholder={t.cityTown}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg outline-none focus:border-brand"
                        />
                        <input
                          type="text"
                          value={addrForm.state}
                          onChange={(e) => setAddrForm((p) => ({ ...p, state: e.target.value }))}
                          placeholder={t.state}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg outline-none focus:border-brand"
                        />
                        <input
                          type="text"
                          maxLength={6}
                          value={addrForm.pincode}
                          onChange={(e) =>
                            setAddrForm((p) => ({
                              ...p,
                              pincode: e.target.value.replace(/[^0-9]/g, ''),
                            }))
                          }
                          placeholder={t.pincode6Digit}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg outline-none focus:border-brand"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (
                            !addrForm.contactName.trim() ||
                            !/^\d{10}$/.test(addrForm.contactPhone.trim()) ||
                            !addrForm.house.trim() ||
                            !addrForm.street.trim() ||
                            !addrForm.city.trim() ||
                            !addrForm.state.trim() ||
                            !/^\d{6}$/.test(addrForm.pincode.trim())
                          ) {
                            onToast(
                              lang === 'hi'
                                ? 'कृपया पूरा पता, 10-अंकों का मोबाइल और 6-अंकों का पिनकोड भरें'
                                : 'Please complete all required address fields (10-digit mobile & 6-digit pincode)',
                              'error'
                            );
                            return;
                          }
                          onSaveAddress?.({ ...addrForm, label: addrLabel });
                          setShowAddAddress(false);
                        }}
                        className="w-full py-2.5 rounded-lg bg-brand text-white text-xs font-bold hover:opacity-95 transition"
                      >
                        {t.saveAddressBtn}
                      </button>
                    </div>
                  )}

                  {savedAddresses.length === 0 ? (
                    !showAddAddress && (
                      <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-200">
                        {t.noSavedAddressesHint}
                      </p>
                    )
                  ) : (
                    <div className="space-y-2">
                      {savedAddresses.map((sa, idx) => {
                        const lbl = sa.label || 'Home';
                        return (
                          <div
                            key={`${sa.id}-${idx}`}
                            className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-2.5"
                          >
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
                                {sa.isDefault && (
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
                            <div className="flex items-center gap-1 shrink-0">
                              {onSelectSavedAddress && !sa.isDefault && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectSavedAddress(sa);
                                    onToast(
                                      lang === 'hi'
                                        ? 'यह पता डिलीवरी के लिए चुन लिया गया'
                                        : 'Address selected for delivery',
                                      'success'
                                    );
                                  }}
                                  className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-700 hover:border-brand hover:text-brand"
                                >
                                  {lang === 'hi' ? 'चुनें' : 'Use'}
                                </button>
                              )}
                              {onDeleteAddress && !sa.id.startsWith('ord-') && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteAddress(sa.id)}
                                  aria-label="Delete saved address"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="text-sm font-bold text-slate-900 mb-3">
                    {t.myOrdersReturnsInvoices}
                  </h4>

                  {myOrders.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-6 bg-slate-50 rounded-xl border border-slate-200">
                      {t.noOrdersFound}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {myOrders.map((ord, ordIdx) => {
                        const dateFmt = formatDateIN(ord.created_at);
                        const allowCancel = canCustomerCancelOrder(
                          ord,
                          lifecycleConfig.allowCancelUpToStage
                        );
                        const isCancelledByAdmin =
                          ord.status === 'Cancelled' && ord.cancelled_by === 'Admin';
                        const displayStatus = isCancelledByAdmin
                          ? t.cancelledByAdmin
                          : localizeOrderStatus(ord.status, lang);
                        const retObj =
                          ord.return_request ||
                          returnRequests.find((r) => String(r.orderId) === String(ord.id));
                        const retStatus = getReturnEligibility(ord, lifecycleConfig, lang);
                        const orderTickets = tickets.filter(
                          (tkt) => String(tkt.orderId) === String(ord.id)
                        );
                        const reviewableProducts = Array.from(
                          new Map(
                            ord.items
                              .map((it) =>
                                products.find(
                                  (p) => String(p.id) === String(it.id) || p.title === it.title
                                )
                              )
                              .filter((p): p is Product => Boolean(p))
                              .map((p) => [p.id, p])
                          ).values()
                        );
                        const firstProd = reviewableProducts[0];
                        const hasReviewedOrder =
                          reviewableProducts.length > 0 &&
                          reviewableProducts.every((p) =>
                            (p.reviews || []).some((r) => String(r.orderId || '') === String(ord.id))
                          );

                        return (
                          <div
                            key={`${ord.id}-${ordIdx}`}
                            className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-slate-500">
                                <span className="font-mono font-bold text-slate-900">{ord.id}</span>
                                <span aria-hidden="true">·</span>
                                <span>{dateFmt}</span>
                              </div>
                              <span
                                className={`font-bold text-xs ${
                                  ord.status === 'Cancelled'
                                    ? 'text-rose-700'
                                    : ord.status === 'Delivered' || ord.status === 'Return Approved'
                                    ? 'text-emerald-700'
                                    : 'text-slate-800'
                                }`}
                              >
                                {displayStatus}
                              </span>
                            </div>

                            {/* Items (Clickable to re-open Product & Reviews) */}
                            <div className="space-y-1.5">
                              {ord.items.map((item, idx) => {
                                const matchedProd = products.find(
                                  (p) => String(p.id) === String(item.id) || p.title === item.title
                                );
                                const imgSrc = item.image || matchedProd?.images?.[0] || '';
                                const canOpenProd = Boolean(matchedProd && onOpenProduct);
                                return (
                                  <button
                                    type="button"
                                    key={`${item.id}-${idx}`}
                                    onClick={() => {
                                      if (matchedProd && onOpenProduct) {
                                        onOpenProduct(matchedProd);
                                      } else {
                                        onToast(
                                          lang === 'hi'
                                            ? 'यह प्रोडक्ट अभी स्टोर कैटलॉग में उपलब्ध नहीं है'
                                            : 'This product is no longer in the live catalog',
                                          'info'
                                        );
                                      }
                                    }}
                                    className={`w-full text-left flex items-center gap-3 bg-slate-50 border border-slate-200/80 rounded-xl p-2 transition ${
                                      canOpenProd
                                        ? 'hover:bg-slate-100 hover:border-slate-300 cursor-pointer group'
                                        : 'cursor-default'
                                    }`}
                                  >
                                    <SafeImage
                                      src={imgSrc}
                                      alt={item.title}
                                      className="w-12 h-12 rounded-lg object-contain p-0.5 border border-slate-200 bg-white shrink-0"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <p className="font-bold text-slate-800 text-xs leading-snug break-words group-hover:text-brand transition">
                                        {item.title}
                                      </p>
                                      {(item.selectedColor || item.selectedSize) && (
                                        <p className="text-[11px] font-semibold text-slate-600 mt-0.5 flex flex-wrap items-center gap-1.5">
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
                                        </p>
                                      )}
                                      <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                                        {t.qtyLabel}{' '}
                                        <strong className="text-slate-700">{item.qty}</strong> × ₹
                                        {item.price} ={' '}
                                        <strong className="text-slate-900">
                                          ₹{item.price * item.qty}
                                        </strong>
                                      </p>
                                      {canOpenProd && (
                                        <p className="text-[10px] font-semibold text-brand mt-0.5">
                                          {t.viewProductReviewsHint}
                                        </p>
                                      )}
                                    </div>
                                    {canOpenProd && (
                                      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-brand group-hover:translate-x-0.5 transition shrink-0" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>

                            {/* Delivery Address */}
                            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                              <p className="text-[11px] font-bold text-slate-600">
                                {t.deliveryAddress}
                              </p>
                              <p className="text-[11px] text-slate-700 leading-relaxed">
                                {ord.delivery_address || t.notProvided}
                              </p>
                            </div>

                            {/* Live Order Progress & Dated Milestone Stepper */}
                            {ord.status !== 'Cancelled' && (() => {
                              const baseIso = ord.created_at || new Date().toISOString();
                              const shippedIso = ord.shipped_at || addDaysIso(baseIso, 2);
                              const estDeliveryIso = ord.delivered_at || addDaysIso(baseIso, 5);
                              const orderedDate = formatDayMonthIN(baseIso);
                              const shippedDate = formatDayMonthIN(shippedIso);
                              const outDate = formatDayMonthIN(estDeliveryIso);
                              const deliveryDate = formatDayMonthIN(estDeliveryIso);
                              const deliveryHeadlineDate = formatWeekdayDateIN(estDeliveryIso);

                              const isDelivered =
                                ord.status === 'Delivered' ||
                                ord.status === 'Return Requested' ||
                                ord.status === 'Return Approved';
                              const isShipped = ord.status === 'Shipped';
                              const isConfirmed = ord.status === 'Confirmed';

                              const completedNodes = isDelivered
                                ? 4
                                : isShipped
                                ? 2
                                : 1;
                              const barFillPct = isDelivered
                                ? 100
                                : isShipped
                                ? 62
                                : isConfirmed
                                ? 28
                                : 14;

                              const statusHead = isDelivered
                                ? t.orderDeliveredHead
                                : isShipped
                                ? t.orderShippedHead
                                : isConfirmed
                                ? t.orderConfirmedHead
                                : t.orderPlacedHead;

                              const bubbleLabel = isDelivered
                                ? t.bubbleDelivered
                                : isShipped
                                ? t.bubbleShipped
                                : isConfirmed
                                ? t.bubbleConfirmed
                                : t.bubblePending;

                              const bubblePosClass = isDelivered
                                ? 'right-1'
                                : isShipped
                                ? 'left-1/2 -translate-x-1/2'
                                : 'left-1';

                              const trackUrl = buildCourierTrackingUrl(
                                ord.courier_name,
                                ord.tracking_id,
                                ord.tracking_url
                              );
                              const hasTracking = Boolean(
                                ord.courier_name || ord.tracking_id || ord.tracking_url
                              );

                              const milestones = [
                                { label: t.stepOrdered, date: orderedDate },
                                { label: t.stepShipped, date: shippedDate },
                                { label: t.stepOutForDelivery, date: outDate },
                                { label: t.stepDelivered, date: deliveryDate },
                              ];

                              return (
                                <div className="p-3.5 rounded-xl bg-slate-50/90 border border-slate-200 space-y-3">
                                  {/* Summary Headline Row */}
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div className="relative w-9 h-9 rounded-lg bg-amber-100/90 border border-amber-200 flex items-center justify-center shrink-0">
                                        <Package className="w-4 h-4 text-amber-700" />
                                        <span className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                                        </span>
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs font-extrabold text-slate-900 leading-tight">
                                          {statusHead}
                                        </p>
                                        <p className="text-[11px] font-medium text-slate-600 mt-0.5">
                                          {isDelivered ? t.deliveredOnPrefix : t.deliveryByPrefix}{' '}
                                          <strong className="text-slate-800">
                                            {deliveryHeadlineDate}
                                          </strong>
                                        </p>
                                      </div>
                                    </div>
                                    {ord.shipped_at && (
                                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md shrink-0">
                                        {t.dispatched} {formatDateTimeIN(ord.shipped_at)}
                                      </span>
                                    )}
                                  </div>

                                  {/* Floating Callout Bubble */}
                                  <div className="relative pt-8 pb-0.5">
                                    <div
                                      className={`absolute top-0 ${bubblePosClass} z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 text-white text-[11px] font-bold shadow-md`}
                                    >
                                      <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                                      <span className="whitespace-nowrap">{bubbleLabel}</span>
                                      <span
                                        aria-hidden="true"
                                        className="w-2 h-2 bg-slate-800 rotate-45 absolute -bottom-1 left-5"
                                      />
                                    </div>

                                    {/* Track Line & Moving Truck */}
                                    <div className="relative px-[12.5%]">
                                      <div className="relative h-1 bg-slate-200 rounded-full">
                                        <div
                                          className="absolute inset-y-0 left-0 bg-emerald-600 rounded-full transition-all duration-300"
                                          style={{ width: `${barFillPct}%` }}
                                        />
                                        {!isDelivered && (
                                          <div
                                            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 bg-white px-1 py-0.5 rounded-md border border-sky-200 shadow-xs transition-all duration-300"
                                            style={{ left: `${barFillPct}%` }}
                                          >
                                            <Truck className="w-3 h-3 text-sky-600" />
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    {/* 4 Circular Milestone Nodes + Labels + Dates */}
                                    <div className="grid grid-cols-4 gap-1 -mt-2.5 relative z-10">
                                      {milestones.map((m, idx) => {
                                        const done = idx < completedNodes;
                                        return (
                                          <div
                                            key={`${m.label}-${idx}`}
                                            className="flex flex-col items-center text-center min-w-0"
                                          >
                                            <div
                                              className={`w-4 h-4 rounded-full flex items-center justify-center border-2 border-white shadow-xs ${
                                                done
                                                  ? 'bg-emerald-600 text-white'
                                                  : 'bg-slate-300 text-white'
                                              }`}
                                            >
                                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                                            </div>
                                            <span
                                              className={`text-[10px] font-bold leading-tight mt-1.5 ${
                                                done ? 'text-slate-900' : 'text-slate-600'
                                              }`}
                                            >
                                              {m.label}
                                            </span>
                                            <span className="text-[10px] font-medium text-slate-500 mt-0.5 tabular-nums">
                                              {m.date}
                                            </span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {hasTracking ? (
                                    <div className="p-2.5 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                                      <div className="space-y-0.5 text-[11px]">
                                        {ord.courier_name && (
                                          <p className="text-slate-700">
                                            <strong>{t.deliveryAppCourier}</strong>{' '}
                                            <span className="font-bold text-slate-900">
                                              {ord.courier_name}
                                            </span>
                                          </p>
                                        )}
                                        {ord.tracking_id && (
                                          <p className="text-slate-700 flex items-center gap-1.5 flex-wrap">
                                            <strong>{t.trackingAwbId}</strong>
                                            <span className="font-mono font-bold text-slate-900 select-all">
                                              {ord.tracking_id}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={async () => {
                                                const ok = await copyTextToClipboard(
                                                  ord.tracking_id || ''
                                                );
                                                onToast(
                                                  ok ? t.trackingCopied : t.copyFailedManual,
                                                  ok ? 'success' : 'error'
                                                );
                                              }}
                                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold"
                                            >
                                              <Copy className="w-2.5 h-2.5" />
                                              <span>{t.copy}</span>
                                            </button>
                                          </p>
                                        )}
                                      </div>

                                      {trackUrl && (
                                        <a
                                          href={trackUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-[11px] inline-flex items-center gap-1.5 shrink-0 transition"
                                        >
                                          <span>{t.trackLive}</span>
                                          <ExternalLink className="w-3 h-3" />
                                        </a>
                                      )}
                                    </div>
                                  ) : (
                                    <p className="text-[11px] text-slate-600">
                                      {ord.status === 'Shipped'
                                        ? t.parcelDispatchedShortly
                                        : t.trackingAfterDispatch}
                                    </p>
                                  )}
                                </div>
                              );
                            })()}

                            {/* Cancellation Reason Notice */}
                            {ord.status === 'Cancelled' && (
                              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] space-y-0.5">
                                <p className="font-bold">
                                  {isCancelledByAdmin ? t.cancelledByAdmin : t.orderCancelled}
                                </p>
                                <p>
                                  <strong>{t.reasonLabel}</strong>{' '}
                                  {ord.cancel_reason ||
                                    (isCancelledByAdmin
                                      ? t.cancelledByAdminDesc
                                      : t.cancelledByCustomerDesc)}
                                </p>
                              </div>
                            )}

                            {/* Return Rejected Notice */}
                            {retObj?.status === 'Return Rejected' && retObj.rejectReason && (
                              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] space-y-0.5">
                                <p className="font-bold">{t.returnRejected}</p>
                                <p>
                                  <strong>{t.reasonLabel}</strong> {retObj.rejectReason}
                                </p>
                              </div>
                            )}

                            {/* Return Approved Instructions */}
                            {(ord.return_approve_note || retObj?.approveNote) && (
                              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-950 space-y-0.5">
                                <p className="font-bold text-emerald-900">
                                  {ord.return_approve_company ||
                                    retObj?.approveCompany ||
                                    'ZIVOKAM CLOTHES'}{' '}
                                  — {t.returnInstructions}
                                </p>
                                <p className="leading-relaxed">
                                  {ord.return_approve_note || retObj?.approveNote}
                                </p>
                              </div>
                            )}

                            {/* Delivered Help Bar */}
                            {ord.status === 'Delivered' && (
                              <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="text-[11px]">
                                    <span className="font-bold text-emerald-900">
                                      {t.deliveredLabel}
                                    </span>
                                    {ord.delivered_at && (
                                      <span className="text-slate-600 ml-1.5">
                                        ({formatDateTimeIN(ord.delivered_at)})
                                      </span>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setTicketMessage('');
                                      setRetError('');
                                      setHelpModal({ type: 'menu', order: ord });
                                    }}
                                    className="px-3 py-1 rounded-lg bg-slate-900 text-white font-bold text-[11px]"
                                  >
                                    {t.helpReturn}
                                  </button>
                                </div>
                                <p
                                  className={`text-[11px] ${
                                    retStatus.eligible
                                      ? 'text-slate-600'
                                      : 'text-rose-700 font-semibold'
                                  }`}
                                >
                                  {retStatus.reason}
                                </p>
                              </div>
                            )}

                            {/* Delivered Photo Review Callout */}
                            {ord.status === 'Delivered' && firstProd && ratingOrderId !== ord.id && (
                              <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-[11px] font-bold text-amber-950 flex items-center gap-1.5">
                                    <Camera className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                    <span>{t.deliveredReviewPromptTitle}</span>
                                  </p>
                                  <p className="text-[10px] text-amber-800/90 mt-0.5">
                                    {t.deliveredReviewPromptDesc}
                                  </p>
                                </div>
                                {hasReviewedOrder ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>{t.alreadyReviewedTag}</span>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRatingOrderId(ord.id);
                                      setRateProductId(firstProd.id);
                                      setRateStars(5);
                                      setRateNote('');
                                      setRatePhotos([]);
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-[11px] inline-flex items-center gap-1.5 shrink-0"
                                  >
                                    <Star className="w-3.5 h-3.5 fill-slate-950" />
                                    <span>{t.writePhotoReviewBtn}</span>
                                  </button>
                                )}
                              </div>
                            )}

                            {/* Support Ticket Live Two-Way Conversation */}
                            {orderTickets.length > 0 && (
                              <div className="space-y-2">
                                {orderTickets.map((tkt, idx) => {
                                  const thread = getCustomerTicketThread(tkt);
                                  const isResolved = tkt.status === 'Resolved';
                                  const draft = ticketReplyDrafts[tkt.id] || '';

                                  const submitCustomerReply = () => {
                                    const clean = draft.trim();
                                    if (!clean || !onCustomerReplyTicket) return;
                                    onCustomerReplyTicket(tkt.id, clean);
                                    setTicketReplyDrafts((prev) => ({ ...prev, [tkt.id]: '' }));
                                  };

                                  return (
                                    <div
                                      key={`${tkt.id}-${idx}`}
                                      className={`p-3 rounded-xl border text-[11px] space-y-2.5 ${
                                        isResolved
                                          ? 'bg-emerald-50/40 border-emerald-200 text-slate-800'
                                          : 'bg-sky-50/50 border-sky-200 text-slate-800'
                                      }`}
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-bold text-slate-900 inline-flex items-center gap-1.5">
                                          <MessageSquare className="w-3.5 h-3.5 text-brand" />
                                          <span>
                                            {t.supportTicketLabel} {tkt.id} ({tkt.topic})
                                          </span>
                                        </span>
                                        <span
                                          className={`font-extrabold px-2 py-0.5 rounded-md text-[10px] ${
                                            isResolved
                                              ? 'bg-emerald-100 text-emerald-800'
                                              : tkt.status === 'Replied'
                                              ? 'bg-sky-100 text-sky-800'
                                              : 'bg-amber-100 text-amber-800'
                                          }`}
                                        >
                                          {isResolved
                                            ? lang === 'hi'
                                              ? 'सुलझाया गया · चैट बंद'
                                              : 'Resolved · Closed'
                                            : tkt.status === 'Replied'
                                            ? t.adminReplied
                                            : `${t.openStatus} Conversation`}
                                        </span>
                                      </div>

                                      {/* Live Chat Bubbles */}
                                      <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                                        {thread.map((msg) => {
                                          const isCustomer = msg.sender === 'customer';
                                          return (
                                            <div
                                              key={msg.id}
                                              className={`flex ${
                                                isCustomer ? 'justify-end' : 'justify-start'
                                              }`}
                                            >
                                              <div
                                                className={`max-w-[85%] rounded-xl px-2.5 py-2 border ${
                                                  isCustomer
                                                    ? 'bg-slate-900 text-white border-slate-900'
                                                    : 'bg-white text-slate-900 border-emerald-200'
                                                }`}
                                              >
                                                <div className="flex items-center justify-between gap-2 mb-0.5">
                                                  <span
                                                    className={`text-[10px] font-bold ${
                                                      isCustomer
                                                        ? 'text-amber-300'
                                                        : 'text-emerald-700'
                                                    }`}
                                                  >
                                                    {isCustomer
                                                      ? lang === 'hi'
                                                        ? 'आप'
                                                        : 'You'
                                                      : msg.senderName || 'ZIVOKAM Support'}
                                                  </span>
                                                  <span
                                                    className={`text-[9px] tabular-nums ${
                                                      isCustomer
                                                        ? 'text-slate-300'
                                                        : 'text-slate-400'
                                                    }`}
                                                  >
                                                    {formatDateTimeIN(msg.createdAt)}
                                                  </span>
                                                </div>
                                                <p className="whitespace-pre-wrap leading-relaxed">
                                                  {msg.text}
                                                </p>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>

                                      {isResolved ? (
                                        <div className="p-2 rounded-lg bg-emerald-100/80 border border-emerald-200 text-emerald-950 font-semibold flex items-center gap-1.5">
                                          <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                          <span>
                                            {lang === 'hi'
                                              ? 'एडमिन ने इस टिकट को Resolved चिह्नित कर दिया है। नई मदद के लिए नया टिकट बनाएं।'
                                              : 'Marked Resolved by Admin · Conversation Closed. Raise a new ticket if you need further help.'}
                                          </span>
                                        </div>
                                      ) : (
                                        onCustomerReplyTicket && (
                                          <div className="flex items-center gap-1.5 pt-1">
                                            <input
                                              type="text"
                                              value={draft}
                                              onChange={(e) =>
                                                setTicketReplyDrafts((prev) => ({
                                                  ...prev,
                                                  [tkt.id]: e.target.value,
                                                }))
                                              }
                                              onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                  e.preventDefault();
                                                  submitCustomerReply();
                                                }
                                              }}
                                              placeholder={
                                                lang === 'hi'
                                                  ? 'सपोर्ट टीम को जवाब लिखें...'
                                                  : 'Reply in this conversation...'
                                              }
                                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[11px] text-slate-900 outline-none focus:border-brand"
                                            />
                                            <button
                                              type="button"
                                              onClick={submitCustomerReply}
                                              disabled={!draft.trim()}
                                              className="px-3 py-1.5 rounded-lg bg-brand disabled:opacity-50 text-white font-bold text-[11px] inline-flex items-center gap-1 shrink-0"
                                            >
                                              <Send className="w-3 h-3" />
                                              <span>{lang === 'hi' ? 'भेजें' : 'Send'}</span>
                                            </button>
                                          </div>
                                        )
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* Inline Cancel Form */}
                            {allowCancel && cancellingOrderId === ord.id && (
                              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                                <p className="font-bold text-rose-900">
                                  {t.reasonToCancel(ord.id)}
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {(lang === 'hi'
                                    ? [
                                        'गलती से ऑर्डर हो गया',
                                        'पता / मोबाइल बदलना है',
                                        'कहीं और सस्ता मिल गया',
                                        'डिलीवरी में समय ज़्यादा लग रहा है',
                                      ]
                                    : [
                                        'Ordered by mistake',
                                        'Need to change delivery address',
                                        'Found better price / changed mind',
                                        'Delivery taking too long',
                                      ]
                                  ).map((preset) => (
                                    <button
                                      key={preset}
                                      type="button"
                                      onClick={() => setCancelReason(preset)}
                                      className={`px-2 py-1 rounded-lg border text-[10px] font-bold transition ${
                                        cancelReason === preset
                                          ? 'bg-rose-600 text-white border-rose-600'
                                          : 'bg-white text-rose-800 border-rose-200 hover:bg-rose-100'
                                      }`}
                                    >
                                      {preset}
                                    </button>
                                  ))}
                                </div>
                                <input
                                  type="text"
                                  value={cancelReason}
                                  onChange={(e) => setCancelReason(e.target.value)}
                                  placeholder={t.cancelReasonPlaceholder}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white outline-none"
                                />
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleConfirmCancel(ord.id)}
                                    className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold"
                                  >
                                    {t.confirmCancel}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setCancellingOrderId(null)}
                                    className="px-3 py-1 rounded-lg bg-white text-slate-700 font-bold border border-slate-200"
                                  >
                                    {t.close}
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Inline Photo Review Form */}
                            {ratingOrderId === ord.id && reviewableProducts.length > 0 && (() => {
                              const activeTargetProd =
                                reviewableProducts.find((p) => p.id === rateProductId) || firstProd!;
                              return (
                                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="font-bold text-slate-900">
                                      {t.ratePrefix} — {activeTargetProd.title}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRatingOrderId(null);
                                        setRatePhotos([]);
                                      }}
                                      aria-label={t.close}
                                      className="text-slate-500 hover:text-slate-800"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>

                                  {reviewableProducts.length > 1 && (
                                    <div>
                                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                                        {t.selectItemToReview}
                                      </label>
                                      <select
                                        value={activeTargetProd.id}
                                        onChange={(e) => setRateProductId(e.target.value)}
                                        className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white font-semibold"
                                      >
                                        {reviewableProducts.map((rp, idx) => {
                                          const done = (rp.reviews || []).some(
                                            (r) => String(r.orderId || '') === String(ord.id)
                                          );
                                          return (
                                            <option key={`${rp.id}-${idx}`} value={rp.id}>
                                              {rp.title} {done ? `(${t.alreadyReviewedTag})` : ''}
                                            </option>
                                          );
                                        })}
                                      </select>
                                    </div>
                                  )}

                                  {/* Interactive 5-Star Picker */}
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {[1, 2, 3, 4, 5].map((starVal) => (
                                      <button
                                        key={starVal}
                                        type="button"
                                        onClick={() => setRateStars(starVal)}
                                        aria-label={`${starVal} stars`}
                                        className={`px-2 py-1 rounded-lg border transition inline-flex items-center gap-1 font-bold ${
                                          starVal <= rateStars
                                            ? 'bg-amber-400/20 border-amber-400 text-amber-800'
                                            : 'bg-white border-slate-200 text-slate-400'
                                        }`}
                                      >
                                        <Star
                                          className={`w-3.5 h-3.5 ${
                                            starVal <= rateStars
                                              ? 'fill-amber-500 text-amber-500'
                                              : 'text-slate-300'
                                          }`}
                                        />
                                        <span>{starVal}</span>
                                      </button>
                                    ))}
                                  </div>

                                  <textarea
                                    rows={2}
                                    value={rateNote}
                                    onChange={(e) => setRateNote(e.target.value)}
                                    placeholder={t.feedbackPlaceholder}
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white outline-none focus:border-brand"
                                  />

                                  {/* Photo Attachment Row */}
                                  <div className="space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold text-[11px] inline-flex items-center gap-1.5">
                                        <Camera className="w-3.5 h-3.5 text-brand" />
                                        <span>
                                          {compressingReviewPhotos
                                            ? t.uploadingPhotos
                                            : `${t.addPhotosOptional} (${ratePhotos.length}/3)`}
                                        </span>
                                        <input
                                          type="file"
                                          accept="image/*"
                                          multiple
                                          disabled={
                                            compressingReviewPhotos || ratePhotos.length >= 3
                                          }
                                          onChange={handleReviewPhotoSelect}
                                          className="sr-only"
                                        />
                                      </label>
                                    </div>

                                    {ratePhotos.length > 0 && (
                                      <div className="flex flex-wrap gap-2">
                                        {ratePhotos.map((src, pIdx) => (
                                          <div
                                            key={pIdx}
                                            className="relative w-16 h-16 rounded-lg overflow-hidden border border-slate-300 bg-white"
                                          >
                                            <img
                                              src={src}
                                              alt={`Review upload ${pIdx + 1}`}
                                              className="w-full h-full object-cover"
                                            />
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setRatePhotos((prev) =>
                                                  prev.filter((_, i) => i !== pIdx)
                                                )
                                              }
                                              aria-label="Remove photo"
                                              className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-slate-900/80 text-white text-[10px] flex items-center justify-center"
                                            >
                                              ×
                                            </button>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>

                                  <div className="flex gap-2">
                                    <button
                                      type="button"
                                      disabled={compressingReviewPhotos}
                                      onClick={() => {
                                        onRateProduct(
                                          activeTargetProd.id,
                                          rateStars,
                                          rateNote.trim() ||
                                            (lang === 'hi'
                                              ? 'बढ़िया होलसेल क्वालिटी!'
                                              : 'Great wholesale value!'),
                                          ratePhotos,
                                          ord.id
                                        );
                                        setRatingOrderId(null);
                                        setRateNote('');
                                        setRatePhotos([]);
                                      }}
                                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-60"
                                    >
                                      {t.submitRating}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRatingOrderId(null);
                                        setRatePhotos([]);
                                      }}
                                      className="px-3 py-1.5 rounded-lg bg-white text-slate-700 font-bold border border-slate-200"
                                    >
                                      {t.close}
                                    </button>
                                  </div>
                                </div>
                              );
                            })()}

                            {/* Order Bill Details (Coupons / Wallet / COD Fee) */}
                            {(ord.discount > 0 ||
                              Number(ord.wallet_used ?? 0) > 0 ||
                              Number(ord.cod_fee ?? 0) > 0 ||
                              (ord.coupon_codes && ord.coupon_codes.length > 0)) && (
                              <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] space-y-1 tabular-nums">
                                <div className="flex justify-between text-slate-600">
                                  <span>{t.itemsSubtotal}</span>
                                  <span className="font-semibold">₹{ord.subtotal}</span>
                                </div>
                                {Number(ord.cod_fee ?? 0) > 0 && (
                                  <div className="flex justify-between text-amber-800 font-semibold">
                                    <span>{t.codHandlingFee}</span>
                                    <span>+₹{ord.cod_fee}</span>
                                  </div>
                                )}
                                {ord.discount > 0 && (
                                  <div className="flex justify-between text-emerald-700 font-bold">
                                    <span>
                                      {t.couponDiscount}
                                      {ord.coupon_codes && ord.coupon_codes.length > 0 && (
                                        <span className="ml-1 font-mono text-[10px]">
                                          ({ord.coupon_codes.join(' + ')})
                                        </span>
                                      )}
                                    </span>
                                    <span>-₹{ord.discount}</span>
                                  </div>
                                )}
                                {Number(ord.wallet_used ?? 0) > 0 && (
                                  <div className="flex justify-between text-indigo-700 font-bold">
                                    <span>{t.walletDiscountLabel}</span>
                                    <span>-₹{ord.wallet_used}</span>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Footer Row */}
                            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 tabular-nums">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-slate-900">
                                  {t.totalLabel} ₹{ord.total}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-md font-extrabold text-[10px] uppercase ${
                                    ord.payment_mode === 'COD'
                                      ? 'bg-amber-500 text-slate-950'
                                      : 'bg-emerald-600 text-white'
                                  }`}
                                >
                                  {ord.payment_mode === 'COD' ? 'COD' : `ONLINE · ${ord.payment_mode}`}
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onOpenInvoice(ord)}
                                  className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold text-[11px]"
                                >
                                  {t.invoice}
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const itemLines = ord.items
                                      .map((it) => `• ${it.title} (x${it.qty}) - ₹${it.price * it.qty}`)
                                      .join('\n');
                                    const shareUrl = ord.items[0]
                                      ? buildProductShareUrl(ord.items[0].id)
                                      : buildStoreBaseUrl();
                                    const res = await shareWithFriend({
                                      title: `Order ${ord.id} — ${storeName}`,
                                      text:
                                        lang === 'hi'
                                          ? `${storeName} पर मेरा ऑर्डर देखें (${ord.id}):\n${itemLines}\nकुल: ₹${ord.total}\nयहाँ खरीदें:`
                                          : `Look at my order on ${storeName} (${ord.id}):\n${itemLines}\nTotal: ₹${ord.total}\nShop here:`,
                                      url: shareUrl,
                                    });
                                    if (res === 'copied') {
                                      onToast(
                                        lang === 'hi'
                                          ? 'ऑर्डर विवरण और लिंक कॉपी हो गया! दोस्त के साथ शेयर करें।'
                                          : 'Order details & link copied! Paste to share with your friend.',
                                        'success'
                                      );
                                    } else if (res === 'shared') {
                                      onToast(
                                        lang === 'hi'
                                          ? 'ऑर्डर शेयर किया गया!'
                                          : 'Order shared with friend!',
                                        'success'
                                      );
                                    } else if (res === 'failed') {
                                      onToast(
                                        lang === 'hi'
                                          ? 'क्लिपबोर्ड उपलब्ध नहीं — लिंक हाथ से कॉपी करें।'
                                          : 'Unable to access clipboard — copy link manually.',
                                        'error'
                                      );
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 font-bold text-[11px] inline-flex items-center gap-1"
                                >
                                  <Share2 className="w-3 h-3" />
                                  <span>{t.share}</span>
                                </button>
                                {allowCancel && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCancellingOrderId(ord.id);
                                      setCancelReason('');
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[11px]"
                                  >
                                    {t.cancel}
                                  </button>
                                )}
                                {ord.status === 'Delivered' && firstProd && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRatingOrderId(ord.id);
                                      setRateProductId(firstProd.id);
                                      setRateStars(5);
                                      setRateNote('');
                                      setRatePhotos([]);
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px] inline-flex items-center gap-1"
                                  >
                                    <Star className="w-3 h-3 fill-emerald-600 text-emerald-600" />
                                    <span>{t.rate}</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Help / Ticket / Return Proof Sub-Modal */}
      {helpModal.type !== 'closed' && (
        <div
          className="fixed inset-0 z-[80] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHelpModal({ type: 'closed' });
          }}
        >
          <div className="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {helpModal.type === 'menu' && t.helpSupportTitle(helpModal.order.id)}
                {helpModal.type === 'ticket' && t.raiseTicketTitle(helpModal.order.id)}
                {helpModal.type === 'return' && t.orderReturnProofTitle(helpModal.order.id)}
              </h3>
              <button
                type="button"
                onClick={() => setHelpModal({ type: 'closed' })}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <div className="p-4 space-y-3 max-h-[82vh] overflow-y-auto text-xs text-slate-700">
              {helpModal.type === 'menu' && (
                <>
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1">
                    <p className="font-bold">
                      <strong>{helpModal.order.id}</strong> —{' '}
                      {helpModal.order.delivered_at
                        ? `${t.deliveredOn} ${formatDateTimeIN(helpModal.order.delivered_at)}`
                        : t.orderDelivered}
                    </p>
                    <p className="text-[11px]">{t.raiseSupportOrReturnHint}</p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <p className="font-bold text-slate-900">
                      {t.returnPolicyDays(lifecycleConfig.returnWindowDays)}
                    </p>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      {lifecycleConfig.returnPolicyText}
                    </p>
                    {(() => {
                      const elig = getReturnEligibility(helpModal.order, lifecycleConfig, lang);
                      return (
                        <p
                          className={`text-[11px] font-bold pt-1 ${
                            elig.eligible ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {elig.reason}
                        </p>
                      );
                    })()}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setHelpModal({ type: 'ticket', order: helpModal.order })
                      }
                      className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs"
                    >
                      {t.raiseTicket}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setHelpModal({ type: 'return', order: helpModal.order })
                      }
                      className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs ${
                        getReturnEligibility(helpModal.order, lifecycleConfig, lang).eligible
                          ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {getReturnEligibility(helpModal.order, lifecycleConfig, lang).eligible
                        ? t.orderReturn
                        : t.returnPolicyStatus}
                    </button>
                  </div>
                </>
              )}

              {helpModal.type === 'ticket' && (
                <form
                  onSubmit={(e) => handleTicketFormSubmit(e, helpModal.order)}
                  className="space-y-3"
                >
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">{t.issueType}</label>
                    <select
                      value={ticketTopic}
                      onChange={(e) => setTicketTopic(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                    >
                      <option value="Delivery / Package Issue">{t.issueDelivery}</option>
                      <option value="Wrong / Missing Item">{t.issueWrong}</option>
                      <option value="Damaged / Quality Issue">{t.issueDamaged}</option>
                      <option value="Invoice / Payment Query">{t.issueInvoice}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {t.detailsMessage}
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={ticketMessage}
                      onChange={(e) => setTicketMessage(e.target.value)}
                      placeholder={t.describeIssue}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs"
                  >
                    {t.submitTicket}
                  </button>
                </form>
              )}

              {helpModal.type === 'return' &&
                (() => {
                  const elig = getReturnEligibility(helpModal.order, lifecycleConfig, lang);
                  if (!elig.eligible) {
                    return (
                      <div className="space-y-3">
                        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 space-y-1">
                          <p className="font-bold text-rose-800 text-xs">
                            {t.returnWindowClosed}
                          </p>
                          <p className="text-xs text-rose-700 font-semibold">{elig.reason}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                          <p className="font-bold text-slate-800">
                            {t.storeReturnPolicyDays(lifecycleConfig.returnWindowDays)}
                          </p>
                          <p className="text-[11px] text-slate-600 leading-relaxed">
                            {lifecycleConfig.returnPolicyText}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setHelpModal({ type: 'ticket', order: helpModal.order })
                          }
                          className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs"
                        >
                          {t.raiseTicket}
                        </button>
                      </div>
                    );
                  }

                  const photoLabels = [
                    t.photo1Label,
                    t.photo2Label,
                    t.photo3Label,
                    t.photo4Label,
                  ];

                  return (
                    <form
                      onSubmit={(e) => handleReturnFormSubmit(e, helpModal.order)}
                      className="space-y-3"
                    >
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
                        <p className="font-bold text-amber-950">
                          {t.returnWindowLeft(lifecycleConfig.returnWindowDays, elig.daysLeft)}
                        </p>
                        <p className="text-[11px] text-amber-900 leading-relaxed">
                          {lifecycleConfig.returnPolicyText}
                        </p>
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {t.returnReasonLabel}
                        </label>
                        <select
                          required
                          value={retReason}
                          onChange={(e) => setRetReason(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                        >
                          <option value="">{t.selectReturnReason}</option>
                          <option value="Damaged / Defective Product">{t.reasonDamaged}</option>
                          <option value="Wrong Product / Size / Color">{t.reasonWrong}</option>
                          <option value="Missing Parts / Accessories">{t.reasonMissing}</option>
                          <option value="Quality Not As Expected">{t.reasonQuality}</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {photoLabels.map((lbl, idx) => (
                          <div
                            key={`${lbl}-${idx}`}
                            className="p-2.5 rounded-xl border border-slate-200 bg-slate-50"
                          >
                            <label className="block font-bold text-slate-800 text-[11px] mb-1">
                              {lbl}
                            </label>
                            <input
                              type="file"
                              accept="image/*"
                              required
                              onChange={(e) => {
                                const file = e.target.files?.[0] || null;
                                setRetPhotos((prev) => {
                                  const next = [...prev];
                                  next[idx] = file;
                                  return next;
                                });
                              }}
                              className="w-full text-[11px]"
                            />
                          </div>
                        ))}
                      </div>

                      <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                        <label className="block font-bold text-slate-800 text-[11px] mb-1">
                          {t.videoLabel}
                        </label>
                        <input
                          type="file"
                          accept="video/*"
                          required
                          onChange={(e) => setRetVideo(e.target.files?.[0] || null)}
                          className="w-full text-[11px]"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          {t.additionalNote}
                        </label>
                        <textarea
                          rows={2}
                          value={retNote}
                          onChange={(e) => setRetNote(e.target.value)}
                          placeholder={t.optionalNote}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>

                      {retError && (
                        <p className="text-[11px] font-bold text-rose-600">{retError}</p>
                      )}

                      <button
                        type="submit"
                        disabled={submittingReturn}
                        className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs disabled:opacity-60"
                      >
                        {submittingReturn ? t.uploadingProof : t.submitReturnRequest}
                      </button>
                    </form>
                  );
                })()}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
