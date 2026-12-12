import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bell,
  BellRing,
  ChevronLeft,
  ChevronRight,
  Lock,
  LogOut,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  Category,
  CouponCode,
  LifecycleConfig,
  OrderRecord,
  OrderStatus,
  Product,
  ReturnRequest,
  StockNotifyMap,
  StoreSettings,
  SupportTicket,
  VisitedCustomer,
} from '../types/store';
import { AdminOrdersTab } from './admin/AdminOrdersTab';
import { AdminCatalogTab } from './admin/AdminCatalogTab';
import { AdminReturnsTab } from './admin/AdminReturnsTab';
import { AdminReviewsTab } from './admin/AdminReviewsTab';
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
  | 'products'
  | 'reviews'
  | 'coupons'
  | 'returns'
  | 'editor'
  | 'customers'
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
  stockNotifyRequests?: StockNotifyMap;
  supabaseUrl: string;
  supabaseKey: string;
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
  onAddCategory: (name: string, emoji: string) => void;
  onUpdateCategoryEmoji: (catId: string, emoji: string) => void;
  onRemoveCategory: (catId: string) => void;
  onAddSubcategory: (parentName: string, subName: string) => void;
  onRemoveSubcategory: (catId: string, subName: string) => void;
  onSaveProduct: (
    product: Omit<Product, 'id' | 'reviews'>,
    editId?: string
  ) => Promise<boolean> | boolean | void;
  onQuickRestock: (productId: string, newStock: number) => Promise<boolean> | void;
  onClearStockNotify?: (productId: string) => void;
  onDeleteProduct: (productId: string) => void;
  onAddCoupon: (coupon: CouponCode) => void;
  onToggleCoupon: (code: string) => void;
  onDeleteCoupon: (code: string) => void;
  onApproveReturn: (retId: string, companyName: string, note: string) => void;
  onRejectReturn: (retId: string, reason: string) => void;
  onDeleteReturnRequest: (retId: string) => void;
  onReplyTicket: (ticketId: string, replyText: string) => void;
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
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported'
  );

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

  const tabs: Array<{ key: AdminTabKey; label: string }> = [
    { key: 'orders', label: 'Orders & Excel Export' },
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
        pendingReturnsCount > 0
          ? `Returns & Complaints (${pendingReturnsCount})`
          : 'Returns & Complaints',
    },
    { key: 'editor', label: 'A-to-Z Store Editor' },
    { key: 'customers', label: 'Customers' },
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
              onClick={() => setAlertsOpen((prev) => !prev)}
              className={`relative px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition ${
                outOfStockProducts.length > 0
                  ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-500 animate-pulse'
                  : stockAlertCount > 0
                  ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 border-amber-400'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700'
              }`}
              title="View Stock Alerts & Web Notifications"
            >
              {stockAlertCount > 0 ? (
                <BellRing className="w-3.5 h-3.5" />
              ) : (
                <Bell className="w-3.5 h-3.5" />
              )}
              <span>Stock Alerts</span>
              {stockAlertCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-white text-slate-900 text-[10px] font-extrabold tabular-nums">
                  {stockAlertCount}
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

            {alertsOpen && (
              <div className="absolute right-0 top-12 z-50 w-80 sm:w-96 bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-xs">
                <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
                  <span className="font-extrabold">Inventory &amp; Out-of-Stock Alerts</span>
                  <button
                    type="button"
                    onClick={() => setAlertsOpen(false)}
                    className="p-1 rounded hover:bg-white/10"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Web Push Alerts:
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
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {totalInterestedCount > 0 && (
                    <div className="px-4 py-2 bg-indigo-50 border-b border-indigo-200 flex items-center justify-between gap-2 text-[11px] font-bold text-indigo-900">
                      <span>🔔 {totalInterestedCount} Customer Notify Request(s)</span>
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
                  {stockAlertCount === 0 ? (
                    <p className="p-4 text-center text-slate-500 font-medium">
                      All products are well stocked!
                    </p>
                  ) : (
                    <>
                      {outOfStockProducts.map((p, idx) => {
                        const waitCount = notifyMap[p.id]?.length || 0;
                        return (
                          <div key={`${p.id}-${idx}`} className="p-3 bg-rose-50/70 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1">
                                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-extrabold uppercase">
                                  Out of Stock (0)
                                </span>
                                {waitCount > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[9px] font-extrabold">
                                    {waitCount} Interested
                                  </span>
                                )}
                              </div>
                              <p className="font-bold text-slate-900 truncate mt-1">{p.title}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void props.onQuickRestock(p.id, 50)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] shrink-0"
                            >
                              +50 Stock
                            </button>
                          </div>
                        );
                      })}
                      {lowStockProducts.map((p, idx) => (
                        <div key={`${p.id}-${idx}`} className="p-3 bg-amber-50/60 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-extrabold uppercase">
                              Low Stock ({p.stock} left)
                            </span>
                            <p className="font-bold text-slate-900 truncate mt-1">{p.title}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void props.onQuickRestock(p.id, Number(p.stock) + 50)}
                            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] shrink-0"
                          >
                            +50 Stock
                          </button>
                        </div>
                      ))}
                    </>
                  )}
                </div>
                <div className="p-2.5 bg-slate-50 border-t border-slate-200 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('products');
                      setAlertsOpen(false);
                    }}
                    className="text-brand font-bold hover:underline"
                  >
                    Open Products &amp; Catalog →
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

        {/* 5 KPI Cards */}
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

        {/* Active Tab View */}
        {activeTab === 'orders' && (
          <AdminOrdersTab
            orders={props.orders}
            products={props.products}
            lifecycleConfig={props.lifecycleConfig}
            pendingReturnsCount={pendingReturnsCount}
            onSaveLifecycleConfig={props.onSaveLifecycleConfig}
            onChangeOrderStatus={handleStatusSelect}
            onSaveOrderTracking={props.onSaveOrderTracking}
            onDeleteOrder={props.onDeleteOrder}
            onOpenInvoice={props.onOpenInvoice}
            onJumpToReturns={() => setActiveTab('returns')}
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
            orders={props.orders}
            products={props.products}
            onDeleteCustomer={props.onDeleteCustomer}
            onJumpToReviews={() => setActiveTab('reviews')}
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
