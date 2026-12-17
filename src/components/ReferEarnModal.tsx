import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Gift,
  MessageCircle,
  Share2,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { CustomerUser, ReferralRecord } from '../types/store';
import {
  buildReferralShareUrl,
  copyTextToClipboard,
  formatDateIN,
  getReferralCodeForPhone,
  normalizePhone10,
  shareWithFriend,
} from '../utils/vault';
import { AppLang } from '../utils/i18n';

interface ReferEarnModalProps {
  open: boolean;
  storeName?: string;
  lang?: AppLang;
  user: CustomerUser | null;
  walletBalance: number;
  rewardAmount: number;
  referralRecords: ReferralRecord[];
  onClose: () => void;
  onLogin: (user: CustomerUser) => void;
  onShopNow: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const ReferEarnModal: React.FC<ReferEarnModalProps> = ({
  open,
  storeName = 'ZIVOKAM',
  lang = 'en',
  user,
  walletBalance,
  rewardAmount,
  referralRecords,
  onClose,
  onLogin,
  onShopNow,
  onToast,
}) => {
  const [loginName, setLoginName] = useState('');
  const [loginPhone, setLoginPhone] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  if (!open) return null;

  const phone10 = normalizePhone10(user?.phone);
  const myCode = phone10 ? getReferralCodeForPhone(phone10) : '';
  const myLink = myCode ? buildReferralShareUrl(myCode) : '';

  const myReferrals = phone10
    ? referralRecords.filter((r) => normalizePhone10(r.referrerPhone) === phone10)
    : [];

  const creditedCount = myReferrals.filter((r) => r.status === 'Credited').length;
  const pendingAmount = myReferrals
    .filter((r) => r.status === 'Pending')
    .reduce((sum, r) => sum + Number(r.rewardAmount || rewardAmount), 0);

  const shareMessage =
    lang === 'hi'
      ? `🎉 *${storeName}* पर अभी शॉपिंग करें और अपने पहले ऑर्डर पर ₹100 तक छूट पाएं!\n\n✅ *WELCOME20* (₹20 OFF)\n✅ *ZIVO50* (₹50 OFF ₹499+ पर)\n✅ *ONLINE30* (₹30 OFF ऑनलाइन पेमेंट पर)\n\nमेरा इनवाइट कोड: *${myCode}*\nऐप खोलने या इंस्टॉल करने के लिए नीचे दिए लिंक पर टैप करें:\n${myLink}`
      : `🎉 Shop on *${storeName}* and save up to ₹100 on your 1st order!\n\n✅ *WELCOME20* (₹20 OFF)\n✅ *ZIVO50* (₹50 OFF on ₹499+)\n✅ *ONLINE30* (₹30 OFF on Online Pay)\n\nMy Referral Code: *${myCode}*\nOpen / Install app via my link:\n${myLink}`;

  const handleQuickLogin = () => {
    const cleanName = loginName.trim();
    const cleanPhone = loginPhone.replace(/\D/g, '').trim();
    if (!cleanName) {
      onToast(lang === 'hi' ? 'कृपया अपना पूरा नाम लिखें' : 'Please enter your Full Name', 'error');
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

  const handleCopyLink = async () => {
    if (!myLink) return;
    const ok = await copyTextToClipboard(myLink);
    if (ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
      onToast(lang === 'hi' ? 'रेफरल लिंक कॉपी हो गया!' : 'Referral link copied!', 'success');
    } else {
      onToast(lang === 'hi' ? 'कॉपी नहीं हो सका' : 'Unable to copy link', 'error');
    }
  };

  const handleCopyCode = async () => {
    if (!myCode) return;
    const ok = await copyTextToClipboard(myCode);
    if (ok) {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
      onToast(lang === 'hi' ? 'रेफरल कोड कॉपी हो गया!' : 'Referral code copied!', 'success');
    }
  };

  const handleNativeShare = async () => {
    if (!myLink) return;
    const res = await shareWithFriend({
      title: `${storeName} — Refer & Earn ₹${rewardAmount}`,
      text:
        lang === 'hi'
          ? `${storeName} पर 1st ऑर्डर में WELCOME20 + ZIVO50 + ONLINE30 से ₹100 तक बचाएं! मेरा लिंक खोलें:`
          : `Save up to ₹100 on your 1st ${storeName} order with WELCOME20 + ZIVO50 + ONLINE30! Open my link:`,
      url: myLink,
    });
    if (res === 'copied') {
      onToast(lang === 'hi' ? 'रेफरल संदेश व लिंक कॉपी हो गया!' : 'Invite link copied!', 'success');
    } else if (res === 'shared') {
      onToast(lang === 'hi' ? 'दोस्तों के साथ शेयर किया गया!' : 'Shared with friend!', 'success');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl animate-modal my-auto max-h-[92vh] flex flex-col border border-slate-200">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-base leading-tight truncate">
                {lang === 'hi'
                  ? `रेफर करें और ₹${rewardAmount} वॉलेट पाएं`
                  : `Refer & Earn ₹${rewardAmount} Wallet`}
              </h3>
              <p className="text-[11px] text-emerald-200 truncate">
                {lang === 'hi'
                  ? 'दोस्त के पहले डिलीवर ऑर्डर पर सीधा शॉपिंग बैलेंस'
                  : 'Instant shopping balance on friend’s 1st delivered order'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close refer and earn dialog"
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Wallet Summary Row */}
          <div className="grid grid-cols-3 gap-2.5 tabular-nums">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <span className="text-[10px] font-bold uppercase text-emerald-800 flex items-center gap-1">
                <Wallet className="w-3 h-3" />
                <span>{lang === 'hi' ? 'वॉलेट बैलेंस' : 'Wallet Balance'}</span>
              </span>
              <p className="text-lg sm:text-xl font-extrabold text-emerald-900 mt-1">
                ₹{walletBalance}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
              <span className="text-[10px] font-bold uppercase text-amber-800 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span>{lang === 'hi' ? 'पेंडिंग रिवॉर्ड' : 'Pending'}</span>
              </span>
              <p className="text-lg sm:text-xl font-extrabold text-amber-900 mt-1">
                ₹{pendingAmount}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-600 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                <span>{lang === 'hi' ? 'सफल रेफरल' : 'Credited'}</span>
              </span>
              <p className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1">
                {creditedCount}
              </p>
            </div>
          </div>

          {/* Personal Invite Link or Quick Login */}
          {!user ? (
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-3">
              <div className="flex items-start gap-2">
                <UserCheck className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-extrabold text-slate-900 text-xs">
                    {lang === 'hi'
                      ? `अपना ₹${rewardAmount} रेफरल लिंक पाने के लिए लॉगिन करें`
                      : `Login with Mobile to Get Your ₹${rewardAmount} Invite Link`}
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {lang === 'hi'
                      ? 'आपके दोस्त का ऑर्डर डिलीवर होते ही ₹100 इसी मोबाइल नंबर के शॉपिंग वॉलेट में जुड़ेंगे।'
                      : `Your ₹${rewardAmount} shopping wallet reward will be credited to this mobile number after delivery.`}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  placeholder={lang === 'hi' ? 'पूरा नाम' : 'Full Name'}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand"
                />
                <input
                  type="tel"
                  maxLength={10}
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(e.target.value.replace(/\D/g, ''))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleQuickLogin();
                  }}
                  placeholder={lang === 'hi' ? '10-अंकों का मोबाइल' : '10-digit Mobile'}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs outline-none focus:border-brand"
                />
              </div>
              <button
                type="button"
                onClick={handleQuickLogin}
                className="w-full py-2.5 rounded-xl bg-brand text-white font-bold text-xs"
              >
                {lang === 'hi' ? 'मेरा रेफरल लिंक और वॉलेट बनाएं' : 'Generate My Invite Link & Wallet'}
              </button>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-slate-900 text-white space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    {lang === 'hi' ? 'आपका निजी रेफरल कोड' : 'Your Personal Referral Code'}
                  </span>
                  <p className="font-mono font-extrabold text-lg text-white tracking-wider">
                    {myCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? (lang === 'hi' ? 'कॉपी हुआ' : 'Copied') : (lang === 'hi' ? 'कोड कॉपी करें' : 'Copy Code')}</span>
                </button>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-slate-200 truncate">{myLink}</span>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="px-2.5 py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[11px] shrink-0 inline-flex items-center gap-1"
                >
                  {copiedLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedLink ? (lang === 'hi' ? 'कॉपी' : 'Copied') : (lang === 'hi' ? 'लिंक कॉपी' : 'Copy Link')}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(shareMessage)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{lang === 'hi' ? 'WhatsApp पर शेयर करें' : 'Share on WhatsApp'}</span>
                </a>
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition"
                >
                  <Share2 className="w-4 h-4 text-amber-300" />
                  <span>{lang === 'hi' ? 'अन्य ऐप्स पर शेयर करें' : 'Share via Other Apps'}</span>
                </button>
              </div>
            </div>
          )}

          {/* How It Works & Exact Rules */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-brand" />
              <span>
                {lang === 'hi'
                  ? `यह कैसे काम करता है? (नियम और ₹${rewardAmount} लाभ)`
                  : `How Refer & Earn Works (Rules & ₹${rewardAmount} Reward)`}
              </span>
            </h4>

            <div className="space-y-2.5">
              <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white border border-slate-200/80">
                <span className="w-6 h-6 rounded-lg bg-slate-900 text-amber-300 font-extrabold text-xs flex items-center justify-center shrink-0">
                  1
                </span>
                <div>
                  <p className="font-bold text-slate-900">
                    {lang === 'hi'
                      ? 'अपने दोस्तों को रेफरल लिंक भेजें'
                      : 'Share Your Unique Link With Friends'}
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {lang === 'hi'
                      ? 'जब आपका दोस्त आपके लिंक से वेबसाइट या ऐप इंस्टॉल करके खोलेगा तो आपका रेफरल कोड अपने आप सेव हो जाएगा।'
                      : 'When your friend opens or installs the app from your link, your referral invite locks in automatically.'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white border border-slate-200/80">
                <span className="w-6 h-6 rounded-lg bg-brand text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                  2
                </span>
                <div>
                  <p className="font-bold text-slate-900">
                    {lang === 'hi'
                      ? 'दोस्त को भी पहले ऑर्डर पर ₹100 तक छूट!'
                      : 'Friend Gets Up to ₹100 OFF Coupon Discounts'}
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {lang === 'hi'
                      ? 'आपके दोस्त को पहले से ही WELCOME20 (₹20 OFF) + ZIVO50 (₹50 OFF) + ONLINE30 (₹30 OFF) कूपन छूट मिलती है, जिससे उन्हें भी ₹100 तक का फायदा होता है!'
                      : 'Your friend already saves with WELCOME20 (₹20 OFF) + ZIVO50 (₹50 OFF) + ONLINE30 (₹30 OFF) on their eligible 1st order!'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                  3
                </span>
                <div>
                  <p className="font-bold text-emerald-950">
                    {lang === 'hi'
                      ? `दोस्त का ऑर्डर Deliver होते ही आपके वॉलेट में ₹${rewardAmount}!`
                      : `Friend’s Order Delivered → ₹${rewardAmount} Credited to You!`}
                  </p>
                  <p className="text-[11px] text-emerald-800 mt-0.5">
                    {lang === 'hi'
                      ? `जैसे ही दोस्त का पहला ऑर्डर सफलतापूर्वक Deliver होगा, ₹${rewardAmount} आपके शॉपिंग वॉलेट में जुड़ जाएंगे जिसे आप अपनी अगली शॉपिंग में इस्तेमाल कर सकते हैं।`
                      : `Once their 1st order is marked Delivered, ₹${rewardAmount} automatically credits to your Shopping Wallet for your next order!`}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2 text-[11px] text-slate-600 pt-1">
              <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <span>
                {lang === 'hi'
                  ? 'नियम: केवल रेफरल लिंक से नए दोस्त के अपने फ़ोन पर पहले डिलीवर ऑर्डर पर ही ₹' +
                    rewardAmount +
                    ' मिलेगा। एक फ़ोन में एक ही बार मान्य है (फेक ID, स्वयं के फ़ोन या Cancelled ऑर्डर पर रिवॉर्ड नहीं मिलेगा)।'
                  : `Rule: Link-only invites. ₹${rewardAmount} reward applies on each new friend’s 1st Delivered order on their own phone (1 device = 1 claim; no fake IDs, self-referrals, or cancelled orders).`}
              </span>
            </div>
          </div>

          {/* Referral Activity */}
          {user && (
            <div className="space-y-2">
              <h4 className="font-extrabold text-slate-900 text-xs">
                {lang === 'hi'
                  ? `मेरे रेफरल रिकॉर्ड (${myReferrals.length})`
                  : `My Referral Activity (${myReferrals.length})`}
              </h4>
              {myReferrals.length === 0 ? (
                <p className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500 text-center">
                  {lang === 'hi'
                    ? 'अभी तक किसी दोस्त ने आपके लिंक से ऑर्डर नहीं किया है — ऊपर से अपना लिंक शेयर करें!'
                    : 'No friends have ordered via your link yet — share your invite link above to start earning!'}
                </p>
              ) : (
                <div className="space-y-2">
                  {myReferrals.map((ref) => (
                    <div
                      key={ref.id}
                      className="p-2.5 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          {ref.referredName}{' '}
                          <span className="font-mono text-[10px] text-slate-500">
                            ({ref.orderId})
                          </span>
                        </p>
                        <p className="text-[10px] text-slate-500">{formatDateIN(ref.createdAt)}</p>
                      </div>
                      <span
                        className={`px-2 py-1 rounded-md text-[10px] font-extrabold shrink-0 ${
                          ref.status === 'Credited'
                            ? 'bg-emerald-100 text-emerald-800'
                            : ref.status === 'Cancelled'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {ref.status === 'Credited'
                          ? `+₹${ref.rewardAmount} Credited`
                          : ref.status === 'Cancelled'
                          ? 'Cancelled'
                          : `₹${ref.rewardAmount} Pending Delivery`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {walletBalance > 0 && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onShopNow();
              }}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5"
            >
              <Wallet className="w-4 h-4" />
              <span>
                {lang === 'hi'
                  ? `₹${walletBalance} वॉलेट से अभी शॉपिंग करें →`
                  : `Shop Now With ₹${walletBalance} Wallet Balance →`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
