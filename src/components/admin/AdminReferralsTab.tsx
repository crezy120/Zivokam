import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Gift,
  MessageCircle,
  Search,
  Sparkles,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  OrderRecord,
  ReferralRecord,
  StoreSettings,
  VisitedCustomer,
  WalletBalanceMap,
} from '../../types/store';
import {
  copyTextToClipboard,
  downloadCsvFile,
  formatDateTimeIN,
  getReferralCodeForPhone,
  normalizePhone10,
} from '../../utils/vault';

interface AdminReferralsTabProps {
  referralRecords: ReferralRecord[];
  walletBalances: WalletBalanceMap;
  orders: OrderRecord[];
  visitedCustomers: VisitedCustomer[];
  settings: StoreSettings;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type ReferralViewMode = 'all_log' | 'by_referrer' | 'wallet_holders';
type ReferralStatusFilter = 'ALL' | 'Pending' | 'Credited' | 'Cancelled';

function renderPersonalMessage(
  template: string,
  vars: {
    name: string;
    wallet: number;
    referCount: number;
    friendName?: string;
    reward: number;
  }
): string {
  return template
    .replace(/\{name\}/gi, vars.name || 'Customer')
    .replace(/\{wallet\}/gi, String(vars.wallet))
    .replace(/\{count\}/gi, String(vars.referCount))
    .replace(/\{friend\}/gi, vars.friendName || 'your friend')
    .replace(/\{reward\}/gi, String(vars.reward));
}

export const AdminReferralsTab: React.FC<AdminReferralsTabProps> = ({
  referralRecords = [],
  walletBalances = {},
  orders = [],
  visitedCustomers = [],
  settings,
  onToast,
}) => {
  const defaultReward = Math.max(0, Number(settings.referralRewardAmount ?? 100));
  const storeName = settings.storeName || 'ZIVOKAM';
  const storeUrl = typeof window !== 'undefined' ? window.location.origin : 'https://zivokam.vercel.app';

  const [viewMode, setViewMode] = useState<ReferralViewMode>('all_log');
  const [statusFilter, setStatusFilter] = useState<ReferralStatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [referrerOfferTemplate, setReferrerOfferTemplate] = useState(
    `🎉 Namaste {name}! Aapne ${storeName} par {count} friend(s) ko refer kiya hai aur aapke Shopping Wallet mein ₹{wallet} balance hai! Abhi store visit karke apna wallet balance use karein & aur friends ko refer karke har delivery par ₹{reward} kamaayein: ${storeUrl}`
  );
  const [friendOfferTemplate, setFriendOfferTemplate] = useState(
    `🎁 Namaste {name}! ${storeName} App par aapka swagat hai! Abhi shopping active karein aur WELCOME20 + ZIVO50 + ONLINE30 coupons se ₹100 tak bachayein — saath hi apne friends ko refer karke ₹{reward} Shopping Wallet kamaayein! Shop now: ${storeUrl}`
  );

  // Build customer name & order lookup by 10-digit phone
  const customerProfileByPhone = useMemo(() => {
    const map = new Map<
      string,
      { name: string; orderCount: number; visitCount: number; lastSeen: string }
    >();

    visitedCustomers.forEach((v) => {
      const p10 = normalizePhone10(v.phone);
      if (!p10) return;
      const existing = map.get(p10);
      map.set(p10, {
        name: v.name || existing?.name || `Customer (${p10})`,
        orderCount: existing?.orderCount || 0,
        visitCount: Math.max(existing?.visitCount || 0, Number(v.visitCount || 1)),
        lastSeen: v.visitedAt || v.firstVisitAt || existing?.lastSeen || '',
      });
    });

    orders.forEach((o) => {
      const p10 = normalizePhone10(o.customer_phone);
      if (!p10) return;
      const existing = map.get(p10);
      map.set(p10, {
        name: existing?.name || o.customer_name || `Customer (${p10})`,
        orderCount: (existing?.orderCount || 0) + 1,
        visitCount: Math.max(existing?.visitCount || 0, 1),
        lastSeen: o.created_at || existing?.lastSeen || '',
      });
    });

    referralRecords.forEach((r) => {
      const f10 = normalizePhone10(r.referredPhone);
      if (f10 && !map.has(f10)) {
        map.set(f10, {
          name: r.referredName || `Friend (${f10})`,
          orderCount: 1,
          visitCount: 1,
          lastSeen: r.createdAt,
        });
      }
    });

    return map;
  }, [visitedCustomers, orders, referralRecords]);

  const orderById = useMemo(
    () => new Map(orders.map((o) => [String(o.id), o])),
    [orders]
  );

  // Referrer counts map
  const referrerStatsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        referrerPhone: string;
        referrerName: string;
        referralCode: string;
        walletBalance: number;
        totalReferred: number;
        creditedCount: number;
        pendingCount: number;
        cancelledCount: number;
        totalEarned: number;
        pendingAmount: number;
        records: ReferralRecord[];
      }
    >();

