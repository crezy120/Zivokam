import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  FolderPlus,
  IndianRupee,
  KeyRound,
  LifeBuoy,
  Lock,
  MessageSquare,
  PackageCheck,
  Power,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Store,
  Trash2,
  Truck,
  Unlock,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  Category,
  MarketplaceConfig,
  OrderRecord,
  OrderStatus,
  Product,
  SellerAccount,
  SellerCategoryRequest,
  SellerHelpTicket,
  SellerLedgerEntry,
  SellerOrderFulfillmentMap,
} from '../../types/store';
import { DEFAULT_MARKETPLACE_CONFIG } from '../../data/defaults';
import {
  buildCourierTrackingUrl,
  calculateSellerPayoutBreakdown,
  compressProductPhotoToDataUrl,
  computeSellerWalletSummary,
  downloadCsvFile,
  formatDateTimeIN,
  getEffectiveSellerCommissionPct,
  getFulfillmentKey,
  getOrderSellers,
  getSellerTicketThread,
  parseProductImageUrls,
} from '../../utils/vault';
import { SafeImage } from '../SafeImage';

interface AdminSellersTabProps {
  marketplaceConfig: MarketplaceConfig;
  categories: Category[];
  sellers: SellerAccount[];
  products: Product[];
  orders: OrderRecord[];
  categoryRequests: SellerCategoryRequest[];
  fulfillments: SellerOrderFulfillmentMap;
  ledger: SellerLedgerEntry[];
  sellerHelpTickets: SellerHelpTicket[];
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
  onDeleteProduct: (productId: string) => void;
  onDeleteOrder: (orderId: string) => void;
  onRequestCancelOrder: (orderId: string) => void;
  onAddCategory: (name: string, emoji: string) => void;
  onSaveOrderTracking: (
    orderId: string,
    tracking: {
      status?: OrderStatus;
      courier_name: string;
      tracking_id: string;
      tracking_url: string;
    }
  ) => void;
  onMarkSellerOrderRto: (
    orderId: string,
    sellerId: string,
    rtoCharge: number,
    reason: string
  ) => void;
  onOpenInvoice: (order: OrderRecord) => void;
  onReplySellerHelpTicket: (
    ticketId: string,
    replyText: string,
    nextStatus?: 'Replied' | 'Resolved' | 'Open'
  ) => void;
  onDeleteSellerHelpTicket: (ticketId: string) => void;
  requestedSection?: { key: AdminSellerSection; ts: number } | null;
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

export type AdminSellerSection =
  | 'sellers'
  | 'orders'
  | 'products'
  | 'tickets'
  | 'categories'
  | 'rules';

export const AdminSellersTab: React.FC<AdminSellersTabProps> = ({
  marketplaceConfig,
  categories,
  sellers,
  products,
  orders,
  categoryRequests,
  fulfillments,
  ledger,
  sellerHelpTickets,
  onSaveMarketplaceConfig,
  onUpdateSellerStatus,
  onDeleteSellerApplication,
  onUpdateSellerCommission,
  onResetSellerPin,
  onVerifyRtoAndUnblockSeller,
  onSettleSellerPayout,
  onApproveSellerProduct,
  onRejectSellerProduct,
  onSaveSellerProductEdit,
  onApproveCategoryRequest,
  onRejectCategoryRequest,
  onDeleteCategoryRequest,
  onDeleteProduct,
  onDeleteOrder,
  onRequestCancelOrder,
  onAddCategory,
  onSaveOrderTracking,
  onMarkSellerOrderRto,
  onOpenInvoice,
  onReplySellerHelpTicket,
  onDeleteSellerHelpTicket,
  requestedSection,
  onUploadMedia,
  onToast,
}) => {
  const [section, setSection] = useState<AdminSellerSection>('sellers');
  const [sellerSearch, setSellerSearch] = useState('');
  const [sellerOrderSearch, setSellerOrderSearch] = useState('');
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<string | null>(null);

  useEffect(() => {
    if (requestedSection?.key) {
      setSection(requestedSection.key);
    }
  }, [requestedSection]);

  // Config editor state
  const [cfg, setCfg] = useState<MarketplaceConfig>(marketplaceConfig);
  const [cfgDirty, setCfgDirty] = useState(false);

  // Inline rejection / deletion / PIN / Helpline state for sellers
  const [rejectingSellerId, setRejectingSellerId] = useState<string | null>(null);
  const [rejectSellerReason, setRejectSellerReason] = useState('');
  const [confirmDeleteSellerId, setConfirmDeleteSellerId] = useState<string | null>(null);
  const [showPinMap, setShowPinMap] = useState<Record<string, boolean>>({});
  const [pinDraftMap, setPinDraftMap] = useState<Record<string, string>>({});
  const [customCatDraftMap, setCustomCatDraftMap] = useState<Record<string, string>>({});
  const [customCatEmojiMap, setCustomCatEmojiMap] = useState<Record<string, string>>({});
  const [zoomDocModal, setZoomDocModal] = useState<{ title: string; url: string } | null>(null);

  // Inline commission draft per seller
  const [commDrafts, setCommDrafts] = useState<Record<string, string>>({});
  // Inline settlement UTR per seller
  const [settleUtrMap, setSettleUtrMap] = useState<Record<string, string>>({});
  // Inline reject product reason
  const [rejectProdReasonMap, setRejectProdReasonMap] = useState<Record<string, string>>({});
  // Inline category emoji override
  const [catEmojiMap, setCatEmojiMap] = useState<Record<string, string>>({});

  // Seller Product Edit Modal state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editMainCat, setEditMainCat] = useState('');
  const [editSubCat, setEditSubCat] = useState('');
  const [editMrp, setEditMrp] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editWeight, setEditWeight] = useState('');
  const [editSizes, setEditSizes] = useState('');
  const [editMaterial, setEditMaterial] = useState('');
  const [editDimensions, setEditDimensions] = useState('');
  const [editCare, setEditCare] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editImages, setEditImages] = useState<string[]>([]);
  const [editUrlInput, setEditUrlInput] = useState('');
  const [editUploadingPhoto, setEditUploadingPhoto] = useState(false);
  const [savingEditProd, setSavingEditProd] = useState(false);

  // Seller Orders & Tracking quick drafts inside Sell Hub
  const [orderCourierMap, setOrderCourierMap] = useState<Record<string, string>>({});
  const [orderAwbMap, setOrderAwbMap] = useState<Record<string, string>>({});
  const [rtoChargeInputMap, setRtoChargeInputMap] = useState<Record<string, string>>({});

  // Seller Help Tickets reply drafts
  const [ticketReplyMap, setTicketReplyMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!cfgDirty) {
      setCfg(marketplaceConfig);
    }
  }, [marketplaceConfig, cfgDirty]);

  const pendingSellers = sellers.filter((s) => s.status === 'pending');
  const blockedRtoSellers = sellers.filter((s) => s.status === 'blocked_rto');
  const approvedSellers = sellers.filter((s) => s.status === 'approved');
  const pendingProducts = products.filter(
    (p) => Boolean(p.sellerId) && p.approvalStatus === 'pending'
  );
  const allSellerProducts = products.filter((p) => Boolean(p.sellerId));
  const pendingCategoryReqs = categoryRequests.filter((r) => r.status === 'pending');
  const openTickets = sellerHelpTickets.filter((tk) => tk.status === 'Open');

  const sellerOrderEntries = useMemo(() => {
    const rows: Array<{
      order: OrderRecord;
      groups: ReturnType<typeof getOrderSellers>;
    }> = [];
    orders.forEach((order) => {
      const groups = getOrderSellers(order, products, sellers);
      if (groups.length > 0) {
        rows.push({ order, groups });
      }
    });
    return rows;
  }, [orders, products, sellers]);

  const awaitingSellerAcceptCount = useMemo(() => {
    let count = 0;
    sellerOrderEntries.forEach(({ order, groups }) => {
      if (order.status === 'Cancelled' || order.status === 'Delivered') return;
      groups.forEach((g) => {
        const ful = fulfillments[getFulfillmentKey(order.id, g.sellerId)];
        if (!ful?.rtoMarked && !ful?.sellerAccepted && !ful?.packedReady) {
          count += 1;
        }
      });
    });
    return count;
  }, [sellerOrderEntries, fulfillments]);

  const sellerActivityEvents = useMemo(() => {
    const events: Array<{
      id: string;
      badge: string;
      tone: 'amber' | 'emerald' | 'sky' | 'rose';
      title: string;
      detail: string;
      timeIso: string;
      targetSection: AdminSellerSection;
    }> = [];

    sellerOrderEntries.forEach(({ order, groups }) => {
      if (order.status === 'Cancelled') return;
      groups.forEach((g) => {
        const ful = fulfillments[getFulfillmentKey(order.id, g.sellerId)];
        if (ful?.rtoMarked) {
          events.push({
            id: `ev-rto-${order.id}-${g.sellerId}`,
            badge: 'RTO Charged',
            tone: 'rose',
            title: `${g.sellerShopName} · Order ${order.id}`,
            detail: `Courier returned parcel (₹${ful.rtoCharge || marketplaceConfig.defaultRtoCharge} RTO)`,
            timeIso: ful.rtoMarkedAt || order.updated_at || order.created_at,
            targetSection: 'orders',
          });
        } else if (ful?.packedReady) {
          events.push({
            id: `ev-pack-${order.id}-${g.sellerId}`,
            badge: 'Packed & Ready',
            tone: 'emerald',
            title: `${g.sellerShopName} packed ${order.id}`,
            detail: `Seller marked parcel ready for courier pickup · ₹${g.grossAmount}`,
            timeIso: ful.packedAt || ful.sellerAcceptedAt || order.created_at,
            targetSection: 'orders',
          });
        } else if (ful?.sellerAccepted) {
          events.push({
            id: `ev-acc-${order.id}-${g.sellerId}`,
            badge: 'Accepted ✓',
            tone: 'sky',
            title: `${g.sellerShopName} accepted ${order.id}`,
            detail: `Seller accepted order — packing in progress · ₹${g.grossAmount}`,
            timeIso: ful.sellerAcceptedAt || order.created_at,
            targetSection: 'orders',
          });
        } else if (order.status !== 'Delivered') {
          events.push({
            id: `ev-wait-${order.id}-${g.sellerId}`,
            badge: 'Waiting Accept',
            tone: 'amber',
            title: `${g.sellerShopName} has NOT accepted ${order.id}`,
            detail: `Customer ${order.customer_name} ordered ₹${g.grossAmount} (${order.payment_mode})`,
            timeIso: order.created_at,
            targetSection: 'orders',
          });
        }
      });
    });

    sellerHelpTickets.forEach((tk) => {
      if (tk.status === 'Resolved') return;
      const thread = getSellerTicketThread(tk);
      const lastMsg = thread[thread.length - 1];
      events.push({
        id: `ev-tkt-${tk.id}`,
        badge: tk.status === 'Open' ? 'Ticket Needs Reply' : 'Ticket Open',
        tone: tk.status === 'Open' ? 'rose' : 'sky',
        title: `${tk.sellerShopName} · ${tk.topic}`,
        detail: lastMsg?.text || tk.message,
        timeIso: lastMsg?.createdAt || tk.createdAt,
        targetSection: 'tickets',
      });
    });

    sellers.forEach((s) => {
      if (s.status === 'pending') {
        events.push({
          id: `ev-kyc-${s.id}`,
          badge: s.reapplyNote ? 'Re-applied KYC' : 'New Seller KYC',
          tone: 'amber',
          title: `${s.shopName} (${s.ownerName})`,
          detail: s.reapplyNote
            ? `Seller updated details & re-applied: ${s.reapplyNote}`
            : `Waiting approval · ${s.pickupCity}, ${s.pickupState}`,
          timeIso: s.updatedAt || s.createdAt,
          targetSection: 'sellers',
        });
      } else if (s.status === 'blocked_rto') {
        events.push({
          id: `ev-blk-${s.id}`,
          badge: s.rtoUnblockRequested ? 'UTR Submitted' : 'RTO Blocked',
          tone: 'rose',
          title: `${s.shopName} (${s.id})`,
          detail: s.rtoUnblockRequested
            ? `Seller submitted RTO UTR ${s.rtoUnblockUtr || ''} for verification`
            : 'Blocked due to 2 unpaid RTOs',
          timeIso: s.rtoUnblockRequestedAt || s.updatedAt || s.createdAt,
          targetSection: 'sellers',
        });
      }
    });

    pendingProducts.forEach((p) => {
      events.push({
        id: `ev-prod-${p.id}`,
        badge: 'Product Review',
        tone: 'amber',
        title: `${p.sellerShopName || 'Seller'} listed "${p.title}"`,
        detail: `Price ₹${p.price} · Waiting Admin review & approval`,
        timeIso: new Date().toISOString(),
        targetSection: 'products',
      });
    });

    return events
      .sort((a, b) => new Date(b.timeIso).getTime() - new Date(a.timeIso).getTime())
      .slice(0, 14);
  }, [
    sellerOrderEntries,
    fulfillments,
    marketplaceConfig.defaultRtoCharge,
    sellerHelpTickets,
    sellers,
    pendingProducts,
  ]);

  const filteredSellers = useMemo(() => {
    const q = sellerSearch.trim().toLowerCase();
    if (!q) return sellers;
    return sellers.filter((s) =>
      `${s.shopName} ${s.ownerName} ${s.panName || ''} ${s.panNumber || ''} ${s.email || ''} ${s.phone} ${s.id} ${s.pickupDistrict || ''} ${s.pickupCity} ${s.categoryFocus} ${s.customCategoryNote || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [sellers, sellerSearch]);

  const filteredSellerOrderEntries = useMemo(() => {
    const q = sellerOrderSearch.trim().toLowerCase();
    if (!q) return sellerOrderEntries;
    return sellerOrderEntries.filter(({ order, groups }) => {
      const sellerNames = groups.map((g) => g.sellerShopName).join(' ');
      return `${order.id} ${order.customer_name} ${order.customer_phone} ${order.status} ${sellerNames}`
        .toLowerCase()
        .includes(q);
    });
  }, [sellerOrderEntries, sellerOrderSearch]);

  const handleDownloadSellersCsv = () => {
    if (sellers.length === 0) {
      onToast('No sellers to export', 'error');
      return;
    }
    const headers = [
      'Seller ID',
      'Shop Name',
      'Owner / PAN Name',
      'PAN Number',
      'Email ID',
      'Mobile',
      'Login PIN',
      'Status',
      'Category Focus',
      'Custom Category Note',
      'Room/Building',
      'Street/Locality',
      'District',
      'City',
      'State',
      'Pincode',
      'Full Pickup Address',
      'UPI ID',
      'Bank Account Number',
      'IFSC Code',
      'GSTIN / Enrolment ID',
      'Products Listed',
      'Unpaid RTO Count',
      'Registered At',
    ];
    const rows = sellers.map((s) => [
      s.id,
      s.shopName,
      s.panName || s.ownerName,
      s.panNumber || s.gstOrPan || '',
      s.email || '',
      s.phone,
      s.passcode,
      s.status,
      s.categoryFocus,
      s.customCategoryNote || '',
      s.pickupRoomBuilding || '',
      s.pickupStreetLocality || '',
      s.pickupDistrict || '',
      s.pickupCity,
      s.pickupState,
      s.pickupPincode,
      s.pickupAddress,
      s.upiId || '',
      s.bankAccountNumber || s.bankDetails || '',
      s.bankIfscCode || '',
      s.gstOrPan || '',
      products.filter((p) => p.sellerId === s.id).length,
      s.unpaidRtoCount,
      formatDateTimeIN(s.createdAt),
    ]);
    downloadCsvFile(`ZIVOKAM_Sellers_${new Date().toISOString().slice(0, 10)}.csv`, [
      headers,
      ...rows,
    ]);
    onToast(`Exported ${sellers.length} sellers to CSV`, 'success');
  };

  const handleDownloadSellerOrdersCsv = () => {
    if (sellerOrderEntries.length === 0) {
      onToast('No seller orders to export', 'error');
      return;
    }
    const headers = [
      'Order ID',
      'Date',
      'Status',
      'Cancelled By',
      'Cancel Reason',
      'Payment Mode',
      'Customer Name',
      'Customer Mobile',
      'Delivery Address',
      'Sellers',
      'Seller Acceptance / Packing',
      'Gross Total (INR)',
      'Courier',
      'AWB / Tracking',
    ];
    const rows = sellerOrderEntries.map(({ order, groups }) => [
      order.id,
      formatDateTimeIN(order.created_at),
      order.status,
      order.cancelled_by || '',
      order.cancel_reason || '',
      order.payment_mode,
      order.customer_name,
      order.customer_phone,
      order.delivery_address,
      groups.map((g) => `${g.sellerShopName} (₹${g.grossAmount})`).join(' | '),
      order.status === 'Cancelled'
        ? 'Order Cancelled'
        : groups
            .map((g) => {
              const f = fulfillments[getFulfillmentKey(order.id, g.sellerId)];
              if (f?.rtoMarked) return `${g.sellerShopName}: RTO (-₹${f.rtoCharge})`;
              if (f?.packedReady) return `${g.sellerShopName}: Packed Ready`;
              if (f?.sellerAccepted) return `${g.sellerShopName}: Accepted`;
              return `${g.sellerShopName}: Waiting Accept`;
            })
            .join(' | '),
      groups.reduce((s, g) => s + g.grossAmount, 0),
      order.courier_name || '',
      order.tracking_id || '',
    ]);
    downloadCsvFile(`ZIVOKAM_Seller_Orders_${new Date().toISOString().slice(0, 10)}.csv`, [
      headers,
      ...rows,
    ]);
    onToast(`Exported ${sellerOrderEntries.length} seller orders to CSV`, 'success');
  };

  const handleDownloadSellerProductsCsv = () => {
    if (allSellerProducts.length === 0) {
      onToast('No seller products to export', 'error');
      return;
    }
    const headers = [
      'Product ID',
      'Title',
      'Seller ID',
      'Seller Shop',
      'Approval Status',
      'Category',
      'Subcategory',
      'Price (INR)',
      'MRP (INR)',
      'Stock',
      'Weight (g)',
    ];
    const rows = allSellerProducts.map((p) => [
      p.id,
      p.title,
      p.sellerId || '',
      p.sellerShopName || '',
      p.approvalStatus || 'approved',
      p.main_category,
      p.sub_category || '',
      p.price,
      p.mrp,
      p.stock,
      p.weightGrams || 350,
    ]);
    downloadCsvFile(`ZIVOKAM_Seller_Products_${new Date().toISOString().slice(0, 10)}.csv`, [
      headers,
      ...rows,
    ]);
    onToast(`Exported ${allSellerProducts.length} seller products to CSV`, 'success');
  };

  const handleDownloadSellerTicketsCsv = () => {
    if (sellerHelpTickets.length === 0) {
      onToast('No seller tickets to export', 'error');
      return;
    }
    const headers = [
      'Ticket ID',
      'Status',
      'Seller ID',
      'Shop Name',
      'Phone',
      'Order ID',
      'Topic',
      'Initial Message',
      'Last Reply',
      'Created At',
    ];
    const rows = sellerHelpTickets.map((tk) => [
      tk.id,
      tk.status,
      tk.sellerId,
      tk.sellerShopName,
      tk.sellerPhone,
      tk.orderId || '',
      tk.topic,
      tk.message,
      tk.adminReply || '',
      formatDateTimeIN(tk.createdAt),
    ]);
    downloadCsvFile(`ZIVOKAM_Seller_Tickets_${new Date().toISOString().slice(0, 10)}.csv`, [
      headers,
      ...rows,
    ]);
    onToast(`Exported ${sellerHelpTickets.length} seller tickets to CSV`, 'success');
  };

  const handleDownloadCategoryRequestsCsv = () => {
    if (categoryRequests.length === 0) {
      onToast('No category requests to export', 'error');
      return;
    }
    const headers = [
      'Request ID',
      'Category Name',
      'Subcategory',
      'Emoji',
      'Seller ID',
      'Seller Shop',
      'Status',
      'Created At',
    ];
    const rows = categoryRequests.map((r) => [
      r.id,
      r.categoryName,
      r.subcategoryName || '',
      r.suggestedEmoji || '',
      r.sellerId,
      r.sellerShopName,
      r.status,
      formatDateTimeIN(r.createdAt),
    ]);
    downloadCsvFile(`ZIVOKAM_Category_Requests_${new Date().toISOString().slice(0, 10)}.csv`, [
      headers,
      ...rows,
    ]);
    onToast(`Exported ${categoryRequests.length} category requests to CSV`, 'success');
  };

  const toggleMasterSwitch = () => {
    const nextCfg: MarketplaceConfig = {
      ...marketplaceConfig,
      enabled: !marketplaceConfig.enabled,
    };
    setCfg(nextCfg);
    setCfgDirty(false);
    onSaveMarketplaceConfig(nextCfg);
  };

  const openEditProductModal = (p: Product) => {
    setEditingProduct(p);
    setEditTitle(p.title || '');
    setEditMainCat(p.main_category || categories[0]?.name || 'General');
    setEditSubCat(p.sub_category || '');
    setEditMrp(String(p.mrp || ''));
    setEditPrice(String(p.price || ''));
    setEditStock(String(p.stock ?? 0));
    setEditWeight(String(p.weightGrams || 350));
    setEditSizes((p.sizes || []).join(', '));
    setEditMaterial(p.material || '');
    setEditDimensions(p.dimensions || '');
    setEditCare(p.care || '');
    setEditDesc(p.description || '');
    setEditImages(p.images || []);
    setEditUrlInput('');
  };

  const handleEditPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    setEditUploadingPhoto(true);
    try {
      const added: string[] = [];
      for (const file of files.slice(0, 5)) {
        if (onUploadMedia) {
          const res = await onUploadMedia(file, 'seller_products', 900);
          if (res.url) added.push(res.url);
        } else {
          const dataUrl = await compressProductPhotoToDataUrl(file, 900);
          if (dataUrl) added.push(dataUrl);
        }
      }
      if (added.length) {
        setEditImages((prev) => Array.from(new Set([...prev, ...added])).slice(0, 6));
        onToast(`${added.length} photo(s) added`, 'success');
      }
    } finally {
      setEditUploadingPhoto(false);
    }
  };

  const handleSaveEditedProduct = async (approveNow: boolean) => {
    if (!editingProduct) return;
    if (!editTitle.trim()) {
      onToast('Product title is required', 'error');
      return;
    }
    const priceNum = Math.round(Number(editPrice) || 0);
    if (priceNum <= 0) {
      onToast('Enter valid selling price', 'error');
      return;
    }
    const mrpNum = Math.max(priceNum, Math.round(Number(editMrp) || priceNum));
    if (editImages.length === 0) {
      onToast('Keep at least 1 product image', 'error');
      return;
    }

    setSavingEditProd(true);
    try {
      const ok = await onSaveSellerProductEdit(
        editingProduct.id,
        {
          title: editTitle.trim(),
          main_category: editMainCat.trim() || categories[0]?.name || 'General',
          sub_category: editSubCat.trim(),
          mrp: mrpNum,
          price: priceNum,
          stock: Math.max(0, Math.round(Number(editStock) || 0)),
          weightGrams: Math.max(50, Math.round(Number(editWeight) || 350)),
          sizes: editSizes
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean),
          material: editMaterial.trim(),
          dimensions: editDimensions.trim(),
          care: editCare.trim(),
          description: editDesc.trim(),
          images: editImages,
        },
        approveNow
      );
      if (ok) {
        setEditingProduct(null);
      }
    } finally {
      setSavingEditProd(false);
    }
  };

  const editSellerObj = editingProduct
    ? sellers.find((s) => s.id === editingProduct.sellerId)
    : undefined;
  const editCommPct = editSellerObj
    ? getEffectiveSellerCommissionPct(editSellerObj, marketplaceConfig)
    : marketplaceConfig.defaultCommissionPct;
  const editPayoutPreview = calculateSellerPayoutBreakdown(
    Number(editPrice) || 0,
    editCommPct,
    marketplaceConfig.minCommissionRs,
    marketplaceConfig.defaultShippingDeduction
  );

  return (
    <div className="space-y-4 text-xs">
      {/* Seller-Only Hub KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 tabular-nums">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-400">
            Registered Sellers
          </span>
          <p className="text-xl font-extrabold text-slate-900 mt-1">
            {sellers.length}{' '}
            <span className="text-xs font-bold text-emerald-700">
              ({approvedSellers.length} Live · {pendingSellers.length} Pending)
            </span>
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-400">
            Seller Orders
          </span>
          <p className="text-xl font-extrabold text-brand mt-1">
            {sellerOrderEntries.length}{' '}
            <span className="text-xs font-bold text-amber-700">
              ({awaitingSellerAcceptCount} Waiting Accept)
            </span>
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-400">
            Seller Products
          </span>
          <p className="text-xl font-extrabold text-slate-900 mt-1">
            {allSellerProducts.length}{' '}
            <span className="text-xs font-bold text-amber-700">
              ({pendingProducts.length} Pending Review)
            </span>
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-400">
            Seller Help Tickets
          </span>
          <p className="text-xl font-extrabold text-rose-700 mt-1">
            {openTickets.length} Open{' '}
            <span className="text-xs font-semibold text-slate-500">
              / {sellerHelpTickets.length} Total
            </span>
          </p>
        </div>
      </div>

      {/* 1-Click Master Switch Card */}
      <div
        className={`p-4 sm:p-5 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-4 ${
          marketplaceConfig.enabled
            ? 'bg-emerald-50/70 border-emerald-300'
            : 'bg-slate-100 border-slate-300'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              marketplaceConfig.enabled
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-700 text-slate-200'
            }`}
          >
            <Power className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              Become a Seller Marketplace —{' '}
              <span className={marketplaceConfig.enabled ? 'text-emerald-700' : 'text-slate-600'}>
                {marketplaceConfig.enabled ? 'LIVE (ON)' : 'HIDDEN (OFF)'}
              </span>
            </h2>
            <p className="text-[11px] text-slate-600 mt-0.5 max-w-2xl">
              {marketplaceConfig.enabled
                ? 'Storefront shows "Become a Seller" & approved seller products alongside ZIVOKAM Official items. Turn OFF anytime to revert instantly to standard ZIVOKAM direct store without deleting any data.'
                : 'Marketplace is currently OFF. All "Become a Seller" buttons and 3rd-party seller products are completely hidden from customers.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleMasterSwitch}
          className={`px-4 py-2.5 rounded-xl font-extrabold text-xs inline-flex items-center gap-2 transition shrink-0 ${
            marketplaceConfig.enabled
              ? 'bg-rose-600 hover:bg-rose-700 text-white'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
          }`}
        >
          <Power className="w-4 h-4" />
          <span>
            {marketplaceConfig.enabled ? 'Turn OFF Marketplace' : 'Turn ON Marketplace'}
          </span>
        </button>
      </div>

      {/* Live Seller Activity & Acceptance Tracker */}
      {sellerActivityEvents.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <BellRing className="w-4 h-4 text-brand" />
              <span>Live Seller Activity &amp; Acceptance Monitor</span>
            </h3>
            <span className="text-[11px] font-bold text-slate-500">
              Instant view of accepts, packing, tickets, KYC &amp; products
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-0.5">
            {sellerActivityEvents.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSection(ev.targetSection)}
                className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-slate-400 bg-slate-50/80 hover:bg-white transition flex items-start justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                        ev.tone === 'rose'
                          ? 'bg-rose-100 text-rose-800'
                          : ev.tone === 'amber'
                          ? 'bg-amber-100 text-amber-900'
                          : ev.tone === 'emerald'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {ev.badge}
                    </span>
                    <span className="font-extrabold text-slate-900 truncate">{ev.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 truncate">{ev.detail}</p>
                </div>
                <span className="text-[10px] text-slate-400 font-semibold whitespace-nowrap shrink-0 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{formatDateTimeIN(ev.timeIso)}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Section Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            {
              key: 'sellers' as const,
              label: `Sellers, KYC & Helpline (${sellers.length}${
                pendingSellers.length + blockedRtoSellers.length > 0
                  ? ` · ${pendingSellers.length + blockedRtoSellers.length} Action`
                  : ''
              })`,
              icon: Store,
            },
            {
              key: 'orders' as const,
              label: `Seller Orders (${sellerOrderEntries.length}${
                awaitingSellerAcceptCount > 0 ? ` · ${awaitingSellerAcceptCount} New` : ''
              })`,
              icon: Truck,
            },
            {
              key: 'products' as const,
              label: `Seller Products (${pendingProducts.length} Pending / ${allSellerProducts.length})`,
              icon: PackageCheck,
            },
            {
              key: 'tickets' as const,
              label: `Seller Help Tickets (${openTickets.length} Open / ${sellerHelpTickets.length})`,
              icon: LifeBuoy,
            },
            {
              key: 'categories' as const,
              label: `Category Requests (${pendingCategoryReqs.length} Pending)`,
              icon: FolderPlus,
            },
            {
              key: 'rules' as const,
              label: 'Commission, Shipping & 2-RTO Rules',
              icon: IndianRupee,
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setSection(item.key)}
              className={`px-3.5 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition ${
                section === item.key
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION 1: SELLERS, KYC, HELPLINE VAULT & PAYOUT WALLETS */}
      {section === 'sellers' && (
        <div className="space-y-3">
          {sellers.length > 0 && (
            <div className="bg-white p-3 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={sellerSearch}
                  onChange={(e) => setSellerSearch(e.target.value)}
                  placeholder="Search Seller Helpline by Name, PAN, Email, Shop, Phone, or Seller ID..."
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white outline-none focus:border-brand"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-500">
                  Showing {filteredSellers.length} of {sellers.length}
                </span>
                <button
                  type="button"
                  onClick={handleDownloadSellersCsv}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </button>
              </div>
            </div>
          )}

          {filteredSellers.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center space-y-2">
              <Store className="w-9 h-9 mx-auto text-slate-300" />
              <p className="font-bold text-slate-700">
                {sellers.length === 0 ? 'No sellers registered yet' : 'No sellers match your search'}
              </p>
              <p className="text-slate-500">
                When shopkeepers apply via &ldquo;Become a Seller&rdquo; on your website, all their details, PAN card, and login PIN appear here.
              </p>
            </div>
          ) : (
            filteredSellers.map((s) => {
              const summary = computeSellerWalletSummary(
                s,
                orders,
                products,
                fulfillments,
                ledger,
                marketplaceConfig
              );
              const effComm = getEffectiveSellerCommissionPct(s, marketplaceConfig);
              const sellerProdCount = products.filter((p) => p.sellerId === s.id).length;
              const isPinVisible = Boolean(showPinMap[s.id]);
              const suggestedNewCat = (
                customCatDraftMap[s.id] ??
                s.customCategoryNote ??
                ''
              ).trim();
              const catAlreadyExists = suggestedNewCat
                ? categories.some(
                    (c) => c.name.trim().toLowerCase() === suggestedNewCat.toLowerCase()
                  )
                : false;

              return (
                <div
                  key={s.id}
                  className={`bg-white p-4 rounded-2xl border space-y-3 ${
                    s.status === 'blocked_rto'
                      ? 'border-rose-300 bg-rose-50/30'
                      : s.status === 'pending'
                      ? 'border-amber-300 bg-amber-50/30'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5 flex-1 min-w-[260px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-extrabold text-slate-900">{s.shopName}</h3>
                        <span className="font-mono text-[11px] font-bold text-slate-500">
                          {s.id}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span
                          className={`font-extrabold uppercase text-[11px] ${
                            s.status === 'approved'
                              ? 'text-emerald-700'
                              : s.status === 'pending'
                              ? 'text-amber-700'
                              : 'text-rose-700'
                          }`}
                        >
                          {s.status === 'approved'
                            ? '● Approved Live'
                            : s.status === 'pending'
                            ? '● Pending Approval'
                            : s.status === 'blocked_rto'
                            ? `● Blocked (RTO ${summary.unpaidRtoCount}/${marketplaceConfig.maxUnpaidRtos})`
                            : s.status === 'blocked_admin'
                            ? '● Blocked by Admin'
                            : '● Rejected'}
                        </span>
                      </div>

                      <p className="text-slate-700">
                        Owner: <strong>{s.ownerName}</strong> · Phone:{' '}
                        <strong className="tabular-nums">+91 {s.phone}</strong>
                        {s.email ? (
                          <>
                            {' '}
                            · Email: <strong>{s.email}</strong>
                          </>
                        ) : null}
                        {s.upiId ? (
                          <>
                            {' '}
                            · UPI: <strong className="font-mono">{s.upiId}</strong>
                          </>
                        ) : null}
                        {s.bankAccountNumber || s.bankIfscCode ? (
                          <>
                            {s.bankAccountNumber ? (
                              <>
                                {' '}
                                · A/C:{' '}
                                <strong className="font-mono tabular-nums">
                                  {s.bankAccountNumber}
                                </strong>
                              </>
                            ) : null}
                            {s.bankIfscCode ? (
                              <>
                                {' '}
                                · IFSC: <strong className="font-mono">{s.bankIfscCode}</strong>
                              </>
                            ) : null}
                          </>
                        ) : s.bankDetails ? (
                          <> · Bank: {s.bankDetails}</>
                        ) : null}
                      </p>

                      {(s.panNumber || s.panName || s.gstOrPan) && (
                        <p className="text-[11px] text-slate-700">
                          {s.panNumber ? (
                            <>
                              <strong>PAN:</strong> <span className="font-mono">{s.panNumber}</span>
                              {s.panName ? ` (${s.panName})` : ''} ·{' '}
                            </>
                          ) : null}
                          {s.gstOrPan ? (
                            <>
                              <strong>GST/EID/PAN:</strong> <span className="font-mono">{s.gstOrPan}</span>
                            </>
                          ) : null}
                        </p>
                      )}

                      <p className="text-[11px] text-slate-600">
                        <strong>Pickup Address:</strong>{' '}
                        {s.pickupRoomBuilding || s.pickupStreetLocality
                          ? [
                              s.pickupRoomBuilding,
                              s.pickupStreetLocality,
                              s.pickupCity,
                              s.pickupDistrict ? `Dist. ${s.pickupDistrict}` : '',
                              s.pickupState,
                            ]
                              .filter(Boolean)
                              .join(', ')
                          : `${s.pickupAddress}, ${s.pickupCity}, ${s.pickupState}`}{' '}
                        - {s.pickupPincode}
                      </p>

                      <p className="text-[11px] text-slate-500">
                        Category: <strong>{s.categoryFocus}</strong> · Products Listed:{' '}
                        <strong>{sellerProdCount}</strong> · Registered:{' '}
                        {formatDateTimeIN(s.createdAt)} · Rules Accepted:{' '}
                        {formatDateTimeIN(s.rulesAcceptedAt)}
                      </p>

                      {/* Saved Helpline Login Credentials & PIN Vault */}
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <KeyRound className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                          <span className="font-bold text-slate-700">Helpline Login Data:</span>
                          <span>
                            Mobile: <strong className="font-mono">+91 {s.phone}</strong>
                          </span>
                          <span className="text-slate-300">|</span>
                          <span>
                            Saved PIN:{' '}
                            <strong className="font-mono text-slate-900">
                              {isPinVisible ? s.passcode : '••••'}
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setShowPinMap((prev) => ({ ...prev, [s.id]: !prev[s.id] }))
                            }
                            className="px-2 py-0.5 rounded-lg bg-white border border-slate-300 font-bold text-slate-700 inline-flex items-center gap-1"
                          >
                            {isPinVisible ? (
                              <>
                                <EyeOff className="w-3 h-3" /> Hide
                              </>
                            ) : (
                              <>
                                <Eye className="w-3 h-3" /> Show PIN
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(
                                `Seller ID: ${s.id} | Shop: ${s.shopName} | Owner: ${s.ownerName} | Login Phone: ${s.phone} | Login PIN: ${s.passcode}`
                              );
                              onToast('Seller helpline details copied!', 'success');
                            }}
                            className="px-2 py-0.5 rounded-lg bg-white border border-slate-300 font-bold text-slate-700 inline-flex items-center gap-1"
                          >
                            <Copy className="w-3 h-3" /> Copy All
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={pinDraftMap[s.id] || ''}
                            onChange={(e) =>
                              setPinDraftMap((prev) => ({ ...prev, [s.id]: e.target.value }))
                            }
                            placeholder="New 4+ PIN"
                            className="w-24 px-2 py-1 rounded-lg border border-slate-300 bg-white font-mono text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const nextPin = (pinDraftMap[s.id] || '').trim();
                              if (nextPin.length < 4) {
                                onToast('Enter 4+ digit new PIN to reset', 'error');
                                return;
                              }
                              onResetSellerPin(s.id, nextPin);
                              setPinDraftMap((prev) => ({ ...prev, [s.id]: '' }));
                            }}
                            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px]"
                          >
                            Reset PIN
                          </button>
                        </div>
                      </div>

                      {/* Custom "Other" Category Suggestion Box */}
                      {(s.categoryFocus === 'Other' || s.customCategoryNote) && (
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div>
                            <span className="font-extrabold text-amber-950">
                              Seller &ldquo;Other&rdquo; Category Request:
                            </span>{' '}
                            <span className="font-bold text-slate-900">
                              {s.customCategoryNote || 'No item description entered'}
                            </span>
                          </div>
                          {suggestedNewCat && !catAlreadyExists && (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={customCatEmojiMap[s.id] ?? '🛍️'}
                                onChange={(e) =>
                                  setCustomCatEmojiMap((prev) => ({
                                    ...prev,
                                    [s.id]: e.target.value,
                                  }))
                                }
                                className="w-10 px-1 py-1 rounded-lg border border-amber-300 bg-white text-center"
                                title="Category Emoji"
                              />
                              <input
                                type="text"
                                value={customCatDraftMap[s.id] ?? s.customCategoryNote ?? ''}
                                onChange={(e) =>
                                  setCustomCatDraftMap((prev) => ({
                                    ...prev,
                                    [s.id]: e.target.value,
                                  }))
                                }
                                placeholder="Category name"
                                className="w-36 px-2 py-1 rounded-lg border border-amber-300 bg-white font-bold"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const finalCat = (
                                    customCatDraftMap[s.id] ??
                                    s.customCategoryNote ??
                                    ''
                                  ).trim();
                                  if (!finalCat) return;
                                  onAddCategory(finalCat, customCatEmojiMap[s.id] ?? '🛍️');
                                  if (s.status === 'pending') {
                                    onUpdateSellerStatus(s.id, 'approved');
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold whitespace-nowrap"
                              >
                                {s.status === 'pending'
                                  ? 'Add Category & Approve Seller'
                                  : 'Add Category to Store'}
                              </button>
                            </div>
                          )}
                          {catAlreadyExists && (
                            <span className="font-bold text-emerald-700">
                              ✓ Category &ldquo;{suggestedNewCat}&rdquo; added in catalog
                            </span>
                          )}
                        </div>
                      )}

                      {/* Uploaded PAN Card KYC Photo */}
                      {s.panCardDocUrl && (
                        <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200 flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2.5">
                            <SafeImage
                              src={s.panCardDocUrl}
                              alt={`${s.shopName} PAN card`}
                              className="w-14 h-10 rounded-lg object-cover border border-emerald-300 bg-white shrink-0"
                            />
                            <div>
                              <p className="font-extrabold text-emerald-950 flex items-center gap-1">
                                <FileText className="w-3.5 h-3.5 text-emerald-700" />
                                <span>Uploaded PAN Card Photo (KYC)</span>
                              </p>
                              <p className="text-[10px] text-emerald-800">
                                Verify owner name / PAN before approval
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setZoomDocModal({
                                title: `${s.shopName} — PAN Card Photo`,
                                url: s.panCardDocUrl || '',
                              })
                            }
                            className="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-900 font-bold hover:bg-emerald-100"
                          >
                            View Full PAN
                          </button>
                        </div>
                      )}

                      {s.status === 'rejected' && s.rejectedReason && (
                        <p className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5 inline-block">
                          Rejection Reason: {s.rejectedReason}
                        </p>
                      )}

                      {s.reapplyNote && (
                        <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-[11px] text-sky-950 space-y-1.5 mt-1">
                          <p>
                            <strong>Seller Re-apply Note:</strong> {s.reapplyNote}
                          </p>
                          {s.reapplyDocUrl && (
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <SafeImage
                                  src={s.reapplyDocUrl}
                                  alt="Seller proof document"
                                  className="w-12 h-12 rounded-lg object-cover border border-sky-300 bg-white"
                                />
                                <span className="text-[10px] font-bold text-sky-700">
                                  Uploaded verification proof / photo
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setZoomDocModal({
                                    title: `${s.shopName} — Verification Proof`,
                                    url: s.reapplyDocUrl || '',
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg bg-white border border-sky-300 text-sky-900 font-bold"
                              >
                                View Full
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Account Action Controls */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {s.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingSellerId(null);
                              setRejectSellerReason('');
                              onUpdateSellerStatus(s.id, 'approved');
                            }}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve Seller</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (rejectingSellerId === s.id) {
                                setRejectingSellerId(null);
                                setRejectSellerReason('');
                              } else {
                                setRejectingSellerId(s.id);
                                setRejectSellerReason(s.rejectedReason || '');
                              }
                            }}
                            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </>
                      )}

                      {s.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSellerStatus(
                              s.id,
                              'blocked_admin',
                              'Temporarily paused by ZIVOKAM Admin.'
                            )
                          }
                          className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold inline-flex items-center gap-1"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Block Seller</span>
                        </button>
                      )}

                      {(s.status === 'blocked_admin' || s.status === 'rejected') && (
                        <button
                          type="button"
                          onClick={() => onUpdateSellerStatus(s.id, 'approved')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Activate Seller</span>
                        </button>
                      )}

                      {confirmDeleteSellerId === s.id ? (
                        <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-300 rounded-xl px-2 py-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteSellerApplication(s.id);
                              setConfirmDeleteSellerId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-bold text-[11px]"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSellerId(null)}
                            className="px-2 py-1 rounded-lg bg-white text-slate-700 border border-slate-200 font-bold text-[11px]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSellerId(s.id)}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 hover:border-rose-200 font-bold inline-flex items-center gap-1 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Required Rejection Reason Box */}
                  {rejectingSellerId === s.id && (
                    <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 space-y-2.5">
                      <p className="font-extrabold text-rose-950">
                        Reject Seller Application — Specify Reason (Visible to Seller) *
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          'PAN Card photo missing or unclear — please upload PAN photo',
                          'Pickup address incomplete (add shop/house no. & landmark)',
                          'Invalid UPI ID or Bank payout details',
                          'Shop / Owner verification details unclear',
                        ].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setRejectSellerReason(preset)}
                            className="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-100 text-rose-900 border border-rose-200 text-[11px] font-semibold"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        value={rejectSellerReason}
                        onChange={(e) => setRejectSellerReason(e.target.value)}
                        placeholder="Write clear reason why application is rejected so the seller can correct and re-apply..."
                        className="w-full px-3 py-2 border border-rose-300 rounded-xl bg-white outline-none focus:border-rose-600"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingSellerId(null);
                            setRejectSellerReason('');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!rejectSellerReason.trim()) {
                              onToast(
                                'Please enter a rejection reason so the seller knows what to fix',
                                'error'
                              );
                              return;
                            }
                            onUpdateSellerStatus(s.id, 'rejected', rejectSellerReason.trim());
                            setRejectingSellerId(null);
                            setRejectSellerReason('');
                          }}
                          className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold"
                        >
                          Confirm Reject with Reason
                        </button>
                      </div>
                    </div>
                  )}

                  {/* RTO Unblock Verification Box */}
                  {s.status === 'blocked_rto' && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="font-extrabold text-rose-900 flex items-center gap-1.5">
                          <ShieldAlert className="w-4 h-4 text-rose-600" />
                          <span>
                            RTO Limit Reached ({summary.unpaidRtoCount}/
                            {marketplaceConfig.maxUnpaidRtos}) · Due: -₹
                            {Math.max(
                              summary.rtoDueAmount,
                              Math.abs(Math.min(0, summary.netPayableBalance))
                            )}
                          </span>
                        </p>
                        {s.rtoUnblockRequested ? (
                          <p className="text-[11px] font-bold text-amber-900">
                            Seller submitted UTR: <span className="font-mono">{s.rtoUnblockUtr}</span>{' '}
                            {s.rtoUnblockNote ? `(${s.rtoUnblockNote})` : ''}
                          </p>
                        ) : (
                          <p className="text-[11px] text-rose-800">
                            Waiting for seller to pay RTO dues via UPI UTR (or you can manually verify &amp; unblock below).
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onVerifyRtoAndUnblockSeller(
                            s.id,
                            s.rtoUnblockUtr ? `Verified UTR ${s.rtoUnblockUtr}` : 'Admin unblocked RTO'
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold inline-flex items-center gap-1.5 shrink-0"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>Verify Payment &amp; Unblock</span>
                      </button>
                    </div>
                  )}

                  {/* Wallet & Commission Strip */}
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100 tabular-nums">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">
                        In Transit
                      </span>
                      <strong className="text-sm text-slate-900">₹{summary.inTransitAmount}</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">
                        Settles Post-Delivery (5–6d)
                      </span>
                      <strong className="text-sm text-amber-700">₹{summary.onHoldAmount}</strong>
                    </div>
                    <div
                      className={`p-2.5 rounded-xl border ${
                        summary.netPayableBalance < 0
                          ? 'bg-rose-50 border-rose-200'
                          : 'bg-emerald-50 border-emerald-200'
                      }`}
                    >
                      <span className="text-[10px] font-bold text-slate-600 uppercase block">
                        {summary.netPayableBalance < 0 ? 'RTO Wallet Due' : 'Payable Balance'}
                      </span>
                      <strong
                        className={`text-sm ${
                          summary.netPayableBalance < 0 ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {summary.netPayableBalance < 0
                          ? `-₹${Math.abs(summary.netPayableBalance)}`
                          : `₹${summary.netPayableBalance}`}
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">
                        Paid Out / RTOs
                      </span>
                      <strong className="text-sm text-slate-900">
                        ₹{summary.totalSettledAmount} · {summary.unpaidRtoCount} RTO
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 col-span-2 md:col-span-1">
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">
                        Commission %
                      </span>
                      <div className="flex items-center gap-1 mt-0.5">
                        <input
                          type="number"
                          min={0}
                          max={60}
                          value={
                            commDrafts[s.id] !== undefined
                              ? commDrafts[s.id]
                              : s.customCommissionPct !== undefined && s.customCommissionPct !== null
                              ? String(s.customCommissionPct)
                              : ''
                          }
                          onChange={(e) =>
                            setCommDrafts((prev) => ({ ...prev, [s.id]: e.target.value }))
                          }
                          placeholder={`${effComm}%`}
                          className="w-16 px-2 py-1 text-xs border border-slate-300 rounded-lg bg-white font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const raw = (commDrafts[s.id] ?? '').trim();
                            onUpdateSellerCommission(s.id, raw === '' ? null : Number(raw));
                          }}
                          className="px-2 py-1 rounded-lg bg-slate-900 text-white font-bold text-[10px]"
                        >
                          Set
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Payout Settlement Action */}
                  {summary.netPayableBalance > 0 && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-emerald-950">
                        Ready to transfer{' '}
                        <strong className="tabular-nums">₹{summary.netPayableBalance}</strong> to{' '}
                        <span className="font-mono">{s.upiId}</span>
                        {summary.autoRecoverableRto > 0
                          ? ` (Auto-recovered ₹${summary.autoRecoverableRto} prior RTO)`
                          : ''}
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={settleUtrMap[s.id] || ''}
                          onChange={(e) =>
                            setSettleUtrMap((prev) => ({ ...prev, [s.id]: e.target.value }))
                          }
                          placeholder="UPI Payout UTR / Ref (Optional)"
                          className="px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onSettleSellerPayout(
                              s.id,
                              (settleUtrMap[s.id] || '').trim() ||
                                `SETTLED-${Date.now().toString().slice(-5)}`
                            );
                            setSettleUtrMap((prev) => ({ ...prev, [s.id]: '' }));
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold whitespace-nowrap"
                        >
                          Mark Paid ₹{summary.netPayableBalance}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SECTION 2: DEDICATED SELLER ORDERS & COURIER PICKUP HUB */}
      {section === 'orders' && (
        <div className="space-y-3">
          {sellerOrderEntries.length > 0 && (
            <div className="bg-white p-3 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={sellerOrderSearch}
                  onChange={(e) => setSellerOrderSearch(e.target.value)}
                  placeholder="Search Seller Orders by Order ID, Customer, Shop, or Status..."
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white outline-none focus:border-brand"
                />
              </div>
              <button
                type="button"
                onClick={handleDownloadSellerOrdersCsv}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Orders CSV</span>
              </button>
            </div>
          )}

          {filteredSellerOrderEntries.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center space-y-2">
              <Truck className="w-9 h-9 mx-auto text-slate-300" />
              <p className="font-bold text-slate-700">
                {sellerOrderEntries.length === 0
                  ? 'No seller orders yet'
                  : 'No seller orders match your filter'}
              </p>
              <p className="text-slate-500">
                Whenever customers order a seller&rsquo;s product, it appears here with Pickup Address, Acceptance Status, Courier Tracking, Cancellation Reason, and Delete controls.
              </p>
            </div>
          ) : (
            filteredSellerOrderEntries.map(({ order, groups }) => {
              const courierVal = orderCourierMap[order.id] ?? order.courier_name ?? '';
              const awbVal = orderAwbMap[order.id] ?? order.tracking_id ?? '';
              const isCancelled = order.status === 'Cancelled';
              return (
                <div
                  key={order.id}
                  className={`bg-white p-4 rounded-2xl border space-y-3 ${
                    isCancelled ? 'border-rose-300 bg-rose-50/20' : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-extrabold text-sm text-slate-900">
                        {order.id}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="font-bold text-slate-700">{order.payment_mode}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500">{formatDateTimeIN(order.created_at)}</span>
                      <span className="text-slate-300">·</span>
                      <span
                        className={`font-extrabold tabular-nums ${
                          isCancelled ? 'text-rose-700' : 'text-slate-900'
                        }`}
                      >
                        Status: {order.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenInvoice(order)}
                        className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px]"
                      >
                        Open Invoice
                      </button>
                      {!isCancelled && (
                        <button
                          type="button"
                          onClick={() => onRequestCancelOrder(order.id)}
                          className="px-3 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px]"
                        >
                          Cancel Order
                        </button>
                      )}
                      {confirmDeleteOrderId === order.id ? (
                        <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-300 rounded-lg px-1.5 py-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteOrder(order.id);
                              setConfirmDeleteOrderId(null);
                            }}
                            className="px-2 py-0.5 rounded bg-rose-700 text-white font-bold text-[10px]"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOrderId(null)}
                            className="px-1.5 py-0.5 rounded bg-white text-slate-700 font-bold text-[10px]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOrderId(order.id)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 font-bold text-[11px] inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isCancelled && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 space-y-0.5">
                      <p className="font-extrabold flex items-center gap-1.5">
                        <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>
                          Order Cancelled ({order.cancelled_by || 'Admin / Customer'}
                          {order.cancelled_at ? ` · ${formatDateTimeIN(order.cancelled_at)}` : ''})
                        </span>
                      </p>
                      <p className="text-[11px] font-semibold text-rose-800">
                        Cancel Reason: {order.cancel_reason || 'No reason provided'}
                      </p>
                    </div>
                  )}

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700">
                    <strong>Customer:</strong> {order.customer_name} (+91 {order.customer_phone}) —{' '}
                    {order.delivery_address}
                  </div>

                  {groups.map((grp) => {
                    const fKey = getFulfillmentKey(order.id, grp.sellerId);
                    const ful = fulfillments[fKey];
                    const rtoInput =
                      rtoChargeInputMap[fKey] ?? String(marketplaceConfig.defaultRtoCharge);
                    return (
                      <div
                        key={fKey}
                        className={`p-3 rounded-xl border space-y-2 ${
                          isCancelled
                            ? 'bg-slate-50 border-slate-200'
                            : 'bg-amber-50/50 border-amber-200'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 font-extrabold text-slate-900">
                            <Store className="w-3.5 h-3.5 text-brand" />
                            <span>Seller: {grp.sellerShopName}</span>
                            {grp.seller?.phone && (
                              <span className="text-slate-600 font-semibold tabular-nums">
                                · +91 {grp.seller.phone}
                              </span>
                            )}
                            <span className="text-slate-500 font-semibold tabular-nums">
                              · {grp.items.length} item(s) · Gross ₹{grp.grossAmount} ·{' '}
                              {grp.totalWeightGrams}g
                            </span>
                          </div>

                          {isCancelled ? (
                            <span className="font-extrabold text-rose-700 inline-flex items-center gap-1">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Order Cancelled</span>
                            </span>
                          ) : ful?.rtoMarked ? (
                            <span className="font-extrabold text-rose-700 inline-flex items-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>
                                RTO (-₹{ful.rtoCharge}
                                {ful.rtoCleared ? ' · Cleared' : ' · Due'})
                              </span>
                            </span>
                          ) : ful?.packedReady ? (
                            <span className="font-extrabold text-emerald-700 inline-flex items-center gap-1">
                              <PackageCheck className="w-3.5 h-3.5" />
                              <span>Packed &amp; Ready for Shiprocket Pickup</span>
                            </span>
                          ) : ful?.sellerAccepted ? (
                            <span className="font-bold text-sky-700 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Seller Accepted · Packing</span>
                            </span>
                          ) : (
                            <span className="font-bold text-amber-800">
                              ⏳ Waiting Seller Acceptance
                            </span>
                          )}
                        </div>

                        {grp.seller && (
                          <p className="text-[11px] text-slate-700">
                            <strong>Pickup Address:</strong> {grp.seller.pickupAddress},{' '}
                            {grp.seller.pickupCity}, {grp.seller.pickupState} -{' '}
                            <span className="font-mono font-bold">{grp.seller.pickupPincode}</span>
                          </p>
                        )}

                        {!isCancelled && !ful?.rtoMarked && !ful?.settled && (
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <span className="text-[11px] text-slate-600 font-semibold">
                              Mark RTO ₹
                            </span>
                            <input
                              type="number"
                              min={0}
                              value={rtoInput}
                              onChange={(e) =>
                                setRtoChargeInputMap((prev) => ({
                                  ...prev,
                                  [fKey]: e.target.value,
                                }))
                              }
                              className="w-20 px-2 py-1 rounded-lg border border-rose-300 bg-white font-bold text-center"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                onMarkSellerOrderRto(
                                  order.id,
                                  grp.sellerId,
                                  Number(rtoInput) || marketplaceConfig.defaultRtoCharge,
                                  'Courier returned parcel (RTO)'
                                )
                              }
                              className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px]"
                            >
                              Apply RTO Penalty
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Quick Shiprocket / Courier Tracking Bar (Locked once cancelled) */}
                  {!isCancelled && (
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={courierVal}
                        onChange={(e) =>
                          setOrderCourierMap((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        placeholder="Courier (e.g. Delhivery, Ekart, Shiprocket)"
                        className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                      />
                      <input
                        type="text"
                        value={awbVal}
                        onChange={(e) =>
                          setOrderAwbMap((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        placeholder="AWB / Tracking ID"
                        className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!awbVal.trim()) {
                            onToast('Enter AWB / Tracking ID first', 'error');
                            return;
                          }
                          onSaveOrderTracking(order.id, {
                            status: order.status === 'Pending' ? 'Confirmed' : order.status,
                            courier_name: courierVal.trim() || 'Shiprocket',
                            tracking_id: awbVal.trim(),
                            tracking_url: buildCourierTrackingUrl(
                              courierVal.trim() || 'Shiprocket',
                              awbVal.trim()
                            ),
                          });
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold"
                      >
                        Save Pickup Tracking
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SECTION 3: SELLER PRODUCTS (WITH ADMIN EDIT + APPROVE + DELETE + CSV) */}
      {section === 'products' && (
        <div className="space-y-3">
          {allSellerProducts.length > 0 && (
            <div className="bg-white p-3 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold text-slate-800">
                All Seller Products ({allSellerProducts.length} Total · {pendingProducts.length}{' '}
                Pending)
              </span>
              <button
                type="button"
                onClick={handleDownloadSellerProductsCsv}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Products CSV</span>
              </button>
            </div>
          )}

          {allSellerProducts.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center space-y-2">
              <PackageCheck className="w-9 h-9 mx-auto text-slate-300" />
              <p className="font-bold text-slate-700">No seller products submitted yet</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[...allSellerProducts]
                .sort((a, b) => {
                  const pa = a.approvalStatus === 'pending' ? 0 : 1;
                  const pb = b.approvalStatus === 'pending' ? 0 : 1;
                  return pa - pb;
                })
                .map((p) => {
                  const sellerObj = sellers.find((s) => s.id === p.sellerId);
                  const commPct = sellerObj
                    ? getEffectiveSellerCommissionPct(sellerObj, marketplaceConfig)
                    : marketplaceConfig.defaultCommissionPct;
                  const breakdown = calculateSellerPayoutBreakdown(
                    p.price,
                    commPct,
                    marketplaceConfig.minCommissionRs,
                    marketplaceConfig.defaultShippingDeduction
                  );
                  const st = p.approvalStatus || 'approved';
                  return (
                    <div
                      key={p.id}
                      className={`bg-white p-4 rounded-2xl border space-y-3 ${
                        st === 'pending' ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex gap-3">
                        <SafeImage
                          src={p.images?.[0]}
                          alt={p.title}
                          className="w-20 h-20 rounded-xl object-contain p-1 bg-slate-50 border border-slate-200 shrink-0"
                        />
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-extrabold">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={
                                  st === 'approved'
                                    ? 'text-emerald-700'
                                    : st === 'pending'
                                    ? 'text-amber-700'
                                    : 'text-rose-700'
                                }
                              >
                                ● {st.toUpperCase()}
                              </span>
                              <span className="text-slate-300">·</span>
                              <span className="text-slate-600">
                                Seller: {p.sellerShopName || sellerObj?.shopName || p.sellerId}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditProductModal(p)}
                                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Edit Product</span>
                              </button>
                              {confirmDeleteProdId === p.id ? (
                                <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-300 rounded-lg px-1.5 py-0.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteProduct(p.id);
                                      setConfirmDeleteProdId(null);
                                    }}
                                    className="px-2 py-0.5 rounded bg-rose-700 text-white font-bold text-[10px]"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteProdId(null)}
                                    className="px-1.5 py-0.5 rounded bg-white text-slate-700 font-bold text-[10px]"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProdId(p.id)}
                                  className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold inline-flex items-center gap-1"
                                  title="Delete product"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Delete</span>
                                </button>
                              )}
                            </div>
                          </div>

                          <h4 className="font-extrabold text-sm text-slate-900 truncate">
                            {p.title}
                          </h4>
                          <p className="text-slate-600">
                            {p.main_category} {p.sub_category ? `→ ${p.sub_category}` : ''} · Weight:{' '}
                            {p.weightGrams || 350}g · Stock: {p.stock}
                          </p>
                          <p className="font-bold text-slate-800 tabular-nums">
                            Price: ₹{p.price} (MRP ₹{p.mrp}) · ZIVOKAM Comm: ₹
                            {breakdown.commissionAmount} · Seller Net: ₹{breakdown.netPayout}
                          </p>
                        </div>
                      </div>

                      {st !== 'approved' && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => onApproveSellerProduct(p.id)}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve &amp; Go Live</span>
                          </button>
                          <input
                            type="text"
                            value={rejectProdReasonMap[p.id] || ''}
                            onChange={(e) =>
                              setRejectProdReasonMap((prev) => ({
                                ...prev,
                                [p.id]: e.target.value,
                              }))
                            }
                            placeholder="Rejection reason (if rejecting)"
                            className="flex-1 min-w-[150px] px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onRejectSellerProduct(
                                p.id,
                                (rejectProdReasonMap[p.id] || '').trim() ||
                                  'Photo/price guidelines did not match catalog standards.'
                              )
                            }
                            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 4: SELLER HELP TICKETS (LIVE TWO-WAY CHAT) */}
      {section === 'tickets' && (
        <div className="space-y-3">
          {sellerHelpTickets.length > 0 && (
            <div className="bg-white p-3 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold text-slate-800">
                Seller Help Tickets ({openTickets.length} Open / {sellerHelpTickets.length} Total)
              </span>
              <button
                type="button"
                onClick={handleDownloadSellerTicketsCsv}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Tickets CSV</span>
              </button>
            </div>
          )}
          {sellerHelpTickets.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center space-y-2">
              <LifeBuoy className="w-9 h-9 mx-auto text-slate-300" />
              <p className="font-bold text-slate-700">No seller help tickets raised yet</p>
              <p className="text-slate-500">
                When sellers report order issues, courier pickup delays, or payout questions, they appear here with their linked Order ID and live chat.
              </p>
            </div>
          ) : (
            sellerHelpTickets.map((tk) => {
              const thread = getSellerTicketThread(tk);
              const isResolved = tk.status === 'Resolved';
              const draft = ticketReplyMap[tk.id] ?? '';

              const submitAdminSellerReply = () => {
                const txt = draft.trim();
                if (!txt) {
                  onToast('Write reply message first', 'error');
                  return;
                }
                onReplySellerHelpTicket(tk.id, txt, 'Replied');
                setTicketReplyMap((prev) => ({ ...prev, [tk.id]: '' }));
              };

              const resolveSellerTicket = () => {
                const txt = draft.trim() || 'Issue resolved by ZIVOKAM Support.';
                onReplySellerHelpTicket(tk.id, txt, 'Resolved');
                setTicketReplyMap((prev) => ({ ...prev, [tk.id]: '' }));
              };

              return (
                <div
                  key={tk.id}
                  className={`bg-white p-4 rounded-2xl border space-y-3 ${
                    tk.status === 'Open'
                      ? 'border-amber-300 bg-amber-50/20'
                      : isResolved
                      ? 'border-emerald-200 bg-emerald-50/15'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-brand shrink-0" />
                      <span className="font-mono font-extrabold text-slate-900">{tk.id}</span>
                      <span className="text-slate-300">·</span>
                      <span className="font-extrabold text-slate-800">{tk.sellerShopName}</span>
                      <span className="text-slate-500 tabular-nums">(+91 {tk.sellerPhone})</span>
                      {tk.orderId && (
                        <span className="px-2 py-0.5 rounded-lg bg-slate-900 text-amber-300 font-mono font-bold text-[11px]">
                          Order: {tk.orderId}
                        </span>
                      )}
                      <span className="text-[11px] font-bold text-slate-600">
                        Topic: {tk.topic}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`font-extrabold px-2 py-0.5 rounded-md text-[11px] uppercase ${
                          tk.status === 'Open'
                            ? 'bg-amber-100 text-amber-800'
                            : tk.status === 'Replied'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        ● {isResolved ? 'Resolved · Closed' : tk.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteSellerHelpTicket(tk.id)}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-700"
                        title="Delete ticket"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Two-way Chat Thread */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 max-h-64 overflow-y-auto">
                    {thread.map((msg) => {
                      const isAdmin = msg.sender === 'admin';
                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-xl px-3 py-2 border ${
                              isAdmin
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-900 border-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3 mb-0.5">
                              <span
                                className={`text-[10px] font-bold ${
                                  isAdmin ? 'text-amber-300' : 'text-brand'
                                }`}
                              >
                                {isAdmin
                                  ? 'ZIVOKAM Admin'
                                  : msg.senderName || tk.sellerShopName || 'Seller'}
                              </span>
                              <span
                                className={`text-[9px] tabular-nums ${
                                  isAdmin ? 'text-slate-300' : 'text-slate-400'
                                }`}
                              >
                                {formatDateTimeIN(msg.createdAt)}
                              </span>
                            </div>
                            <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {isResolved ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-100/70 border border-emerald-200 text-emerald-950">
                      <span className="font-bold inline-flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-emerald-700" />
                        <span>
                          Conversation Closed (Marked Resolved
                          {tk.resolvedAt ? ` · ${formatDateTimeIN(tk.resolvedAt)}` : ''})
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onReplySellerHelpTicket(tk.id, '', 'Open')}
                        className="px-3 py-1 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-50 text-emerald-900 font-bold text-[11px] inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reopen Chat</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={draft}
                        onChange={(e) =>
                          setTicketReplyMap((prev) => ({ ...prev, [tk.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            submitAdminSellerReply();
                          }
                        }}
                        placeholder="Reply in this open conversation with seller..."
                        className="flex-1 min-w-[220px] px-3 py-2 border border-slate-300 rounded-xl bg-white outline-none focus:border-brand"
                      />
                      <button
                        type="button"
                        onClick={submitAdminSellerReply}
                        className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send Reply</span>
                      </button>
                      <button
                        type="button"
                        onClick={resolveSellerTicket}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Resolved</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SECTION 5: SELLER CATEGORY REQUESTS */}
      {section === 'categories' && (
        <div className="space-y-3">
          {categoryRequests.length > 0 && (
            <div className="bg-white p-3 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold text-slate-800">
                Category Requests ({pendingCategoryReqs.length} Pending / {categoryRequests.length}{' '}
                Total)
              </span>
              <button
                type="button"
                onClick={handleDownloadCategoryRequestsCsv}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Requests CSV</span>
              </button>
            </div>
          )}

          {categoryRequests.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center space-y-2">
              <FolderPlus className="w-9 h-9 mx-auto text-slate-300" />
              <p className="font-bold text-slate-700">No new category requests yet</p>
            </div>
          ) : (
            categoryRequests.map((req) => (
              <div
                key={req.id}
                className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="font-extrabold text-sm text-slate-900">
                    {req.suggestedEmoji || '🛍️'} {req.categoryName}
                    {req.subcategoryName ? ` → ${req.subcategoryName}` : ''}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Requested by <strong>{req.sellerShopName}</strong> ·{' '}
                    {formatDateTimeIN(req.createdAt)} · Status:{' '}
                    <strong
                      className={
                        req.status === 'approved'
                          ? 'text-emerald-700'
                          : req.status === 'rejected'
                          ? 'text-rose-700'
                          : 'text-amber-700'
                      }
                    >
                      {req.status.toUpperCase()}
                    </strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {req.status === 'pending' && (
                    <>
                      <input
                        type="text"
                        value={catEmojiMap[req.id] ?? req.suggestedEmoji ?? '🛍️'}
                        onChange={(e) =>
                          setCatEmojiMap((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        className="w-14 px-2 py-1.5 border border-slate-300 rounded-xl text-center"
                        title="Category Emoji"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onApproveCategoryRequest(
                            req.id,
                            catEmojiMap[req.id] ?? req.suggestedEmoji ?? '🛍️'
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                      >
                        Approve &amp; Add
                      </button>
                      <button
                        type="button"
                        onClick={() => onRejectCategoryRequest(req.id, 'Not needed currently')}
                        className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteCategoryRequest(req.id)}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 hover:border-rose-200 font-bold inline-flex items-center gap-1"
                    title="Delete category request"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SECTION 6: COMMISSION, SHIPPING, 2-RTO & RULES CONFIG */}
      {section === 'rules' && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Marketplace Commission, Shipping Deduction &amp; 2-RTO Policy Settings
            </h3>
            <p className="text-slate-500">
              These rates automatically drive the Seller Payout Calculator, Post-Delivery Settlement Timer (5–6 Days), and 2-RTO Auto-Block protection.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 tabular-nums">
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Default Platform Commission (%)
              </label>
              <input
                type="number"
                min={0}
                max={60}
                value={cfg.defaultCommissionPct}
                onChange={(e) => {
                  setCfgDirty(true);
                  setCfg({ ...cfg, defaultCommissionPct: Math.max(0, Number(e.target.value) || 0) });
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Minimum Commission Per Order (₹)
              </label>
              <input
                type="number"
                min={0}
                value={cfg.minCommissionRs}
                onChange={(e) => {
                  setCfgDirty(true);
                  setCfg({ ...cfg, minCommissionRs: Math.max(0, Number(e.target.value) || 0) });
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Est. Courier Shipping Deduction (₹)
              </label>
              <input
                type="number"
                min={0}
                value={cfg.defaultShippingDeduction}
                onChange={(e) => {
                  setCfgDirty(true);
                  setCfg({
                    ...cfg,
                    defaultShippingDeduction: Math.max(0, Number(e.target.value) || 0),
                  });
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Default RTO Charge Debited to Seller (₹)
              </label>
              <input
                type="number"
                min={0}
                value={cfg.defaultRtoCharge}
                onChange={(e) => {
                  setCfgDirty(true);
                  setCfg({ ...cfg, defaultRtoCharge: Math.max(0, Number(e.target.value) || 0) });
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Max Unpaid RTOs Before Auto-Block
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={cfg.maxUnpaidRtos}
                onChange={(e) => {
                  setCfgDirty(true);
                  setCfg({ ...cfg, maxUnpaidRtos: Math.max(1, Number(e.target.value) || 2) });
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Post-Delivery Settlement Days Before UPI Payout (5–6 Days Recommended)
              </label>
              <input
                type="number"
                min={0}
                max={30}
                value={cfg.returnWindowDays}
                onChange={(e) => {
                  setCfgDirty(true);
                  setCfg({ ...cfg, returnWindowDays: Math.max(0, Number(e.target.value) || 0) });
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={cfg.requireProductApproval}
              onChange={(e) => {
                setCfgDirty(true);
                setCfg({ ...cfg, requireProductApproval: e.target.checked });
              }}
            />
            <span>Require Admin Approval before new Seller Products appear live on Storefront</span>
          </label>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="font-bold text-slate-700">
                Seller Agreement &amp; Wallet Rules (Shown to Sellers During Signup &amp; in Dashboard)
              </label>
              <button
                type="button"
                onClick={() => {
                  setCfgDirty(true);
                  setCfg({ ...cfg, sellerRulesText: DEFAULT_MARKETPLACE_CONFIG.sellerRulesText });
                  onToast('Loaded ₹0-Ads & 5–6 Day Safe Settlement Policy text — click Save to apply!', 'info');
                }}
                className="px-3 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-[11px]"
              >
                Load ₹0-Ads &amp; 5–6 Day Safe Policy Text
              </button>
            </div>
            <textarea
              rows={6}
              value={cfg.sellerRulesText}
              onChange={(e) => {
                setCfgDirty(true);
                setCfg({ ...cfg, sellerRulesText: e.target.value });
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl font-sans leading-relaxed outline-none focus:border-brand"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCfgDirty(false);
                onSaveMarketplaceConfig(cfg);
                onToast('Marketplace Commission & RTO Rules Saved!', 'success');
              }}
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold"
            >
              Save Marketplace Rules
            </button>
            <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              Commission changes apply to new payout previews &amp; unsettled calculations immediately.
            </span>
          </div>
        </div>
      )}

      {/* ADMIN EDIT SELLER PRODUCT MODAL */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-[80] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingEditProd) setEditingProduct(null);
          }}
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-hidden shadow-2xl border border-slate-200 flex flex-col my-auto text-xs">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-sm">
                  Edit Seller Product &amp; Fix Spelling / Pricing
                </h3>
                <p className="text-[11px] text-slate-400">
                  Seller: {editingProduct.sellerShopName || editingProduct.sellerId} · ID:{' '}
                  {editingProduct.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Product Title *</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none focus:border-brand font-bold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Main Category</label>
                  <select
                    value={editMainCat}
                    onChange={(e) => setEditMainCat(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white outline-none focus:border-brand"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                    {!categories.some((c) => c.name === editMainCat) && editMainCat && (
                      <option value={editMainCat}>{editMainCat}</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Subcategory</label>
                  <input
                    type="text"
                    value={editSubCat}
                    onChange={(e) => setEditSubCat(e.target.value)}
                    placeholder="e.g. Men T-Shirts"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">MRP (₹)</label>
                  <input
                    type="number"
                    min={1}
                    value={editMrp}
                    onChange={(e) => setEditMrp(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Selling Price (₹) *</label>
                  <input
                    type="number"
                    min={1}
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Stock Qty</label>
                  <input
                    type="number"
                    min={0}
                    value={editStock}
                    onChange={(e) => setEditStock(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Weight (grams)</label>
                  <input
                    type="number"
                    min={50}
                    value={editWeight}
                    onChange={(e) => setEditWeight(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold"
                  />
                </div>
              </div>

              {/* Live Payout Preview */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 tabular-nums">
                <span>
                  Customer Pays: <strong>₹{editPayoutPreview.sellingPrice}</strong>
                </span>
                <span>
                  ZIVOKAM Comm ({editCommPct}%):{' '}
                  <strong className="text-rose-700">₹{editPayoutPreview.commissionAmount}</strong>
                </span>
                <span>
                  Est. Shipping: <strong>₹{editPayoutPreview.shippingDeduction}</strong>
                </span>
                <span>
                  Seller Net:{' '}
                  <strong className="text-emerald-700">₹{editPayoutPreview.netPayout}</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Sizes (comma separated)
                  </label>
                  <input
                    type="text"
                    value={editSizes}
                    onChange={(e) => setEditSizes(e.target.value)}
                    placeholder="S, M, L, XL"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Material</label>
                  <input
                    type="text"
                    value={editMaterial}
                    onChange={(e) => setEditMaterial(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Dimensions</label>
                  <input
                    type="text"
                    value={editDimensions}
                    onChange={(e) => setEditDimensions(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Care Instructions</label>
                  <input
                    type="text"
                    value={editCare}
                    onChange={(e) => setEditCare(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description</label>
                <textarea
                  rows={2}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800">
                    Product Photos ({editImages.length}/6)
                  </span>
                  <label className="cursor-pointer px-3 py-1 rounded-lg bg-slate-900 text-white font-bold inline-flex items-center gap-1">
                    <Upload className="w-3 h-3" />
                    <span>{editUploadingPhoto ? 'Uploading...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={editUploadingPhoto}
                      onChange={handleEditPhotoUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editUrlInput}
                    onChange={(e) => setEditUrlInput(e.target.value)}
                    placeholder="Or paste https:// photo URL"
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const { urls } = parseProductImageUrls(editUrlInput);
                      if (!urls.length) {
                        onToast('Paste valid https:// image URL', 'error');
                        return;
                      }
                      setEditImages((prev) => Array.from(new Set([...prev, ...urls])).slice(0, 6));
                      setEditUrlInput('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 font-bold"
                  >
                    Add URL
                  </button>
                </div>
                {editImages.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {editImages.map((src, idx) => (
                      <div
                        key={`${src}-${idx}`}
                        className="relative w-14 h-14 rounded-xl border border-slate-200 bg-white overflow-hidden"
                      >
                        <SafeImage
                          src={src}
                          alt={`Edit photo ${idx + 1}`}
                          className="w-full h-full object-contain p-0.5"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] flex items-center justify-center"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={savingEditProd}
                onClick={() => setEditingProduct(null)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingEditProd}
                onClick={() => void handleSaveEditedProduct(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold"
              >
                {savingEditProd ? 'Saving...' : 'Save Changes'}
              </button>
              <button
                type="button"
                disabled={savingEditProd}
                onClick={() => void handleSaveEditedProduct(true)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{savingEditProd ? 'Saving...' : 'Save & Approve Live'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULL PAN / KYC DOCUMENT PHOTO ZOOM MODAL */}
      {zoomDocModal && (
        <div
          className="fixed inset-0 z-[90] bg-slate-950/85 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setZoomDocModal(null);
          }}
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <span className="font-bold text-sm">{zoomDocModal.title}</span>
              <button
                type="button"
                onClick={() => setZoomDocModal(null)}
                className="p-1 rounded hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 flex items-center justify-center max-h-[80vh] overflow-auto">
              <SafeImage
                src={zoomDocModal.url}
                alt={zoomDocModal.title}
                className="max-w-full max-h-[72vh] rounded-xl object-contain bg-white border border-slate-200"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
