import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  LogOut,
  MessageSquare,
  PackageCheck,
  ShieldAlert,
  Store,
  Truck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  Category,
  CouponCode,
  LifecycleConfig,
  MarketplaceConfig,
  OrderRecord,
  OrderStatus,
  Product,
  ReferralRecord,
  ReturnRequest,
  SellerAccount,
  SellerCategoryRequest,
  SellerHelpTicket,
  SellerLedgerEntry,
  SellerOrderFulfillmentMap,
  StockNotifyMap,
  StoreSettings,
  SupportTicket,
  VisitedCustomer,
  WalletBalanceMap,
} from '../types/store';
import {
  ADMIN_RING_STORAGE_KEY,
  loadOrderRingConfig,
  ORDER_RING_PRESETS,
  OrderRingConfig,
  OrderRingPresetId,
  playMessageChime,
  playOrderRing,
  saveOrderRingConfig,
  unlockAudioEngine,
} from '../utils/soundAlerts';
import {
  formatDateTimeIN,
  getCustomerTicketThread,
  getFulfillmentKey,
  getOrderSellers,
  getSellerTicketThread,
} from '../utils/vault';
import { AdminOrdersTab } from './admin/AdminOrdersTab';
import { AdminCatalogTab } from './admin/AdminCatalogTab';
import { AdminReturnsTab } from './admin/AdminReturnsTab';
import { AdminReviewsTab } from './admin/AdminReviewsTab';
import { AdminSellerSection, AdminSellersTab } from './admin/AdminSellersTab';
import { AdminReferralsTab } from './admin/AdminReferralsTab';
import { AdminAnalyticsTab } from './admin/AdminAnalyticsTab';
import {
  AdminCouponsTab,
  AdminCustomersTab,
  AdminStoreEditorTab,
  AdminSupabaseTab,
} from './admin/AdminSettingsTabs';

/* =========================
 * ADMIN PASSWORD GATE MODAL
 * ========================= */
interface AdminPassModalProps {
  open: boolean;
  expectedPassword: string;
  onClose: () => void;
  onUnlock: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminPassModal: React.FC<AdminPassModalProps> = ({
  open,
  expectedPassword,
  onClose,
  onUnlock,
  onToast,
}) => {
  const [pass, setPass] = useState('');

  if (!open) return null;

  const verify = () => {
    if (pass === (expectedPassword || 'admin123')) {
      setPass('');
      onUnlock();
    } else {
      onToast('Incorrect Admin Password', 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl animate-modal space-y-4 border border-slate-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">Admin Console</h3>
              <p className="text-[11px] text-slate-500">Restricted Store Management</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin login"
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          type="password"
          value={pass}
          onChange={(e) => setPass(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') verify();
          }}
          placeholder="Enter admin password"
          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-brand"
          autoFocus
        />

        <button
          type="button"
          onClick={verify}
          className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold"
        >
          Unlock Admin Dashboard
        </button>
      </div>
    </div>
  );
};

/* =========================
 * FULL ADMIN DASHBOARD
 * ========================= */
export type AdminTabKey =
  | 'orders'
  | 'analytics'
  | 'sellers'
  | 'products'
  | 'reviews'
  | 'coupons'
  | 'returns'
  | 'editor'
  | 'customers'
  | 'referrals'
  | 'supabase';

interface AdminDashboardProps {
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  orders: OrderRecord[];
  coupons: CouponCode[];
  lifecycleConfig: LifecycleConfig;
  returnRequests: ReturnRequest[];
  tickets: SupportTicket[];
  visitedCustomers: VisitedCustomer[];
  deletedCustomers?: string[];
  stockNotifyRequests?: StockNotifyMap;
  walletBalances?: WalletBalanceMap;
  referralRecords?: ReferralRecord[];
  marketplaceConfig: MarketplaceConfig;
  sellers: SellerAccount[];
  categoryRequests: SellerCategoryRequest[];
  sellerFulfillments: SellerOrderFulfillmentMap;
  sellerLedger: SellerLedgerEntry[];
  sellerHelpTickets: SellerHelpTicket[];
  supabaseUrl: string;
  supabaseKey: string;
  supabaseClient?: SupabaseClient | null;
  cloudConnected: boolean;
  cloudError: string;
  onExit: () => void;
  onSaveLifecycleConfig: (cfg: LifecycleConfig) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus, adminCancelReason?: string) => void;
  onSaveOrderTracking: (
    orderId: string,
    tracking: {
      status?: OrderStatus;
      courier_name: string;
      tracking_id: string;
      tracking_url: string;
    }
  ) => void;
  onDeleteOrder: (orderId: string) => void;
  onOpenInvoice: (order: OrderRecord) => void;
  onSaveMarketplaceConfig: (next: MarketplaceConfig) => void;
  onUpdateSellerStatus: (
    sellerId: string,
    status: SellerAccount['status'],
    reason?: string
  ) => void;
  onDeleteSellerApplication: (sellerId: string) => void;
  onUpdateSellerCommission: (sellerId: string, customCommissionPct: number | null) => void;
  onResetSellerPin: (sellerId: string, newPin: string) => void;
  onVerifyRtoAndUnblockSeller: (sellerId: string, note?: string) => void;
  onSettleSellerPayout: (sellerId: string, payoutUtr: string) => void;
  onApproveSellerProduct: (productId: string) => void;
  onRejectSellerProduct: (productId: string, reason: string) => void;
  onSaveSellerProductEdit: (
    productId: string,
    updates: {
      title: string;
      main_category: string;
      sub_category: string;
      mrp: number;
      price: number;
      stock: number;
      weightGrams: number;
      sizes: string[];
      material: string;
      dimensions: string;
      care: string;
      description: string;
      images: string[];
    },
    approveNow: boolean
  ) => Promise<boolean>;
  onApproveCategoryRequest: (reqId: string, emojiOverride?: string) => void;
  onRejectCategoryRequest: (reqId: string, note?: string) => void;
  onDeleteCategoryRequest: (reqId: string) => void;
  onMarkSellerOrderRto: (
    orderId: string,
    sellerId: string,
    rtoCharge: number,
    reason: string
  ) => void;
  onReplySellerHelpTicket: (
    ticketId: string,
    replyText: string,
    nextStatus?: 'Replied' | 'Resolved' | 'Open'
  ) => void;
  onDeleteSellerHelpTicket: (ticketId: string) => void;
  onAddCategory: (name: string, emoji: string) => void;
  onUpdateCategoryEmoji: (catId: string, emoji: string) => void;
  onRemoveCategory: (catId: string) => void;
  onAddSubcategory: (parentName: string, subName: string) => void;
  onRemoveSubcategory: (catId: string, subName: string) => void;
  onSaveProduct: (
    product: Omit<Product, 'id' | 'reviews'>,
    editId?: string
  ) => Promise<boolean> | boolean | void;
  onBulkSaveProducts?: (products: Array<Omit<Product, 'id' | 'reviews'>>) => Promise<number>;
  onQuickRestock: (productId: string, newStock: number) => Promise<boolean> | void;
  onClearStockNotify?: (productId: string) => void;
  onDeleteProduct: (productId: string) => void;
  onAddCoupon: (coupon: CouponCode) => void;
  onUpdateCoupon?: (coupon: CouponCode) => void;
  onToggleCoupon: (code: string) => void;
  onDeleteCoupon: (code: string) => void;
  onApproveReturn: (retId: string, companyName: string, note: string) => void;
  onRejectReturn: (retId: string, reason: string) => void;
  onDeleteReturnRequest: (retId: string) => void;
  onReplyTicket: (
    ticketId: string,
    replyText: string,
    nextStatus?: 'Replied' | 'Resolved' | 'Open'
  ) => void;
  onDeleteTicket: (ticketId: string) => void;
  onClearOrderLogEntry: (orderId: string) => void;
  onSaveSettings: (next: StoreSettings) => void;
  onDeleteCustomer: (customerKey: string) => void;
  onDeleteReview: (productId: string, reviewIndex: number) => void;
  onAddAdminReview: (
    productId: string,
    reviewerName: string,
    rating: number,
    comment: string,
    photos: string[]
  ) => void;
  onConnectSupabase: (url: string, key: string) => Promise<void>;
  onPushToCloud: () => Promise<void>;
  onPullFromCloud: () => Promise<void>;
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
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = (props) => {
  const [activeTab, setActiveTab] = useState<AdminTabKey>('orders');
  const [requestedSellerSection, setRequestedSellerSection] = useState<{
    key: AdminSellerSection;
    ts: number;
  } | null>(null);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [alertFilter, setAlertFilter] = useState<'all' | 'seller_orders' | 'tickets' | 'stock'>(
    'all'
  );
  const [ringOpen, setRingOpen] = useState(false);
  const [ringCfg, setRingCfg] = useState<OrderRingConfig>(() =>
    loadOrderRingConfig(ADMIN_RING_STORAGE_KEY)
  );
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported'
  );

  const [pushStatus, setPushStatus] = useState<{
    checked: boolean;
    configured: boolean;
    ntfy: boolean;
    telegram: boolean;
    testing: boolean;
  }>({ checked: false, configured: false, ntfy: false, telegram: false, testing: false });

  useEffect(() => {
    if (!ringOpen) return;
    let active = true;
    fetch('/api/notify-order', { method: 'GET', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data || typeof data !== 'object') return;
        const d = data as { configured?: boolean; channels?: { ntfy?: boolean; telegram?: boolean } };
        setPushStatus((prev) => ({
          ...prev,
          checked: true,
          configured: Boolean(d.configured),
          ntfy: Boolean(d.channels?.ntfy),
          telegram: Boolean(d.channels?.telegram),
        }));
      })
      .catch(() => {
        if (!active) return;
        setPushStatus((prev) => ({ ...prev, checked: true, configured: false }));
      });
    return () => {
      active = false;
    };
  }, [ringOpen]);

  const handleTestClosedAppAlert = async () => {
    setPushStatus((prev) => ({ ...prev, testing: true }));
    try {
      const resp = await fetch('/api/notify-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ test: true }),
      });
      const data = (await resp.json().catch(() => ({}))) as { sent?: boolean; configured?: boolean };
      if (data.sent) {
        props.onToast('Test phone ring sent! Check your ntfy / Telegram app now.', 'success');
      } else if (data.configured === false) {
        props.onToast(
          'Add NTFY_TOPIC or TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID in Vercel Settings → Environment Variables first.',
          'info'
        );
      } else {
        props.onToast('Could not deliver test alert. Double-check Vercel env values.', 'error');
      }
    } catch {
      props.onToast('Network error sending test phone alert.', 'error');
    } finally {
      setPushStatus((prev) => ({ ...prev, testing: false }));
    }
  };