    referralRecords.forEach((r) => {
      const r10 = normalizePhone10(r.referrerPhone);
      if (!r10) return;
      const profile = customerProfileByPhone.get(r10);
      const existing = map.get(r10) || {
        referrerPhone: r10,
        referrerName: profile?.name || `Customer +91 ${r10}`,
        referralCode: r.referralCode || getReferralCodeForPhone(r10),
        walletBalance: Number(walletBalances[r10] || 0),
        totalReferred: 0,
        creditedCount: 0,
        pendingCount: 0,
        cancelledCount: 0,
        totalEarned: 0,
        pendingAmount: 0,
        records: [],
      };
      existing.totalReferred += 1;
      if (r.status === 'Credited') {
        existing.creditedCount += 1;
        existing.totalEarned += Number(r.rewardAmount || defaultReward);
      } else if (r.status === 'Pending') {
        existing.pendingCount += 1;
        existing.pendingAmount += Number(r.rewardAmount || defaultReward);
      } else {
        existing.cancelledCount += 1;
      }
      existing.records.push(r);
      map.set(r10, existing);
    });

    return map;
  }, [referralRecords, customerProfileByPhone, walletBalances, defaultReward]);

  const groupedReferrers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return Array.from(referrerStatsMap.values())
      .filter((g) => {
        if (!q) return true;
        return (
          g.referrerName.toLowerCase().includes(q) ||
          g.referrerPhone.includes(q) ||
          g.referralCode.toLowerCase().includes(q) ||
          g.records.some(
            (rec) =>
              rec.referredName.toLowerCase().includes(q) ||
              rec.referredPhone.includes(q) ||
              rec.orderId.toLowerCase().includes(q)
          )
        );
      })
      .sort((a, b) => b.totalReferred - a.totalReferred || b.walletBalance - a.walletBalance);
  }, [referrerStatsMap, searchQuery]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return referralRecords.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      const r10 = normalizePhone10(r.referrerPhone);
      const rName = (customerProfileByPhone.get(r10)?.name || '').toLowerCase();
      return (
        rName.includes(q) ||
        r10.includes(q) ||
        (r.referralCode || '').toLowerCase().includes(q) ||
        (r.referredName || '').toLowerCase().includes(q) ||
        (r.referredPhone || '').includes(q) ||
        (r.orderId || '').toLowerCase().includes(q)
      );
    });
  }, [referralRecords, statusFilter, searchQuery, customerProfileByPhone]);

  const walletHolders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return Object.entries(walletBalances)
      .map(([phone, balance]) => {
        const p10 = normalizePhone10(phone);
        const bal = Number(balance || 0);
        const prof = customerProfileByPhone.get(p10);
        const refStat = referrerStatsMap.get(p10);
        return {
          phone: p10,
          name: prof?.name || `Customer +91 ${p10}`,
          balance: bal,
          orderCount: prof?.orderCount || 0,
          creditedRefers: refStat?.creditedCount || 0,
          totalRefers: refStat?.totalReferred || 0,
          referralCode: p10 ? getReferralCodeForPhone(p10) : '',
        };
      })
      .filter((h) => h.phone.length === 10 && h.balance > 0)
      .filter(
        (h) =>
          !q ||
          h.name.toLowerCase().includes(q) ||
          h.phone.includes(q) ||
          h.referralCode.toLowerCase().includes(q)
      )
      .sort((a, b) => b.balance - a.balance);
  }, [walletBalances, customerProfileByPhone, referrerStatsMap, searchQuery]);

  // Global KPI stats
  const totalReferrals = referralRecords.length;
  const creditedRecords = referralRecords.filter((r) => r.status === 'Credited');
  const pendingRecords = referralRecords.filter((r) => r.status === 'Pending');
  const cancelledRecords = referralRecords.filter((r) => r.status === 'Cancelled');
  const totalCreditedRs = creditedRecords.reduce(
    (sum, r) => sum + Number(r.rewardAmount || defaultReward),
    0
  );
  const totalPendingRs = pendingRecords.reduce(
    (sum, r) => sum + Number(r.rewardAmount || defaultReward),
    0
  );
  const activeWalletTotal = walletHolders.reduce((sum, h) => sum + h.balance, 0);

  const uniqueReferrerPhones = Array.from(
    new Set(referralRecords.map((r) => normalizePhone10(r.referrerPhone)).filter((p) => p.length === 10))
  );
  const uniqueReferredPhones = Array.from(
    new Set(referralRecords.map((r) => normalizePhone10(r.referredPhone)).filter((p) => p.length === 10))
  );

  const handleCopyNumbers = async (phones: string[], label: string) => {
    if (!phones.length) {
      onToast(`No ${label} phone numbers available yet`, 'error');
      return;
    }
    const ok = await copyTextToClipboard(phones.map((p) => `+91${p}`).join(', '));
    onToast(
      ok ? `Copied ${phones.length} ${label} numbers!` : 'Copy failed — please export CSV',
      ok ? 'success' : 'error'
    );
  };

  const handleExportReferralsCsv = () => {
    if (!referralRecords.length) {
      onToast('No referral records to export yet', 'error');
      return;
    }
    const headers = [
      'Referral ID',
      'Referrer Name',
      'Referrer Phone',
      'Referral Code',
      'Referrer Current Wallet (INR)',
      'Referred Friend Name',
      'Referred Friend Phone',
      'Order ID',
      'Order Total (INR)',
      'Order Status',
      'Reward Amount (INR)',
      'Referral Status',
      'Created At',
      'Credited At',
    ];
    const rows = referralRecords.map((r) => {
      const r10 = normalizePhone10(r.referrerPhone);
      const prof = customerProfileByPhone.get(r10);
      const ord = orderById.get(String(r.orderId));
      return [
        r.id,
        prof?.name || `Customer +91 ${r10}`,
        r10 || r.referrerPhone,
        r.referralCode || getReferralCodeForPhone(r10),
        Number(walletBalances[r10] || 0),
        r.referredName,
        r.referredPhone,
        r.orderId,
        ord ? ord.total : '',
        ord ? ord.status : '',
        r.rewardAmount,
        r.status,
        formatDateTimeIN(r.createdAt),
        r.creditedAt ? formatDateTimeIN(r.creditedAt) : '',
      ];
    });
    downloadCsvFile(`ZIVOKAM_Referrals_${new Date().toISOString().slice(0, 10)}.csv`, [
      headers,
      ...rows,
    ]);
    onToast(`Downloaded ${referralRecords.length} referral records CSV`, 'success');
  };

  return (
    <div className="space-y-5 text-xs">
      {/* KPI Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 tabular-nums">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-brand" />
            <span>Total Referrals</span>
          </span>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{totalReferrals}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {uniqueReferrerPhones.length} Active Referrers
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 shadow-xs">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
            <span>Credited (Delivered)</span>
          </span>
          <p className="text-2xl font-extrabold text-emerald-950 mt-1">
            {creditedRecords.length}
          </p>
          <p className="text-[11px] font-bold text-emerald-700 mt-0.5">
            ₹{totalCreditedRs} Distributed
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 shadow-xs">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-700" />
            <span>Pending Delivery</span>
          </span>
          <p className="text-2xl font-extrabold text-amber-950 mt-1">
            {pendingRecords.length}
          </p>
          <p className="text-[11px] font-bold text-amber-700 mt-0.5">
            ₹{totalPendingRs} Pending
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200 shadow-xs">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-700 flex items-center gap-1">
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
            <span>Cancelled</span>
          </span>
          <p className="text-2xl font-extrabold text-rose-900 mt-1">
            {cancelledRecords.length}
          </p>
          <p className="text-[11px] text-rose-600 mt-0.5">₹0 Reward (Protected)</p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900 text-white border border-slate-800 shadow-xs col-span-2 sm:col-span-1">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1">
            <Wallet className="w-3.5 h-3.5" />
            <span>Unspent Wallet Pool</span>
          </span>
          <p className="text-2xl font-extrabold text-white mt-1">₹{activeWalletTotal}</p>
          <p className="text-[11px] text-slate-300 mt-0.5">
            {walletHolders.length} Users Ready to Shop
          </p>
        </div>
      </div>

      {/* WhatsApp Offer Campaign Composer for Referrers & Referred Friends */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-brand" />
              <span>Referral Network Offer &amp; Re-Activation Outreach</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kisne kisko refer kiya hai dekh kar dono (Referrer + Referred Friend) ko ek click mein WhatsApp offer bhejein taaki app par active rahein!
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopyNumbers(uniqueReferrerPhones, 'Referrer')}
              className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold inline-flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Referrers ({uniqueReferrerPhones.length})</span>
            </button>
            <button
              type="button"
              onClick={() => handleCopyNumbers(uniqueReferredPhones, 'Referred Friend')}
              className="px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold inline-flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Friends ({uniqueReferredPhones.length})</span>
            </button>
            <button
              type="button"
              onClick={handleExportReferralsCsv}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5">
            <label className="text-[11px] font-extrabold text-amber-950 block">
              Offer Message Template for Referrers (Auto-fills {'{name}'}, {'{count}'}, {'{wallet}'})
            </label>
            <textarea
              rows={2}
              value={referrerOfferTemplate}
              onChange={(e) => setReferrerOfferTemplate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs outline-none focus:border-amber-500"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
            <label className="text-[11px] font-extrabold text-emerald-950 block">
              Offer Message Template for Referred Friends (Auto-fills {'{name}'}, {'{reward}'})
            </label>
            <textarea
              rows={2}
              value={friendOfferTemplate}
              onChange={(e) => setFriendOfferTemplate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white text-xs outline-none focus:border-emerald-600"
            />
          </div>
        </div>
      </div>

      {/* View Mode Switcher, Status Filter & Search */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('all_log')}
              className={`px-3.5 py-2 rounded-xl font-extrabold text-xs transition ${
                viewMode === 'all_log'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Who Referred Whom ({referralRecords.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('by_referrer')}
              className={`px-3.5 py-2 rounded-xl font-extrabold text-xs transition ${
                viewMode === 'by_referrer'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Top Referrers Leaderboard ({referrerStatsMap.size})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('wallet_holders')}
              className={`px-3.5 py-2 rounded-xl font-extrabold text-xs transition ${
                viewMode === 'wallet_holders'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              Active Wallet Holders ({walletHolders.length})
            </button>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, phone, code, order ID..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:border-brand"
            />
          </div>
        </div>

        {viewMode === 'all_log' && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'Pending', 'Credited', 'Cancelled'] as ReferralStatusFilter[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition ${
                  statusFilter === st
                    ? 'bg-brand text-white border-transparent'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {st === 'ALL'
                  ? `All (${referralRecords.length})`
                  : st === 'Pending'
                  ? `Pending Delivery (${pendingRecords.length})`
                  : st === 'Credited'
                  ? `Credited (${creditedRecords.length})`
                  : `Cancelled (${cancelledRecords.length})`}
              </button>
            ))}
          </div>
        )}

        {/* VIEW 1: WHO REFERRED WHOM (DETAILED LIST) */}
        {viewMode === 'all_log' && (
          filteredRecords.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
              <Gift className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-bold text-slate-700">No referral records match your filter yet.</p>
              <p className="text-[11px] text-slate-500">
                When customers share their invite link and friends place orders, full referrer &amp; friend details will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredRecords.map((ref) => {
                const rPhone10 = normalizePhone10(ref.referrerPhone);
                const fPhone10 = normalizePhone10(ref.referredPhone);
                const referrerProf = customerProfileByPhone.get(rPhone10);
                const referrerName = referrerProf?.name || `Customer +91 ${rPhone10}`;
                const referrerStat = referrerStatsMap.get(rPhone10);
                const referrerWallet = Number(walletBalances[rPhone10] || 0);
                const friendProf = customerProfileByPhone.get(fPhone10);
                const friendWallet = Number(walletBalances[fPhone10] || 0);
                const ord = orderById.get(String(ref.orderId));

                const msgToReferrer = renderPersonalMessage(referrerOfferTemplate, {
                  name: referrerName,
                  wallet: referrerWallet,
                  referCount: referrerStat?.totalReferred || 1,
                  friendName: ref.referredName,
                  reward: Number(ref.rewardAmount || defaultReward),
                });
                const msgToFriend = renderPersonalMessage(friendOfferTemplate, {
                  name: ref.referredName,
                  wallet: friendWallet,
                  referCount: referrerStatsMap.get(fPhone10)?.totalReferred || 0,
                  reward: defaultReward,
                });

                return (
                  <div
                    key={ref.id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded bg-slate-900 text-amber-300">
                          Code: {ref.referralCode || getReferralCodeForPhone(rPhone10)}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-slate-700">
                          Order #{ref.orderId}
                        </span>
                        {ord && (
                          <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-700">
                            Bill: ₹{ord.total} · {ord.status}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-slate-500">
                          {formatDateTimeIN(ref.createdAt)}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                            ref.status === 'Credited'
                              ? 'bg-emerald-600 text-white'
                              : ref.status === 'Cancelled'
                              ? 'bg-rose-100 text-rose-800 border border-rose-200'
                              : 'bg-amber-400 text-slate-950'
                          }`}
                        >
                          {ref.status === 'Credited'
                            ? `+₹${ref.rewardAmount} Credited`
                            : ref.status === 'Cancelled'
                            ? 'Cancelled (₹0)'
                            : `₹${ref.rewardAmount} Pending Delivery`}
                        </span>
                      </div>
                    </div>

                    {/* Referrer -> Referred Friend Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-center">
                      {/* Referrer */}
                      <div className="md:col-span-5 p-3 rounded-xl bg-white border border-slate-200 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700">
                            Referrer (Sent Invite)
                          </span>
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-extrabold text-[10px] tabular-nums">
                            Wallet: ₹{referrerWallet}
                          </span>
                        </div>
                        <p className="font-extrabold text-sm text-slate-900 truncate">
                          {referrerName}
                        </p>
                        <p className="text-[11px] text-slate-600">
                          Mobile: <strong className="font-mono">+91 {rPhone10}</strong> · Total Referred:{' '}
                          <strong>{referrerStat?.totalReferred || 1}</strong> ({referrerStat?.creditedCount || 0} credited)
                        </p>
                        {rPhone10.length === 10 && (
                          <a
                            href={`https://wa.me/91${rPhone10}?text=${encodeURIComponent(msgToReferrer)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-[11px] transition"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Send Offer to Referrer</span>
                          </a>
                        )}
                      </div>

                      {/* Arrow */}
                      <div className="hidden md:flex md:col-span-1 items-center justify-center">
                        <div className="w-8 h-8 rounded-full bg-brand/10 text-brand flex items-center justify-center">
                          <ArrowRight className="w-4 h-4" />
                        </div>
                      </div>

                      {/* Referred Friend */}
                      <div className="md:col-span-5 p-3 rounded-xl bg-white border border-slate-200 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                            Referred Friend (Joined &amp; Ordered)
                          </span>
                          {friendProf && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[10px] tabular-nums">
                              {friendProf.orderCount} Order(s)
                            </span>
                          )}
                        </div>
                        <p className="font-extrabold text-sm text-slate-900 truncate">
                          {ref.referredName}
                        </p>
                        <p className="text-[11px] text-slate-600">
                          Mobile: <strong className="font-mono">+91 {fPhone10}</strong> · Joined:{' '}
                          <span>{formatDateTimeIN(ref.createdAt)}</span>
                        </p>
                        {fPhone10.length === 10 && (
                          <a
                            href={`https://wa.me/91${fPhone10}?text=${encodeURIComponent(msgToFriend)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Send Offer to Friend</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}

        {/* VIEW 2: GROUPED BY REFERRER LEADERBOARD */}
        {viewMode === 'by_referrer' && (
          groupedReferrers.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center text-slate-500">
              No referrers found yet.
            </div>
          ) : (
            <div className="space-y-3">
              {groupedReferrers.map((g, idx) => {
                const msg = renderPersonalMessage(referrerOfferTemplate, {
                  name: g.referrerName,
                  wallet: g.walletBalance,
                  referCount: g.totalReferred,
                  reward: defaultReward,
                });
                const friendPhones = Array.from(
                  new Set(
                    g.records
                      .map((r) => normalizePhone10(r.referredPhone))
                      .filter((p) => p.length === 10)
                  )
                );
                return (
                  <div
                    key={g.referrerPhone}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-xl bg-slate-900 text-amber-300 font-extrabold text-sm flex items-center justify-center shrink-0">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-extrabold text-sm text-slate-900 truncate">
                              {g.referrerName}
                            </p>
                            <span className="font-mono text-[11px] font-bold text-slate-600">
                              +91 {g.referrerPhone}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-800 font-mono text-[10px] font-bold">
                              {g.referralCode}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                            Referred: <strong>{g.totalReferred}</strong> Friends · Credited:{' '}
                            <strong className="text-emerald-700">
                              {g.creditedCount} (₹{g.totalEarned})
                            </strong>{' '}
                            · Pending: <strong className="text-amber-700">{g.pendingCount}</strong> · Current Wallet:{' '}
                            <strong className="text-emerald-800">₹{g.walletBalance}</strong>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyNumbers(friendPhones, `${g.referrerName}'s Referred Friends`)
                          }
                          className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-[11px] inline-flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy Friends ({friendPhones.length})</span>
                        </button>
                        <a
                          href={`https://wa.me/91${g.referrerPhone}?text=${encodeURIComponent(msg)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Send Offer to Referrer</span>
                        </a>
                      </div>
                    </div>

                    {/* All Friends Referred by this Customer */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {g.records.map((rec) => {
                        const f10 = normalizePhone10(rec.referredPhone);
                        const fMsg = renderPersonalMessage(friendOfferTemplate, {
                          name: rec.referredName,
                          wallet: Number(walletBalances[f10] || 0),
                          referCount: referrerStatsMap.get(f10)?.totalReferred || 0,
                          reward: defaultReward,
                        });
                        return (
                          <div
                            key={rec.id}
                            className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate">{rec.referredName}</p>
                              <p className="text-[10px] text-slate-500 font-mono truncate">
                                +91 {f10} · {rec.orderId}
                              </p>
                              <span
                                className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold ${
                                  rec.status === 'Credited'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : rec.status === 'Cancelled'
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {rec.status} (₹{rec.rewardAmount})
                              </span>
                            </div>
                            {f10.length === 10 && (
                              <a
                                href={`https://wa.me/91${f10}?text=${encodeURIComponent(fMsg)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Send WhatsApp Offer to Friend"
                                className="px-2 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-[10px] shrink-0 inline-flex items-center gap-1"
                              >
                                <MessageCircle className="w-3 h-3" />
                                <span>Offer</span>
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}

        {/* VIEW 3: ACTIVE WALLET HOLDERS */}
        {viewMode === 'wallet_holders' && (
          walletHolders.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center text-slate-500">
              No customers have positive wallet balance yet. Balances credit automatically when referred orders are marked Delivered.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {walletHolders.map((h) => {
                const msg = renderPersonalMessage(referrerOfferTemplate, {
                  name: h.name,
                  wallet: h.balance,
                  referCount: h.totalRefers,
                  reward: defaultReward,
                });
                return (
                  <div
                    key={h.phone}
                    className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-extrabold text-sm text-slate-900 truncate">{h.name}</p>
                        <span className="px-2 py-0.5 rounded bg-emerald-600 text-white font-extrabold text-[11px] tabular-nums">
                          Wallet: ₹{h.balance}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        +91 {h.phone} · Code: <span className="font-mono font-bold">{h.referralCode}</span> ·{' '}
                        {h.creditedRefers} Successful Refer(s) · {h.orderCount} Order(s)
                      </p>
                    </div>
                    <a
                      href={`https://wa.me/91${h.phone}?text=${encodeURIComponent(msg)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] shrink-0 inline-flex items-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Remind &amp; Offer</span>
                    </a>
                  </div>
                );
              })}
            </div>
          )
        )}
      </div>
    </div>
  );
};
