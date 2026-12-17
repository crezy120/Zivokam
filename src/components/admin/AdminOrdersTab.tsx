import React, { useEffect, useState } from 'react';
import { AlertTriangle, Download, PackageCheck, Printer, Store, Trash2, Truck } from 'lucide-react';
import {
  CancelCutoffStage,
  LifecycleConfig,
  MarketplaceConfig,
  OrderRecord,
  OrderStatus,
  Product,
  SellerAccount,
  SellerOrderFulfillmentMap,
} from '../../types/store';
import {
  downloadCsvFile,
  formatDateTimeIN,
  getFulfillmentKey,
  getOrderSellers,
} from '../../utils/vault';
import { SafeImage } from '../SafeImage';

const COURIER_PRESETS = [
  'Shiprocket',
  'Delhivery',
  'BlueDart',
  'Xpressbees',
  'Ekart',
  'DTDC',
  'Valmo',
  'India Post',
];

const OrderDispatchControls: React.FC<{
  order: OrderRecord;
  onChangeOrderStatus: (orderId: string, status: OrderStatus) => void;
  onSaveOrderTracking: (
    orderId: string,
    tracking: {
      status?: OrderStatus;
      courier_name: string;
      tracking_id: string;
      tracking_url: string;
    }
  ) => void;
}> = ({ order, onChangeOrderStatus, onSaveOrderTracking }) => {
  const [statusVal, setStatusVal] = useState<OrderStatus>(order.status);
  const [courier, setCourier] = useState(order.courier_name || '');
  const [trackingId, setTrackingId] = useState(order.tracking_id || '');
  const [trackingUrl, setTrackingUrl] = useState(order.tracking_url || '');
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (dirty) return;
    setStatusVal(order.status);
    setCourier(order.courier_name || '');
    setTrackingId(order.tracking_id || '');
    setTrackingUrl(order.tracking_url || '');
  }, [order.status, order.courier_name, order.tracking_id, order.tracking_url, dirty]);

  if (order.status === 'Cancelled') {
    return (
      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="space-y-0.5">
          <p className="font-extrabold text-rose-800 inline-flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
            <span>
              Order Cancelled ({order.cancelled_by || 'Customer / Admin'})
              {order.cancelled_at ? ` · ${formatDateTimeIN(order.cancelled_at)}` : ''}
            </span>
          </p>
          <p className="text-[11px] font-semibold text-rose-700">
            Reason: {order.cancel_reason || 'Cancelled'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold text-rose-700 uppercase">Change Status:</span>
          <select
            value={order.status}
            onChange={(e) => onChangeOrderStatus(order.id, e.target.value as OrderStatus)}
            className="px-2.5 py-1.5 rounded-lg border border-rose-300 font-bold bg-white text-slate-800 text-[11px] outline-none"
          >
            {[
              'Pending',
              'Confirmed',
              'Shipped',
              'Delivered',
              'Cancelled',
              'Return Requested',
              'Return Approved',
            ].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-slate-800 inline-flex items-center gap-1.5">
          <Truck className="w-3.5 h-3.5 text-brand" />
          <span>Dispatch &amp; Tracking Controls</span>
        </span>
        <span
          className={`font-mono text-[11px] font-bold ${
            order.tracking_id ? 'text-emerald-700' : 'text-slate-500'
          }`}
        >
          {order.tracking_id
            ? `${order.courier_name ? `${order.courier_name} · ` : ''}${order.tracking_id}`
            : 'No Tracking ID'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        <select
          value={statusVal}
          onChange={(e) => {
            const next = e.target.value as OrderStatus;
            setStatusVal(next);
            if (next === 'Cancelled') {
              setDirty(false);
              onChangeOrderStatus(order.id, 'Cancelled');
            } else {
              setDirty(true);
            }
          }}
          className="px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white text-slate-800 outline-none focus:border-brand"
        >
          {[
            'Pending',
            'Confirmed',
            'Shipped',
            'Delivered',
            'Cancelled',
            'Return Requested',
            'Return Approved',
          ].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={courier}
          onChange={(e) => {
            setDirty(true);
            setCourier(e.target.value);
          }}
          placeholder="Courier (e.g. Shiprocket, Delhivery)"
          className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:border-brand"
        />

        <input
          type="text"
          value={trackingId}
          onChange={(e) => {
            setDirty(true);
            setTrackingId(e.target.value);
          }}
          placeholder="Tracking / AWB / Delivery ID"
          className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 font-mono outline-none focus:border-brand"
        />
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-bold text-slate-500 mr-0.5">Quick App:</span>
        {COURIER_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => {
              setDirty(true);
              setCourier(preset);
            }}
            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${
              courier.trim().toLowerCase() === preset.toLowerCase()
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
            }`}
          >
            {preset}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="url"
          value={trackingUrl}
          onChange={(e) => {
            setDirty(true);
            setTrackingUrl(e.target.value);
          }}
          placeholder="Custom Tracking Link (Optional — auto-links major couriers)"
          className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:border-brand"
        />
        <button
          type="button"
          onClick={() => {
            setDirty(false);
            if (statusVal === 'Cancelled') {
              onChangeOrderStatus(order.id, 'Cancelled');
              return;
            }
            onSaveOrderTracking(order.id, {
              status: statusVal,
              courier_name: courier.trim(),
              tracking_id: trackingId.trim(),
              tracking_url: trackingUrl.trim(),
            });
          }}
          className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shrink-0 transition"
        >
          Save Tracking
        </button>
      </div>
    </div>
  );
};

interface AdminOrdersTabProps {
  orders: OrderRecord[];
  products: Product[];
  sellers?: SellerAccount[];
  fulfillments?: SellerOrderFulfillmentMap;
  marketplaceConfig?: MarketplaceConfig;
  lifecycleConfig: LifecycleConfig;
  pendingReturnsCount: number;
  onSaveLifecycleConfig: (cfg: LifecycleConfig) => void;
  onChangeOrderStatus: (orderId: string, status: OrderStatus) => void;
  onSaveOrderTracking: (
    orderId: string,
    tracking: {
      status?: OrderStatus;
      courier_name: string;
      tracking_id: string;
      tracking_url: string;
    }
  ) => void;
  onMarkSellerOrderRto?: (
    orderId: string,
    sellerId: string,
    rtoCharge: number,
    reason: string
  ) => void;
  onDeleteOrder: (orderId: string) => void;
  onOpenInvoice: (order: OrderRecord) => void;
  onJumpToReturns: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminOrdersTab: React.FC<AdminOrdersTabProps> = ({
  orders,
  products,
  sellers = [],
  fulfillments = {},
  marketplaceConfig,
  lifecycleConfig,
  pendingReturnsCount,
  onSaveLifecycleConfig,
  onChangeOrderStatus,
  onSaveOrderTracking,
  onMarkSellerOrderRto,
  onDeleteOrder,
  onOpenInvoice,
  onJumpToReturns,
  onToast,
}) => {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [rtoChargeInputMap, setRtoChargeInputMap] = useState<Record<string, string>>({});

  const [cancelCutoff, setCancelCutoff] = useState<CancelCutoffStage>(
    lifecycleConfig.allowCancelUpToStage === 'Pending'
      ? 'Confirmed'
      : lifecycleConfig.allowCancelUpToStage
  );
  const [returnDays, setReturnDays] = useState(lifecycleConfig.returnWindowDays);
  const [returnPolicyText, setReturnPolicyText] = useState(lifecycleConfig.returnPolicyText);
  const [lifecycleDirty, setLifecycleDirty] = useState(false);

  React.useEffect(() => {
    if (lifecycleDirty) return;
    setCancelCutoff(
      lifecycleConfig.allowCancelUpToStage === 'Pending'
        ? 'Confirmed'
        : lifecycleConfig.allowCancelUpToStage
    );
    setReturnDays(lifecycleConfig.returnWindowDays);
    setReturnPolicyText(lifecycleConfig.returnPolicyText);
  }, [lifecycleConfig, lifecycleDirty]);

  const filteredOrders = orders.filter((o) => {
    const d = new Date(o.created_at).toISOString().split('T')[0];
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
    return true;
  });

  const handleExportCsv = () => {
    if (!filteredOrders.length) {
      onToast('No orders to export', 'error');
      return;
    }

    const headers = [
      'Order ID',
      'Date',
      'Customer Name',
      'Mobile',
      'Address',
      'Items',
      'Subtotal',
      'Base Shipping',
      'COD Fee',
      'Coupon Codes Used',
      'Discount',
      'Wallet Used',
      'Total',
      'Payment Mode',
      'UTR/Ref',
      'Referral Code',
      'Status',
      'Courier App',
      'Tracking ID',
      'Tracking Link',
      'Seller(s)',
      'Cancelled By',
      'Cancel Reason',
      'Return Reason',
    ];

    const rows = filteredOrders.map((o) => {
      const orderSellers = getOrderSellers(o, products, sellers);
      const codFeeVal = Number(o.cod_fee ?? 0);
      const baseShipVal =
        o.base_shipping !== undefined ? Number(o.base_shipping) : Math.max(0, Number(o.shipping || 0) - codFeeVal);
      return [
        o.id,
        formatDateTimeIN(o.created_at),
        o.customer_name,
        o.customer_phone,
        o.delivery_address || '',
        o.items
          .map((i) => {
            const variantStr = [i.selectedColor, i.selectedSize].filter(Boolean).join(' / ');
            return `${i.title}${variantStr ? ` [${variantStr}]` : ''} x${i.qty}`;
          })
          .join(' | '),
        o.subtotal,
        baseShipVal,
        codFeeVal,
        (o.coupon_codes || []).join(' + '),
        o.discount,
        Number(o.wallet_used ?? 0),
        o.total,
        o.payment_mode,
        o.utr_ref,
        o.referral_code || '',
        o.status,
        o.courier_name || '',
        o.tracking_id || '',
        o.tracking_url || '',
        orderSellers.map((s) => s.sellerShopName).join(' | ') || 'ZIVOKAM Direct',
        o.cancelled_by || '',
        o.cancel_reason || '',
        o.return_reason || '',
      ];
    });

    downloadCsvFile(`ZIVOKAM_Orders_${new Date().toISOString().slice(0, 10)}.csv`, [
      headers,
      ...rows,
    ]);
    onToast(`Exported ${filteredOrders.length} orders`, 'success');
  };

  return (
    <div className="space-y-4">
      {/* Lifecycle Rules Bar */}
      <div className="p-4 rounded-2xl border border-slate-200 bg-white flex flex-wrap items-end justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-end gap-3 flex-1 min-w-[260px]">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Block Customer Cancel When Order Reaches
            </label>
            <select
              value={cancelCutoff}
              onChange={(e) => {
                setLifecycleDirty(true);
                setCancelCutoff(e.target.value as CancelCutoffStage);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-800 text-xs"
            >
              <option value="None">Cancel Disabled Always</option>
              <option value="Confirmed">Confirmed (Pending Only)</option>
              <option value="Shipped">Shipped (Stop Cancel at Shipped)</option>
              <option value="Delivered">Delivered (Stop Cancel at Delivered)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Return Window (Days)
            </label>
            <input
              type="number"
              min={0}
              max={90}
              value={returnDays}
              onChange={(e) => {
                setLifecycleDirty(true);
                setReturnDays(Math.max(0, Number(e.target.value) || 0));
              }}
              className="w-24 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-800 text-xs tabular-nums"
            />
          </div>

          <div className="flex-1 min-w-[200px]">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Return Policy Note (Visible to Customer)
            </label>
            <input
              type="text"
              value={returnPolicyText}
              onChange={(e) => {
                setLifecycleDirty(true);
                setReturnPolicyText(e.target.value);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setLifecycleDirty(false);
              onSaveLifecycleConfig({
                allowCancelUpToStage: cancelCutoff,
                returnWindowDays: returnDays,
                returnPolicyText: returnPolicyText.trim(),
              });
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs"
          >
            Save Policy &amp; Rules
          </button>
          <button
            type="button"
            onClick={onJumpToReturns}
            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs"
          >
            {pendingReturnsCount > 0 ? `Returns (${pendingReturnsCount})` : 'Returns'}
          </button>
        </div>
      </div>

      {/* Filters & Export */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              Orders &amp; Excel / CSV Export
            </h2>
            <p className="text-xs text-slate-500">
              Filter by date range or status, update order status, view cancellations &amp; export CSV
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>Export Excel / CSV</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">From Date</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">To Date</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Order Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | OrderStatus)}
              className="w-full px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Shipped">Shipped</option>
              <option value="Delivered">Delivered</option>
              <option value="Cancelled">Cancelled</option>
              <option value="Return Requested">Return Requested</option>
              <option value="Return Approved">Return Approved</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                setDateFrom('');
                setDateTo('');
                setStatusFilter('ALL');
              }}
              className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
          No orders in selected filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((o, idx) => (
            <div
              key={`${o.id}-${idx}`}
              className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-extrabold text-sm text-slate-900">{o.id}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-500">{formatDateTimeIN(o.created_at)}</span>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-extrabold text-[11px] uppercase tracking-wide inline-flex items-center gap-1.5 shadow-xs ${
                      o.payment_mode === 'COD'
                        ? 'bg-amber-500 text-slate-950 border border-amber-600/40'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    <span>
                      {o.payment_mode === 'COD'
                        ? 'CASH ON DELIVERY (COD)'
                        : `ONLINE PAID · ${o.payment_mode}`}
                    </span>
                  </span>
                  {o.payment_mode !== 'COD' && o.utr_ref && (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 font-mono font-bold text-[11px] text-emerald-900">
                      ID: {o.utr_ref}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={o.status}
                    onChange={(e) => onChangeOrderStatus(o.id, e.target.value as OrderStatus)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-300 font-bold bg-slate-50"
                  >
                    {[
                      'Pending',
                      'Confirmed',
                      'Shipped',
                      'Delivered',
                      'Cancelled',
                      'Return Requested',
                      'Return Approved',
                    ].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => onOpenInvoice(o)}
                    aria-label={`Print invoice for ${o.id}`}
                    className="p-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800"
                  >
                    <Printer className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteOrder(o.id)}
                    aria-label={`Delete order ${o.id}`}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                <p className="text-slate-800">
                  <strong>{o.customer_name}</strong>{' '}
                  <span className="text-slate-500">(+91 {o.customer_phone})</span>
                </p>
                <p className="text-[11px] text-slate-600">{o.delivery_address || 'No address'}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {o.items.map((item, idx) => {
                  const matchedProd = products.find(
                    (p) => String(p.id) === String(item.id) || p.title === item.title
                  );
                  const imgSrc = item.image || matchedProd?.images?.[0] || '';
                  return (
                    <div
                      key={`${item.id}-${idx}`}
                      className="flex items-center gap-2.5 bg-slate-50 border border-slate-200/80 rounded-xl p-2"
                    >
                      <SafeImage
                        src={imgSrc}
                        alt={item.title}
                        className="w-11 h-11 rounded-lg object-contain p-0.5 border border-slate-200 bg-white shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-800 text-xs truncate">{item.title}</p>
                        {(item.selectedColor || item.selectedSize) && (
                          <p className="text-[11px] font-semibold text-slate-700 mt-0.5 flex flex-wrap items-center gap-1.5">
                            {item.selectedColor && (
                              <span className="inline-flex items-center gap-1">
                                {item.selectedColorHex && (
                                  <span
                                    className="w-2.5 h-2.5 rounded-full border border-slate-300 shrink-0"
                                    style={{ backgroundColor: item.selectedColorHex }}
                                  />
                                )}
                                <span>Color: {item.selectedColor}</span>
                              </span>
                            )}
                            {item.selectedColor && item.selectedSize && (
                              <span aria-hidden="true" className="text-slate-300">·</span>
                            )}
                            {item.selectedSize && <span>Size: {item.selectedSize}</span>}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          Qty: <strong className="text-slate-700">{item.qty}</strong> · ₹{item.price}{' '}
                          each
                          {(item.sellerShopName || matchedProd?.sellerShopName) && (
                            <span className="ml-1.5 text-brand font-bold">
                              · Seller: {item.sellerShopName || matchedProd?.sellerShopName}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Seller Pickup Info & RTO Recovery Controls (For Shiprocket Booking) */}
              {(() => {
                const orderSellers = getOrderSellers(o, products, sellers);
                if (!orderSellers.length) return null;
                return (
                  <div className="space-y-2">
                    {orderSellers.map((grp) => {
                      const fKey = getFulfillmentKey(o.id, grp.sellerId);
                      const ful = fulfillments[fKey];
                      const defaultRto = marketplaceConfig?.defaultRtoCharge ?? 85;
                      const chargeVal = rtoChargeInputMap[fKey] ?? String(defaultRto);
                      const isOrderCancelled = o.status === 'Cancelled';
                      return (
                        <div
                          key={fKey}
                          className={`p-3 rounded-xl border space-y-2 ${
                            isOrderCancelled || ful?.rtoMarked
                              ? 'bg-rose-50/70 border-rose-300'
                              : 'bg-amber-50/50 border-amber-200'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 font-extrabold text-slate-900">
                              <Store className="w-3.5 h-3.5 text-brand" />
                              <span>Pickup From: {grp.sellerShopName}</span>
                              {grp.seller?.phone && (
                                <span className="text-slate-600 font-semibold tabular-nums">
                                  · +91 {grp.seller.phone}
                                </span>
                              )}
                              <span className="text-slate-500 font-semibold tabular-nums">
                                · Est. Weight: {grp.totalWeightGrams}g
                              </span>
                            </div>

                            {isOrderCancelled ? (
                              <span className="font-extrabold text-rose-700 inline-flex items-center gap-1">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>
                                  Order Cancelled ({o.cancelled_by || 'Admin / Customer'})
                                </span>
                              </span>
                            ) : ful?.rtoMarked ? (
                              <span className="font-extrabold text-rose-700 inline-flex items-center gap-1">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>
                                  RTO Applied (-₹{ful.rtoCharge}
                                  {ful.rtoCleared ? ' · Recovered/Paid' : ' · Due'})
                                </span>
                              </span>
                            ) : ful?.packedReady ? (
                              <span className="font-extrabold text-emerald-700 inline-flex items-center gap-1">
                                <PackageCheck className="w-3.5 h-3.5" />
                                <span>Seller Packed &amp; Ready for Shiprocket Pickup</span>
                              </span>
                            ) : ful?.sellerAccepted ? (
                              <span className="font-bold text-sky-700 inline-flex items-center gap-1">
                                <PackageCheck className="w-3.5 h-3.5" />
                                <span>Accepted by Seller · Packing in progress</span>
                              </span>
                            ) : (
                              <span className="font-semibold text-amber-800">
                                New Order · Waiting for seller to Accept
                              </span>
                            )}
                          </div>

                          {grp.seller && (
                            <p className="text-[11px] text-slate-700">
                              <strong>Pickup Address:</strong> {grp.seller.pickupAddress},{' '}
                              {grp.seller.pickupCity}, {grp.seller.pickupState} -{' '}
                              <strong className="font-mono">{grp.seller.pickupPincode}</strong>
                            </p>
                          )}

                          {!isOrderCancelled && !ful?.rtoMarked && !ful?.settled && onMarkSellerOrderRto && (
                            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                              <span className="text-[11px] font-semibold text-slate-600">
                                Courier returned parcel? Charge RTO ₹
                              </span>
                              <input
                                type="number"
                                min={0}
                                value={chargeVal}
                                onChange={(e) =>
                                  setRtoChargeInputMap((prev) => ({
                                    ...prev,
                                    [fKey]: e.target.value,
                                  }))
                                }
                                className="w-20 px-2 py-1 rounded-lg border border-slate-300 bg-white font-bold tabular-nums text-xs"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  onMarkSellerOrderRto(
                                    o.id,
                                    grp.sellerId,
                                    Math.max(0, Number(chargeVal) || defaultRto),
                                    `Customer RTO on ${o.payment_mode} Order ${o.id}`
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] whitespace-nowrap"
                              >
                                Mark RTO (-₹{Math.max(0, Number(chargeVal) || defaultRto)} Seller Wallet)
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              <OrderDispatchControls
                order={o}
                onChangeOrderStatus={onChangeOrderStatus}
                onSaveOrderTracking={onSaveOrderTracking}
              />

              {/* Detailed Bill & Coupon Breakdown (For Customer Complaint Verification) */}
              {(() => {
                const codFeeVal = Number(o.cod_fee ?? 0);
                const baseShipVal =
                  o.base_shipping !== undefined
                    ? Number(o.base_shipping)
                    : Math.max(0, Number(o.shipping || 0) - codFeeVal);
                const walletVal = Number(o.wallet_used ?? 0);
                const appliedCoupons = (o.coupon_codes || []).filter(Boolean);
                const hasCouponsOrDiscount = Number(o.discount || 0) > 0 || appliedCoupons.length > 0;
                return (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-[11px] tabular-nums">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-200/80">
                      <span className="font-extrabold uppercase tracking-wider text-slate-700 text-[10px]">
                        Full Bill &amp; Discount Breakdown
                      </span>
                      {o.referral_code && (
                        <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold text-[10px]">
                          Referred via {o.referral_code}
                        </span>
                      )}
                    </div>
                    <div className="flex justify-between text-slate-700">
                      <span>Items Subtotal ({o.items.length} item{o.items.length === 1 ? '' : 's'})</span>
                      <span className="font-bold text-slate-900">₹{o.subtotal}</span>
                    </div>
                    {codFeeVal > 0 ? (
                      <>
                        <div className="flex justify-between text-slate-700">
                          <span>Delivery Shipping</span>
                          <span className="font-semibold">
                            {baseShipVal === 0 ? 'Free (₹0)' : `₹${baseShipVal}`}
                          </span>
                        </div>
                        <div className="flex justify-between text-amber-800 font-bold">
                          <span>COD Extra Handling Fee</span>
                          <span>+₹{codFeeVal}</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between text-slate-700">
                        <span>
                          {o.payment_mode === 'COD' && o.shipping > 0
                            ? 'Delivery + COD Fee'
                            : 'Delivery Shipping'}
                        </span>
                        <span className="font-semibold">
                          {o.shipping === 0 ? 'Free (₹0)' : `₹${o.shipping}`}
                        </span>
                      </div>
                    )}
                    {hasCouponsOrDiscount ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-emerald-800 font-bold">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>Coupon Discount Used:</span>
                          {appliedCoupons.length > 0 ? (
                            appliedCoupons.map((code) => (
                              <span
                                key={code}
                                className="px-1.5 py-0.5 rounded bg-emerald-100 border border-emerald-300 font-mono text-[10px] font-extrabold text-emerald-900"
                              >
                                {code}
                              </span>
                            ))
                          ) : (
                            <span className="text-[10px] text-emerald-700 font-semibold">
                              (Promo Coupon)
                            </span>
                          )}
                        </div>
                        <span>-₹{o.discount}</span>
                      </div>
                    ) : (
                      <div className="flex justify-between text-slate-500">
                        <span>Coupons Used</span>
                        <span>None (₹0)</span>
                      </div>
                    )}
                    {walletVal > 0 && (
                      <div className="flex justify-between text-indigo-800 font-bold">
                        <span>Shopping Wallet Balance Used</span>
                        <span>-₹{walletVal}</span>
                      </div>
                    )}
                    <div className="pt-1.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 font-medium">
                        {o.shipped_at && (
                          <span className="text-sky-700 font-bold">
                            Dispatched: {formatDateTimeIN(o.shipped_at)}
                          </span>
                        )}
                        {o.delivered_at && (
                          <span className="text-emerald-700 font-bold ml-2">
                            · Delivered: {formatDateTimeIN(o.delivered_at)}
                          </span>
                        )}
                      </span>
                      <span className="text-sm font-extrabold text-brand">
                        Final Bill ({o.payment_mode === 'COD' ? 'COD' : 'Paid Online'}): ₹{o.total}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {o.cancel_reason && (
                <p className="text-rose-700 font-semibold">
                  Cancel Reason ({o.cancelled_by || 'User'}): {o.cancel_reason}
                </p>
              )}
              {o.return_reason && (
                <p className="text-amber-800 font-semibold">Return Reason: {o.return_reason}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