  const updateRingCfg = (patch: Partial<OrderRingConfig>) => {
    setRingCfg((prev) => {
      const next = { ...prev, ...patch };
      saveOrderRingConfig(ADMIN_RING_STORAGE_KEY, next);
      return next;
    });
  };

  const jumpToSellerSection = (secKey: AdminSellerSection) => {
    setActiveTab('sellers');
    setRequestedSellerSection({ key: secKey, ts: Date.now() });
    setAlertsOpen(false);
  };

  // Modals for Admin Cancel, Approve Return, Reject Return, Proof Photo Zoom
  const [cancelModalOrderId, setCancelModalOrderId] = useState<string | null>(null);
  const [cancelReasonText, setCancelReasonText] = useState('');

  const [approveModalRet, setApproveModalRet] = useState<ReturnRequest | null>(null);
  const [approveCompany, setApproveCompany] = useState('ZIVOKAM CLOTHES');
  const [approveNote, setApproveNote] = useState('');

  const [rejectModalRet, setRejectModalRet] = useState<ReturnRequest | null>(null);
  const [rejectReasonText, setRejectReasonText] = useState('');

  const [photoViewer, setPhotoViewer] = useState<{ ret: ReturnRequest; index: number } | null>(
    null
  );

  // KPI calculations (fixing the original HTML bug where customers KPI used wrong field)
  const netSales = props.orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + Number(o.total || 0), 0);

  const orderedPhones = new Set(
    props.orders.map((o) => (o.customer_phone || o.customer_name || '').trim()).filter(Boolean)
  );
  const newCustomersOfferCount = props.visitedCustomers.filter((v) => {
    const k = (v.phone || v.name || '').trim();
    return k && !orderedPhones.has(k);
  }).length;

  const pendingReturnsCount = props.returnRequests.filter(
    (r) => r.status === 'Return Requested'
  ).length;

  const totalReviewsCount = props.products.reduce(
    (sum, p) => sum + (p.reviews?.length || 0),
    0
  );

  const handleStatusSelect = (orderId: string, newStatus: OrderStatus) => {
    if (newStatus === 'Cancelled') {
      setCancelModalOrderId(orderId);
      setCancelReasonText('');
      return;
    }
    props.onUpdateOrderStatus(orderId, newStatus);
  };

  const outOfStockProducts = props.products.filter((p) => Number(p.stock) <= 0);
  const lowStockProducts = props.products.filter(
    (p) => Number(p.stock) > 0 && Number(p.stock) <= 5
  );
  const notifyMap = props.stockNotifyRequests || {};
  const totalInterestedCount = Object.values(notifyMap).reduce((s, list) => s + list.length, 0);
  const stockAlertCount = outOfStockProducts.length + lowStockProducts.length;

  const handleEnableWebNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      props.onToast('Browser notifications are not supported on this browser.', 'info');
      return;
    }
    let isEmbeddedPreview = false;
    try {
      isEmbeddedPreview = window.self !== window.top;
    } catch {
      isEmbeddedPreview = true;
    }
    try {
      const perm = await window.Notification.requestPermission();
      setNotifPerm(perm);
      if (perm === 'granted') {
        props.onToast('Web Stock Alerts enabled! You will be alerted when items hit 0 stock.', 'success');
        new window.Notification(`${props.settings.storeName} Stock Alerts Active`, {
          body:
            outOfStockProducts.length > 0
              ? `${outOfStockProducts.length} item(s) currently Out of Stock.`
              : 'You will get instant alerts whenever any item goes Out of Stock.',
        });
      } else if (isEmbeddedPreview) {
        props.onToast(
          'Preview window blocks browser popups. Open your live Vercel URL directly to turn on Chrome/Phone alerts — in-app Stock Bell & red alerts still work automatically!',
          'info'
        );
      } else {
        props.onToast(
          'Browser notifications are blocked in browser site settings (click the lock icon in the address bar to Allow). In-app Stock Bell alerts still work!',
          'info'
        );
      }
    } catch {
      props.onToast(
        isEmbeddedPreview
          ? 'Open your live site directly (not Preview) to allow device notifications.'
          : 'Could not enable browser notifications.',
        'info'
      );
    }
  };

  const openSellerTicketsCount = props.sellerHelpTickets.filter(
    (tk) => tk.status === 'Open'
  ).length;
  const openCustomerTicketsCount = props.tickets.filter((tk) => tk.status === 'Open').length;

  // Watch new orders, seller accepts/packing, and support chat messages in real-time
  const knownOrderIdsRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    const currentIds = new Set(props.orders.map((o) => o.id));
    if (knownOrderIdsRef.current === null) {
      knownOrderIdsRef.current = currentIds;
      return;
    }
    const newOrders = props.orders.filter((o) => !knownOrderIdsRef.current!.has(o.id));
    knownOrderIdsRef.current = currentIds;
    if (newOrders.length > 0) {
      const latest = newOrders[0];
      if (ringCfg.enabled) {
        playOrderRing(ringCfg.preset, ringCfg.volume);
      }
      props.onToast(
        `New Order ${latest.id} from ${latest.customer_name} (₹${latest.total})!`,
        'success'
      );
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        const title = `${props.settings.storeName} — New Order ${latest.id}`;
        const body = `${latest.customer_name} ordered ₹${latest.total} (${latest.payment_mode})`;
        const notifOpts = {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: `order-${latest.id}`,
          requireInteraction: true,
        };
        try {
          if ('serviceWorker' in navigator) {
            void navigator.serviceWorker.ready
              .then((reg) => {
                if (typeof reg.showNotification === 'function') {
                  return reg.showNotification(title, {
                    ...notifOpts,
                    vibrate: [300, 150, 300, 150, 400],
                  } as NotificationOptions);
                }
                new window.Notification(title, notifOpts);
                return undefined;
              })
              .catch(() => {
                try {
                  new window.Notification(title, notifOpts);
                } catch {
                  // Ignore popup errors
                }
              });
          } else {
            new window.Notification(title, notifOpts);
          }
        } catch {
          // Ignore popup errors
        }
      }
    }
  }, [props.orders, ringCfg.enabled, ringCfg.preset, ringCfg.volume, props.onToast, props.settings.storeName]);

  // Watch Seller Accept / Pack actions
  const prevFulfillSnapRef = useRef<Record<string, { acc: boolean; pack: boolean }> | null>(null);
  useEffect(() => {
    const nextSnap: Record<string, { acc: boolean; pack: boolean }> = {};
    Object.entries(props.sellerFulfillments).forEach(([k, f]) => {
      nextSnap[k] = { acc: Boolean(f.sellerAccepted), pack: Boolean(f.packedReady) };
    });
    if (prevFulfillSnapRef.current === null) {
      prevFulfillSnapRef.current = nextSnap;
      return;
    }
    const prev = prevFulfillSnapRef.current;
    let detected = '';
    Object.entries(nextSnap).forEach(([k, val]) => {
      const old = prev[k];
      if (!old?.pack && val.pack) {
        const f = props.sellerFulfillments[k];
        detected = `${f?.sellerShopName || 'Seller'} packed Order ${f?.orderId || k} — Ready for Pickup!`;
      } else if (!old?.acc && val.acc) {
        const f = props.sellerFulfillments[k];
        detected = `${f?.sellerShopName || 'Seller'} accepted Order ${f?.orderId || k}`;
      }
    });
    prevFulfillSnapRef.current = nextSnap;
    if (detected) {
      if (ringCfg.enabled && ringCfg.ringOnTicket) {
        playMessageChime(ringCfg.volume);
      }
      props.onToast(detected, 'info');
    }
  }, [props.sellerFulfillments, ringCfg.enabled, ringCfg.ringOnTicket, ringCfg.volume, props.onToast]);

  // Watch incoming Customer/Seller messages on open tickets
  const incomingTicketMsgCount = useMemo(() => {
    const custMsgs = props.tickets.reduce(
      (sum, t) => sum + getCustomerTicketThread(t).filter((m) => m.sender === 'customer').length,
      0
    );
    const sellMsgs = props.sellerHelpTickets.reduce(
      (sum, tk) => sum + getSellerTicketThread(tk).filter((m) => m.sender === 'seller').length,
      0
    );
    return custMsgs + sellMsgs;
  }, [props.tickets, props.sellerHelpTickets]);

  const prevIncomingMsgRef = useRef<number>(incomingTicketMsgCount);
  useEffect(() => {
    if (incomingTicketMsgCount > prevIncomingMsgRef.current) {
      if (ringCfg.enabled && ringCfg.ringOnTicket) {
        playMessageChime(ringCfg.volume);
      }
      props.onToast('New Support Ticket / Chat message received!', 'info');
    }
    prevIncomingMsgRef.current = incomingTicketMsgCount;
  }, [incomingTicketMsgCount, ringCfg.enabled, ringCfg.ringOnTicket, ringCfg.volume, props.onToast]);

  // Unified Notification Items across Orders, Sellers, Tickets & Stock
  const unifiedAlerts = useMemo(() => {
    const list: Array<{
      id: string;
      category: 'seller_orders' | 'tickets' | 'stock';
      tone: 'rose' | 'amber' | 'sky' | 'emerald';
      badge: string;
      title: string;
      subtitle: string;
      timeLabel: string;
      onClick: () => void;
    }> = [];

    // 1. Orders with Seller fulfillment visibility
    props.orders.forEach((order) => {
      if (order.status === 'Cancelled' || order.status === 'Delivered') return;
      const groups = getOrderSellers(order, props.products, props.sellers);
      if (groups.length === 0) {
        if (order.status === 'Pending') {
          list.push({
            id: `ord-direct-${order.id}`,
            category: 'seller_orders',
            tone: 'amber',
            badge: 'New Order',
            title: `Order ${order.id} · ₹${order.total}`,
            subtitle: `${order.customer_name} (${order.payment_mode}) — Needs confirmation`,
            timeLabel: formatDateTimeIN(order.created_at),
            onClick: () => {
              setActiveTab('orders');
              setAlertsOpen(false);
            },
          });
        }
        return;
      }
      groups.forEach((g) => {
        const ful = props.sellerFulfillments[getFulfillmentKey(order.id, g.sellerId)];
        if (ful?.rtoMarked) return;
        if (!ful?.sellerAccepted && !ful?.packedReady) {
          list.push({
            id: `ord-wait-${order.id}-${g.sellerId}`,
            category: 'seller_orders',
            tone: 'amber',
            badge: 'Waiting Seller Accept',
            title: `${g.sellerShopName} · ${order.id}`,
            subtitle: `Seller has NOT accepted yet · ₹${g.grossAmount} (${order.payment_mode})`,
            timeLabel: formatDateTimeIN(order.created_at),
            onClick: () => jumpToSellerSection('orders'),
          });
        } else if (ful?.packedReady && order.status !== 'Shipped') {
          list.push({
            id: `ord-pack-${order.id}-${g.sellerId}`,
            category: 'seller_orders',
            tone: 'emerald',
            badge: 'Packed & Ready 📦',
            title: `${g.sellerShopName} · ${order.id}`,
            subtitle: 'Seller packed parcel — add Shiprocket/Courier AWB tracking',
            timeLabel: formatDateTimeIN(ful.packedAt || order.created_at),
            onClick: () => jumpToSellerSection('orders'),
          });
        } else if (ful?.sellerAccepted && !ful?.packedReady) {
          list.push({
            id: `ord-acc-${order.id}-${g.sellerId}`,
            category: 'seller_orders',
            tone: 'sky',
            badge: 'Seller Accepted ✓',
            title: `${g.sellerShopName} · ${order.id}`,
            subtitle: 'Seller accepted order — currently packing item',
            timeLabel: formatDateTimeIN(ful.sellerAcceptedAt || order.created_at),
            onClick: () => jumpToSellerSection('orders'),
          });
        }
      });
    });

    // 2. Pending / Blocked Sellers, Pending Products & Category Requests
    props.sellers.forEach((s) => {
      if (s.status === 'pending') {
        list.push({
          id: `sel-pend-${s.id}`,
          category: 'seller_orders',
          tone: 'amber',
          badge: s.reapplyNote ? 'Re-applied KYC' : 'New Seller KYC',
          title: `${s.shopName} (${s.ownerName})`,
          subtitle: s.reapplyNote || `${s.pickupCity}, ${s.pickupState} — Needs approval`,
          timeLabel: formatDateTimeIN(s.updatedAt || s.createdAt),
          onClick: () => jumpToSellerSection('sellers'),
        });
      } else if (s.status === 'blocked_rto') {
        list.push({
          id: `sel-rto-${s.id}`,
          category: 'seller_orders',
          tone: 'rose',
          badge: s.rtoUnblockRequested ? 'UTR Submitted' : 'RTO Blocked',
          title: s.shopName,
          subtitle: s.rtoUnblockRequested
            ? `Verify UTR ${s.rtoUnblockUtr || ''} to unblock seller`
            : 'Reached max unpaid RTO limit',
          timeLabel: formatDateTimeIN(s.rtoUnblockRequestedAt || s.updatedAt || s.createdAt),
          onClick: () => jumpToSellerSection('sellers'),
        });
      }
    });

    props.products
      .filter((p) => Boolean(p.sellerId) && p.approvalStatus === 'pending')
      .forEach((p) => {
        list.push({
          id: `prod-pend-${p.id}`,
          category: 'seller_orders',
          tone: 'amber',
          badge: 'Product Review',
          title: p.title,
          subtitle: `${p.sellerShopName || 'Seller'} · ₹${p.price} — Approve or edit`,
          timeLabel: 'Pending',
          onClick: () => jumpToSellerSection('products'),
        });
      });

    props.categoryRequests
      .filter((c) => c.status === 'pending')
      .forEach((c) => {
        list.push({
          id: `cat-pend-${c.id}`,
          category: 'seller_orders',
          tone: 'sky',
          badge: 'Category Request',
          title: `${c.suggestedEmoji || '🛍️'} ${c.categoryName}`,
          subtitle: `Requested by ${c.sellerShopName}`,
          timeLabel: formatDateTimeIN(c.createdAt),
          onClick: () => jumpToSellerSection('categories'),
        });
      });

    // 3. Open Seller & Customer Support Tickets + Return Proofs
    props.sellerHelpTickets
      .filter((tk) => tk.status !== 'Resolved')
      .forEach((tk) => {
        const thread = getSellerTicketThread(tk);
        const last = thread[thread.length - 1];
        list.push({
          id: `stkt-${tk.id}`,
          category: 'tickets',
          tone: tk.status === 'Open' ? 'rose' : 'sky',
          badge: tk.status === 'Open' ? 'Seller Ticket' : 'Seller Chat Open',
          title: `${tk.sellerShopName} · ${tk.id}`,
          subtitle: last?.text || tk.topic,
          timeLabel: formatDateTimeIN(last?.createdAt || tk.createdAt),
          onClick: () => jumpToSellerSection('tickets'),
        });
      });

    props.tickets
      .filter((tk) => tk.status !== 'Resolved')
      .forEach((tk) => {
        const thread = getCustomerTicketThread(tk);
        const last = thread[thread.length - 1];
        list.push({
          id: `ctkt-${tk.id}`,
          category: 'tickets',
          tone: tk.status === 'Open' ? 'rose' : 'sky',
          badge: tk.status === 'Open' ? 'Customer Ticket' : 'Customer Chat Open',
          title: `${tk.customerName} · ${tk.id}`,
          subtitle: last?.text || tk.topic,
          timeLabel: formatDateTimeIN(last?.createdAt || tk.createdAt),
          onClick: () => {
            setActiveTab('returns');
            setAlertsOpen(false);
          },
        });
      });

    props.returnRequests
      .filter((r) => r.status === 'Return Requested')
      .forEach((r) => {
        list.push({
          id: `ret-${r.id}`,
          category: 'tickets',
          tone: 'amber',
          badge: 'Return Request',
          title: `${r.customerName} · Order ${r.orderId}`,
          subtitle: r.reason,
          timeLabel: formatDateTimeIN(r.createdAt),
          onClick: () => {
            setActiveTab('returns');
            setAlertsOpen(false);
          },
        });
      });

    // 4. Out-of-stock & Low-stock Alerts
    outOfStockProducts.forEach((p) => {
      const waitCount = notifyMap[p.id]?.length || 0;
      list.push({
        id: `oos-${p.id}`,
        category: 'stock',
        tone: 'rose',
        badge: 'Out of Stock (0)',
        title: p.title,
        subtitle: waitCount > 0 ? `${waitCount} customer(s) waiting for restock` : 'Restock needed',
        timeLabel: '0 left',
        onClick: () => {
          setActiveTab('products');
          setAlertsOpen(false);
        },
      });
    });

    lowStockProducts.forEach((p) => {
      list.push({
        id: `low-${p.id}`,
        category: 'stock',
        tone: 'amber',
        badge: `Low Stock (${p.stock})`,
        title: p.title,
        subtitle: 'Running low in catalog',
        timeLabel: `${p.stock} left`,
        onClick: () => {
          setActiveTab('products');
          setAlertsOpen(false);
        },
      });
    });

    return list;
  }, [
    props.orders,
    props.products,
    props.sellers,
    props.sellerFulfillments,
    props.categoryRequests,
    props.sellerHelpTickets,
    props.tickets,
    props.returnRequests,
    outOfStockProducts,
    lowStockProducts,
    notifyMap,
  ]);

  const urgentAlertCount = unifiedAlerts.filter(
    (a) => a.tone === 'rose' || a.tone === 'amber'
  ).length;

  const sellerActionCount =
    props.sellers.filter((s) => s.status === 'pending' || s.status === 'blocked_rto').length +
    props.products.filter((p) => Boolean(p.sellerId) && p.approvalStatus === 'pending').length +
    props.categoryRequests.filter((c) => c.status === 'pending').length +
    openSellerTicketsCount;

  const tabs: Array<{ key: AdminTabKey; label: string }> = [
    { key: 'orders', label: 'Orders & Excel Export' },
    { key: 'analytics', label: 'Link Clicks & Traffic' },
    {
      key: 'sellers',
      label:
        sellerActionCount > 0
          ? `Sell Hub · Seller Data (${sellerActionCount})`
          : `Sell Hub · Seller Data (${props.sellers.length})`,
    },
    {
      key: 'products',
      label:
        outOfStockProducts.length > 0
          ? `Products & Catalog (${outOfStockProducts.length} Out)`
          : 'Products & Catalog',
    },
    {
      key: 'reviews',
      label:
        totalReviewsCount > 0 ? `Product Reviews (${totalReviewsCount})` : 'Product Reviews',
    },
    { key: 'coupons', label: 'Coupon Codes' },
    {
      key: 'returns',
      label:
        pendingReturnsCount + openCustomerTicketsCount > 0
          ? `Returns & Complaints (${pendingReturnsCount + openCustomerTicketsCount})`
          : 'Returns & Complaints',
    },
    { key: 'editor', label: 'A-to-Z Store Editor' },
    { key: 'customers', label: 'Customers' },
    {
      key: 'referrals',
      label:
        (props.referralRecords?.length || 0) > 0
          ? `Referrals & Wallet (${props.referralRecords?.length || 0})`
          : 'Referrals & Wallet',
    },
    { key: 'supabase', label: 'Supabase Live Cloud' },
  ];

  return (
    <div className="min-h-screen bg-slate-100 pb-16">
      {/* Admin Top Header */}
      <header className="sticky top-0 z-40 bg-slate-900 text-white border-b border-slate-800 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand flex items-center justify-center shadow-sm">
              <ShieldAlert className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight">
                {props.settings.storeName} Admin Dashboard
              </h1>
              <p className="text-[11px] text-slate-400">
                {props.cloudConnected ? 'Supabase Live Cloud Active' : 'Local Browser Vault Active'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 relative">
            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'sellers' ? 'orders' : 'sellers')}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 border transition ${
                activeTab === 'sellers'
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                  : 'bg-slate-800 hover:bg-emerald-700 text-emerald-300 hover:text-white border-emerald-700/70'
              }`}
              title="Dedicated Seller Only Workspace (Sellers, Orders, Helpline, Products & Payouts)"
            >
              <Store className="w-3.5 h-3.5" />
              <span>{activeTab === 'sellers' ? '← Store Admin' : 'Sell · Seller Data'}</span>
              {sellerActionCount > 0 && activeTab !== 'sellers' && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold tabular-nums">
                  {sellerActionCount}
                </span>
              )}
            </button>

            {/* Order Ringtone Control Button */}
            <button
              type="button"
              onClick={() => {
                unlockAudioEngine();
                setRingOpen((prev) => !prev);
                setAlertsOpen(false);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition ${
                ringCfg.enabled
                  ? 'bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
              }`}
              title="Set Order Arrival Ringtone & Volume"
            >
              {ringCfg.enabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {ringCfg.enabled ? 'Order Ring ON' : 'Ring OFF'}
              </span>
            </button>

            {/* Unified All Alerts & Seller Activity Bell */}
            <button
              type="button"
              onClick={() => {
                unlockAudioEngine();
                setAlertsOpen((prev) => !prev);
                setRingOpen(false);
              }}
              className={`relative px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition ${
                urgentAlertCount > 0
                  ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 border-amber-400'
                  : unifiedAlerts.length > 0
                  ? 'bg-sky-600 hover:bg-sky-700 text-white border-sky-500'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700'
              }`}
              title="View All Order, Seller, Ticket & Stock Notifications"
            >
              {unifiedAlerts.length > 0 ? (
                <BellRing className="w-3.5 h-3.5" />
              ) : (
                <Bell className="w-3.5 h-3.5" />
              )}
              <span>Alerts</span>
              {unifiedAlerts.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-white text-slate-900 text-[10px] font-extrabold tabular-nums">
                  {unifiedAlerts.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>Up</span>
            </button>
            <button
              type="button"
              onClick={() =>
                window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' })
              }
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1"
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>Down</span>
            </button>
            <button
              type="button"
              onClick={props.onExit}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Exit Admin</span>
            </button>

            {/* Order Ringtone Popover */}
            {ringOpen && (
              <div className="absolute right-0 top-12 z-50 w-80 sm:w-96 bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-xs">
                <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
                  <span className="font-extrabold flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4 text-amber-300" />
                    <span>Order &amp; Activity Ring Settings</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setRingOpen(false)}
                    className="p-1 rounded hover:bg-white/10"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-4 space-y-3">
                  <label className="flex items-center justify-between gap-2 font-bold text-slate-900 cursor-pointer">
                    <span>Play Ring Automatically on New Order</span>
                    <input
                      type="checkbox"
                      checked={ringCfg.enabled}
                      onChange={(e) => {
                        unlockAudioEngine();
                        updateRingCfg({ enabled: e.target.checked });
                      }}
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 font-semibold text-slate-700 cursor-pointer">
                    <span>Chime on Seller Accept / Pack &amp; New Ticket</span>
                    <input
                      type="checkbox"
                      checked={ringCfg.ringOnTicket}
                      onChange={(e) => {
                        unlockAudioEngine();
                        updateRingCfg({ ringOnTicket: e.target.checked });
                      }}
                    />
                  </label>

                  <div className="space-y-1.5">
                    <p className="font-bold text-slate-700">Select Order Ringtone:</p>
                    <div className="space-y-1">
                      {ORDER_RING_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            unlockAudioEngine();
                            updateRingCfg({ preset: p.id as OrderRingPresetId, enabled: true });
                            playOrderRing(p.id, ringCfg.volume);
                          }}
                          className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition ${
                            ringCfg.preset === p.id
                              ? 'border-brand bg-brand/5 text-slate-900'
                              : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div>
                            <p className="font-bold">{p.label}</p>
                            <p className="text-[10px] text-slate-500">{p.desc}</p>
                          </div>
                          {ringCfg.preset === p.id && (
                            <Check className="w-4 h-4 text-brand shrink-0" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                      <span>Ring Volume</span>
                      <span>{Math.round(ringCfg.volume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={1}
                      step={0.05}
                      value={ringCfg.volume}
                      onChange={(e) => updateRingCfg({ volume: Number(e.target.value) })}
                      className="w-full accent-brand"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      unlockAudioEngine();
                      playOrderRing(ringCfg.preset, ringCfg.volume);
                    }}
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Volume2 className="w-4 h-4 text-amber-300" />
                    <span>Test Order Ring Now</span>
                  </button>

                  <div className="pt-2 border-t border-slate-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-slate-900 flex items-center gap-1">
                        <BellRing className="w-3.5 h-3.5 text-brand" />
                        <span>Closed-App Phone Alert</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                          pushStatus.configured
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {!pushStatus.checked
                          ? 'Checking...'
                          : pushStatus.configured
                          ? [
                              pushStatus.ntfy ? 'ntfy' : '',
                              pushStatus.telegram ? 'Telegram' : '',
                            ]
                              .filter(Boolean)
                              .join(' + ')
                          : 'Setup Needed'}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-600 leading-relaxed">
                      Rings your locked phone even when the app/browser is completely closed. Add{' '}
                      <code className="bg-slate-100 px-1 rounded font-mono">NTFY_TOPIC</code> or{' '}
                      <code className="bg-slate-100 px-1 rounded font-mono">TELEGRAM_BOT_TOKEN</code> +{' '}
                      <code className="bg-slate-100 px-1 rounded font-mono">TELEGRAM_CHAT_ID</code> in Vercel Env Vars.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={pushStatus.testing}
                        onClick={() => void handleTestClosedAppAlert()}
                        className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-[11px] inline-flex items-center justify-center gap-1.5"
                      >
                        <BellRing className="w-3.5 h-3.5" />
                        <span>{pushStatus.testing ? 'Sending...' : 'Test Phone Ring'}</span>
                      </button>
                      {notifPerm !== 'granted' && (
                        <button
                          type="button"
                          onClick={() => void handleEnableWebNotifications()}
                          className="px-2.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-[11px]"
                        >
                          Browser Popup
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Unified Admin Notifications Center Popover */}
            {alertsOpen && (
              <div className="absolute right-0 top-12 z-50 w-80 sm:w-[440px] bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-xs">
                <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
                  <span className="font-extrabold flex items-center gap-1.5">
                    <BellRing className="w-4 h-4 text-amber-300" />
                    <span>Admin Notifications &amp; Seller Activity ({unifiedAlerts.length})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setAlertsOpen(false)}
                    className="p-1 rounded hover:bg-white/10"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Browser Push + Filter Bar */}
                <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-600">
                      Device Push Alerts:
                    </span>
                    {notifPerm === 'granted' ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                        Enabled on This Device
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleEnableWebNotifications()}
                        className="px-2.5 py-1 rounded-lg bg-brand text-white font-bold text-[11px]"
                      >
                        Enable Browser Alerts
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                    {(
                      [
                        { key: 'all' as const, label: `All (${unifiedAlerts.length})` },
                        {
                          key: 'seller_orders' as const,
                          label: `Sellers & Orders (${
                            unifiedAlerts.filter((a) => a.category === 'seller_orders').length
                          })`,
                        },
                        {
                          key: 'tickets' as const,
                          label: `Tickets (${
                            unifiedAlerts.filter((a) => a.category === 'tickets').length
                          })`,
                        },
                        {
                          key: 'stock' as const,
                          label: `Stock (${
                            unifiedAlerts.filter((a) => a.category === 'stock').length
                          })`,
                        },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setAlertFilter(f.key)}
                        className={`px-2.5 py-1 rounded-lg font-bold text-[11px] whitespace-nowrap transition ${
                          alertFilter === f.key
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {totalInterestedCount > 0 && alertFilter !== 'tickets' && (
                    <div className="px-4 py-2 bg-indigo-50 border-b border-indigo-200 flex items-center justify-between gap-2 text-[11px] font-bold text-indigo-900">
                      <span>{totalInterestedCount} Customer Notify Request(s)</span>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('products');
                          setAlertsOpen(false);
                        }}
                        className="underline text-indigo-700"
                      >
                        View List
                      </button>
                    </div>
                  )}

                  {(() => {
                    const visibleAlerts =
                      alertFilter === 'all'
                        ? unifiedAlerts
                        : unifiedAlerts.filter((a) => a.category === alertFilter);

                    if (visibleAlerts.length === 0) {
                      return (
                        <p className="p-6 text-center text-slate-500 font-medium">
                          All clear! No pending alerts in this category.
                        </p>
                      );
                    }

                    return visibleAlerts.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={item.onClick}
                        className="w-full p-3 text-left hover:bg-slate-50 transition flex items-start justify-between gap-2.5"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                                item.tone === 'rose'
                                  ? 'bg-rose-600 text-white'
                                  : item.tone === 'amber'
                                  ? 'bg-amber-100 text-amber-900'
                                  : item.tone === 'emerald'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-sky-100 text-sky-800'
                              }`}
                            >
                              {item.badge}
                            </span>
                            <span className="font-bold text-slate-900 truncate">{item.title}</span>
                          </div>
                          <p className="text-[11px] text-slate-600 truncate">{item.subtitle}</p>
                        </div>
                        <span className="text-[10px] font-semibold text-slate-400 whitespace-nowrap shrink-0">
                          {item.timeLabel}
                        </span>
                      </button>
                    ));
                  })()}
                </div>

                <div className="p-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => jumpToSellerSection('orders')}
                    className="text-brand font-bold hover:underline"
                  >
                    Seller Orders →
                  </button>
                  <button
                    type="button"
                    onClick={() => jumpToSellerSection('tickets')}
                    className="text-slate-800 font-bold hover:underline"
                  >
                    Seller Tickets →
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('returns');
                      setAlertsOpen(false);
                    }}
                    className="text-slate-800 font-bold hover:underline"
                  >
                    Customer Tickets →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Tab Bar */}
        <div className="max-w-7xl mx-auto px-4 flex items-center gap-2 overflow-x-auto no-scrollbar pb-3">
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition ${
                  active
                    ? 'bg-brand text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 pt-6 space-y-6">
        {/* Out-of-Stock Sticky Alert Strip */}
        {outOfStockProducts.length > 0 && (
          <div className="p-3.5 sm:p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex items-start sm:items-center gap-2.5 text-xs text-rose-950">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <p className="font-extrabold">
                  {outOfStockProducts.length} Product{outOfStockProducts.length > 1 ? 's' : ''} Out of Stock!
                </p>
                <p className="text-[11px] text-rose-800">
                  {outOfStockProducts
                    .slice(0, 3)
                    .map((p) => p.title)
                    .join(', ')}
                  {outOfStockProducts.length > 3 ? ` +${outOfStockProducts.length - 3} more` : ''}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {notifPerm !== 'granted' && notifPerm !== 'unsupported' && (
                <button
                  type="button"
                  onClick={() => void handleEnableWebNotifications()}
                  className="px-3 py-1.5 rounded-xl bg-white border border-rose-300 text-rose-800 font-bold text-xs hover:bg-rose-100"
                >
                  Enable Web Alerts
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab('products')}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs"
              >
                Restock Now →
              </button>
            </div>
          </div>
        )}

        {/* 5 Store KPI Cards (Hidden inside dedicated Seller Data Workspace so ONLY Seller Data is shown) */}
        {activeTab !== 'sellers' && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4 tabular-nums">
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <span className="text-[11px] font-bold uppercase text-slate-400">Net Sales Revenue</span>
              <p className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">₹{netSales}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <span className="text-[11px] font-bold uppercase text-slate-400">Total Orders</span>
              <p className="text-xl sm:text-2xl font-extrabold text-brand mt-1">
                {props.orders.length}
              </p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <span className="text-[11px] font-bold uppercase text-slate-400">Catalog Categories</span>
              <p className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
                {props.categories.length}
              </p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200">
              <span className="text-[11px] font-bold uppercase text-slate-400">Store Products</span>
              <p className="text-xl sm:text-2xl font-extrabold text-emerald-700 mt-1">
                {props.products.length}
              </p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 col-span-2 md:col-span-1">
              <span className="text-[11px] font-bold uppercase text-slate-400">
                New Customers (Offer Eligible)
              </span>
              <p className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
                {newCustomersOfferCount}
              </p>
            </div>
          </div>
        )}

        {/* Active Tab View */}
        {activeTab === 'orders' && (
          <AdminOrdersTab
            orders={props.orders}
            products={props.products}
            sellers={props.sellers}
            fulfillments={props.sellerFulfillments}
            marketplaceConfig={props.marketplaceConfig}
            lifecycleConfig={props.lifecycleConfig}
            pendingReturnsCount={pendingReturnsCount}
            onSaveLifecycleConfig={props.onSaveLifecycleConfig}
            onChangeOrderStatus={handleStatusSelect}
            onSaveOrderTracking={props.onSaveOrderTracking}
            onMarkSellerOrderRto={props.onMarkSellerOrderRto}
            onDeleteOrder={props.onDeleteOrder}
            onOpenInvoice={props.onOpenInvoice}
            onJumpToReturns={() => setActiveTab('returns')}
            onToast={props.onToast}
          />
        )}

        {activeTab === 'analytics' && (
          <AdminAnalyticsTab
            supabaseClient={props.supabaseClient || null}
            cloudConnected={props.cloudConnected}
            storeName={props.settings.storeName}
            sellerCount={props.sellers.length}
            onToast={props.onToast}
          />
        )}

        {activeTab === 'sellers' && (
          <AdminSellersTab
            marketplaceConfig={props.marketplaceConfig}
            categories={props.categories}
            sellers={props.sellers}
            products={props.products}
            orders={props.orders}
            categoryRequests={props.categoryRequests}
            fulfillments={props.sellerFulfillments}
            ledger={props.sellerLedger}
            sellerHelpTickets={props.sellerHelpTickets}
            requestedSection={requestedSellerSection}
            onSaveMarketplaceConfig={props.onSaveMarketplaceConfig}
            onUpdateSellerStatus={props.onUpdateSellerStatus}
            onDeleteSellerApplication={props.onDeleteSellerApplication}
            onUpdateSellerCommission={props.onUpdateSellerCommission}
            onResetSellerPin={props.onResetSellerPin}
            onVerifyRtoAndUnblockSeller={props.onVerifyRtoAndUnblockSeller}
            onSettleSellerPayout={props.onSettleSellerPayout}
            onApproveSellerProduct={props.onApproveSellerProduct}
            onRejectSellerProduct={props.onRejectSellerProduct}
            onSaveSellerProductEdit={props.onSaveSellerProductEdit}
            onApproveCategoryRequest={props.onApproveCategoryRequest}
            onRejectCategoryRequest={props.onRejectCategoryRequest}
            onDeleteCategoryRequest={props.onDeleteCategoryRequest}
            onDeleteProduct={props.onDeleteProduct}
            onDeleteOrder={props.onDeleteOrder}
            onRequestCancelOrder={(orderId) => {
              setCancelModalOrderId(orderId);
              setCancelReasonText('');
            }}
            onAddCategory={props.onAddCategory}
            onSaveOrderTracking={props.onSaveOrderTracking}
            onMarkSellerOrderRto={props.onMarkSellerOrderRto}
            onOpenInvoice={props.onOpenInvoice}
            onReplySellerHelpTicket={props.onReplySellerHelpTicket}
            onDeleteSellerHelpTicket={props.onDeleteSellerHelpTicket}
            onUploadMedia={props.onUploadMedia}
            onToast={props.onToast}
          />
        )}

        {activeTab === 'products' && (
          <AdminCatalogTab
            categories={props.categories}
            products={props.products}
            stockNotifyRequests={notifyMap}
            cloudConnected={props.cloudConnected}
            onUploadMedia={props.onUploadMedia}
            onAddCategory={props.onAddCategory}
            onUpdateCategoryEmoji={props.onUpdateCategoryEmoji}
            onRemoveCategory={props.onRemoveCategory}
            onAddSubcategory={props.onAddSubcategory}
            onRemoveSubcategory={props.onRemoveSubcategory}
            onSaveProduct={props.onSaveProduct}
            onBulkSaveProducts={props.onBulkSaveProducts}
            onQuickRestock={props.onQuickRestock}
            onClearStockNotify={props.onClearStockNotify}
            onDeleteProduct={props.onDeleteProduct}
            onToast={props.onToast}
          />
        )}

        {activeTab === 'reviews' && (
          <AdminReviewsTab
            products={props.products}
            onDeleteReview={props.onDeleteReview}
            onAddAdminReview={props.onAddAdminReview}
            onToast={props.onToast}
          />
        )}

        {activeTab === 'coupons' && (
          <AdminCouponsTab
            coupons={props.coupons}
            onAddCoupon={props.onAddCoupon}
            onUpdateCoupon={props.onUpdateCoupon}
            onToggleCoupon={props.onToggleCoupon}
            onDeleteCoupon={props.onDeleteCoupon}
            onToast={props.onToast}
          />
        )}

        {activeTab === 'returns' && (
          <AdminReturnsTab
            orders={props.orders}
            products={props.products}
            returnRequests={props.returnRequests}
            tickets={props.tickets}
            onAcceptReturnModal={(ret) => {
              setApproveModalRet(ret);
              setApproveCompany(ret.approveCompany || 'ZIVOKAM CLOTHES');
              setApproveNote(ret.approveNote || '');
            }}
            onRejectReturnModal={(ret) => {
              setRejectModalRet(ret);
              setRejectReasonText(ret.rejectReason || '');
            }}
            onDeleteReturnRequest={props.onDeleteReturnRequest}
            onReplyTicket={props.onReplyTicket}
            onDeleteTicket={props.onDeleteTicket}
            onClearOrderLogEntry={props.onClearOrderLogEntry}
            onOpenProofPhoto={(ret, index) => setPhotoViewer({ ret, index })}
          />
        )}

        {activeTab === 'editor' && (
          <AdminStoreEditorTab
            settings={props.settings}
            cloudConnected={props.cloudConnected}
            onUploadMedia={props.onUploadMedia}
            onSaveSettings={props.onSaveSettings}
            onToast={props.onToast}
          />
        )}

        {activeTab === 'customers' && (
          <AdminCustomersTab
            visitedCustomers={props.visitedCustomers}
            deletedCustomers={props.deletedCustomers}
            orders={props.orders}
            products={props.products}
            walletBalances={props.walletBalances}
            referralRecords={props.referralRecords}
            onDeleteCustomer={props.onDeleteCustomer}
            onJumpToReviews={() => setActiveTab('reviews')}
            onJumpToReferrals={() => setActiveTab('referrals')}
            onToast={props.onToast}
          />
        )}

        {activeTab === 'referrals' && (
          <AdminReferralsTab
            referralRecords={props.referralRecords || []}
            walletBalances={props.walletBalances || {}}
            orders={props.orders}
            visitedCustomers={props.visitedCustomers}
            settings={props.settings}
            onToast={props.onToast}
          />
        )}

        {activeTab === 'supabase' && (
          <AdminSupabaseTab
            supabaseUrl={props.supabaseUrl}
            supabaseKey={props.supabaseKey}
            cloudConnected={props.cloudConnected}
            cloudError={props.cloudError}
            onConnect={props.onConnectSupabase}
            onPushToCloud={props.onPushToCloud}
            onPullFromCloud={props.onPullFromCloud}
            onToast={props.onToast}
          />
        )}
      </div>

      {/* Admin Cancel Reason Modal */}
      {cancelModalOrderId && (
        <div className="fixed inset-0 z-[80] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-xs">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Cancel Order {cancelModalOrderId}</h3>
              <button
                type="button"
                onClick={() => setCancelModalOrderId(null)}
                className="px-2 py-1 rounded bg-white/10"
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Item Out of Stock',
                  'Address Incomplete / Unreachable',
                  'Payment / UTR Verification Failed',
                  'Customer Requested Cancellation',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCancelReasonText(preset)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold text-slate-700 text-[11px]"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={cancelReasonText}
                onChange={(e) => setCancelReasonText(e.target.value)}
                placeholder="Write cancellation reason visible to customer..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none focus:border-brand"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCancelModalOrderId(null)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 font-bold"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!cancelReasonText.trim()) {
                      props.onToast('Please write a cancellation reason', 'error');
                      return;
                    }
                    props.onUpdateOrderStatus(
                      cancelModalOrderId,
                      'Cancelled',
                      cancelReasonText.trim()
                    );
                    setCancelModalOrderId(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold"
                >
                  Confirm Admin Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Accept Return & Add Note Modal */}
      {approveModalRet && (
        <div className="fixed inset-0 z-[80] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-xs">
            <div className="px-4 py-3 bg-emerald-900 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Accept Return · {approveModalRet.orderId}</h3>
              <button
                type="button"
                onClick={() => setApproveModalRet(null)}
                className="px-2 py-1 rounded bg-white/10"
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Company Header Label</label>
                <input
                  type="text"
                  value={approveCompany}
                  onChange={(e) => setApproveCompany(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Pickup scheduled in 24-48 hours. Keep product in original packing with tags.',
                  'Return approved! Refund will be processed to UPI within 3-5 working days after pickup.',
                  'Replacement dispatch initiated after quality inspection at pickup.',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setApproveNote(preset)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-semibold text-[11px] text-left"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={approveNote}
                onChange={(e) => setApproveNote(e.target.value)}
                placeholder="Write return instructions / refund timeline for customer..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none focus:border-emerald-600"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setApproveModalRet(null)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 font-bold"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    props.onApproveReturn(
                      approveModalRet.id,
                      approveCompany.trim() || 'ZIVOKAM CLOTHES',
                      approveNote.trim() ||
                        'Return request approved. Our pickup partner will contact you within 48 hours.'
                    );
                    setApproveModalRet(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  Approve Return &amp; Send Note
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Return Modal */}
      {rejectModalRet && (
        <div className="fixed inset-0 z-[80] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-xs">
            <div className="px-4 py-3 bg-rose-900 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Reject Return · {rejectModalRet.orderId}</h3>
              <button
                type="button"
                onClick={() => setRejectModalRet(null)}
                className="px-2 py-1 rounded bg-white/10"
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Proof photos/video do not clearly match the ordered product.',
                  'Product appears used, washed, or missing original tags/packaging.',
                  'Return request submitted outside eligible return window.',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectReasonText(preset)}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-900 font-semibold text-[11px] text-left"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={rejectReasonText}
                onChange={(e) => setRejectReasonText(e.target.value)}
                placeholder="Write rejection reason visible to customer..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none focus:border-rose-600"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectModalRet(null)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 font-bold"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!rejectReasonText.trim()) {
                      props.onToast('Please specify rejection reason', 'error');
                      return;
                    }
                    props.onRejectReturn(rejectModalRet.id, rejectReasonText.trim());
                    setRejectModalRet(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold"
                >
                  Confirm Reject
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Proof Photo Zoom Viewer Modal */}
      {photoViewer && (
        <div
          className="fixed inset-0 z-[90] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPhotoViewer(null);
          }}
        >
          <div className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between text-xs">
              <span className="font-bold">
                {photoViewer.ret.photoPreviews[photoViewer.index]?.label || 'Proof Photo'} · Order{' '}
                {photoViewer.ret.orderId}
              </span>
              <button
                type="button"
                onClick={() => setPhotoViewer(null)}
                className="px-2.5 py-1 rounded bg-white/10"
              >
                ✕ Close
              </button>
            </div>
            <div className="p-4 bg-slate-100 flex items-center justify-center max-h-[75vh]">
              {photoViewer.ret.photoPreviews[photoViewer.index]?.dataUrl ? (
                <img
                  src={photoViewer.ret.photoPreviews[photoViewer.index].dataUrl}
                  alt="Return proof"
                  className="max-h-[68vh] w-auto rounded-xl object-contain"
                />
              ) : (
                <p className="text-xs text-slate-500">Preview unavailable</p>
              )}
            </div>
            <div className="px-4 py-3 bg-white border-t border-slate-200 flex items-center justify-between text-xs">
              <button
                type="button"
                disabled={photoViewer.index <= 0}
                onClick={() =>
                  setPhotoViewer((prev) =>
                    prev && prev.index > 0 ? { ...prev, index: prev.index - 1 } : prev
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold disabled:opacity-40 inline-flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <span className="font-bold text-slate-600 tabular-nums">
                {photoViewer.index + 1} / {photoViewer.ret.photoPreviews.length}
              </span>
              <button
                type="button"
                disabled={photoViewer.index >= photoViewer.ret.photoPreviews.length - 1}
                onClick={() =>
                  setPhotoViewer((prev) =>
                    prev && prev.index < prev.ret.photoPreviews.length - 1
                      ? { ...prev, index: prev.index + 1 }
                      : prev
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold disabled:opacity-40 inline-flex items-center gap-1"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
