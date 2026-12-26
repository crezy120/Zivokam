import React, { useEffect, useMemo, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  BellRing,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderPlus,
  HelpCircle,
  Home,
  IndianRupee,
  Landmark,
  LifeBuoy,
  Lock,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Package,
  PackageCheck,
  Palette,
  PhoneCall,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  Share2,
  ShieldAlert,
  Store,
  Trash2,
  Truck,
  Upload,
  Volume2,
  VolumeX,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  Category,
  MarketplaceConfig,
  OrderRecord,
  Product,
  ProductColorVariant,
  SellerAccount,
  SellerCategoryRequest,
  SellerHelpTicket,
  SellerLedgerEntry,
  SellerOrderFulfillmentMap,
  StoreSettings,
} from '../types/store';
import {
  calculateSellerPayoutBreakdown,
  compressProductPhotoToDataUrl,
  computeSellerWalletSummary,
  decodeProductSpec,
  downloadCsvFile,
  encodeProductSpec,
  formatDateTimeIN,
  getEffectiveSellerCommissionPct,
  getFulfillmentKey,
  getSellerItemsInOrder,
  getSellerTicketThread,
  normalizeColorVariants,
  normalizeImageList,
  parseProductImageUrls,
  shareWithFriend,
} from '../utils/vault';
import {
  loadOrderRingConfig,
  ORDER_RING_PRESETS,
  OrderRingConfig,
  OrderRingPresetId,
  playMessageChime,
  playOrderRing,
  saveOrderRingConfig,
  SELLER_RING_STORAGE_KEY,
  unlockAudioEngine,
} from '../utils/soundAlerts';
import { APPAREL_COLOR_PRESETS } from '../utils/garmentColor';
import { RgbColorPickerButton } from './common/RgbColorPicker';
import { TintedProductImage } from './common/TintedProductImage';
import { SafeImage } from './SafeImage';
import { UpiQrCode } from './UpiQrCode';

const SELLER_DEFAULT_SPEC_LABELS = {
  s1: 'Material / Fabric',
  s2: 'Fit / Dimensions',
  s3: 'Wash & Care Instructions',
};

const SELLER_SPEC_HEADING_PRESETS: Array<{ name: string; s1: string; s2: string; s3: string }> = [
  { name: 'Fashion', s1: 'Material / Fabric', s2: 'Fit / Dimensions', s3: 'Wash & Care Instructions' },
  { name: 'Electronics', s1: 'Model / Power', s2: 'Battery / Warranty', s3: 'Box Contents' },
  { name: 'Beauty & Care', s1: 'Key Ingredients', s2: 'Skin / Hair Type', s3: 'How to Use / Expiry' },
  { name: 'Home & Kitchen', s1: 'Material', s2: 'Size / Capacity', s3: 'Usage & Care' },
];

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi (NCT)',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Chandigarh',
  'Dadra & Nagar Haveli and Daman & Diu',
  'Andaman & Nicobar Islands',
  'Lakshadweep',
];

function pdfSafe(val: string | number | undefined | null): string {
  return String(val ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[^\x20-\x7E\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface SellerPortalModalProps {
  open: boolean;
  marketplaceConfig: MarketplaceConfig;
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  orders: OrderRecord[];
  sellers: SellerAccount[];
  activeSeller: SellerAccount | null;
  categoryRequests: SellerCategoryRequest[];
  fulfillments: SellerOrderFulfillmentMap;
  ledger: SellerLedgerEntry[];
  helpTickets: SellerHelpTicket[];
  onClose: () => void;
  onSellerLogin: (phone: string, passcode: string) => boolean;
  onSellerRegister: (payload: {
    shopName: string;
    ownerName: string;
    phone: string;
    passcode: string;
    email?: string;
    panNumber?: string;
    panName?: string;
    pickupAddress: string;
    pickupRoomBuilding?: string;
    pickupStreetLocality?: string;
    pickupDistrict?: string;
    pickupCity: string;
    pickupState: string;
    pickupPincode: string;
    upiId: string;
    bankDetails: string;
    bankAccountNumber?: string;
    bankIfscCode?: string;
    gstOrPan: string;
    panCardDocUrl?: string;
    categoryFocus: string;
    customCategoryNote?: string;
    rulesAccepted: boolean;
  }) => SellerAccount | null;
  onSellerReapply: (
    sellerId: string,
    payload: {
      shopName: string;
      ownerName: string;
      email?: string;
      panNumber?: string;
      panName?: string;
      pickupAddress: string;
      pickupRoomBuilding?: string;
      pickupStreetLocality?: string;
      pickupDistrict?: string;
      pickupCity: string;
      pickupState: string;
      pickupPincode: string;
      upiId: string;
      bankDetails: string;
      bankAccountNumber?: string;
      bankIfscCode?: string;
      gstOrPan: string;
      panCardDocUrl?: string;
      categoryFocus: string;
      customCategoryNote?: string;
      reapplyNote: string;
      reapplyDocUrl: string;
      rulesAccepted: boolean;
    }
  ) => boolean;
  onSellerLogout: () => void;
  onSaveSellerProduct: (
    seller: SellerAccount,
    draft: Omit<Product, 'id' | 'reviews'>,
    editId?: string
  ) => Promise<boolean>;
  onDeleteSellerProduct: (sellerId: string, productId: string) => void;
  onQuickUpdateSellerStock: (productId: string, stock: number) => void;
  onAcceptSellerOrder: (orderId: string, seller: SellerAccount) => void;
  onTogglePackedReady: (orderId: string, seller: SellerAccount, nextPacked: boolean) => void;
  onSubmitCategoryRequest: (
    seller: SellerAccount,
    categoryName: string,
    subcategoryName: string,
    suggestedEmoji: string
  ) => void;
  onSubmitRtoPaymentUtr: (sellerId: string, utrRef: string, note: string) => void;
  onSubmitHelpTicket: (
    seller: SellerAccount,
    payload: { orderId?: string; topic: string; message: string }
  ) => void;
  onSendHelpTicketMessage?: (
    ticketId: string,
    seller: SellerAccount,
    messageText: string
  ) => void;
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

type HubSection =
  | 'home'
  | 'orders'
  | 'returns'
  | 'inventory'
  | 'payments'
  | 'categories'
  | 'help';

type OrderSubTab = 'new' | 'accepted' | 'ready' | 'shipped' | 'cancelled';
type InventorySubTab = 'active' | 'pending' | 'rejected' | 'paused';
type ReturnsSubTab = 'orders' | 'rto_dues';
type OnboardingStep = 1 | 2 | 3 | 4;

export const SellerPortalModal: React.FC<SellerPortalModalProps> = ({
  open,
  marketplaceConfig,
  settings,
  categories,
  products,
  orders,
  activeSeller,
  categoryRequests,
  fulfillments,
  ledger,
  helpTickets,
  onClose,
  onSellerLogin,
  onSellerRegister,
  onSellerReapply,
  onSellerLogout,
  onSaveSellerProduct,
  onDeleteSellerProduct,
  onQuickUpdateSellerStock,
  onAcceptSellerOrder,
  onTogglePackedReady,
  onSubmitCategoryRequest,
  onSubmitRtoPaymentUtr,
  onSubmitHelpTicket,
  onSendHelpTicketMessage,
  onUploadMedia,
  onToast,
}) => {
  // Auth & Onboarding Stepper State
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [regStep, setRegStep] = useState<OnboardingStep>(1);
  const [hasGstChoice, setHasGstChoice] = useState<'no' | 'yes'>('no');
  const [openFaqIdx, setOpenFaqIdx] = useState<number>(0);

  const [loginPhone, setLoginPhone] = useState('');
  const [loginPasscode, setLoginPasscode] = useState('');

  // Registration fields (Meesho-style PAN, Contact & Address format)
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [panName, setPanName] = useState('');
  const [email, setEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPasscode, setRegPasscode] = useState('');
  const [pickupRoomBuilding, setPickupRoomBuilding] = useState('');
  const [pickupStreetLocality, setPickupStreetLocality] = useState('');
  const [pickupDistrict, setPickupDistrict] = useState('');
  const [pickupCity, setPickupCity] = useState('');
  const [pickupState, setPickupState] = useState('');
  const [pickupPincode, setPickupPincode] = useState('');
  const [upiId, setUpiId] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankIfscCode, setBankIfscCode] = useState('');
  const [gstOrPan, setGstOrPan] = useState('');
  const [panCardDocUrl, setPanCardDocUrl] = useState('');
  const [uploadingPan, setUploadingPan] = useState(false);
  const [categoryFocus, setCategoryFocus] = useState(() => categories[0]?.name || 'General');
  const [customCategoryNote, setCustomCategoryNote] = useState('');
  const [rulesAccepted, setRulesAccepted] = useState(false);

  // Hub Navigation & Mobile Drawer
  const [section, setSection] = useState<HubSection>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [ringOpen, setRingOpen] = useState(false);
  const [ringCfg, setRingCfg] = useState<OrderRingConfig>(() =>
    loadOrderRingConfig(SELLER_RING_STORAGE_KEY)
  );

  const updateRingCfg = (patch: Partial<OrderRingConfig>) => {
    setRingCfg((prev) => {
      const next = { ...prev, ...patch };
      saveOrderRingConfig(SELLER_RING_STORAGE_KEY, next);
      return next;
    });
  };

  // Sub-tabs & Search
  const [orderSubTab, setOrderSubTab] = useState<OrderSubTab>('new');
  const [orderSearch, setOrderSearch] = useState('');
  const [inventorySubTab, setInventorySubTab] = useState<InventorySubTab>('active');
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryCatFilter, setInventoryCatFilter] = useState('All');
  const [returnsSubTab, setReturnsSubTab] = useState<ReturnsSubTab>('orders');
  const [returnSearch, setReturnSearch] = useState('');
  const [paymentSearch, setPaymentSearch] = useState('');

  // Product Form State
  const [showProdForm, setShowProdForm] = useState(false);
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [prodTitle, setProdTitle] = useState('');
  const [prodMainCat, setProdMainCat] = useState(() => categories[0]?.name || '');
  const [prodSubCat, setProdSubCat] = useState(() => categories[0]?.subcategories?.[0] || '');
  const [prodMrp, setProdMrp] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodStock, setProdStock] = useState('25');
  const [prodWeight, setProdWeight] = useState('350');
  const [prodSizes, setProdSizes] = useState('');
  const [prodMaterial, setProdMaterial] = useState('');
  const [prodDimensions, setProdDimensions] = useState('');
  const [prodCare, setProdCare] = useState('');
  const [prodSpec1Label, setProdSpec1Label] = useState(SELLER_DEFAULT_SPEC_LABELS.s1);
  const [prodSpec2Label, setProdSpec2Label] = useState(SELLER_DEFAULT_SPEC_LABELS.s2);
  const [prodSpec3Label, setProdSpec3Label] = useState(SELLER_DEFAULT_SPEC_LABELS.s3);
  const [prodDesc, setProdDesc] = useState('');
  const [prodReturnPolicy, setProdReturnPolicy] = useState('');
  const [prodImages, setProdImages] = useState<string[]>([]);
  const [prodUrlInput, setProdUrlInput] = useState('');
  const [prodColorVariants, setProdColorVariants] = useState<ProductColorVariant[]>([]);
  const [prodAutoTintNewColors, setProdAutoTintNewColors] = useState(true);
  const [prodVariantUrlInputs, setProdVariantUrlInputs] = useState<Record<string, string>>({});
  const [uploadingProdVariantId, setUploadingProdVariantId] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingProd, setSavingProd] = useState(false);

  // Category Request Form
  const [reqCatName, setReqCatName] = useState('');
  const [reqSubName, setReqSubName] = useState('');
  const [reqEmoji, setReqEmoji] = useState('🛍️');

  // RTO Payment UTR Form
  const [rtoUtrInput, setRtoUtrInput] = useState('');
  const [rtoNoteInput, setRtoNoteInput] = useState('');

  // Re-apply Form (for Rejected seller applications)
  const [reShopName, setReShopName] = useState('');
  const [reOwnerName, setReOwnerName] = useState('');
  const [reEmail, setReEmail] = useState('');
  const [rePanNumber, setRePanNumber] = useState('');
  const [rePanName, setRePanName] = useState('');
  const [rePickupAddress, setRePickupAddress] = useState('');
  const [rePickupRoomBuilding, setRePickupRoomBuilding] = useState('');
  const [rePickupStreetLocality, setRePickupStreetLocality] = useState('');
  const [rePickupDistrict, setRePickupDistrict] = useState('');
  const [rePickupCity, setRePickupCity] = useState('');
  const [rePickupState, setRePickupState] = useState('');
  const [rePickupPincode, setRePickupPincode] = useState('');
  const [reUpiId, setReUpiId] = useState('');
  const [reBankAccountNumber, setReBankAccountNumber] = useState('');
  const [reBankIfscCode, setReBankIfscCode] = useState('');
  const [reGstOrPan, setReGstOrPan] = useState('');
  const [rePanCardDocUrl, setRePanCardDocUrl] = useState('');
  const [reUploadingPan, setReUploadingPan] = useState(false);
  const [reCategoryFocus, setReCategoryFocus] = useState('');
  const [reCustomCategoryNote, setReCustomCategoryNote] = useState('');
  const [reapplyNote, setReapplyNote] = useState('');
  const [reapplyDocUrl, setReapplyDocUrl] = useState('');
  const [reUploadingDoc, setReUploadingDoc] = useState(false);
  const [reRulesAccepted, setReRulesAccepted] = useState(true);

  // Seller Help Ticket form & conversation state
  const [ticketOrderId, setTicketOrderId] = useState('');
  const [ticketTopic, setTicketTopic] = useState('Courier Pickup Delay / Issue');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketChatDrafts, setTicketChatDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!activeSeller) return;
    setReShopName(activeSeller.shopName || '');
    setReOwnerName(activeSeller.ownerName || '');
    setReEmail(activeSeller.email || '');
    setRePanNumber(activeSeller.panNumber || '');
    setRePanName(activeSeller.panName || activeSeller.ownerName || '');
    setRePickupAddress(activeSeller.pickupAddress || '');
    setRePickupRoomBuilding(activeSeller.pickupRoomBuilding || '');
    setRePickupStreetLocality(activeSeller.pickupStreetLocality || '');
    setRePickupDistrict(activeSeller.pickupDistrict || '');
    setRePickupCity(activeSeller.pickupCity || '');
    setRePickupState(activeSeller.pickupState || '');
    setRePickupPincode(activeSeller.pickupPincode || '');
    setReUpiId(activeSeller.upiId || '');
    const legacyBank = activeSeller.bankDetails || '';
    const parsedAcc =
      activeSeller.bankAccountNumber ||
      legacyBank.match(/(?:A\/C|ACC|Account)?\s*[:#]?\s*([0-9]{9,18})/i)?.[1] ||
      '';
    const parsedIfsc =
      activeSeller.bankIfscCode ||
      legacyBank.match(/\b([A-Z]{4}0[A-Z0-9]{6})\b/i)?.[1]?.toUpperCase() ||
      '';
    setReBankAccountNumber(parsedAcc);
    setReBankIfscCode(parsedIfsc);
    setReGstOrPan(activeSeller.gstOrPan || '');
    setRePanCardDocUrl(activeSeller.panCardDocUrl || '');
    setReCategoryFocus(activeSeller.categoryFocus || categories[0]?.name || 'General');
    setReCustomCategoryNote(activeSeller.customCategoryNote || '');
    setReapplyNote(activeSeller.reapplyNote || '');
    setReapplyDocUrl(activeSeller.reapplyDocUrl || '');
    setReRulesAccepted(true);
  }, [activeSeller, categories]);

  // Customer Invoice Download / Print Modal
  const [slipOrder, setSlipOrder] = useState<OrderRecord | null>(null);

  const sellerProducts = useMemo(() => {
    if (!activeSeller) return [];
    return products.filter((p) => p.sellerId === activeSeller.id);
  }, [products, activeSeller]);

  const sellerCategoryReqs = useMemo(() => {
    if (!activeSeller) return [];
    return categoryRequests.filter((r) => r.sellerId === activeSeller.id);
  }, [categoryRequests, activeSeller]);

  const sellerTickets = useMemo(() => {
    if (!activeSeller) return [];
    return helpTickets.filter((tk) => tk.sellerId === activeSeller.id);
  }, [helpTickets, activeSeller]);

  const sellerLedger = useMemo(() => {
    if (!activeSeller) return [];
    return ledger.filter((l) => l.sellerId === activeSeller.id);
  }, [ledger, activeSeller]);

  const walletSummary = useMemo(() => {
    if (!activeSeller) return null;
    return computeSellerWalletSummary(
      activeSeller,
      orders,
      products,
      fulfillments,
      ledger,
      marketplaceConfig
    );
  }, [activeSeller, orders, products, fulfillments, ledger, marketplaceConfig]);

  // Segmented order buckets matching Meesho's clean status workflow
  const orderBuckets = useMemo(() => {
    const empty = {
      newOrders: [] as NonNullable<typeof walletSummary>['orderRows'],
      acceptedOrders: [] as NonNullable<typeof walletSummary>['orderRows'],
      readyToShipOrders: [] as NonNullable<typeof walletSummary>['orderRows'],
      shippedDeliveredOrders: [] as NonNullable<typeof walletSummary>['orderRows'],
      cancelledOrders: [] as NonNullable<typeof walletSummary>['orderRows'],
      returnRtoOrders: [] as NonNullable<typeof walletSummary>['orderRows'],
    };
    if (!activeSeller || !walletSummary) return empty;

    walletSummary.orderRows.forEach((row) => {
      const fKey = getFulfillmentKey(row.order.id, activeSeller.id);
      const ful = fulfillments[fKey];
      const st = row.order.status;

      if (row.stage === 'rto' || st === 'Return Requested' || st === 'Return Approved') {
        empty.returnRtoOrders.push(row);
      }

      if (row.stage === 'rto') {
        return;
      }

      if (st === 'Cancelled' || st === 'Return Approved') {
        empty.cancelledOrders.push(row);
        return;
      }

      if (st === 'Shipped' || st === 'Delivered') {
        empty.shippedDeliveredOrders.push(row);
        return;
      }

      if (ful?.packedReady) {
        empty.readyToShipOrders.push(row);
        return;
      }

      if (ful?.sellerAccepted) {
        empty.acceptedOrders.push(row);
        return;
      }

      empty.newOrders.push(row);
    });

    return empty;
  }, [activeSeller, walletSummary, fulfillments]);

  const unacceptedOrders = orderBuckets.newOrders;

  // Auto-select appropriate Order sub-tab when switching to Orders if new orders exist
  useEffect(() => {
    if (!activeSeller) return;
    if (orderBuckets.newOrders.length > 0) setOrderSubTab('new');
    else if (orderBuckets.acceptedOrders.length > 0) setOrderSubTab('accepted');
    else if (orderBuckets.readyToShipOrders.length > 0) setOrderSubTab('ready');
  }, [activeSeller?.id]);

  // Auto-switch returns sub-tab when seller is blocked due to 2 RTOs
  useEffect(() => {
    if (activeSeller?.status === 'blocked_rto') {
      setReturnsSubTab('rto_dues');
    }
  }, [activeSeller?.status]);

  // Inventory buckets (Active, Pending Approval, Rejected, Paused/Out of Stock)
  const inventoryBuckets = useMemo(() => {
    const active: Product[] = [];
    const pending: Product[] = [];
    const rejected: Product[] = [];
    const paused: Product[] = [];

    sellerProducts.forEach((p) => {
      const st = p.approvalStatus || 'approved';
      if (st === 'rejected') rejected.push(p);
      else if (st === 'pending') pending.push(p);
      else if (Number(p.stock) <= 0) paused.push(p);
      else active.push(p);
    });

    return { active, pending, rejected, paused };
  }, [sellerProducts]);

  const prevUnacceptedRef = useRef<number>(unacceptedOrders.length);
  useEffect(() => {
    if (!open || !activeSeller) {
      prevUnacceptedRef.current = unacceptedOrders.length;
      return;
    }
    if (unacceptedOrders.length > prevUnacceptedRef.current) {
      if (ringCfg.enabled) {
        playOrderRing(ringCfg.preset, ringCfg.volume);
      }
      onToast(
        `New Order Received! ${unacceptedOrders.length} order(s) waiting for your acceptance.`,
        'info'
      );
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        try {
          new window.Notification(`${settings.storeName} — New Seller Order!`, {
            body: `You have ${unacceptedOrders.length} new order(s) waiting to be accepted & packed.`,
          });
        } catch {
          // Ignore browser popup errors
        }
      }
    }
    prevUnacceptedRef.current = unacceptedOrders.length;
  }, [
    open,
    activeSeller,
    unacceptedOrders.length,
    onToast,
    settings.storeName,
    ringCfg.enabled,
    ringCfg.preset,
    ringCfg.volume,
  ]);

  // Chime when an Admin replies on any open Seller support ticket while hub is open
  const sellerAdminMsgCount = useMemo(
    () =>
      sellerTickets.reduce((sum, tk) => {
        const thread = getSellerTicketThread(tk);
        return sum + thread.filter((m) => m.sender === 'admin').length;
      }, 0),
    [sellerTickets]
  );
  const prevSellerAdminMsgRef = useRef<number>(sellerAdminMsgCount);
  useEffect(() => {
    if (!open || !activeSeller) {
      prevSellerAdminMsgRef.current = sellerAdminMsgCount;
      return;
    }
    if (sellerAdminMsgCount > prevSellerAdminMsgRef.current) {
      if (ringCfg.enabled && ringCfg.ringOnTicket) {
        playMessageChime(ringCfg.volume);
      }
      onToast('New Admin reply on your Support Ticket!', 'info');
    }
    prevSellerAdminMsgRef.current = sellerAdminMsgCount;
  }, [open, activeSeller, sellerAdminMsgCount, ringCfg.enabled, ringCfg.ringOnTicket, ringCfg.volume, onToast]);

  const commissionPct = activeSeller
    ? getEffectiveSellerCommissionPct(activeSeller, marketplaceConfig)
    : marketplaceConfig.defaultCommissionPct;

  const payoutPreview = calculateSellerPayoutBreakdown(
    Number(prodPrice) || 0,
    commissionPct,
    marketplaceConfig.minCommissionRs,
    marketplaceConfig.defaultShippingDeduction
  );

  if (!open) return null;

  const resetProductForm = () => {
    setEditingProdId(null);
    setProdTitle('');
    setProdMainCat(categories[0]?.name || '');
    setProdSubCat(categories[0]?.subcategories?.[0] || '');
    setProdMrp('');
    setProdPrice('');
    setProdStock('25');
    setProdWeight('350');
    setProdSizes('');
    setProdSpec1Label(SELLER_DEFAULT_SPEC_LABELS.s1);
    setProdMaterial('');
    setProdSpec2Label(SELLER_DEFAULT_SPEC_LABELS.s2);
    setProdDimensions('');
    setProdSpec3Label(SELLER_DEFAULT_SPEC_LABELS.s3);
    setProdCare('');
    setProdDesc('');
    setProdReturnPolicy('');
    setProdImages([]);
    setProdUrlInput('');
    setProdColorVariants([]);
    setProdVariantUrlInputs({});
  };

  const openEditSellerProduct = (p: Product) => {
    const s1 = decodeProductSpec(p.material, SELLER_DEFAULT_SPEC_LABELS.s1);
    const s2 = decodeProductSpec(p.dimensions, SELLER_DEFAULT_SPEC_LABELS.s2);
    const s3 = decodeProductSpec(p.care, SELLER_DEFAULT_SPEC_LABELS.s3);
    setEditingProdId(p.id);
    setProdTitle(p.title);
    setProdMainCat(p.main_category || categories[0]?.name || '');
    setProdSubCat(p.sub_category || '');
    setProdMrp(String(p.mrp || ''));
    setProdPrice(String(p.price || ''));
    setProdStock(String(p.stock ?? 0));
    setProdWeight(String(p.weightGrams || 350));
    setProdSizes((p.sizes || []).join(', '));
    setProdSpec1Label(s1.label);
    setProdMaterial(s1.value);
    setProdSpec2Label(s2.label);
    setProdDimensions(s2.value);
    setProdSpec3Label(s3.label);
    setProdCare(s3.value);
    setProdDesc(p.description || '');
    setProdReturnPolicy(p.return_policy || '');
    setProdImages(normalizeImageList(p.images));
    setProdColorVariants(normalizeColorVariants(p.color_variants));
    setProdVariantUrlInputs({});
    setShowProdForm(true);
    setSection('inventory');
  };

  const makeFirstSellerGalleryImage = (idx: number) => {
    if (idx <= 0) return;
    setProdImages((prev) => {
      if (idx >= prev.length) return prev;
      const picked = prev[idx];
      return [picked, ...prev.filter((_, i) => i !== idx)];
    });
  };

  const moveSellerGalleryImage = (idx: number, dir: -1 | 1) => {
    setProdImages((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[idx];
      copy[idx] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const makeFirstSellerVariantImage = (variantId: string, imgIdx: number) => {
    if (imgIdx <= 0) return;
    setProdColorVariants((prev) =>
      prev.map((v) => {
        if (v.id !== variantId || imgIdx >= v.images.length) return v;
        const picked = v.images[imgIdx];
        return { ...v, images: [picked, ...v.images.filter((_, i) => i !== imgIdx)] };
      })
    );
  };

  const moveSellerVariantImage = (variantId: string, imgIdx: number, dir: -1 | 1) => {
    setProdColorVariants((prev) =>
      prev.map((v) => {
        if (v.id !== variantId) return v;
        const target = imgIdx + dir;
        if (target < 0 || target >= v.images.length) return v;
        const copy = [...v.images];
        const temp = copy[imgIdx];
        copy[imgIdx] = copy[target];
        copy[target] = temp;
        return { ...v, images: copy };
      })
    );
  };

  const handleAddSellerColorVariant = (preset?: { name: string; hex: string }) => {
    const newId = `clr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (
      preset &&
      prodColorVariants.some((c) => c.name.trim().toLowerCase() === preset.name.toLowerCase())
    ) {
      onToast(`"${preset.name}" color already added below — adjust RGB or photos there.`, 'info');
      return;
    }
    const useAuto = Boolean(prodAutoTintNewColors && prodImages.length > 0);
    setProdColorVariants((prev) => [
      ...prev,
      {
        id: newId,
        name: preset?.name || '',
        hex: preset?.hex || '#1f2937',
        images: [],
        ...(useAuto ? { autoTint: true } : {}),
      },
    ]);
  };

  const handleAddSellerVariantUrl = (variantId: string) => {
    const clean = (prodVariantUrlInputs[variantId] || '').trim();
    if (!clean) return;
    const { urls, rejectedBlob, rejectedInvalid } = parseProductImageUrls(clean);
    if (rejectedBlob > 0) {
      onToast(
        'Temporary blob: link save nahi hota. Direct https:// image link ya "Choose files" use karein.',
        'error'
      );
      return;
    }
    if (urls.length === 0) {
      onToast(
        rejectedInvalid > 0
          ? 'Valid image URL (https://...) paste karein.'
          : 'Please paste an image URL first.',
        'error'
      );
      return;
    }
    setProdColorVariants((prev) =>
      prev.map((v) =>
        v.id === variantId ? { ...v, images: normalizeImageList([...v.images, ...urls]) } : v
      )
    );
    setProdVariantUrlInputs((prev) => ({ ...prev, [variantId]: '' }));
  };

  const handleSellerVariantFiles = async (
    variantId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    setUploadingProdVariantId(variantId);
    try {
      const resolvedUrls: string[] = [];
      for (const f of files) {
        if (onUploadMedia) {
          const res = await onUploadMedia(f, 'seller_products', 900);
          if (res.url) resolvedUrls.push(res.url);
        } else {
          const dataUrl = await compressProductPhotoToDataUrl(f, 900);
          if (dataUrl) resolvedUrls.push(dataUrl);
        }
      }
      if (!resolvedUrls.length) {
        onToast('Photo read nahi ho payi — dubara try karein.', 'error');
        return;
      }
      setProdColorVariants((prev) =>
        prev.map((v) =>
          v.id === variantId
            ? { ...v, images: normalizeImageList([...v.images, ...resolvedUrls]) }
            : v
        )
      );
      onToast(`${resolvedUrls.length} color photo(s) added!`, 'success');
    } finally {
      setUploadingProdVariantId('');
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    setUploadingPhoto(true);
    try {
      const added: string[] = [];
      for (const file of files.slice(0, 6)) {
        if (onUploadMedia) {
          const res = await onUploadMedia(file, 'seller_products', 900);
          if (res.url) added.push(res.url);
        } else {
          const dataUrl = await compressProductPhotoToDataUrl(file, 900);
          if (dataUrl) added.push(dataUrl);
        }
      }
      if (added.length) {
        setProdImages((prev) => normalizeImageList([...prev, ...added]).slice(0, 8));
        onToast(`${added.length} photo(s) added`, 'success');
      }
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAddImageUrl = () => {
    const { urls, rejectedBlob, rejectedInvalid } = parseProductImageUrls(prodUrlInput);
    if (!urls.length) {
      onToast(
        rejectedBlob
          ? 'Temporary blob links not allowed. Paste https:// image URL or Upload Photo.'
          : rejectedInvalid
          ? 'Please enter valid https:// image link(s)'
          : 'Paste image URL first',
        'error'
      );
      return;
    }
    setProdImages((prev) => normalizeImageList([...prev, ...urls]).slice(0, 8));
    setProdUrlInput('');
  };

  const handleSubmitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSeller) return;
    if (!prodTitle.trim()) {
      onToast('Product title is required', 'error');
      return;
    }
    const sellingNum = Math.round(Number(prodPrice) || 0);
    const mrpNum = Math.max(sellingNum, Math.round(Number(prodMrp) || sellingNum));
    if (sellingNum <= 0) {
      onToast('Enter a valid selling price', 'error');
      return;
    }
    if (payoutPreview.netPayout <= 0) {
      onToast(
        `Price ₹${sellingNum} is too low — deductions (₹${payoutPreview.totalDeductions}) exceed selling price! Increase selling price.`,
        'error'
      );
      return;
    }

    let finalImages = normalizeImageList(prodImages);
    const pendingUrl = prodUrlInput.trim();
    if (pendingUrl) {
      const { urls, rejectedBlob, rejectedInvalid } = parseProductImageUrls(pendingUrl);
      if (rejectedBlob > 0) {
        onToast('Temporary blob links not allowed. Paste https:// image URL or Upload Photo.', 'error');
        return;
      }
      if (urls.length === 0 && rejectedInvalid > 0) {
        onToast('Please enter valid https:// image link(s)', 'error');
        return;
      }
      if (urls.length > 0) {
        finalImages = normalizeImageList([...finalImages, ...urls]);
        setProdImages(finalImages);
        setProdUrlInput('');
      }
    }

    const nextVariants = [...prodColorVariants];
    for (let i = 0; i < nextVariants.length; i += 1) {
      const v = nextVariants[i];
      const vPending = (prodVariantUrlInputs[v.id] || '').trim();
      if (vPending) {
        const { urls, rejectedBlob } = parseProductImageUrls(vPending);
        if (rejectedBlob > 0) {
          onToast(`Color "${v.name || i + 1}" me temporary blob: link save nahi hota.`, 'error');
          return;
        }
        if (urls.length > 0) {
          nextVariants[i] = { ...v, images: normalizeImageList([...v.images, ...urls]) };
        }
      }
    }
    const cleanVariants = normalizeColorVariants(nextVariants);

    if (finalImages.length === 0 && cleanVariants.length > 0) {
      finalImages = normalizeImageList(cleanVariants.flatMap((v) => v.images.slice(0, 1)));
    }

    if (finalImages.length === 0) {
      onToast('Please upload or add at least 1 product photo', 'error');
      return;
    }

    const missingPhotoColors = cleanVariants
      .filter((v) => v.images.length === 0 && !(v.autoTint && finalImages.length > 0))
      .map((v) => v.name);

    setSavingProd(true);
    try {
      const ok = await onSaveSellerProduct(
        activeSeller,
        {
          title: prodTitle.trim(),
          main_category: prodMainCat || categories[0]?.name || 'General',
          sub_category: prodSubCat.trim(),
          mrp: mrpNum,
          price: sellingNum,
          stock: Math.max(0, Math.round(Number(prodStock) || 0)),
          sizes: prodSizes
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          images: finalImages,
          color_variants: cleanVariants,
          material: encodeProductSpec(prodSpec1Label, prodMaterial, SELLER_DEFAULT_SPEC_LABELS.s1),
          dimensions: encodeProductSpec(
            prodSpec2Label,
            prodDimensions,
            SELLER_DEFAULT_SPEC_LABELS.s2
          ),
          care: encodeProductSpec(prodSpec3Label, prodCare, SELLER_DEFAULT_SPEC_LABELS.s3),
          description: prodDesc.trim(),
          return_policy: prodReturnPolicy.trim(),
          weightGrams: Math.max(50, Math.round(Number(prodWeight) || 350)),
          sellerId: activeSeller.id,
          sellerShopName: activeSeller.shopName,
          approvalStatus: marketplaceConfig.requireProductApproval ? 'pending' : 'approved',
        },
        editingProdId || undefined
      );
      if (ok) {
        if (missingPhotoColors.length > 0) {
          onToast(
            `Saved! Note: ${missingPhotoColors.join(', ')} me 0 photo hai — Auto-Color ON karein ya us color ki photo upload karein.`,
            'info'
          );
        }
        resetProductForm();
        setShowProdForm(false);
        setInventorySubTab(marketplaceConfig.requireProductApproval ? 'pending' : 'active');
      }
    } finally {
      setSavingProd(false);
    }
  };

  const handleShareShopLink = async () => {
    if (!activeSeller) return;
    const base = `${window.location.origin}${window.location.pathname}`;
    const url = `${base}?seller=${encodeURIComponent(activeSeller.id)}`;
    const res = await shareWithFriend({
      title: `${activeSeller.shopName} on ${settings.storeName}`,
      text: `Shop wholesale & retail deals from ${activeSeller.shopName} on ${settings.storeName}!`,
      url,
    });
    if (res === 'copied') onToast('Your Seller Shop link copied!', 'success');
    else if (res === 'shared') onToast('Shop link shared!', 'success');
    else onToast('Copy URL from address bar to share', 'info');
  };

  const selectedMainCatObj = categories.find((c) => c.name === prodMainCat);

  const validateAndNextStep = () => {
    if (regStep === 1) {
      if (panNumber.trim().length < 10) {
        onToast('Enter your valid 10-character PAN Number', 'error');
        return;
      }
      if (!panName.trim() && !ownerName.trim()) {
        onToast('Enter Name as per PAN', 'error');
        return;
      }
      if (!email.trim() || !email.includes('@')) {
        onToast('Enter a valid Email ID', 'error');
        return;
      }
      if (!shopName.trim()) {
        onToast('Enter your Shop / Brand Name', 'error');
        return;
      }
      if (!/^\d{10}$/.test(regPhone.trim())) {
        onToast('Enter valid 10-digit mobile number', 'error');
        return;
      }
      if (regPasscode.trim().length < 4) {
        onToast('Set a 4+ digit Login PIN / Passcode', 'error');
        return;
      }
      if (hasGstChoice === 'yes' && gstOrPan.trim().length < 10) {
        onToast('Enter your GSTIN number or switch to "No GST" to start with PAN', 'error');
        return;
      }
      setRegStep(2);
      return;
    }

    if (regStep === 2) {
      if (
        !pickupState.trim() ||
        !/^\d{6}$/.test(pickupPincode.trim()) ||
        !pickupDistrict.trim() ||
        !pickupCity.trim() ||
        !pickupRoomBuilding.trim() ||
        !pickupStreetLocality.trim()
      ) {
        onToast(
          'Complete State, 6-digit Pincode, District, City, Room/Floor/Building & Street/Locality/Landmark',
          'error'
        );
        return;
      }
      setRegStep(3);
      return;
    }

    if (regStep === 3) {
      const payoutErr = validatePayoutDetails(upiId, bankAccountNumber, bankIfscCode);
      if (payoutErr) {
        onToast(payoutErr, 'error');
        return;
      }
      setRegStep(4);
    }
  };

  const validatePayoutDetails = (
    upiVal: string,
    accVal: string,
    ifscVal: string
  ): string | null => {
    const cleanUpi = upiVal.trim();
    const cleanAcc = accVal.replace(/\D/g, '');
    const cleanIfsc = ifscVal.trim().toUpperCase();
    const hasUpi = cleanUpi.length > 0;
    const hasAcc = cleanAcc.length > 0;
    const hasIfsc = cleanIfsc.length > 0;

    if (!hasUpi && !hasAcc && !hasIfsc) {
      return 'Enter either Payout UPI ID or Bank Account Number & IFSC Code to continue';
    }
    if (hasUpi && !/^[^\s@]+@[^\s@]+$/.test(cleanUpi)) {
      return 'Enter a valid UPI ID (e.g. name@okaxis)';
    }
    if (hasAcc && !hasIfsc) {
      return 'Enter IFSC Code along with Bank Account Number';
    }
    if (!hasAcc && hasIfsc) {
      return 'Enter Bank Account Number along with IFSC Code';
    }
    if (hasAcc && (cleanAcc.length < 9 || cleanAcc.length > 18)) {
      return 'Enter a valid Bank Account Number (9–18 digits)';
    }
    if (hasIfsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      return 'Enter a valid 11-character IFSC Code (e.g. SBIN0001234)';
    }
    return null;
  };

  const composeBankDetails = (accVal: string, ifscVal: string): string => {
    const cleanAcc = accVal.replace(/\D/g, '');
    const cleanIfsc = ifscVal.trim().toUpperCase();
    if (cleanAcc && cleanIfsc) return `A/C ${cleanAcc} · IFSC ${cleanIfsc}`;
    if (cleanAcc) return `A/C ${cleanAcc}`;
    if (cleanIfsc) return `IFSC ${cleanIfsc}`;
    return '';
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedOwner = (ownerName.trim() || panName.trim()).trim();
    if (
      panNumber.trim().length < 10 ||
      !resolvedOwner ||
      !email.trim() ||
      !email.includes('@') ||
      !shopName.trim() ||
      !/^\d{10}$/.test(regPhone.trim()) ||
      regPasscode.trim().length < 4
    ) {
      setRegStep(1);
      onToast('Complete PAN, Email, Shop & Mobile details in Step 1', 'error');
      return;
    }
    if (
      !pickupState.trim() ||
      !/^\d{6}$/.test(pickupPincode.trim()) ||
      !pickupDistrict.trim() ||
      !pickupCity.trim() ||
      !pickupRoomBuilding.trim() ||
      !pickupStreetLocality.trim()
    ) {
      setRegStep(2);
      onToast('Complete full Pickup Address details in Step 2', 'error');
      return;
    }
    const payoutErr = validatePayoutDetails(upiId, bankAccountNumber, bankIfscCode);
    if (payoutErr) {
      setRegStep(3);
      onToast(payoutErr, 'error');
      return;
    }
    if (categoryFocus === 'Other' && !customCategoryNote.trim()) {
      onToast('Please write what products/category you want to sell under "Other"', 'error');
      return;
    }
    if (!rulesAccepted) {
      onToast('Please accept ZIVOKAM Seller Rules & 2-RTO Policy to continue', 'error');
      return;
    }

    const composedPickupAddress = [
      pickupRoomBuilding.trim(),
      pickupStreetLocality.trim(),
      pickupDistrict.trim() ? `Dist. ${pickupDistrict.trim()}` : '',
    ]
      .filter(Boolean)
      .join(', ');

    onSellerRegister({
      shopName: shopName.trim(),
      ownerName: resolvedOwner,
      phone: regPhone.trim(),
      passcode: regPasscode.trim(),
      email: email.trim(),
      panNumber: panNumber.trim().toUpperCase(),
      panName: (panName.trim() || resolvedOwner).trim(),
      pickupAddress: composedPickupAddress,
      pickupRoomBuilding: pickupRoomBuilding.trim(),
      pickupStreetLocality: pickupStreetLocality.trim(),
      pickupDistrict: pickupDistrict.trim(),
      pickupCity: pickupCity.trim(),
      pickupState: pickupState.trim(),
      pickupPincode: pickupPincode.trim(),
      upiId: upiId.trim(),
      bankDetails: composeBankDetails(bankAccountNumber, bankIfscCode),
      bankAccountNumber: bankAccountNumber.replace(/\D/g, ''),
      bankIfscCode: bankIfscCode.trim().toUpperCase(),
      gstOrPan: gstOrPan.trim() || panNumber.trim().toUpperCase(),
      panCardDocUrl: panCardDocUrl.trim(),
      categoryFocus: categoryFocus.trim() || categories[0]?.name || 'General',
      customCategoryNote: categoryFocus === 'Other' ? customCategoryNote.trim() : '',
      rulesAccepted: true,
    });
  };

  const handleDownloadOrdersCsv = () => {
    if (!walletSummary || walletSummary.orderRows.length === 0) {
      onToast('No orders available to download', 'info');
      return;
    }
    const headers = [
      'Order ID',
      'Date',
      'Customer',
      'Items',
      'Gross Amount (Rs)',
      'Est Net Payout (Rs)',
      'Payment Mode',
      'Order Status',
      'Courier',
      'AWB / Tracking',
    ];
    const rows = walletSummary.orderRows.map((r) => {
      const fKey = getFulfillmentKey(r.order.id, activeSeller?.id || '');
      const ful = fulfillments[fKey];
      const itemSummary = r.items.map((it) => `${it.title} x${it.qty}`).join(' | ');
      return [
        r.order.id,
        formatDateTimeIN(r.order.created_at),
        r.order.customer_name,
        itemSummary,
        r.grossAmount,
        r.netPayout,
        r.order.payment_mode,
        r.stage === 'rto' ? 'RTO' : r.order.status,
        ful?.courierName || r.order.courier_name || '',
        ful?.trackingId || r.order.tracking_id || '',
      ];
    });
    downloadCsvFile(`ZIVOKAM_Supplier_Orders_${activeSeller?.id || 'export'}.csv`, [headers, ...rows]);
    onToast('Orders CSV downloaded!', 'success');
  };

  const handleDownloadPaymentsCsv = () => {
    if (!walletSummary) return;
    const headers = ['Date', 'Order ID', 'Type / Description', 'Amount (Rs)'];
    const rows = sellerLedger.map((entry) => [
      formatDateTimeIN(entry.createdAt),
      entry.orderId || '-',
      entry.note,
      entry.amount,
    ]);
    if (rows.length === 0) {
      walletSummary.orderRows.forEach((r) => {
        rows.push([
          formatDateTimeIN(r.order.created_at),
          r.order.id,
          `Order (${r.stage.replace('_', ' ')})`,
          r.netPayout,
        ]);
      });
    }
    downloadCsvFile(`ZIVOKAM_Supplier_Payments_${activeSeller?.id || 'export'}.csv`, [headers, ...rows]);
    onToast('Payment statement CSV downloaded!', 'success');
  };

  const faqs = [
    {
      q: `Why does ${settings.storeName} charge commission instead of paid ads?`,
      a: `Other portals promise "0% commission" but force you to spend ₹2,000–₹10,000/month on Product Ads just to get seen. On ${settings.storeName}, Paid Ads are ₹0 — we run app-wide marketing ourselves so all buyers can discover & search your products. You pay commission ONLY when an order is delivered!`,
    },
    {
      q: `Who can sell on ${settings.storeName}?`,
      a: `Any local shopkeeper, wholesaler, manufacturer, or reseller across India with a valid PAN, email, 10-digit mobile number, pickup address, and UPI ID can apply and start selling with zero listing fee.`,
    },
    {
      q: 'Can I sell without a GST number right now?',
      a: `Yes! Select "No GST Right Now" in Step 1, enter your PAN Number, Name as per PAN, Email ID, and upload your PAN card photo for fast Admin verification.`,
    },
    {
      q: `How do Commission (${marketplaceConfig.defaultCommissionPct}%) and 5–6 Day Payouts work?`,
      a: `ZIVOKAM handles app marketing, courier pickup, and delivery. Commission is ${marketplaceConfig.defaultCommissionPct}% (min ₹${marketplaceConfig.minCommissionRs}) + est. ₹${marketplaceConfig.defaultShippingDeduction} shipping—with ₹0 extra ad cost. Payment is settled automatically to your UPI ${marketplaceConfig.returnWindowDays}–${marketplaceConfig.returnWindowDays + 1} days after delivery.`,
    },
    {
      q: `What is the ${marketplaceConfig.maxUnpaidRtos}-RTO safety rule?`,
      a: `If a customer refuses or returns a parcel in transit (RTO), ₹${marketplaceConfig.defaultRtoCharge} return shipping applies. If unpaid RTOs reach ${marketplaceConfig.maxUnpaidRtos}, listings pause automatically until dues are cleared via UPI QR.`,
    },
  ];

  // Active section navigation items — strictly ONLY supplier essentials (NO Warehouse, Quality, Catalog Uploads, Image Bulk Upload, Pricing, Claims)
  const navItems: Array<{
    key: HubSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number | string;
    badgeTone?: 'rose' | 'amber' | 'neutral';
  }> = [
    { key: 'home', label: 'Home', icon: Home },
    {
      key: 'orders',
      label: 'Orders',
      icon: PackageCheck,
      badge: unacceptedOrders.length > 0 ? `${unacceptedOrders.length} NEW` : undefined,
      badgeTone: 'amber',
    },
    {
      key: 'returns',
      label: 'Returns / RTO',
      icon: RotateCcw,
      badge:
        walletSummary && walletSummary.unpaidRtoCount > 0
          ? `${walletSummary.unpaidRtoCount}/${marketplaceConfig.maxUnpaidRtos}`
          : undefined,
      badgeTone: 'rose',
    },
    {
      key: 'inventory',
      label: 'Inventory',
      icon: Package,
      badge: sellerProducts.length > 0 ? sellerProducts.length : undefined,
      badgeTone: 'neutral',
    },
    { key: 'payments', label: 'Payments', icon: Wallet },
    { key: 'categories', label: 'Category Request', icon: FolderPlus },
    { key: 'help', label: 'Help & Rules', icon: LifeBuoy },
  ];

  const selectSection = (next: HubSection) => {
    setSection(next);
    setMobileMenuOpen(false);
    setNoticesOpen(false);
  };

  // Notices count for top sidebar action
  const activeNoticeCount =
    (activeSeller?.status === 'blocked_rto' ? 1 : 0) +
    (activeSeller?.status === 'rejected' ? 1 : 0) +
    (activeSeller?.status === 'pending' ? 1 : 0) +
    (unacceptedOrders.length > 0 ? 1 : 0) +
    (inventoryBuckets.rejected.length > 0 ? 1 : 0);

  // Onboarding 3-step live business progress for Home Hub
  const hasLiveProduct = inventoryBuckets.active.length > 0;
  const hasAnyProduct = sellerProducts.length > 0;
  const hasAnyOrder = (walletSummary?.orderRows.length || 0) > 0;

  return (
    <div className="fixed inset-0 z-[70] bg-[#F7F8FA] flex flex-col w-full h-full overflow-hidden">
      {!activeSeller ? (
        /* =========================================================
         * UNAUTHENTICATED VIEW: MEESHO-STYLE 2-COLUMN SUPPLIER ONBOARDING & LOGIN
         * ========================================================= */
        <div className="flex flex-col h-full w-full overflow-hidden">
          {/* Clean Top Bar */}
          <header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 shrink-0 no-print">
            <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#3C29B7] text-white flex items-center justify-center shrink-0">
                  <Store className="w-5 h-5" />
                </div>
                <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap truncate">
                  {settings.storeName} Supplier Hub
                </span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setAuthMode('register')}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition whitespace-nowrap ${
                      authMode === 'register'
                        ? 'bg-white text-[#3C29B7] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Register
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('login')}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition whitespace-nowrap ${
                      authMode === 'login'
                        ? 'bg-white text-[#3C29B7] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Supplier Login
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Back to Store</span>
                </button>
              </div>
            </div>
          </header>

          {/* Main 2-Column Onboarding Workspace */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-8 no-print">
            <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              {/* LEFT COLUMN: 4-Step Supplier Signup OR Login */}
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-7">
                {authMode === 'login' ? (
                  <div className="max-w-md mx-auto py-4 space-y-5">
                    <div>
                      <h1 className="text-xl font-extrabold text-slate-900">
                        Login to Supplier Panel
                      </h1>
                      <p className="text-xs text-slate-500 mt-1">
                        Enter your registered 10-digit mobile number and 4+ digit PIN to manage orders &amp; payouts.
                      </p>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1.5">
                          Registered Mobile Number *
                        </label>
                        <input
                          type="tel"
                          maxLength={10}
                          value={loginPhone}
                          onChange={(e) => setLoginPhone(e.target.value.replace(/[^0-9]/g, ''))}
                          placeholder="10-digit mobile number"
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7] tabular-nums"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1.5">
                          Supplier PIN / Passcode *
                        </label>
                        <input
                          type="password"
                          value={loginPasscode}
                          onChange={(e) => setLoginPasscode(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') onSellerLogin(loginPhone.trim(), loginPasscode.trim());
                          }}
                          placeholder="Enter 4+ digit PIN"
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7]"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => onSellerLogin(loginPhone.trim(), loginPasscode.trim())}
                        className="w-full py-3 rounded-xl bg-[#3C29B7] hover:bg-[#31209B] text-white text-sm font-bold transition"
                      >
                        Open Supplier Hub
                      </button>

                      <p className="text-xs text-slate-500 text-center">
                        Forgot PIN? Call Seller Helpline{' '}
                        <strong className="text-slate-800">{settings.phone}</strong> — Admin can reset it for you.
                      </p>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleRegisterSubmit} className="space-y-6 text-xs">
                    {/* 4-Step Meesho-style Visual Progress Bar */}
                    <div className="grid grid-cols-4 border-b border-slate-200 pb-3 gap-1">
                      {(
                        [
                          { step: 1 as const, label: 'Business Details', icon: Building2 },
                          { step: 2 as const, label: 'Pickup Address', icon: MapPin },
                          { step: 3 as const, label: 'Bank / UPI', icon: Landmark },
                          { step: 4 as const, label: 'Shop & Rules', icon: Store },
                        ] as const
                      ).map((item) => {
                        const StepIcon = item.icon;
                        const active = regStep === item.step;
                        const done = regStep > item.step;
                        return (
                          <button
                            key={item.step}
                            type="button"
                            onClick={() => {
                              if (item.step < regStep) setRegStep(item.step);
                            }}
                            className={`flex flex-col items-center gap-1.5 pb-2 border-b-2 transition text-center ${
                              active
                                ? 'border-[#3C29B7] text-[#3C29B7]'
                                : done
                                ? 'border-emerald-500 text-emerald-700 cursor-pointer'
                                : 'border-transparent text-slate-400 cursor-default'
                            }`}
                          >
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                                active
                                  ? 'bg-[#3C29B7]/10 text-[#3C29B7]'
                                  : done
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              {done ? <Check className="w-4 h-4" /> : <StepIcon className="w-4 h-4" />}
                            </div>
                            <span className="text-[11px] font-bold leading-tight">
                              {item.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* STEP 1: Business & KYC Details */}
                    {regStep === 1 && (
                      <div className="space-y-4">
                        <div>
                          <h2 className="text-base font-extrabold text-slate-900">
                            Do you have a GST number?
                          </h2>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2.5">
                            <button
                              type="button"
                              onClick={() => setHasGstChoice('yes')}
                              className={`p-3.5 rounded-xl border text-left transition flex items-start gap-2.5 ${
                                hasGstChoice === 'yes'
                                  ? 'border-[#3C29B7] bg-[#3C29B7]/5'
                                  : 'border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <span
                                className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                  hasGstChoice === 'yes'
                                    ? 'border-[#3C29B7]'
                                    : 'border-slate-300'
                                }`}
                              >
                                {hasGstChoice === 'yes' && (
                                  <span className="w-2 h-2 rounded-full bg-[#3C29B7]" />
                                )}
                              </span>
                              <div>
                                <p className="font-extrabold text-slate-900">Yes, I have GST</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  Enter your GSTIN number below
                                </p>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => setHasGstChoice('no')}
                              className={`p-3.5 rounded-xl border text-left transition flex items-start gap-2.5 ${
                                hasGstChoice === 'no'
                                  ? 'border-[#3C29B7] bg-[#3C29B7]/5'
                                  : 'border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <span
                                className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                  hasGstChoice === 'no'
                                    ? 'border-[#3C29B7]'
                                    : 'border-slate-300'
                                }`}
                              >
                                {hasGstChoice === 'no' && (
                                  <span className="w-2 h-2 rounded-full bg-[#3C29B7]" />
                                )}
                              </span>
                              <div>
                                <p className="font-extrabold text-slate-900">No GST Right Now</p>
                                <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                                  Start immediately with PAN Card Photo
                                </p>
                              </div>
                            </button>
                          </div>
                        </div>

                        {/* PAN and Contact Details (Meesho Style) */}
                        <div className="space-y-3">
                          <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
                            PAN and Contact Details
                          </h3>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="font-bold text-slate-700 block mb-1">
                                PAN Number *
                              </label>
                              <input
                                type="text"
                                maxLength={10}
                                value={panNumber}
                                onChange={(e) =>
                                  setPanNumber(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                                }
                                placeholder="e.g. ABCDE1234F"
                                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7] uppercase font-mono"
                              />
                            </div>
                            <div>
                              <label className="font-bold text-slate-700 block mb-1">
                                Name as per PAN *
                              </label>
                              <input
                                type="text"
                                value={panName}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setPanName(v);
                                  setOwnerName(v);
                                }}
                                placeholder="e.g. Ramesh Patel"
                                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7]"
                              />
                            </div>
                            <div>
                              <label className="font-bold text-slate-700 block mb-1">
                                Email ID *
                              </label>
                              <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="e.g. shop@gmail.com"
                                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7]"
                              />
                            </div>
                            <div>
                              <label className="font-bold text-slate-700 block mb-1">
                                Shop / Brand Name *
                              </label>
                              <input
                                type="text"
                                value={shopName}
                                onChange={(e) => setShopName(e.target.value)}
                                placeholder="e.g. Patel Fashion Hub"
                                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7]"
                              />
                            </div>
                            <div>
                              <label className="font-bold text-slate-700 block mb-1">
                                10-Digit Mobile Number (Login ID) *
                              </label>
                              <input
                                type="tel"
                                maxLength={10}
                                value={regPhone}
                                onChange={(e) => setRegPhone(e.target.value.replace(/[^0-9]/g, ''))}
                                placeholder="9876543210"
                                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7] tabular-nums"
                              />
                            </div>
                            <div>
                              <label className="font-bold text-slate-700 block mb-1">
                                Set Login PIN (4+ chars) *
                              </label>
                              <input
                                type="password"
                                value={regPasscode}
                                onChange={(e) => setRegPasscode(e.target.value)}
                                placeholder="e.g. 4589"
                                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7]"
                              />
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="font-bold text-slate-700 block mb-1">
                            {hasGstChoice === 'yes'
                              ? 'Enter GSTIN Number *'
                              : 'GST Enrolment ID (EID — Optional if starting without GST)'}
                          </label>
                          <input
                            type="text"
                            value={gstOrPan}
                            onChange={(e) => setGstOrPan(e.target.value)}
                            placeholder={
                              hasGstChoice === 'yes'
                                ? 'e.g. 27ABCDE1234F1Z5'
                                : 'Optional — leave blank if selling with PAN only'
                            }
                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7] uppercase"
                          />
                        </div>

                        {/* PAN Card Photo Upload */}
                        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <p className="font-bold text-slate-800 flex items-center gap-1.5">
                              <FileText className="w-4 h-4 text-[#3C29B7]" />
                              <span>Upload PAN Card Photo (KYC Verification)</span>
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Helps ZIVOKAM Admin verify your identity and approve your shop faster.
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold cursor-pointer inline-flex items-center gap-1.5">
                              <Upload className="w-3.5 h-3.5" />
                              <span>
                                {uploadingPan
                                  ? 'Uploading...'
                                  : panCardDocUrl
                                  ? 'Change PAN Photo'
                                  : 'Upload PAN Photo'}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={uploadingPan}
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  setUploadingPan(true);
                                  try {
                                    let url = '';
                                    if (onUploadMedia) {
                                      const res = await onUploadMedia(file, 'seller-kyc', 900);
                                      url = res.url;
                                    } else {
                                      url = await compressProductPhotoToDataUrl(file, 900);
                                    }
                                    if (url) {
                                      setPanCardDocUrl(url);
                                      onToast('PAN card photo attached!', 'success');
                                    }
                                  } finally {
                                    setUploadingPan(false);
                                    e.target.value = '';
                                  }
                                }}
                                className="hidden"
                              />
                            </label>
                            {panCardDocUrl && (
                              <div className="flex items-center gap-2">
                                <SafeImage
                                  src={panCardDocUrl}
                                  alt="PAN card preview"
                                  className="w-12 h-9 rounded-lg object-cover border border-emerald-300 bg-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => setPanCardDocUrl('')}
                                  className="text-[11px] font-bold text-rose-600 hover:underline"
                                >
                                  Remove
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={validateAndNextStep}
                          className="w-full py-3 rounded-xl bg-[#3C29B7] hover:bg-[#31209B] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition"
                        >
                          <span>Continue to Address Details</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    {/* STEP 2: Address Details (Meesho Format: State, Pincode, District, City, Room/Floor/Building, Street/Locality/Landmark) */}
                    {regStep === 2 && (
                      <div className="space-y-4">
                        <div>
                          <h2 className="text-base font-extrabold text-slate-900">
                            Address Details (Pickup Location)
                          </h2>
                          <p className="text-xs text-slate-500 mt-0.5">
                            State and exact address where you enroll &amp; courier partner will collect packed parcels.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">State *</label>
                            <select
                              value={pickupState}
                              onChange={(e) => setPickupState(e.target.value)}
                              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-white outline-none focus:border-[#3C29B7]"
                            >
                              <option value="">Select State</option>
                              {INDIAN_STATES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                            <p className="text-[10px] text-slate-400 mt-1">
                              State in which you want to enroll as a supplier
                            </p>
                          </div>

                          <div>
                            <label className="font-bold text-slate-700 block mb-1">
                              Pincode (6-Digit) *
                            </label>
                            <input
                              type="text"
                              maxLength={6}
                              value={pickupPincode}
                              onChange={(e) =>
                                setPickupPincode(e.target.value.replace(/[^0-9]/g, ''))
                              }
                              placeholder="400001"
                              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7] tabular-nums"
                            />
                          </div>

                          <div>
                            <label className="font-bold text-slate-700 block mb-1">District *</label>
                            <input
                              type="text"
                              value={pickupDistrict}
                              onChange={(e) => setPickupDistrict(e.target.value)}
                              placeholder="e.g. Palghar / Mumbai Suburban"
                              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7]"
                            />
                          </div>

                          <div>
                            <label className="font-bold text-slate-700 block mb-1">City *</label>
                            <input
                              type="text"
                              value={pickupCity}
                              onChange={(e) => setPickupCity(e.target.value)}
                              placeholder="e.g. Mumbai / Nalasopara"
                              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7]"
                            />
                          </div>

                          <div>
                            <label className="font-bold text-slate-700 block mb-1">
                              Room / Floor / Building Number *
                            </label>
                            <input
                              type="text"
                              value={pickupRoomBuilding}
                              onChange={(e) => setPickupRoomBuilding(e.target.value)}
                              placeholder="e.g. Shop No. 14, Ground Floor, Sai Plaza"
                              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7]"
                            />
                          </div>

                          <div>
                            <label className="font-bold text-slate-700 block mb-1">
                              Street / Locality / Landmark *
                            </label>
                            <input
                              type="text"
                              value={pickupStreetLocality}
                              onChange={(e) => setPickupStreetLocality(e.target.value)}
                              placeholder="e.g. Station Road, Near City Medical"
                              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7]"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-3 pt-2">
                          <button
                            type="button"
                            onClick={() => setRegStep(1)}
                            className="px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-700"
                          >
                            Back
                          </button>
                          <button
                            type="button"
                            onClick={validateAndNextStep}
                            className="flex-1 py-3 rounded-xl bg-[#3C29B7] hover:bg-[#31209B] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition"
                          >
                            <span>Continue to Bank / UPI Details</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* STEP 3: Bank / UPI */}
                    {regStep === 3 && (
                      <div className="space-y-4">
                        <div>
                          <h2 className="text-base font-extrabold text-slate-900">
                            Bank &amp; UPI Payout Details
                          </h2>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Fill <strong>either Payout UPI ID</strong> or{' '}
                            <strong>Bank Account Number + IFSC Code</strong> (at least one is
                            required).
                          </p>
                        </div>

                        <div>
                          <label className="font-bold text-slate-700 block mb-1">
                            Payout UPI ID
                          </label>
                          <input
                            type="text"
                            value={upiId}
                            onChange={(e) => setUpiId(e.target.value)}
                            placeholder="e.g. patelshop@okaxis or 9876543210@ybl"
                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7]"
                          />
                        </div>

                        <div className="flex items-center gap-3 py-0.5">
                          <div className="h-px flex-1 bg-slate-200" />
                          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                            OR
                          </span>
                          <div className="h-px flex-1 bg-slate-200" />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">
                              Bank Account Number
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={18}
                              value={bankAccountNumber}
                              onChange={(e) =>
                                setBankAccountNumber(e.target.value.replace(/\D/g, ''))
                              }
                              placeholder="e.g. 123456789012"
                              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7] tabular-nums font-mono"
                            />
                          </div>
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">
                              IFSC Code
                            </label>
                            <input
                              type="text"
                              maxLength={11}
                              value={bankIfscCode}
                              onChange={(e) =>
                                setBankIfscCode(
                                  e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
                                )
                              }
                              placeholder="e.g. SBIN0001234"
                              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7] uppercase font-mono"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-3 pt-2">
                          <button
                            type="button"
                            onClick={() => setRegStep(2)}
                            className="px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-700"
                          >
                            Back
                          </button>
                          <button
                            type="button"
                            onClick={validateAndNextStep}
                            className="flex-1 py-3 rounded-xl bg-[#3C29B7] hover:bg-[#31209B] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition"
                          >
                            <span>Continue to Shop Category &amp; Rules</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* STEP 4: Shop Category & Rules */}
                    {regStep === 4 && (
                      <div className="space-y-4">
                        <div>
                          <h2 className="text-base font-extrabold text-slate-900">
                            Shop Category &amp; Supplier Agreement
                          </h2>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Pick what you sell. Choose &ldquo;Other&rdquo; to request a brand-new category!
                          </p>
                        </div>

                        <div>
                          <label className="font-bold text-slate-700 block mb-1">
                            Main Product Category *
                          </label>
                          <select
                            value={categoryFocus}
                            onChange={(e) => setCategoryFocus(e.target.value)}
                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl bg-white outline-none focus:border-[#3C29B7]"
                          >
                            {categories.map((c) => (
                              <option key={c.id} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                            <option value="Other">Other (Write Custom Category)</option>
                          </select>
                        </div>

                        {categoryFocus === 'Other' && (
                          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-1.5">
                            <label className="font-extrabold text-amber-950 block">
                              What products / category do you want to sell? *
                            </label>
                            <input
                              type="text"
                              value={customCategoryNote}
                              onChange={(e) => setCustomCategoryNote(e.target.value)}
                              placeholder="e.g. Footwear, Mobile Accessories, Kitchen Appliances..."
                              className="w-full px-3 py-2 bg-white border border-amber-300 rounded-xl outline-none focus:border-[#3C29B7]"
                            />
                            <p className="text-[11px] text-amber-800">
                              ZIVOKAM Admin will review and add this category while approving your shop.
                            </p>
                          </div>
                        )}

                        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                          <h4 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                            <ClipboardCheck className="w-4 h-4 text-[#3C29B7]" />
                            <span>ZIVOKAM Seller Agreement &amp; Wallet Rules</span>
                          </h4>
                          <pre className="text-[11px] text-slate-700 whitespace-pre-wrap font-sans leading-relaxed max-h-36 overflow-y-auto bg-white p-3 rounded-lg border border-slate-200">
                            {marketplaceConfig.sellerRulesText}
                          </pre>
                          <label className="flex items-start gap-2 cursor-pointer pt-1">
                            <input
                              type="checkbox"
                              checked={rulesAccepted}
                              onChange={(e) => setRulesAccepted(e.target.checked)}
                              className="mt-0.5"
                            />
                            <span className="font-bold text-slate-800">
                              I accept ZIVOKAM Commission ({marketplaceConfig.defaultCommissionPct}%),{' '}
                              Payment Settled After Delivery ({marketplaceConfig.returnWindowDays}–
                              {marketplaceConfig.returnWindowDays + 1} Days), and ₹
                              {marketplaceConfig.defaultRtoCharge} RTO / {marketplaceConfig.maxUnpaidRtos}-RTO Policy.
                            </span>
                          </label>
                        </div>

                        <div className="flex items-center gap-3 pt-1">
                          <button
                            type="button"
                            onClick={() => setRegStep(3)}
                            className="px-4 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-700"
                          >
                            Back
                          </button>
                          <button
                            type="submit"
                            className="flex-1 py-3 rounded-xl bg-[#3C29B7] hover:bg-[#31209B] text-white text-sm font-bold transition"
                          >
                            Submit Supplier Application
                          </button>
                        </div>
                      </div>
                    )}
                  </form>
                )}
              </div>

              {/* RIGHT COLUMN: Trust Metrics, FAQ Accordion & Helpline (Meesho Signup Style) */}
              <div className="lg:col-span-5 space-y-5">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#3C29B7]/10 text-[#3C29B7] flex items-center justify-center shrink-0">
                      <Store className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        Grow on {settings.storeName} with ₹0 Ad Spend
                      </h3>
                      <p className="text-xs text-slate-500">
                        We run app ads &amp; bring customers—you pay only when your product sells.
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5 text-[11px] text-emerald-950">
                    <p className="font-extrabold text-emerald-900">
                      ✓ Free App Marketing &amp; Equal Store Search Visibility
                    </p>
                    <p className="leading-relaxed">
                      Zero listing fees &amp; zero product-boosting ad charges. Every approved product is searchable by all {settings.storeName} shoppers from day one.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <span className="text-[11px] text-slate-500 block">Product Ads Cost</span>
                      <strong className="text-base font-extrabold text-emerald-700">₹0 Free</strong>
                      <span className="text-[10px] text-slate-500 block">
                        App runs ads for you
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <span className="text-[11px] text-slate-500 block">All-In Commission</span>
                      <strong className="text-base font-extrabold text-slate-900">
                        {marketplaceConfig.defaultCommissionPct}%
                      </strong>
                      <span className="text-[10px] text-slate-500 block">
                        Only on delivered orders (min ₹{marketplaceConfig.minCommissionRs})
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <span className="text-[11px] text-slate-500 block">Payout Settlement</span>
                      <strong className="text-base font-extrabold text-emerald-700">
                        {marketplaceConfig.returnWindowDays}–{marketplaceConfig.returnWindowDays + 1} Days
                      </strong>
                      <span className="text-[10px] text-slate-500 block">Settled after delivery</span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                      <span className="text-[11px] text-slate-500 block">Courier &amp; RTO Safety</span>
                      <strong className="text-base font-extrabold text-slate-900">
                        Est. ₹{marketplaceConfig.defaultShippingDeduction}
                      </strong>
                      <span className="text-[10px] text-slate-500 block">
                        Max {marketplaceConfig.maxUnpaidRtos} RTO (₹{marketplaceConfig.defaultRtoCharge})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Frequently Asked Questions */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Frequently Asked Questions
                  </h3>
                  <div className="divide-y divide-slate-200">
                    {faqs.map((faq, idx) => {
                      const isOpen = openFaqIdx === idx;
                      return (
                        <div key={faq.q} className="py-2.5 first:pt-1 last:pb-1">
                          <button
                            type="button"
                            onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                            className="w-full flex items-center justify-between gap-2 text-left text-xs font-bold text-slate-800 hover:text-[#3C29B7]"
                          >
                            <span>{faq.q}</span>
                            <ChevronDown
                              className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                          {isOpen && (
                            <p className="text-[11px] text-slate-600 leading-relaxed mt-1.5">
                              {faq.a}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Need Assistance Card */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3.5 text-xs">
                  <div className="w-10 h-10 rounded-full bg-[#3C29B7]/10 text-[#3C29B7] flex items-center justify-center shrink-0">
                    <PhoneCall className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-extrabold text-slate-900">Need help registering?</p>
                    <p className="text-slate-600 mt-0.5 truncate">
                      Call/WhatsApp <strong className="text-slate-900">{settings.phone}</strong> ·{' '}
                      {settings.email}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* =========================================================
         * LOGGED IN VIEW: MEESHO-STYLE SUPPLIER HUB (LEFT DARK SIDEBAR + CLEAN MAIN PANEL)
         * ========================================================= */
        <div className="flex flex-1 h-full w-full overflow-hidden">
          {/* Mobile Overlay Backdrop */}
          {mobileMenuOpen && (
            <div
              className="fixed inset-0 z-40 bg-slate-950/60 md:hidden"
              onClick={() => setMobileMenuOpen(false)}
            />
          )}

          {/* LEFT DARK SIDEBAR (Meesho Supplier Hub Style — Clean & Clutter-Free) */}
          <aside
            className={`fixed md:static inset-y-0 left-0 z-50 w-64 bg-[#181B23] text-slate-200 flex flex-col shrink-0 transition-transform duration-200 no-print ${
              mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
            }`}
          >
            {/* Shop Identity Block */}
            <div className="px-4 py-4 border-b border-slate-800/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-[#3C29B7] text-white flex items-center justify-center shrink-0">
                  <Store className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-white truncate">
                    {activeSeller.shopName}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate font-mono">
                    {activeSeller.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Notices & Support Quick Row */}
            <div className="grid grid-cols-2 border-b border-slate-800/80 text-xs">
              <button
                type="button"
                onClick={() => {
                  setNoticesOpen((v) => !v);
                  setMobileMenuOpen(false);
                }}
                className={`py-2.5 px-3 flex items-center justify-center gap-1.5 font-semibold border-r border-slate-800/80 transition ${
                  noticesOpen ? 'bg-slate-800 text-white' : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Notices</span>
                {activeNoticeCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold tabular-nums">
                    {activeNoticeCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => selectSection('help')}
                className={`py-2.5 px-3 flex items-center justify-center gap-1.5 font-semibold transition ${
                  section === 'help'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Support</span>
              </button>
            </div>

            {/* Main Navigation Menu */}
            <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-1">
              <p className="px-3 pb-1 text-[11px] font-semibold text-slate-500">
                Manage Shop
              </p>

              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = section === item.key;
                const disabledForPending =
                  activeSeller.status === 'pending' &&
                  item.key !== 'home' &&
                  item.key !== 'help';

                return (
                  <button
                    key={item.key}
                    type="button"
                    disabled={disabledForPending}
                    onClick={() => selectSection(item.key)}
                    className={`w-full px-3 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-between gap-2 transition whitespace-nowrap ${
                      isActive
                        ? 'bg-[#3C29B7] text-white'
                        : disabledForPending
                        ? 'text-slate-600 cursor-not-allowed'
                        : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && !disabledForPending && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold tabular-nums shrink-0 ${
                          item.badgeTone === 'amber'
                            ? 'bg-amber-400 text-slate-950'
                            : item.badgeTone === 'rose'
                            ? 'bg-rose-600 text-white'
                            : isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Footer Controls */}
            <div className="p-3 border-t border-slate-800/80 space-y-1.5 text-xs">
              {activeSeller.status === 'approved' && (
                <button
                  type="button"
                  onClick={handleShareShopLink}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800/90 hover:bg-slate-800 text-amber-300 font-bold flex items-center gap-2 transition"
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Share My Shop Link</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onSellerLogout}
                  className="px-2.5 py-2 rounded-lg bg-slate-900 hover:bg-rose-900/60 text-slate-300 hover:text-white font-semibold flex items-center justify-center gap-1.5 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-2.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white font-semibold flex items-center justify-center gap-1.5 transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Store</span>
                </button>
              </div>

              <p className="text-[10px] text-slate-500 pt-1 px-1 truncate">
                {settings.storeName} Supplier Hub
              </p>
            </div>
          </aside>

          {/* MAIN WORKSPACE CONTENT */}
          <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
            {/* Compact Top Mobile/Desktop Context Bar */}
            <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 shrink-0 no-print">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open supplier menu"
                  className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="truncate font-semibold text-slate-700">
                      {activeSeller.shopName}
                    </span>
                    <span aria-hidden="true">/</span>
                    <span className="font-bold text-slate-900 truncate">
                      {navItems.find((n) => n.key === section)?.label || 'Home'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 relative">
                <button
                  type="button"
                  onClick={() => {
                    unlockAudioEngine();
                    setRingOpen((v) => !v);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition ${
                    ringCfg.enabled
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                  title="Configure Order Arrival Ringtone"
                >
                  {ringCfg.enabled ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {ringCfg.enabled ? 'Order Ring ON' : 'Ring Muted'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => selectSection('help')}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#3C29B7] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <LifeBuoy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Need Help?</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close supplier hub"
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>

                {ringOpen && (
                  <div className="absolute right-0 top-11 z-50 w-72 sm:w-80 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-xs">
                    <div className="px-4 py-2.5 bg-slate-900 text-white flex items-center justify-between">
                      <span className="font-extrabold flex items-center gap-1.5">
                        <Volume2 className="w-4 h-4 text-amber-300" />
                        <span>Supplier Order Ringtone</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setRingOpen(false)}
                        className="p-1 rounded hover:bg-white/10"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="p-3.5 space-y-3">
                      <label className="flex items-center justify-between gap-2 font-bold text-slate-800 cursor-pointer">
                        <span>Play Ring When New Order Arrives</span>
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
                        <span>Chime on Admin Support Reply</span>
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
                        <p className="font-bold text-slate-700">Choose Ringtone:</p>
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
                              className={`w-full px-2.5 py-2 rounded-lg border text-left flex items-center justify-between gap-2 transition ${
                                ringCfg.preset === p.id
                                  ? 'border-[#3C29B7] bg-[#3C29B7]/5 text-slate-900'
                                  : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                              }`}
                            >
                              <div>
                                <p className="font-bold">{p.label}</p>
                                <p className="text-[10px] text-slate-500">{p.desc}</p>
                              </div>
                              {ringCfg.preset === p.id && (
                                <Check className="w-3.5 h-3.5 text-[#3C29B7] shrink-0" />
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
                          className="w-full accent-[#3C29B7]"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          unlockAudioEngine();
                          playOrderRing(ringCfg.preset, ringCfg.volume);
                        }}
                        className="w-full py-2 rounded-lg bg-[#3C29B7] hover:bg-[#31209B] text-white font-bold inline-flex items-center justify-center gap-1.5"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Test Order Ring</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </header>

            {/* Scrollable Body */}
            <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-5 no-print">
              <div className="max-w-6xl mx-auto space-y-5">
                {/* NOTICES DRAWER PANEL (When Notices clicked) */}
                {noticesOpen && (
                  <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <h3 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                        <BellRing className="w-4 h-4 text-[#3C29B7]" />
                        <span>Shop Alerts &amp; Notices</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() => setNoticesOpen(false)}
                        className="text-slate-500 hover:text-slate-900 font-bold"
                      >
                        Close
                      </button>
                    </div>
                    {activeNoticeCount === 0 ? (
                      <p className="text-slate-500">
                        Everything looks good! No pending alerts right now.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {unacceptedOrders.length > 0 && (
                          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between gap-2">
                            <span className="font-bold text-amber-950">
                              {unacceptedOrders.length} new order(s) waiting for your Accept click.
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setOrderSubTab('new');
                                selectSection('orders');
                              }}
                              className="px-3 py-1 rounded-lg bg-slate-900 text-white font-bold"
                            >
                              Open Orders
                            </button>
                          </div>
                        )}
                        {activeSeller.status === 'blocked_rto' && (
                          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-between gap-2">
                            <span className="font-bold text-rose-900">
                              Account paused due to unpaid RTO dues. Clear RTO payment to resume.
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setReturnsSubTab('rto_dues');
                                selectSection('returns');
                              }}
                              className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold"
                            >
                              Pay RTO Dues
                            </button>
                          </div>
                        )}
                        {inventoryBuckets.rejected.length > 0 && (
                          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-between gap-2">
                            <span className="font-bold text-rose-900">
                              {inventoryBuckets.rejected.length} product(s) rejected by Admin. Edit &amp; resubmit.
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setInventorySubTab('rejected');
                                selectSection('inventory');
                              }}
                              className="px-3 py-1 rounded-lg bg-slate-900 text-white font-bold"
                            >
                              View Inventory
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* ACCOUNT STATUS CRITICAL ALERTS (Pending / Rejected / Admin Blocked / RTO Blocked) */}
                {activeSeller.status === 'pending' && (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold text-sm">Application Under Admin Review</p>
                      <p className="mt-1">
                        Your supplier account for <strong>{activeSeller.shopName}</strong> is waiting for ZIVOKAM Admin approval. Once approved, Inventory, Orders &amp; Payouts unlock immediately.
                      </p>
                    </div>
                  </div>
                )}

                {activeSeller.status === 'blocked_admin' && (
                  <div className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-950 flex items-start gap-3">
                    <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold text-sm">Supplier Account Temporarily Suspended</p>
                      <p className="mt-1">
                        {activeSeller.rejectedReason ||
                          `Please contact ZIVOKAM Support (${settings.phone}) to review your account status.`}
                      </p>
                    </div>
                  </div>
                )}

                {activeSeller.status === 'blocked_rto' && walletSummary && (
                  <div className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-950 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <Lock className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-extrabold text-sm text-rose-900">
                          Account Paused — Unpaid RTO Limit Reached ({walletSummary.unpaidRtoCount}/
                          {marketplaceConfig.maxUnpaidRtos})
                        </p>
                        <p className="mt-0.5">
                          Clear pending RTO dues (
                          <strong className="tabular-nums">
                            ₹
                            {Math.max(
                              walletSummary.rtoDueAmount,
                              Math.abs(Math.min(0, walletSummary.netPayableBalance))
                            )}
                          </strong>
                          ) via UPI to reactivate your products.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setReturnsSubTab('rto_dues');
                        selectSection('returns');
                      }}
                      className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold whitespace-nowrap"
                    >
                      Pay RTO Dues Now
                    </button>
                  </div>
                )}

                {activeSeller.status === 'rejected' && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-950 flex items-start gap-3">
                      <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                      <div className="space-y-1 flex-1">
                        <p className="font-extrabold text-sm text-rose-900">
                          Supplier Application Rejected — Fix &amp; Re-apply Below
                        </p>
                        <p className="font-bold text-rose-800 bg-white border border-rose-200 rounded-lg px-3 py-2">
                          Rejection Reason:{' '}
                          <span className="font-semibold text-slate-900">
                            {activeSeller.rejectedReason ||
                              'Incomplete verification details. Please update your details and re-submit.'}
                          </span>
                        </p>
                      </div>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (
                          !reShopName.trim() ||
                          !reOwnerName.trim() ||
                          !rePickupAddress.trim() ||
                          !rePickupCity.trim() ||
                          !rePickupState.trim() ||
                          !/^\d{6}$/.test(rePickupPincode.trim())
                        ) {
                          onToast(
                            'Please fill all required Shop & Pickup Address (6-digit Pincode) details',
                            'error'
                          );
                          return;
                        }
                        const rePayoutErr = validatePayoutDetails(
                          reUpiId,
                          reBankAccountNumber,
                          reBankIfscCode
                        );
                        if (rePayoutErr) {
                          onToast(rePayoutErr, 'error');
                          return;
                        }
                        if (reCategoryFocus === 'Other' && !reCustomCategoryNote.trim()) {
                          onToast(
                            'Please write what category/items you want to sell under Other',
                            'error'
                          );
                          return;
                        }
                        if (!reapplyNote.trim()) {
                          onToast(
                            'Please write what you corrected / reply note for Admin before re-applying',
                            'error'
                          );
                          return;
                        }
                        if (!reRulesAccepted) {
                          onToast('Please confirm ZIVOKAM Seller Rules before re-applying', 'error');
                          return;
                        }
                        onSellerReapply(activeSeller.id, {
                          shopName: reShopName.trim(),
                          ownerName: (reOwnerName.trim() || rePanName.trim()).trim(),
                          email: reEmail.trim(),
                          panNumber: rePanNumber.trim().toUpperCase(),
                          panName: (rePanName.trim() || reOwnerName.trim()).trim(),
                          pickupAddress:
                            rePickupRoomBuilding.trim() || rePickupStreetLocality.trim()
                              ? [
                                  rePickupRoomBuilding.trim(),
                                  rePickupStreetLocality.trim(),
                                  rePickupDistrict.trim() ? `Dist. ${rePickupDistrict.trim()}` : '',
                                ]
                                  .filter(Boolean)
                                  .join(', ')
                              : rePickupAddress.trim(),
                          pickupRoomBuilding: rePickupRoomBuilding.trim(),
                          pickupStreetLocality: rePickupStreetLocality.trim(),
                          pickupDistrict: rePickupDistrict.trim(),
                          pickupCity: rePickupCity.trim(),
                          pickupState: rePickupState.trim(),
                          pickupPincode: rePickupPincode.trim(),
                          upiId: reUpiId.trim(),
                          bankDetails: composeBankDetails(reBankAccountNumber, reBankIfscCode),
                          bankAccountNumber: reBankAccountNumber.replace(/\D/g, ''),
                          bankIfscCode: reBankIfscCode.trim().toUpperCase(),
                          gstOrPan: reGstOrPan.trim(),
                          panCardDocUrl: rePanCardDocUrl.trim(),
                          categoryFocus: reCategoryFocus.trim() || categories[0]?.name || 'General',
                          customCategoryNote:
                            reCategoryFocus === 'Other' ? reCustomCategoryNote.trim() : '',
                          reapplyNote: reapplyNote.trim(),
                          reapplyDocUrl: reapplyDocUrl.trim(),
                          rulesAccepted: true,
                        });
                      }}
                      className="bg-white p-5 rounded-xl border border-slate-200 space-y-3 text-xs"
                    >
                      <h4 className="font-extrabold text-sm text-slate-900">
                        Update Details &amp; Re-apply for Verification
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">Shop Name *</label>
                          <input
                            type="text"
                            value={reShopName}
                            onChange={(e) => setReShopName(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">PAN Number</label>
                          <input
                            type="text"
                            maxLength={10}
                            value={rePanNumber}
                            onChange={(e) =>
                              setRePanNumber(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                            }
                            placeholder="ABCDE1234F"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg uppercase font-mono outline-none focus:border-[#3C29B7]"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">
                            Name as per PAN *
                          </label>
                          <input
                            type="text"
                            value={rePanName || reOwnerName}
                            onChange={(e) => {
                              setRePanName(e.target.value);
                              setReOwnerName(e.target.value);
                            }}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">Email ID</label>
                          <input
                            type="email"
                            value={reEmail}
                            onChange={(e) => setReEmail(e.target.value)}
                            placeholder="shop@gmail.com"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">
                            Payout UPI ID (UPI or Bank required)
                          </label>
                          <input
                            type="text"
                            value={reUpiId}
                            onChange={(e) => setReUpiId(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">
                            Room / Floor / Building *
                          </label>
                          <input
                            type="text"
                            value={rePickupRoomBuilding || rePickupAddress}
                            onChange={(e) => {
                              setRePickupRoomBuilding(e.target.value);
                              setRePickupAddress(e.target.value);
                            }}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">
                            Street / Locality / Landmark
                          </label>
                          <input
                            type="text"
                            value={rePickupStreetLocality}
                            onChange={(e) => setRePickupStreetLocality(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">District</label>
                          <input
                            type="text"
                            value={rePickupDistrict}
                            onChange={(e) => setRePickupDistrict(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">City *</label>
                          <input
                            type="text"
                            value={rePickupCity}
                            onChange={(e) => setRePickupCity(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">State *</label>
                          <input
                            type="text"
                            value={rePickupState}
                            onChange={(e) => setRePickupState(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">6-Digit PIN *</label>
                          <input
                            type="text"
                            maxLength={6}
                            value={rePickupPincode}
                            onChange={(e) =>
                              setRePickupPincode(e.target.value.replace(/[^0-9]/g, ''))
                            }
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7] tabular-nums"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">
                            Bank Account Number
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={18}
                            value={reBankAccountNumber}
                            onChange={(e) =>
                              setReBankAccountNumber(e.target.value.replace(/\D/g, ''))
                            }
                            placeholder="e.g. 123456789012"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7] tabular-nums font-mono"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">
                            IFSC Code
                          </label>
                          <input
                            type="text"
                            maxLength={11}
                            value={reBankIfscCode}
                            onChange={(e) =>
                              setReBankIfscCode(
                                e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
                              )
                            }
                            placeholder="e.g. SBIN0001234"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7] uppercase font-mono"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">
                            GST / PAN Number
                          </label>
                          <input
                            type="text"
                            value={reGstOrPan}
                            onChange={(e) => setReGstOrPan(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg uppercase outline-none focus:border-[#3C29B7]"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">Main Category</label>
                          <select
                            value={reCategoryFocus}
                            onChange={(e) => setReCategoryFocus(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white outline-none focus:border-[#3C29B7]"
                          >
                            {categories.map((c) => (
                              <option key={c.id} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                            <option value="Other">Other</option>
                          </select>
                        </div>
                      </div>

                      {reCategoryFocus === 'Other' && (
                        <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 space-y-1">
                          <label className="font-bold text-amber-950 block">
                            What products / category do you want to sell? *
                          </label>
                          <input
                            type="text"
                            value={reCustomCategoryNote}
                            onChange={(e) => setReCustomCategoryNote(e.target.value)}
                            placeholder="Write your desired product category..."
                            className="w-full px-3 py-2 border border-amber-300 rounded-lg bg-white outline-none focus:border-[#3C29B7]"
                          />
                        </div>
                      )}

                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-slate-700">
                          PAN Card Photo (KYC Verification):
                        </span>
                        <div className="flex items-center gap-2">
                          <label className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold cursor-pointer inline-flex items-center gap-1.5">
                            <Upload className="w-3.5 h-3.5" />
                            <span>
                              {reUploadingPan
                                ? 'Uploading...'
                                : rePanCardDocUrl
                                ? 'Update PAN Photo'
                                : 'Upload PAN Photo'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={reUploadingPan}
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                setReUploadingPan(true);
                                try {
                                  let url = '';
                                  if (onUploadMedia) {
                                    const res = await onUploadMedia(file, 'seller-kyc', 900);
                                    url = res.url;
                                  } else {
                                    url = await compressProductPhotoToDataUrl(file, 900);
                                  }
                                  if (url) {
                                    setRePanCardDocUrl(url);
                                    onToast('PAN card photo updated!', 'success');
                                  }
                                } finally {
                                  setReUploadingPan(false);
                                  e.target.value = '';
                                }
                              }}
                              className="hidden"
                            />
                          </label>
                          {rePanCardDocUrl && (
                            <SafeImage
                              src={rePanCardDocUrl}
                              alt="PAN preview"
                              className="w-10 h-8 rounded border border-slate-300 object-cover"
                            />
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">
                            Correction Details / Reply Note to Admin *
                          </label>
                          <textarea
                            rows={2}
                            value={reapplyNote}
                            onChange={(e) => setReapplyNote(e.target.value)}
                            placeholder="e.g. Updated full shop address & valid UPI ID..."
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                            required
                          />
                        </div>

                        <div>
                          <label className="font-bold text-slate-700 block mb-1">
                            Upload Verification Photo / Proof (Optional)
                          </label>
                          <div className="flex items-center gap-3">
                            <label className="px-3.5 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold cursor-pointer inline-flex items-center gap-1.5">
                              <Upload className="w-3.5 h-3.5" />
                              <span>{reUploadingDoc ? 'Uploading...' : 'Upload Photo'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={reUploadingDoc}
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  setReUploadingDoc(true);
                                  try {
                                    let url = '';
                                    if (onUploadMedia) {
                                      const res = await onUploadMedia(file, 'seller-proofs', 900);
                                      url = res.url;
                                    } else {
                                      url = await compressProductPhotoToDataUrl(file, 900);
                                    }
                                    if (url) {
                                      setReapplyDocUrl(url);
                                      onToast('Verification photo attached!', 'success');
                                    }
                                  } finally {
                                    setReUploadingDoc(false);
                                    e.target.value = '';
                                  }
                                }}
                                className="hidden"
                              />
                            </label>
                            {reapplyDocUrl && (
                              <div className="flex items-center gap-2">
                                <SafeImage
                                  src={reapplyDocUrl}
                                  alt="Proof upload preview"
                                  className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                                />
                                <button
                                  type="button"
                                  onClick={() => setReapplyDocUrl('')}
                                  className="text-[11px] font-bold text-rose-600 hover:underline"
                                >
                                  Remove
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={reRulesAccepted}
                          onChange={(e) => setReRulesAccepted(e.target.checked)}
                          className="mt-0.5"
                        />
                        <span className="font-semibold text-slate-700">
                          I confirm all updated details are accurate and agree to ZIVOKAM Seller Rules.
                        </span>
                      </label>

                      <button
                        type="submit"
                        className="px-5 py-2.5 rounded-lg bg-[#3C29B7] hover:bg-[#31209B] text-white text-xs sm:text-sm font-bold transition"
                      >
                        Re-submit Application for Approval
                      </button>
                    </form>
                  </div>
                )}

                {/* =========================================================
                 * SECTION 1: HOME HUB (Matches Meesho Home Screenshot)
                 * ========================================================= */}
                {section === 'home' && (
                  <div className="space-y-5">
                    <div>
                      <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                        Welcome {activeSeller.shopName}
                      </h1>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Let&apos;s manage your business in 3 easy steps · Commission {commissionPct}% · Managed Courier Pickup
                      </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                      {/* Left 8 Columns: 3-Step Checklist + Primary Action Hero */}
                      <div className="lg:col-span-8 space-y-4">
                        {/* 3-Step Horizontal Checklist Bar */}
                        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 text-xs">
                            <button
                              type="button"
                              disabled={activeSeller.status !== 'approved'}
                              onClick={() => {
                                setShowProdForm(true);
                                selectSection('inventory');
                              }}
                              className="p-3.5 text-left flex items-center gap-2.5 hover:bg-slate-50 transition"
                            >
                              <span
                                className={`w-6 h-6 rounded-full flex items-center justify-center font-extrabold shrink-0 ${
                                  hasAnyProduct
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-[#3C29B7] text-white'
                                }`}
                              >
                                {hasAnyProduct ? <Check className="w-3.5 h-3.5" /> : '1'}
                              </span>
                              <span className="font-bold text-slate-800">
                                Add your products
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={activeSeller.status !== 'approved'}
                              onClick={() => selectSection('inventory')}
                              className="p-3.5 text-left flex items-center gap-2.5 hover:bg-slate-50 transition"
                            >
                              <span
                                className={`w-6 h-6 rounded-full flex items-center justify-center font-extrabold shrink-0 ${
                                  hasLiveProduct
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {hasLiveProduct ? <Check className="w-3.5 h-3.5" /> : '2'}
                              </span>
                              <span className="font-bold text-slate-800">
                                Products go live on store
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={activeSeller.status !== 'approved'}
                              onClick={() => selectSection('orders')}
                              className="p-3.5 text-left flex items-center gap-2.5 hover:bg-slate-50 transition"
                            >
                              <span
                                className={`w-6 h-6 rounded-full flex items-center justify-center font-extrabold shrink-0 ${
                                  hasAnyOrder
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : unacceptedOrders.length > 0
                                    ? 'bg-amber-400 text-slate-950'
                                    : 'bg-[#3C29B7]/10 text-[#3C29B7]'
                                }`}
                              >
                                3
                              </span>
                              <span className="font-bold text-slate-800">
                                Get &amp; accept orders
                              </span>
                            </button>
                          </div>

                          {/* Hero Call-To-Action Box */}
                          <div className="p-5 sm:p-6 border-t border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            {activeSeller.status === 'approved' ? (
                              unacceptedOrders.length > 0 ? (
                                <>
                                  <div className="space-y-1">
                                    <p className="text-xs font-extrabold text-amber-700 flex items-center gap-1.5">
                                      <BellRing className="w-4 h-4" />
                                      <span>New Orders Ready to Accept</span>
                                    </p>
                                    <h2 className="text-lg font-extrabold text-slate-900">
                                      You have {unacceptedOrders.length} new order
                                      {unacceptedOrders.length > 1 ? 's' : ''} waiting!
                                    </h2>
                                    <p className="text-xs text-slate-600">
                                      Accept your order first, download the Customer Invoice, and mark the parcel Packed for pickup.
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOrderSubTab('new');
                                      selectSection('orders');
                                    }}
                                    className="px-5 py-2.5 rounded-lg bg-[#3C29B7] hover:bg-[#31209B] text-white text-xs font-bold whitespace-nowrap shrink-0"
                                  >
                                    Process Your Order
                                  </button>
                                </>
                              ) : sellerProducts.length === 0 ? (
                                <>
                                  <div className="space-y-1">
                                    <h2 className="text-lg font-extrabold text-slate-900">
                                      List your first product
                                    </h2>
                                    <p className="text-xs text-slate-600">
                                      Add photos, selling price, and stock. Our live Margin Calculator shows exact UPI earnings before publishing.
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      resetProductForm();
                                      setShowProdForm(true);
                                      selectSection('inventory');
                                    }}
                                    className="px-5 py-2.5 rounded-lg bg-[#3C29B7] hover:bg-[#31209B] text-white text-xs font-bold whitespace-nowrap shrink-0"
                                  >
                                    + Add First Product
                                  </button>
                                </>
                              ) : (
                                <>
                                  <div className="space-y-1">
                                    <h2 className="text-lg font-extrabold text-slate-900">
                                      Your shop is live with {inventoryBuckets.active.length} active products
                                    </h2>
                                    <p className="text-xs text-slate-600">
                                      Share your shop link or add more inventory to increase daily orders.
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        resetProductForm();
                                        setShowProdForm(true);
                                        selectSection('inventory');
                                      }}
                                      className="px-4 py-2.5 rounded-lg bg-[#3C29B7] hover:bg-[#31209B] text-white text-xs font-bold whitespace-nowrap"
                                    >
                                      + Add Product
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => selectSection('orders')}
                                      className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold whitespace-nowrap"
                                    >
                                      View Orders
                                    </button>
                                  </div>
                                </>
                              )
                            ) : (
                              <div className="space-y-1">
                                <h2 className="text-base font-extrabold text-slate-900">
                                  Verification Status:{' '}
                                  <span className="uppercase">{activeSeller.status}</span>
                                </h2>
                                <p className="text-xs text-slate-600">
                                  Complete any pending instructions above or reach out to Support if you need quick assistance.
                                </p>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Clean 4-Metric Business Summary Row */}
                        {walletSummary && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                            <button
                              type="button"
                              onClick={() => selectSection('orders')}
                              className="bg-white p-4 rounded-xl border border-slate-200 text-left hover:border-slate-300 transition"
                            >
                              <span className="text-[11px] font-semibold text-slate-500 block">
                                New / Pending Orders
                              </span>
                              <strong className="text-xl font-extrabold text-slate-900 mt-1 block">
                                {orderBuckets.newOrders.length + orderBuckets.acceptedOrders.length}
                              </strong>
                              <span className="text-[11px] text-[#3C29B7] font-semibold mt-0.5 block">
                                Open Orders →
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => selectSection('payments')}
                              className="bg-white p-4 rounded-xl border border-slate-200 text-left hover:border-slate-300 transition"
                            >
                              <span className="text-[11px] font-semibold text-slate-500 block">
                                Upcoming Payouts
                              </span>
                              <strong className="text-xl font-extrabold text-slate-900 mt-1 block">
                                ₹{walletSummary.inTransitAmount + walletSummary.onHoldAmount}
                              </strong>
                              <span className="text-[11px] text-slate-500 mt-0.5 block">
                                Settles {marketplaceConfig.returnWindowDays}–
                                {marketplaceConfig.returnWindowDays + 1}d after delivery
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => selectSection('payments')}
                              className="bg-white p-4 rounded-xl border border-slate-200 text-left hover:border-slate-300 transition"
                            >
                              <span className="text-[11px] font-semibold text-slate-500 block">
                                Net Payable Balance
                              </span>
                              <strong
                                className={`text-xl font-extrabold mt-1 block ${
                                  walletSummary.netPayableBalance < 0
                                    ? 'text-rose-700'
                                    : 'text-emerald-700'
                                }`}
                              >
                                {walletSummary.netPayableBalance < 0
                                  ? `-₹${Math.abs(walletSummary.netPayableBalance)}`
                                  : `₹${walletSummary.netPayableBalance}`}
                              </strong>
                              <span className="text-[11px] text-slate-500 mt-0.5 block truncate">
                                UPI: {activeSeller.upiId}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => selectSection('returns')}
                              className="bg-white p-4 rounded-xl border border-slate-200 text-left hover:border-slate-300 transition"
                            >
                              <span className="text-[11px] font-semibold text-slate-500 block">
                                RTO Safety Count
                              </span>
                              <strong
                                className={`text-xl font-extrabold mt-1 block ${
                                  walletSummary.unpaidRtoCount >= marketplaceConfig.maxUnpaidRtos
                                    ? 'text-rose-700'
                                    : 'text-slate-900'
                                }`}
                              >
                                {walletSummary.unpaidRtoCount}/{marketplaceConfig.maxUnpaidRtos}
                              </strong>
                              <span className="text-[11px] text-slate-500 mt-0.5 block">
                                Paid Out: ₹{walletSummary.totalSettledAmount}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Right 4 Columns: Quick Guides & Grow Business Panel (No Clutter) */}
                      <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 space-y-2">
                        <h3 className="text-sm font-extrabold text-slate-900 px-1 pb-1">
                          Supplier Quick Guides
                        </h3>

                        <button
                          type="button"
                          onClick={() => selectSection('payments')}
                          className="w-full p-3 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-200 flex items-center justify-between gap-2 text-left transition"
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-900">
                              Commission &amp; Payout Breakdown
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {commissionPct}% commission · Est. ₹
                              {marketplaceConfig.defaultShippingDeduction} shipping
                            </p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        </button>

                        <button
                          type="button"
                          onClick={() => selectSection('returns')}
                          className="w-full p-3 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-200 flex items-center justify-between gap-2 text-left transition"
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-900">
                              Delivery, Payouts &amp; {marketplaceConfig.maxUnpaidRtos}-RTO Policy
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Settles {marketplaceConfig.returnWindowDays}–
                              {marketplaceConfig.returnWindowDays + 1}d after delivery · ₹
                              {marketplaceConfig.defaultRtoCharge} per RTO
                            </p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        </button>

                        {activeSeller.status === 'approved' && (
                          <button
                            type="button"
                            onClick={handleShareShopLink}
                            className="w-full p-3 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-200 flex items-center justify-between gap-2 text-left transition"
                          >
                            <div>
                              <p className="text-xs font-bold text-slate-900">
                                Share Direct Shop Link
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Send your catalog on WhatsApp to get more buyers
                              </p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => selectSection('help')}
                          className="w-full p-3 rounded-lg hover:bg-slate-50 border border-transparent hover:border-slate-200 flex items-center justify-between gap-2 text-left transition"
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-900">
                              Raise Order Ticket / Helpline
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Support: {settings.phone}
                            </p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* =========================================================
                 * SECTION 2: ORDERS (Meesho Orders Layout: Sub-tabs + Search + CSV Download)
                 * ========================================================= */}
                {section === 'orders' && walletSummary && (
                  <div className="space-y-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h1 className="text-xl font-extrabold text-slate-900">Orders</h1>
                        <p className="text-slate-500">
                          Accept new orders first, print Customer Invoice, and mark Packed &amp; Ready for courier pickup.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={handleDownloadOrdersCsv}
                        className="px-4 py-2 rounded-lg bg-[#3C29B7] hover:bg-[#31209B] text-white font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <FileSpreadsheet className="w-4 h-4" />
                        <span>Download Orders CSV</span>
                      </button>
                    </div>

                    {/* Main Orders Card with Clean Underline Sub-Tabs & Search */}
                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                      <div className="px-4 pt-2 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar">
                          {(
                            [
                              {
                                key: 'new' as const,
                                label: `New / Accept (${orderBuckets.newOrders.length})`,
                              },
                              {
                                key: 'accepted' as const,
                                label: `Accepted (${orderBuckets.acceptedOrders.length})`,
                              },
                              {
                                key: 'ready' as const,
                                label: `Ready to Ship (${orderBuckets.readyToShipOrders.length})`,
                              },
                              {
                                key: 'shipped' as const,
                                label: `Shipped & Delivered (${orderBuckets.shippedDeliveredOrders.length})`,
                              },
                              {
                                key: 'cancelled' as const,
                                label: `Cancelled (${orderBuckets.cancelledOrders.length})`,
                              },
                            ] as const
                          ).map((stTab) => {
                            const active = orderSubTab === stTab.key;
                            return (
                              <button
                                key={stTab.key}
                                type="button"
                                onClick={() => setOrderSubTab(stTab.key)}
                                className={`px-3 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap tabular-nums ${
                                  active
                                    ? 'border-[#3C29B7] text-[#3C29B7]'
                                    : 'border-transparent text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {stTab.label}
                              </button>
                            );
                          })}
                        </div>

                        <div className="relative w-full sm:w-64 pb-2 sm:pb-1">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                          <input
                            type="text"
                            value={orderSearch}
                            onChange={(e) => setOrderSearch(e.target.value)}
                            placeholder="Search Order ID or Customer..."
                            className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs outline-none focus:border-[#3C29B7]"
                          />
                        </div>
                      </div>

                      <div className="p-4">
                        {(() => {
                          const baseList =
                            orderSubTab === 'new'
                              ? orderBuckets.newOrders
                              : orderSubTab === 'accepted'
                              ? orderBuckets.acceptedOrders
                              : orderSubTab === 'ready'
                              ? orderBuckets.readyToShipOrders
                              : orderSubTab === 'shipped'
                              ? orderBuckets.shippedDeliveredOrders
                              : orderBuckets.cancelledOrders;

                          const q = orderSearch.trim().toLowerCase();
                          const filtered = !q
                            ? baseList
                            : baseList.filter(
                                (r) =>
                                  r.order.id.toLowerCase().includes(q) ||
                                  r.order.customer_name.toLowerCase().includes(q) ||
                                  r.items.some((it) => it.title.toLowerCase().includes(q))
                              );

                          if (filtered.length === 0) {
                            return (
                              <div className="py-12 text-center space-y-2">
                                <Package className="w-10 h-10 mx-auto text-slate-300" />
                                <p className="font-bold text-slate-700 text-sm">
                                  No orders in this section yet
                                </p>
                                <p className="text-slate-500">
                                  {q
                                    ? 'Try clearing your search filter to see all orders.'
                                    : 'Keep checking here — new customer orders appear here automatically.'}
                                </p>
                              </div>
                            );
                          }

                          return (
                            <div className="space-y-3">
                              {filtered.map((row) => {
                                const fKey = getFulfillmentKey(row.order.id, activeSeller.id);
                                const ful = fulfillments[fKey];
                                const courier = ful?.courierName || row.order.courier_name || '';
                                const awb = ful?.trackingId || row.order.tracking_id || '';
                                const trackUrl = ful?.trackingUrl || row.order.tracking_url || '';
                                const isPacked = Boolean(ful?.packedReady);
                                const isCancelled = row.order.status === 'Cancelled';

                                return (
                                  <div
                                    key={row.order.id}
                                    className={`p-4 rounded-xl border space-y-3 ${
                                      isCancelled
                                        ? 'border-rose-300 bg-rose-50/20'
                                        : 'border-slate-200 bg-white'
                                    }`}
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-mono font-extrabold text-sm text-slate-900">
                                          {row.order.id}
                                        </span>
                                        <span className="text-slate-300">·</span>
                                        <span className="text-slate-500">
                                          {formatDateTimeIN(row.order.created_at)}
                                        </span>
                                        <span className="text-slate-300">·</span>
                                        <span className="font-semibold text-slate-700">
                                          {row.order.payment_mode}
                                        </span>
                                      </div>

                                      <span
                                        className={`font-extrabold tabular-nums ${
                                          isCancelled
                                            ? 'text-rose-700'
                                            : row.stage === 'settled' || row.stage === 'available'
                                            ? 'text-emerald-700'
                                            : row.stage === 'on_hold'
                                            ? 'text-amber-700'
                                            : 'text-slate-800'
                                        }`}
                                      >
                                        {isCancelled
                                          ? 'Order Cancelled'
                                          : row.stage === 'settled'
                                          ? `Paid Out ₹${ful?.settledAmount ?? row.netPayout}`
                                          : row.stage === 'available'
                                          ? `Eligible Payout ₹${row.netPayout}`
                                          : row.stage === 'on_hold'
                                          ? `Delivered · Settles ${formatDateTimeIN(row.holdReleaseAt)} (5–6d)`
                                          : row.stage === 'cancelled'
                                          ? 'Order Cancelled / Returned'
                                          : `Status: ${row.order.status} · Est. Net ₹${row.netPayout}`}
                                      </span>
                                    </div>

                                    {isCancelled && (
                                      <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-900 space-y-0.5">
                                        <p className="font-extrabold flex items-center gap-1.5">
                                          <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                                          <span>
                                            Order Cancelled ({row.order.cancelled_by || 'Admin / Customer'}
                                            {row.order.cancelled_at
                                              ? ` · ${formatDateTimeIN(row.order.cancelled_at)}`
                                              : ''}
                                            )
                                          </span>
                                        </p>
                                        <p className="text-[11px] font-semibold text-rose-800">
                                          Reason: {row.order.cancel_reason || 'No reason provided'}
                                        </p>
                                      </div>
                                    )}

                                    <div className="space-y-1.5">
                                      {row.items.map((it, i) => (
                                        <div
                                          key={`${it.id}-${i}`}
                                          className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center gap-2.5"
                                        >
                                          <SafeImage
                                            src={it.image}
                                            alt={it.title}
                                            className="w-10 h-10 rounded-lg object-contain bg-white border border-slate-200 shrink-0"
                                          />
                                          <div className="min-w-0 flex-1">
                                            <p className="font-bold text-slate-900 truncate">
                                              {it.title}
                                            </p>
                                            <p className="text-[11px] text-slate-600 tabular-nums">
                                              Qty: <strong>{it.qty}</strong> · Price ₹{it.price}
                                              {it.selectedColor ? ` · ${it.selectedColor}` : ''}
                                              {it.selectedSize ? ` · ${it.selectedSize}` : ''}
                                            </p>
                                          </div>
                                        </div>
                                      ))}
                                    </div>

                                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                                      <div className="space-y-0.5">
                                        <p className="font-bold text-slate-800">
                                          Deliver To: {row.order.customer_name}
                                        </p>
                                        <p className="text-[11px] text-slate-600">
                                          {row.order.delivery_address}
                                        </p>
                                        {isCancelled ? (
                                          <p className="text-[11px] font-bold text-rose-700 pt-0.5">
                                            Order cancelled — do not pack or hand over this parcel.
                                          </p>
                                        ) : awb ? (
                                          <p className="text-[11px] font-bold text-emerald-700 flex flex-wrap items-center gap-1.5 pt-0.5">
                                            <Truck className="w-3.5 h-3.5" />
                                            <span>
                                              Courier: {courier || 'Assigned'} · AWB:{' '}
                                              <span className="font-mono">{awb}</span>
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                navigator.clipboard?.writeText(awb);
                                                onToast('AWB copied', 'info');
                                              }}
                                              className="underline text-slate-700 inline-flex items-center gap-0.5"
                                            >
                                              <Copy className="w-3 h-3" /> Copy
                                            </button>
                                            {trackUrl && (
                                              <a
                                                href={trackUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="underline text-[#3C29B7] inline-flex items-center gap-0.5"
                                              >
                                                <ExternalLink className="w-3 h-3" /> Track
                                              </a>
                                            )}
                                          </p>
                                        ) : (
                                          <p className="text-[11px] text-slate-500">
                                            {isPacked
                                              ? 'Marked Packed — ZIVOKAM Admin will assign pickup courier soon.'
                                              : ful?.sellerAccepted
                                              ? 'Order accepted — pack parcel and click Mark Packed & Ready.'
                                              : 'Click Accept Order to confirm item stock.'}
                                          </p>
                                        )}
                                      </div>

                                      <div className="flex flex-wrap items-center gap-2">
                                        {row.order.status !== 'Cancelled' &&
                                          row.order.status !== 'Delivered' &&
                                          !ful?.rtoMarked && (
                                            !ful?.sellerAccepted && !isPacked ? (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  onAcceptSellerOrder(row.order.id, activeSeller)
                                                }
                                                className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-950 font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap"
                                              >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                <span>Accept Order</span>
                                              </button>
                                            ) : (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  onTogglePackedReady(
                                                    row.order.id,
                                                    activeSeller,
                                                    !isPacked
                                                  )
                                                }
                                                className={`px-3.5 py-2 rounded-lg font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition ${
                                                  isPacked
                                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                                    : 'bg-[#3C29B7] hover:bg-[#31209B] text-white'
                                                }`}
                                              >
                                                <PackageCheck className="w-3.5 h-3.5" />
                                                <span>
                                                  {isPacked ? 'Packed & Ready ✓' : 'Mark Packed & Ready'}
                                                </span>
                                              </button>
                                            )
                                          )}

                                        <button
                                          type="button"
                                          onClick={() => setSlipOrder(row.order)}
                                          className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                                        >
                                          <Download className="w-3.5 h-3.5" />
                                          <span>Customer Invoice</span>
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            setTicketOrderId(row.order.id);
                                            selectSection('help');
                                          }}
                                          className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                                        >
                                          <LifeBuoy className="w-3.5 h-3.5 text-[#3C29B7]" />
                                          <span>Order Help</span>
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                )}

                {/* =========================================================
                 * SECTION 3: RETURNS / RTO (Clean Return Tracking + 2-RTO Dues Payment — NO CLAIMS)
                 * ========================================================= */}
                {section === 'returns' && walletSummary && (
                  <div className="space-y-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h1 className="text-xl font-extrabold text-slate-900">
                          Return / RTO Orders
                        </h1>
                        <p className="text-slate-500">
                          Track customer returns, RTO parcels, and your {marketplaceConfig.maxUnpaidRtos}-RTO safety balance.
                        </p>
                      </div>
                    </div>

                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                      <div className="px-4 pt-2 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setReturnsSubTab('orders')}
                            className={`px-3 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap tabular-nums ${
                              returnsSubTab === 'orders'
                                ? 'border-[#3C29B7] text-[#3C29B7]'
                                : 'border-transparent text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Return &amp; RTO Tracking ({orderBuckets.returnRtoOrders.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setReturnsSubTab('rto_dues')}
                            className={`px-3 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap tabular-nums ${
                              returnsSubTab === 'rto_dues'
                                ? 'border-[#3C29B7] text-[#3C29B7]'
                                : 'border-transparent text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {marketplaceConfig.maxUnpaidRtos}-RTO Safety &amp; Pay Dues (
                            {walletSummary.unpaidRtoCount}/{marketplaceConfig.maxUnpaidRtos})
                          </button>
                        </div>

                        {returnsSubTab === 'orders' && (
                          <div className="relative w-full sm:w-64 pb-2 sm:pb-1">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                            <input
                              type="text"
                              value={returnSearch}
                              onChange={(e) => setReturnSearch(e.target.value)}
                              placeholder="Search Order ID..."
                              className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs outline-none focus:border-[#3C29B7]"
                            />
                          </div>
                        )}
                      </div>

                      <div className="p-4">
                        {returnsSubTab === 'orders' ? (
                          (() => {
                            const q = returnSearch.trim().toLowerCase();
                            const rows = !q
                              ? orderBuckets.returnRtoOrders
                              : orderBuckets.returnRtoOrders.filter(
                                  (r) =>
                                    r.order.id.toLowerCase().includes(q) ||
                                    r.order.customer_name.toLowerCase().includes(q)
                                );
                            if (rows.length === 0) {
                              return (
                                <div className="py-12 text-center space-y-2">
                                  <RotateCcw className="w-10 h-10 mx-auto text-slate-300" />
                                  <p className="font-bold text-slate-700 text-sm">
                                    No return or RTO orders yet
                                  </p>
                                  <p className="text-slate-500">
                                    Clean delivery record! Any courier RTO or customer return request will show here.
                                  </p>
                                </div>
                              );
                            }

                            return (
                              <div className="space-y-3">
                                {rows.map((r) => {
                                  const fKey = getFulfillmentKey(r.order.id, activeSeller.id);
                                  const ful = fulfillments[fKey];
                                  return (
                                    <div
                                      key={r.order.id}
                                      className="p-4 rounded-xl border border-rose-200 bg-rose-50/40 flex flex-wrap items-center justify-between gap-3 tabular-nums"
                                    >
                                      <div className="space-y-1">
                                        <p className="font-mono font-extrabold text-sm text-slate-900">
                                          {r.order.id} ·{' '}
                                          <span className="font-sans text-xs font-semibold text-slate-600">
                                            {formatDateTimeIN(r.order.created_at)}
                                          </span>
                                        </p>
                                        <p className="text-slate-700 font-semibold">
                                          {r.items.map((it) => `${it.title} x${it.qty}`).join(', ')}
                                        </p>
                                        <p className="text-[11px] text-slate-600">
                                          Customer: {r.order.customer_name} · Status:{' '}
                                          {r.stage === 'rto'
                                            ? ful?.rtoCleared
                                              ? 'RTO Cleared'
                                              : 'RTO Unpaid'
                                            : r.order.status}
                                        </p>
                                      </div>

                                      <div className="flex items-center gap-2">
                                        {r.stage === 'rto' && (
                                          <span
                                            className={`font-extrabold text-sm ${
                                              ful?.rtoCleared ? 'text-emerald-700' : 'text-rose-700'
                                            }`}
                                          >
                                            {ful?.rtoCleared
                                              ? 'Settled'
                                              : `-₹${ful?.rtoCharge || marketplaceConfig.defaultRtoCharge} RTO`}
                                          </span>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setTicketOrderId(r.order.id);
                                            selectSection('help');
                                          }}
                                          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-800"
                                        >
                                          Raise Help Ticket
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })()
                        ) : (
                          /* 2-RTO Safety & Pay Dues Panel */
                          <div className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
                              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                                <span className="text-[11px] text-slate-500 block">
                                  Unpaid RTO Count
                                </span>
                                <strong
                                  className={`text-lg font-extrabold ${
                                    walletSummary.unpaidRtoCount >= marketplaceConfig.maxUnpaidRtos
                                      ? 'text-rose-700'
                                      : 'text-slate-900'
                                  }`}
                                >
                                  {walletSummary.unpaidRtoCount} / {marketplaceConfig.maxUnpaidRtos}
                                </strong>
                              </div>
                              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                                <span className="text-[11px] text-slate-500 block">
                                  Pending RTO Charges
                                </span>
                                <strong className="text-lg font-extrabold text-rose-700">
                                  ₹{walletSummary.rtoDueAmount}
                                </strong>
                              </div>
                              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                                <span className="text-[11px] text-slate-500 block">
                                  Auto-Adjusted from Payouts
                                </span>
                                <strong className="text-lg font-extrabold text-emerald-700">
                                  ₹{walletSummary.autoRecoverableRto}
                                </strong>
                              </div>
                            </div>

                            {activeSeller.rtoUnblockRequested ? (
                              <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 font-bold">
                                Payment UTR Submitted ({activeSeller.rtoUnblockUtr}) — Waiting for ZIVOKAM Admin verification to clear your RTO dues.
                              </div>
                            ) : walletSummary.rtoDueAmount > 0 ||
                              activeSeller.status === 'blocked_rto' ? (
                              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center bg-slate-50 p-4 rounded-xl border border-slate-200">
                                <div className="md:col-span-5">
                                  <UpiQrCode
                                    upiId={settings.upiId}
                                    upiName={settings.upiName}
                                    amount={Math.max(
                                      walletSummary.rtoDueAmount,
                                      Math.abs(Math.min(0, walletSummary.netPayableBalance)),
                                      marketplaceConfig.defaultRtoCharge
                                    )}
                                    onCopySuccess={(m) => onToast(m, 'success')}
                                  />
                                </div>
                                <div className="md:col-span-7 space-y-3">
                                  <h4 className="font-extrabold text-sm text-slate-900">
                                    Pay RTO Dues &amp; Submit UTR to Unblock / Clear Wallet
                                  </h4>
                                  <p className="text-[11px] text-slate-600">
                                    Scan QR or pay via UPI ID above, then enter your 12-digit UTR / Transaction ID below. Admin will verify and restore full selling access.
                                  </p>
                                  <input
                                    type="text"
                                    value={rtoUtrInput}
                                    onChange={(e) => setRtoUtrInput(e.target.value)}
                                    placeholder="Enter 12-digit UPI UTR / Transaction ID *"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono outline-none focus:border-[#3C29B7]"
                                  />
                                  <input
                                    type="text"
                                    value={rtoNoteInput}
                                    onChange={(e) => setRtoNoteInput(e.target.value)}
                                    placeholder="Optional note (e.g. Paid via PhonePe)"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white outline-none focus:border-[#3C29B7]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (rtoUtrInput.trim().length < 6) {
                                        onToast(
                                          'Please enter valid UPI UTR / Reference number',
                                          'error'
                                        );
                                        return;
                                      }
                                      onSubmitRtoPaymentUtr(
                                        activeSeller.id,
                                        rtoUtrInput.trim(),
                                        rtoNoteInput.trim()
                                      );
                                      setRtoUtrInput('');
                                      setRtoNoteInput('');
                                    }}
                                    className="px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs"
                                  >
                                    Submit Payment UTR &amp; Request Unblock
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="p-6 rounded-xl bg-emerald-50 border border-emerald-200 text-center text-emerald-900 font-bold">
                                Zero unpaid RTO dues! Your account is 100% healthy.
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* =========================================================
                 * SECTION 4: INVENTORY (Meesho Inventory Sub-tabs + Live Margin Calculator)
                 * ========================================================= */}
                {section === 'inventory' && (
                  <div className="space-y-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h1 className="text-xl font-extrabold text-slate-900">Inventory</h1>
                        <p className="text-slate-500">
                          Manage product stock, prices, and see exact Net Payout per unit before listing.
                        </p>
                      </div>
                      {activeSeller.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => {
                            if (showProdForm) {
                              resetProductForm();
                              setShowProdForm(false);
                            } else {
                              resetProductForm();
                              setShowProdForm(true);
                            }
                          }}
                          className="px-4 py-2 rounded-lg bg-[#3C29B7] hover:bg-[#31209B] text-white font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Plus className="w-4 h-4" />
                          <span>{showProdForm ? 'Close Product Form' : '+ Add New Product'}</span>
                        </button>
                      )}
                    </div>

                    {/* Add / Edit Single Product Form with Live Net Payout Calculator */}
                    {showProdForm && activeSeller.status === 'approved' && (
                      <form
                        onSubmit={handleSubmitProduct}
                        className="bg-white p-5 rounded-xl border border-slate-200 space-y-4"
                      >
                        <h3 className="font-extrabold text-sm text-slate-900">
                          {editingProdId ? 'Edit Product Details' : 'Add Single Product to Store'}
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div className="md:col-span-2">
                            <label className="font-bold text-slate-700 block mb-1">
                              Product Title *
                            </label>
                            <input
                              type="text"
                              value={prodTitle}
                              onChange={(e) => setProdTitle(e.target.value)}
                              placeholder="e.g. Heavy Cotton Oversized Graphic T-Shirt"
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                            />
                          </div>
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">
                              Parcel Weight (Grams) *
                            </label>
                            <input
                              type="number"
                              min={50}
                              value={prodWeight}
                              onChange={(e) => setProdWeight(e.target.value)}
                              placeholder="e.g. 350"
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7] tabular-nums"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Category *</label>
                            <select
                              value={prodMainCat}
                              onChange={(e) => {
                                const nextCat = e.target.value;
                                setProdMainCat(nextCat);
                                const obj = categories.find((c) => c.name === nextCat);
                                setProdSubCat(obj?.subcategories?.[0] || '');
                              }}
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                            >
                              {categories.map((c) => (
                                <option key={c.id} value={c.name}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">Subcategory</label>
                            {selectedMainCatObj && selectedMainCatObj.subcategories.length > 0 ? (
                              <select
                                value={prodSubCat}
                                onChange={(e) => setProdSubCat(e.target.value)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                              >
                                {selectedMainCatObj.subcategories.map((sub) => (
                                  <option key={sub} value={sub}>
                                    {sub}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type="text"
                                value={prodSubCat}
                                onChange={(e) => setProdSubCat(e.target.value)}
                                placeholder="Subcategory"
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                              />
                            )}
                          </div>
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">MRP (₹)</label>
                            <input
                              type="number"
                              min={1}
                              value={prodMrp}
                              onChange={(e) => setProdMrp(e.target.value)}
                              placeholder="e.g. 699"
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">
                              Selling Price to Customer (₹) *
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={prodPrice}
                              onChange={(e) => setProdPrice(e.target.value)}
                              placeholder="e.g. 349"
                              className="w-full px-3 py-2 border-2 border-[#3C29B7] rounded-lg font-extrabold tabular-nums"
                            />
                          </div>
                        </div>

                        {/* LIVE NET PAYOUT CALCULATOR */}
                        <div
                          className={`p-3.5 rounded-xl border tabular-nums ${
                            Number(prodPrice) > 0 && payoutPreview.netPayout <= 0
                              ? 'bg-rose-50 border-rose-300'
                              : 'bg-emerald-50/70 border-emerald-200'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-extrabold text-slate-800 inline-flex items-center gap-1.5">
                              <IndianRupee className="w-3.5 h-3.5 text-[#3C29B7]" />
                              <span>Live Net Payout Calculator (Per Unit Delivered)</span>
                            </span>
                            <span className="text-[11px] font-bold text-slate-600">
                              Commission: {commissionPct}% (min ₹{marketplaceConfig.minCommissionRs}) · Est. Shipping: ₹{marketplaceConfig.defaultShippingDeduction}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2.5 text-xs">
                            <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                              <span className="text-slate-500 block">Selling Price</span>
                              <strong className="text-slate-900">₹{payoutPreview.sellingPrice}</strong>
                            </div>
                            <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                              <span className="text-slate-500 block">ZIVOKAM Commission</span>
                              <strong className="text-rose-700">
                                -₹{payoutPreview.commissionAmount}
                              </strong>
                            </div>
                            <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                              <span className="text-slate-500 block">Shipping Deduction</span>
                              <strong className="text-rose-700">
                                -₹{payoutPreview.shippingDeduction}
                              </strong>
                            </div>
                            <div className="bg-white p-2.5 rounded-lg border-2 border-emerald-400">
                              <span className="text-slate-600 font-bold block">You Earn in Bank</span>
                              <strong
                                className={`text-sm ${
                                  payoutPreview.netPayout > 0 ? 'text-emerald-700' : 'text-rose-700'
                                }`}
                              >
                                ₹{payoutPreview.netPayout}
                              </strong>
                            </div>
                          </div>
                          {Number(prodPrice) > 0 && payoutPreview.netPayout <= 0 && (
                            <p className="text-[11px] font-bold text-rose-700 mt-2">
                              Minimum selling price must be above ₹{payoutPreview.totalDeductions} so you earn a profit after shipping + commission.
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">
                              Stock Quantity *
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={prodStock}
                              onChange={(e) => setProdStock(e.target.value)}
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="font-bold text-slate-700 block mb-1">
                              Available Sizes (comma separated)
                            </label>
                            <input
                              type="text"
                              value={prodSizes}
                              onChange={(e) => setProdSizes(e.target.value)}
                              placeholder="S, M, L, XL or Pack of 6"
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                            />
                          </div>
                        </div>

                        {/* Product Photos Gallery */}
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-slate-800">
                              Product Photos Gallery ({prodImages.length} photo(s) added) *
                            </span>
                            <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5">
                              <Upload className="w-3.5 h-3.5" />
                              <span>{uploadingPhoto ? 'Uploading...' : 'Choose files'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                disabled={uploadingPhoto}
                                onChange={handlePhotoUpload}
                                className="sr-only"
                              />
                            </label>
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={prodUrlInput}
                              onChange={(e) => setProdUrlInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddImageUrl();
                                }
                              }}
                              placeholder="Paste image URL (https://...)"
                              className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                            />
                            <button
                              type="button"
                              onClick={handleAddImageUrl}
                              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                            >
                              + Add URL
                            </button>
                          </div>
                          {prodImages.length === 0 ? (
                            <p className="text-[11px] text-slate-400 italic">
                              No photos added yet. Add URLs or upload photos above.
                            </p>
                          ) : (
                            <div className="space-y-1.5">
                              {prodImages.length > 1 && (
                                <p className="text-[10px] font-semibold text-slate-500">
                                  Jo photo sabse pehle dikhani hai (Front), us par <strong>Set 1st</strong> dabayein.
                                </p>
                              )}
                              <div className="flex flex-wrap gap-2">
                                {prodImages.map((src, idx) => {
                                  const isFirst = idx === 0;
                                  return (
                                    <div
                                      key={`${src.slice(0, 32)}-${idx}`}
                                      className={`w-24 rounded-lg border bg-white p-1 space-y-1 ${
                                        isFirst
                                          ? 'border-emerald-500 ring-1 ring-emerald-500/30'
                                          : 'border-slate-300'
                                      }`}
                                    >
                                      <div className="relative w-full h-20 rounded-md overflow-hidden bg-slate-50">
                                        <SafeImage
                                          src={src}
                                          alt={`Photo ${idx + 1}`}
                                          className="w-full h-full object-contain p-0.5"
                                        />
                                        <span
                                          className={`absolute top-0.5 left-0.5 px-1.5 py-0.5 rounded text-[9px] font-extrabold leading-none ${
                                            isFirst
                                              ? 'bg-emerald-600 text-white'
                                              : 'bg-slate-900/75 text-white'
                                          }`}
                                        >
                                          {isFirst ? '1st' : `#${idx + 1}`}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setProdImages((prev) => prev.filter((_, i) => i !== idx))
                                          }
                                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold leading-none flex items-center justify-center"
                                        >
                                          ×
                                        </button>
                                      </div>
                                      <div className="flex items-center justify-between gap-1">
                                        <button
                                          type="button"
                                          disabled={idx === 0}
                                          onClick={() => moveSellerGalleryImage(idx, -1)}
                                          className="px-1 py-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30 text-slate-700"
                                        >
                                          <ArrowLeft className="w-3 h-3" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isFirst}
                                          onClick={() => makeFirstSellerGalleryImage(idx)}
                                          className={`flex-1 py-0.5 rounded text-[9px] font-extrabold inline-flex items-center justify-center gap-0.5 transition ${
                                            isFirst
                                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                              : 'bg-slate-900 hover:bg-[#3C29B7] text-white'
                                          }`}
                                        >
                                          {isFirst ? (
                                            <>
                                              <Check className="w-2.5 h-2.5" />
                                              <span>1st</span>
                                            </>
                                          ) : (
                                            <span>Set 1st</span>
                                          )}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={idx === prodImages.length - 1}
                                          onClick={() => moveSellerGalleryImage(idx, 1)}
                                          className="px-1 py-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30 text-slate-700"
                                        >
                                          <ArrowRight className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Multi-Color Variants (1-Photo Auto-Color + Separate Mockups) */}
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                                <Palette className="w-3.5 h-3.5 text-[#3C29B7]" />
                                <span>Product Color Variants (1-Photo Auto-Color + Separate Mockups)</span>
                              </span>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                Sirf 1 product photo upload karke jitne chaho color add karein —{' '}
                                <strong>Auto-Color ON</strong> hone par customer color select karte hi kapde ka color automatic badal jayega! (Ya alag photo bhi upload kar sakte hain.)
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setProdAutoTintNewColors((v) => !v)}
                                className={`px-3 py-1.5 rounded-xl border text-[11px] font-extrabold transition ${
                                  prodAutoTintNewColors
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-white text-slate-700 border-slate-300'
                                }`}
                              >
                                {prodAutoTintNewColors ? '✓ Auto-Color ON' : 'Auto-Color OFF'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAddSellerColorVariant()}
                                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add Custom RGB Color</span>
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold text-slate-500 mr-1">
                              Quick Add Color:
                            </span>
                            {APPAREL_COLOR_PRESETS.map((preset) => {
                              const alreadyAdded = prodColorVariants.some(
                                (v) => v.name.trim().toLowerCase() === preset.name.toLowerCase()
                              );
                              return (
                                <button
                                  key={preset.name}
                                  type="button"
                                  onClick={() => handleAddSellerColorVariant(preset)}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition ${
                                    alreadyAdded
                                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                      : 'bg-white border-slate-200 hover:border-[#3C29B7] text-slate-700'
                                  }`}
                                >
                                  <span
                                    className="w-3 h-3 rounded-full border border-slate-300 shrink-0"
                                    style={{ backgroundColor: preset.hex }}
                                  />
                                  <span>{preset.name}</span>
                                </button>
                              );
                            })}
                          </div>

                          {prodColorVariants.length === 0 ? (
                            <p className="text-[11px] text-slate-400 italic">
                              Abhi koi alag color variant add nahi hai. Upar kisi color par click karein ya &quot;+ Add Custom RGB Color&quot; dabayein.
                            </p>
                          ) : (
                            <div className="space-y-3">
                              {prodColorVariants.map((variant, vIdx) => {
                                const previewBaseImg =
                                  prodImages[0] ||
                                  prodColorVariants.find((v) => v.images.length > 0)?.images?.[0] ||
                                  '';
                                const isAutoTintActive = Boolean(
                                  variant.autoTint && variant.images.length === 0
                                );
                                return (
                                  <div
                                    key={variant.id}
                                    className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2.5"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
                                        <RgbColorPickerButton
                                          value={variant.hex}
                                          colorName={variant.name}
                                          showNameInput
                                          onChange={({ hex, name }) =>
                                            setProdColorVariants((prev) =>
                                              prev.map((v) =>
                                                v.id === variant.id
                                                  ? {
                                                      ...v,
                                                      hex,
                                                      ...(name !== undefined && name
                                                        ? { name }
                                                        : {}),
                                                    }
                                                  : v
                                              )
                                            )
                                          }
                                          title="RGB number / Hex se color set karein"
                                          className="w-8 h-8 rounded-lg border-2 border-slate-300 shadow-inner cursor-pointer shrink-0"
                                        />
                                        <input
                                          type="text"
                                          value={variant.name}
                                          onChange={(e) =>
                                            setProdColorVariants((prev) =>
                                              prev.map((v) =>
                                                v.id === variant.id
                                                  ? { ...v, name: e.target.value }
                                                  : v
                                              )
                                            )
                                          }
                                          placeholder={`Color Name #${vIdx + 1} (e.g. Maroon, Acid Black)`}
                                          className="flex-1 min-w-[140px] px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setProdColorVariants((prev) =>
                                              prev.map((v) =>
                                                v.id === variant.id
                                                  ? { ...v, autoTint: !v.autoTint }
                                                  : v
                                              )
                                            )
                                          }
                                          className={`px-2.5 py-1 rounded-lg border text-[10px] font-extrabold transition shrink-0 ${
                                            isAutoTintActive
                                              ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-400'
                                          }`}
                                        >
                                          {isAutoTintActive ? '✓ Auto-Color ON' : 'Auto-Color Use'}
                                        </button>
                                        <span
                                          className={`text-[11px] font-bold tabular-nums ${
                                            variant.images.length === 0 && !isAutoTintActive
                                              ? 'text-amber-700'
                                              : 'text-emerald-700'
                                          }`}
                                        >
                                          {isAutoTintActive
                                            ? 'Live Tint'
                                            : `${variant.images.length} photo(s)`}
                                        </span>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          setProdColorVariants((prev) =>
                                            prev.filter((v) => v.id !== variant.id)
                                          )
                                        }
                                        className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold inline-flex items-center gap-1"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                        <span>Remove</span>
                                      </button>
                                    </div>

                                    {isAutoTintActive && previewBaseImg && (
                                      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                                        <div className="w-16 h-16 rounded-lg bg-white border border-slate-200 overflow-hidden shrink-0">
                                          <TintedProductImage
                                            src={previewBaseImg}
                                            tintHex={variant.hex}
                                            alt={`${variant.name || 'Color'} preview`}
                                            className="w-full h-full object-contain p-0.5"
                                          />
                                        </div>
                                        <div className="space-y-0.5">
                                          <p className="text-[11px] font-extrabold text-emerald-900">
                                            Live Auto-Color Preview ({variant.hex.toUpperCase()})
                                          </p>
                                          <p className="text-[10px] text-emerald-800 leading-snug">
                                            Customer jab{' '}
                                            <strong>{variant.name || 'is color'}</strong> dot
                                            dabayega, kapde par yehi RGB color automatic set ho
                                            jayega. Alag photo chahiye to niche upload karein.
                                          </p>
                                        </div>
                                      </div>
                                    )}

                                    {isAutoTintActive && !previewBaseImg && (
                                      <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900 flex items-center gap-2">
                                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                        <span>
                                          Auto-Color preview ke liye upar{' '}
                                          <strong>Product Photos Gallery</strong> me kam se kam 1
                                          photo upload karein.
                                        </span>
                                      </div>
                                    )}

                                    {!isAutoTintActive && variant.images.length === 0 && (
                                      <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900 flex items-center gap-2">
                                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                        <span>
                                          Is color ({variant.name || `#${vIdx + 1}`}) ke liye upar{' '}
                                          <strong>&quot;Auto-Color Use&quot;</strong> dabayein (same
                                          photo par color change), ya niche apni alag photos upload
                                          karein.
                                        </span>
                                      </div>
                                    )}

                                    <div className="flex flex-wrap items-center gap-2">
                                      <input
                                        type="url"
                                        value={prodVariantUrlInputs[variant.id] || ''}
                                        onChange={(e) =>
                                          setProdVariantUrlInputs((prev) => ({
                                            ...prev,
                                            [variant.id]: e.target.value,
                                          }))
                                        }
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleAddSellerVariantUrl(variant.id);
                                          }
                                        }}
                                        placeholder={`Paste ${variant.name || 'this color'} image URL (https://...)`}
                                        className="flex-1 min-w-[180px] px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleAddSellerVariantUrl(variant.id)}
                                        className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-[11px] font-bold"
                                      >
                                        + Add URL
                                      </button>
                                      <label className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-bold cursor-pointer">
                                        {uploadingProdVariantId === variant.id
                                          ? 'Uploading...'
                                          : 'Choose files (Front/Back)'}
                                        <input
                                          type="file"
                                          accept="image/*"
                                          multiple
                                          onChange={(e) => handleSellerVariantFiles(variant.id, e)}
                                          className="hidden"
                                        />
                                      </label>
                                    </div>

                                    {variant.images.length > 0 && (
                                      <div className="space-y-1.5 pt-0.5">
                                        {variant.images.length > 1 && (
                                          <p className="text-[10px] font-semibold text-slate-500">
                                            Jo photo sabse pehle dikhani hai (Front), us par{' '}
                                            <strong>Set 1st</strong> dabayein.
                                          </p>
                                        )}
                                        <div className="flex flex-wrap gap-2">
                                          {variant.images.map((src, imgIdx) => {
                                            const isCloudLink = /^https?:\/\//i.test(src);
                                            const isFirst = imgIdx === 0;
                                            return (
                                              <div
                                                key={`${variant.id}-${src.slice(0, 32)}-${imgIdx}`}
                                                className={`w-24 rounded-lg border bg-white p-1 space-y-1 ${
                                                  isFirst
                                                    ? 'border-emerald-500 ring-1 ring-emerald-500/30'
                                                    : 'border-slate-300'
                                                }`}
                                              >
                                                <div className="relative w-full h-20 rounded-md overflow-hidden bg-slate-50">
                                                  <SafeImage
                                                    src={src}
                                                    alt={`${variant.name || 'Color'} ${imgIdx + 1}`}
                                                    className="w-full h-full object-contain p-0.5"
                                                  />
                                                  <span
                                                    className={`absolute top-0.5 left-0.5 px-1.5 py-0.5 rounded text-[9px] font-extrabold leading-none ${
                                                      isFirst
                                                        ? 'bg-emerald-600 text-white'
                                                        : 'bg-slate-900/75 text-white'
                                                    }`}
                                                  >
                                                    {isFirst ? '1st' : `#${imgIdx + 1}`}
                                                  </span>
                                                  <span
                                                    className={`absolute bottom-0.5 left-0.5 px-1 py-0.2 rounded text-[8px] font-extrabold ${
                                                      isCloudLink
                                                        ? 'bg-emerald-600/90 text-white'
                                                        : 'bg-slate-800/80 text-white'
                                                    }`}
                                                  >
                                                    {isCloudLink ? 'Link' : 'Local'}
                                                  </span>
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setProdColorVariants((prev) =>
                                                        prev.map((v) =>
                                                          v.id === variant.id
                                                            ? {
                                                                ...v,
                                                                images: v.images.filter(
                                                                  (_, idx) => idx !== imgIdx
                                                                ),
                                                              }
                                                            : v
                                                        )
                                                      )
                                                    }
                                                    aria-label="Remove color photo"
                                                    className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold leading-none flex items-center justify-center"
                                                  >
                                                    ×
                                                  </button>
                                                </div>
                                                <div className="flex items-center justify-between gap-1">
                                                  <button
                                                    type="button"
                                                    disabled={imgIdx === 0}
                                                    onClick={() =>
                                                      moveSellerVariantImage(variant.id, imgIdx, -1)
                                                    }
                                                    aria-label="Move color photo left"
                                                    className="px-1 py-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30 text-slate-700"
                                                  >
                                                    <ArrowLeft className="w-3 h-3" />
                                                  </button>
                                                  <button
                                                    type="button"
                                                    disabled={isFirst}
                                                    onClick={() =>
                                                      makeFirstSellerVariantImage(
                                                        variant.id,
                                                        imgIdx
                                                      )
                                                    }
                                                    className={`flex-1 py-0.5 rounded text-[9px] font-extrabold inline-flex items-center justify-center gap-0.5 transition ${
                                                      isFirst
                                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                        : 'bg-slate-900 hover:bg-[#3C29B7] text-white'
                                                    }`}
                                                  >
                                                    {isFirst ? (
                                                      <>
                                                        <Check className="w-2.5 h-2.5" />
                                                        <span>1st</span>
                                                      </>
                                                    ) : (
                                                      <span>Set 1st</span>
                                                    )}
                                                  </button>
                                                  <button
                                                    type="button"
                                                    disabled={imgIdx === variant.images.length - 1}
                                                    onClick={() =>
                                                      moveSellerVariantImage(variant.id, imgIdx, 1)
                                                    }
                                                    aria-label="Move color photo right"
                                                    className="px-1 py-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30 text-slate-700"
                                                  >
                                                    <ArrowRight className="w-3 h-3" />
                                                  </button>
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Product Highlight Cards (Editable Headings + Details) */}
                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="text-xs font-extrabold text-slate-800 block">
                                Product Highlight Cards (Editable Headings + Details)
                              </span>
                              <span className="text-[11px] text-slate-500">
                                Edit any heading below for Fashion, Electronics, Beauty, or Kitchen — or tap a preset:
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {SELLER_SPEC_HEADING_PRESETS.map((preset) => (
                                <button
                                  key={preset.name}
                                  type="button"
                                  onClick={() => {
                                    setProdSpec1Label(preset.s1);
                                    setProdSpec2Label(preset.s2);
                                    setProdSpec3Label(preset.s3);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#3C29B7] text-[11px] font-bold text-slate-700 transition"
                                >
                                  {preset.name}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                            <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                1. Heading (Editable)
                              </label>
                              <input
                                type="text"
                                value={prodSpec1Label}
                                onChange={(e) => setProdSpec1Label(e.target.value)}
                                placeholder="e.g. Material / Battery / Ingredients"
                                className="w-full px-3 py-1.5 text-xs font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                              />
                              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                Details / Value
                              </label>
                              <input
                                type="text"
                                value={prodMaterial}
                                onChange={(e) => setProdMaterial(e.target.value)}
                                placeholder="e.g. 100% Cotton / 5000mAh / Vitamin C"
                                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                              />
                            </div>

                            <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                2. Heading (Editable)
                              </label>
                              <input
                                type="text"
                                value={prodSpec2Label}
                                onChange={(e) => setProdSpec2Label(e.target.value)}
                                placeholder="e.g. Fit / Warranty / Skin Type"
                                className="w-full px-3 py-1.5 text-xs font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                              />
                              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                Details / Value
                              </label>
                              <input
                                type="text"
                                value={prodDimensions}
                                onChange={(e) => setProdDimensions(e.target.value)}
                                placeholder="e.g. Regular Fit / 1 Year / All Skin"
                                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                              />
                            </div>

                            <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
                              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                3. Heading (Editable)
                              </label>
                              <input
                                type="text"
                                value={prodSpec3Label}
                                onChange={(e) => setProdSpec3Label(e.target.value)}
                                placeholder="e.g. Care / Box Contents / Usage"
                                className="w-full px-3 py-1.5 text-xs font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                              />
                              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                Details / Value
                              </label>
                              <input
                                type="text"
                                value={prodCare}
                                onChange={(e) => setProdCare(e.target.value)}
                                placeholder="e.g. Machine Wash / Cable + Manual"
                                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                              />
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-bold text-slate-700 block mb-1">
                            Product Description
                          </label>
                          <textarea
                            rows={3}
                            value={prodDesc}
                            onChange={(e) => setProdDesc(e.target.value)}
                            placeholder="Detailed product description visible to customers..."
                            className="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none focus:border-[#3C29B7]"
                          />
                          <p className="text-[11px] text-slate-500 mt-1">
                            Return policy is managed by ZIVOKAM Admin (Store Global Policy).
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={savingProd || uploadingPhoto || Boolean(uploadingProdVariantId)}
                            className="px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold"
                          >
                            {savingProd
                              ? 'Saving...'
                              : editingProdId
                              ? 'Save Product Updates'
                              : marketplaceConfig.requireProductApproval
                              ? 'Submit for Admin Approval'
                              : 'Publish Product Live'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              resetProductForm();
                              setShowProdForm(false);
                            }}
                            className="px-4 py-2.5 rounded-lg bg-slate-100 text-slate-700 font-bold"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Meesho-Style Inventory Container with 4 Sub-tabs + Search + Category Filter */}
                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                      <div className="px-4 pt-2 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar">
                          {(
                            [
                              {
                                key: 'active' as const,
                                label: `Active (${inventoryBuckets.active.length})`,
                              },
                              {
                                key: 'pending' as const,
                                label: `Approval Pending (${inventoryBuckets.pending.length})`,
                              },
                              {
                                key: 'rejected' as const,
                                label: `Rejected (${inventoryBuckets.rejected.length})`,
                              },
                              {
                                key: 'paused' as const,
                                label: `Out of Stock (${inventoryBuckets.paused.length})`,
                              },
                            ] as const
                          ).map((invTab) => {
                            const active = inventorySubTab === invTab.key;
                            return (
                              <button
                                key={invTab.key}
                                type="button"
                                onClick={() => setInventorySubTab(invTab.key)}
                                className={`px-3 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap tabular-nums ${
                                  active
                                    ? 'border-[#3C29B7] text-[#3C29B7]'
                                    : 'border-transparent text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {invTab.label}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-2 pb-2 sm:pb-1 w-full sm:w-auto">
                          <select
                            value={inventoryCatFilter}
                            onChange={(e) => setInventoryCatFilter(e.target.value)}
                            className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-xs outline-none"
                          >
                            <option value="All">All Categories</option>
                            {categories.map((c) => (
                              <option key={c.id} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                          <div className="relative flex-1 sm:w-52">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                            <input
                              type="text"
                              value={inventorySearch}
                              onChange={(e) => setInventorySearch(e.target.value)}
                              placeholder="Search product title..."
                              className="w-full pl-8 pr-2.5 py-1.5 border border-slate-300 rounded-lg text-xs outline-none focus:border-[#3C29B7]"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="p-4">
                        {(() => {
                          const list =
                            inventorySubTab === 'active'
                              ? inventoryBuckets.active
                              : inventorySubTab === 'pending'
                              ? inventoryBuckets.pending
                              : inventorySubTab === 'rejected'
                              ? inventoryBuckets.rejected
                              : inventoryBuckets.paused;

                          const q = inventorySearch.trim().toLowerCase();
                          const filtered = list.filter((p) => {
                            if (
                              inventoryCatFilter !== 'All' &&
                              p.main_category !== inventoryCatFilter
                            )
                              return false;
                            if (q && !p.title.toLowerCase().includes(q)) return false;
                            return true;
                          });

                          if (filtered.length === 0) {
                            return (
                              <div className="py-12 text-center space-y-2">
                                <Package className="w-10 h-10 mx-auto text-slate-300" />
                                <p className="font-bold text-slate-700 text-sm">
                                  No products in this tab
                                </p>
                                <p className="text-slate-500">
                                  {sellerProducts.length === 0
                                    ? 'Click "+ Add New Product" above to list your first catalog item.'
                                    : 'Switch inventory tabs above or clear your filters.'}
                                </p>
                              </div>
                            );
                          }

                          return (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {filtered.map((p) => {
                                const breakdown = calculateSellerPayoutBreakdown(
                                  p.price,
                                  commissionPct,
                                  marketplaceConfig.minCommissionRs,
                                  marketplaceConfig.defaultShippingDeduction
                                );
                                const st = p.approvalStatus || 'approved';
                                return (
                                  <div
                                    key={p.id}
                                    className="p-3.5 rounded-xl border border-slate-200 bg-white flex gap-3 justify-between"
                                  >
                                    <SafeImage
                                      src={p.images?.[0]}
                                      alt={p.title}
                                      className="w-16 h-16 rounded-lg object-contain p-0.5 bg-slate-50 border border-slate-200 shrink-0"
                                    />
                                    <div className="flex-1 min-w-0 space-y-1">
                                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                                        <span
                                          className={
                                            st === 'approved'
                                              ? Number(p.stock) > 0
                                                ? 'text-emerald-700'
                                                : 'text-amber-700'
                                              : st === 'pending'
                                              ? 'text-amber-700'
                                              : 'text-rose-700'
                                          }
                                        >
                                          {st === 'approved'
                                            ? Number(p.stock) > 0
                                              ? 'Live on Store'
                                              : 'Out of Stock'
                                            : st === 'pending'
                                            ? 'Pending Approval'
                                            : 'Rejected'}
                                        </span>
                                        <span className="text-slate-300">·</span>
                                        <span className="text-slate-500">{p.main_category}</span>
                                      </div>

                                      <p className="font-bold text-slate-900 truncate">{p.title}</p>

                                      <p className="text-[11px] text-slate-600 tabular-nums">
                                        Price: <strong className="text-slate-900">₹{p.price}</strong> · Net Payout:{' '}
                                        <strong className="text-emerald-700">₹{breakdown.netPayout}</strong> ·{' '}
                                        {p.weightGrams || 350}g
                                      </p>

                                      {st === 'rejected' && p.rejectionReason && (
                                        <p className="text-[11px] text-rose-700 font-semibold">
                                          Reason: {p.rejectionReason}
                                        </p>
                                      )}

                                      <div className="flex flex-wrap items-center gap-2 pt-1">
                                        <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50 tabular-nums">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              onQuickUpdateSellerStock(
                                                p.id,
                                                Math.max(0, Number(p.stock) - 1)
                                              )
                                            }
                                            className="px-2 py-1 font-bold hover:text-[#3C29B7]"
                                          >
                                            −
                                          </button>
                                          <span className="px-2 text-[11px] font-bold">
                                            Stock: {p.stock}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              onQuickUpdateSellerStock(p.id, Number(p.stock) + 5)
                                            }
                                            className="px-2 py-1 font-bold hover:text-[#3C29B7]"
                                          >
                                            +5
                                          </button>
                                        </div>

                                        <button
                                          type="button"
                                          onClick={() => openEditSellerProduct(p)}
                                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 inline-flex items-center gap-1"
                                        >
                                          <Edit3 className="w-3 h-3" />
                                          <span>Edit</span>
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => onDeleteSellerProduct(activeSeller.id, p.id)}
                                          className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 font-bold text-rose-700 inline-flex items-center gap-1"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                          <span>Delete</span>
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                )}

                {/* =========================================================
                 * SECTION 5: PAYMENTS (Matches Meesho Payments Layout: Upcoming, Completed, Unscheduled/Recoveries & Ledger)
                 * ========================================================= */}
                {section === 'payments' && walletSummary && (
                  <div className="space-y-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h1 className="text-xl font-extrabold text-slate-900">Payments</h1>
                        <p className="text-slate-500">
                          Track upcoming payouts, completed settlements to <strong>{activeSeller.upiId}</strong>, and RTO deductions.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleDownloadPaymentsCsv}
                        className="px-4 py-2 rounded-lg bg-[#3C29B7] hover:bg-[#31209B] text-white font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download Statement CSV</span>
                      </button>
                    </div>

                    {/* Top 2 Large Meesho-style Payment Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 tabular-nums">
                      {/* Upcoming Payments Card */}
                      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold text-slate-900">
                            Upcoming Payments
                          </span>
                          <span className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 font-bold text-slate-800">
                            Ready Net:{' '}
                            {walletSummary.netPayableBalance < 0
                              ? `-₹${Math.abs(walletSummary.netPayableBalance)}`
                              : `₹${walletSummary.netPayableBalance}`}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-1">
                          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                            <span className="text-[11px] text-slate-500 block">
                              Settling After Delivery ({marketplaceConfig.returnWindowDays}–
                              {marketplaceConfig.returnWindowDays + 1} Days)
                            </span>
                            <strong className="text-lg font-extrabold text-amber-700 mt-0.5 block">
                              ₹{walletSummary.onHoldAmount}
                            </strong>
                          </div>
                          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                            <span className="text-[11px] text-slate-500 block">
                              Pending RTO Recoveries
                            </span>
                            <strong className="text-lg font-extrabold text-rose-700 mt-0.5 block">
                              {walletSummary.rtoDueAmount > 0
                                ? `-₹${walletSummary.rtoDueAmount}`
                                : '₹0'}
                            </strong>
                          </div>
                        </div>

                        <p className="text-[11px] text-slate-500">
                          {walletSummary.netPayableBalance > 0
                            ? `₹${walletSummary.netPayableBalance} is ready for direct UPI payout to ${activeSeller.upiId}.`
                            : `Delivered orders settle automatically into your Net Payable Balance within ${marketplaceConfig.returnWindowDays}–${marketplaceConfig.returnWindowDays + 1} days after customer delivery—your money is always safe.`}
                        </p>
                      </div>

                      {/* Completed Payments Card */}
                      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold text-slate-900">
                            Completed Payments
                          </span>
                          <span className="px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 font-bold text-emerald-800">
                            Paid Total: ₹{walletSummary.totalSettledAmount}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-1">
                          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                            <span className="text-[11px] text-slate-500 block">
                              Total Settled to UPI
                            </span>
                            <strong className="text-lg font-extrabold text-emerald-700 mt-0.5 block">
                              ₹{walletSummary.totalSettledAmount}
                            </strong>
                          </div>
                          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                            <span className="text-[11px] text-slate-500 block">
                              RTO Auto-Adjusted
                            </span>
                            <strong className="text-lg font-extrabold text-slate-900 mt-0.5 block">
                              ₹{walletSummary.autoRecoverableRto}
                            </strong>
                          </div>
                        </div>

                        <p className="text-[11px] text-slate-500">
                          Payout Destination: <strong className="text-slate-700">{activeSeller.upiId}</strong>
                        </p>
                      </div>
                    </div>

                    {/* In-Transit / Unscheduled Payments Strip */}
                    <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 tabular-nums">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
                          <Truck className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-sm font-extrabold text-slate-900">
                            Expected from Shipped / In-Transit Orders: ₹{walletSummary.inTransitAmount}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Once these orders are delivered, they move automatically to Upcoming Payments.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setOrderSubTab('shipped');
                          selectSection('orders');
                        }}
                        className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-bold text-[#3C29B7]"
                      >
                        View Shipped Orders
                      </button>
                    </div>

                    {/* Wallet Ledger & Transaction History Table */}
                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                      <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          Payment &amp; RTO Ledger ({sellerLedger.length})
                        </h3>
                        <div className="relative w-full sm:w-60">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2" />
                          <input
                            type="text"
                            value={paymentSearch}
                            onChange={(e) => setPaymentSearch(e.target.value)}
                            placeholder="Search Order ID or note..."
                            className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs outline-none focus:border-[#3C29B7]"
                          />
                        </div>
                      </div>

                      {(() => {
                        const q = paymentSearch.trim().toLowerCase();
                        const filtered = !q
                          ? sellerLedger
                          : sellerLedger.filter(
                              (e) =>
                                (e.orderId || '').toLowerCase().includes(q) ||
                                e.note.toLowerCase().includes(q)
                            );
                        if (filtered.length === 0) {
                          return (
                            <div className="py-10 text-center text-slate-500">
                              No wallet transactions recorded yet. Completed payouts and RTO adjustments appear here.
                            </div>
                          );
                        }
                        return (
                          <div className="divide-y divide-slate-100">
                            {filtered.map((entry) => (
                              <div
                                key={entry.id}
                                className="px-4 py-3 flex items-center justify-between gap-3 tabular-nums hover:bg-slate-50/70"
                              >
                                <div>
                                  <p className="font-bold text-slate-900">{entry.note}</p>
                                  <p className="text-[11px] text-slate-500">
                                    {formatDateTimeIN(entry.createdAt)}
                                    {entry.orderId ? ` · Order ${entry.orderId}` : ''}
                                  </p>
                                </div>
                                <span
                                  className={`font-extrabold text-sm ${
                                    entry.amount < 0 ? 'text-rose-700' : 'text-emerald-700'
                                  }`}
                                >
                                  {entry.amount < 0
                                    ? `-₹${Math.abs(entry.amount)}`
                                    : `+₹${entry.amount}`}
                                </span>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}

                {/* =========================================================
                 * SECTION 6: CATEGORY REQUESTS
                 * ========================================================= */}
                {section === 'categories' && (
                  <div className="space-y-4 text-xs">
                    <div>
                      <h1 className="text-xl font-extrabold text-slate-900">Category Request</h1>
                      <p className="text-slate-500">
                        Need a new category for your products? Request below — once ZIVOKAM Admin approves, it goes live storewide.
                      </p>
                    </div>

                    <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <input
                          type="text"
                          value={reqCatName}
                          onChange={(e) => setReqCatName(e.target.value)}
                          placeholder="Category Name (e.g. Footwear) *"
                          className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                        />
                        <input
                          type="text"
                          value={reqSubName}
                          onChange={(e) => setReqSubName(e.target.value)}
                          placeholder="Subcategory (e.g. Sneakers)"
                          className="px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                        />
                        <input
                          type="text"
                          value={reqEmoji}
                          onChange={(e) => setReqEmoji(e.target.value)}
                          placeholder="Emoji (e.g. 👟)"
                          className="px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (!reqCatName.trim()) {
                            onToast('Enter requested Category Name', 'error');
                            return;
                          }
                          onSubmitCategoryRequest(
                            activeSeller,
                            reqCatName.trim(),
                            reqSubName.trim(),
                            reqEmoji.trim() || '🛍️'
                          );
                          setReqCatName('');
                          setReqSubName('');
                        }}
                        className="px-4 py-2 rounded-lg bg-[#3C29B7] hover:bg-[#31209B] text-white font-bold"
                      >
                        Submit Category Request
                      </button>
                    </div>

                    {sellerCategoryReqs.length > 0 && (
                      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
                        {sellerCategoryReqs.map((r) => (
                          <div key={r.id} className="p-3.5 flex items-center justify-between gap-2">
                            <div>
                              <p className="font-bold text-slate-900">
                                {r.suggestedEmoji || '🛍️'} {r.categoryName}
                                {r.subcategoryName ? ` → ${r.subcategoryName}` : ''}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Submitted {formatDateTimeIN(r.createdAt)}
                                {r.adminNote ? ` · Note: ${r.adminNote}` : ''}
                              </p>
                            </div>
                            <span
                              className={`font-extrabold uppercase text-[11px] ${
                                r.status === 'approved'
                                  ? 'text-emerald-700'
                                  : r.status === 'rejected'
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {r.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* =========================================================
                 * SECTION 7: HELP & RULES (Support Tickets + Order ID + Seller Agreement)
                 * ========================================================= */}
                {section === 'help' && (
                  <div className="space-y-4 text-xs">
                    <div>
                      <h1 className="text-xl font-extrabold text-slate-900">
                        Supplier Help &amp; Rules
                      </h1>
                      <p className="text-slate-500">
                        Raise a support ticket with Order ID, check Admin replies, or review ZIVOKAM Marketplace Rules.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                      {/* Left: Raise Support Ticket */}
                      <div className="lg:col-span-7 space-y-4">
                        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
                          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                            <LifeBuoy className="w-4 h-4 text-[#3C29B7]" />
                            <span>Raise Support Ticket with Order ID</span>
                          </h3>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="font-bold text-slate-700 block mb-1">
                                Select Order ID (Recommended)
                              </label>
                              <select
                                value={ticketOrderId}
                                onChange={(e) => setTicketOrderId(e.target.value)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white outline-none focus:border-[#3C29B7]"
                              >
                                <option value="">General Account / Payout Question</option>
                                {(walletSummary?.orderRows || []).map((r) => (
                                  <option key={r.order.id} value={r.order.id}>
                                    {r.order.id} — ₹{r.grossAmount} ({r.order.status})
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="font-bold text-slate-700 block mb-1">
                                Issue Topic
                              </label>
                              <select
                                value={ticketTopic}
                                onChange={(e) => setTicketTopic(e.target.value)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white outline-none focus:border-[#3C29B7]"
                              >
                                <option value="Courier Pickup Delay / Issue">
                                  Courier Pickup Delay / Issue
                                </option>
                                <option value="Order Packaging / Stock Issue">
                                  Order Packaging / Stock Issue
                                </option>
                                <option value="Customer Address / Fake Order Doubt">
                                  Customer Address / Fake Order Doubt
                                </option>
                                <option value="Payout / RTO Settlement Query">
                                  Payout / RTO Settlement Query
                                </option>
                                <option value="Product Edit / Catalog Approval">
                                  Product Edit / Catalog Approval
                                </option>
                                <option value="Other Seller Problem">Other Seller Problem</option>
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="font-bold text-slate-700 block mb-1">
                              Describe Your Problem *
                            </label>
                            <textarea
                              rows={3}
                              value={ticketMessage}
                              onChange={(e) => setTicketMessage(e.target.value)}
                              placeholder="Write full details (e.g. Pickup boy did not arrive today for order ZIV-...)"
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#3C29B7]"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              if (!ticketMessage.trim()) {
                                onToast('Please describe your problem before submitting', 'error');
                                return;
                              }
                              onSubmitHelpTicket(activeSeller, {
                                orderId: ticketOrderId,
                                topic: ticketTopic,
                                message: ticketMessage.trim(),
                              });
                              setTicketMessage('');
                            }}
                            className="px-5 py-2.5 rounded-lg bg-[#3C29B7] hover:bg-[#31209B] text-white font-bold transition"
                          >
                            Submit Ticket to Admin
                          </button>
                        </div>

                        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                              <MessageSquare className="w-4 h-4 text-[#3C29B7]" />
                              <span>My Support Tickets &amp; Live Chat ({sellerTickets.length})</span>
                            </h4>
                            <span className="text-[11px] font-semibold text-slate-500">
                              Chat remains open until Admin marks Resolved
                            </span>
                          </div>
                          {sellerTickets.length === 0 ? (
                            <p className="text-slate-500 py-4 text-center">
                              No support tickets raised yet.
                            </p>
                          ) : (
                            <div className="space-y-3">
                              {sellerTickets.map((tk) => {
                                const thread = getSellerTicketThread(tk);
                                const isResolved = tk.status === 'Resolved';
                                const draft = ticketChatDrafts[tk.id] || '';

                                const submitSellerMessage = () => {
                                  const clean = draft.trim();
                                  if (!clean || !onSendHelpTicketMessage) return;
                                  onSendHelpTicketMessage(tk.id, activeSeller, clean);
                                  setTicketChatDrafts((prev) => ({ ...prev, [tk.id]: '' }));
                                };

                                return (
                                  <div
                                    key={tk.id}
                                    className={`p-3.5 rounded-xl border space-y-2.5 ${
                                      isResolved
                                        ? 'bg-emerald-50/30 border-emerald-200'
                                        : 'bg-slate-50 border-slate-200'
                                    }`}
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-mono font-extrabold text-slate-900">
                                          {tk.id}
                                        </span>
                                        {tk.orderId && (
                                          <span className="px-2 py-0.5 rounded bg-slate-900 text-amber-300 font-mono text-[10px] font-bold">
                                            Order: {tk.orderId}
                                          </span>
                                        )}
                                        <span className="font-bold text-slate-700">{tk.topic}</span>
                                      </div>
                                      <span
                                        className={`font-extrabold px-2 py-0.5 rounded-md text-[10px] uppercase ${
                                          isResolved
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : tk.status === 'Replied'
                                            ? 'bg-sky-100 text-sky-800'
                                            : 'bg-amber-100 text-amber-800'
                                        }`}
                                      >
                                        {isResolved
                                          ? 'Resolved · Closed'
                                          : tk.status === 'Replied'
                                          ? 'Admin Replied · Open'
                                          : 'Open Conversation'}
                                      </span>
                                    </div>

                                    {/* Live Two-Way Conversation Thread */}
                                    <div className="space-y-1.5 p-2.5 rounded-lg bg-white border border-slate-200 max-h-60 overflow-y-auto">
                                      {thread.map((msg) => {
                                        const isSeller = msg.sender === 'seller';
                                        return (
                                          <div
                                            key={msg.id}
                                            className={`flex ${
                                              isSeller ? 'justify-end' : 'justify-start'
                                            }`}
                                          >
                                            <div
                                              className={`max-w-[85%] rounded-xl px-3 py-2 border ${
                                                isSeller
                                                  ? 'bg-[#3C29B7] text-white border-[#3C29B7]'
                                                  : 'bg-emerald-50 text-emerald-950 border-emerald-200'
                                              }`}
                                            >
                                              <div className="flex items-center justify-between gap-2 mb-0.5">
                                                <span
                                                  className={`text-[10px] font-bold ${
                                                    isSeller ? 'text-amber-200' : 'text-emerald-800'
                                                  }`}
                                                >
                                                  {isSeller
                                                    ? 'You (Seller)'
                                                    : msg.senderName || 'ZIVOKAM Support'}
                                                </span>
                                                <span
                                                  className={`text-[9px] tabular-nums ${
                                                    isSeller ? 'text-white/75' : 'text-emerald-700/80'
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
                                          Marked Resolved by Admin · Conversation Closed. Submit a new ticket above if you need more help.
                                        </span>
                                      </div>
                                    ) : (
                                      onSendHelpTicketMessage && (
                                        <div className="flex items-center gap-2 pt-0.5">
                                          <input
                                            type="text"
                                            value={draft}
                                            onChange={(e) =>
                                              setTicketChatDrafts((prev) => ({
                                                ...prev,
                                                [tk.id]: e.target.value,
                                              }))
                                            }
                                            onKeyDown={(e) => {
                                              if (e.key === 'Enter') {
                                                e.preventDefault();
                                                submitSellerMessage();
                                              }
                                            }}
                                            placeholder="Reply to Admin in this open conversation..."
                                            className="flex-1 px-3 py-2 border border-slate-300 rounded-lg bg-white outline-none focus:border-[#3C29B7]"
                                          />
                                          <button
                                            type="button"
                                            onClick={submitSellerMessage}
                                            disabled={!draft.trim()}
                                            className="px-3.5 py-2 rounded-lg bg-[#3C29B7] disabled:opacity-50 hover:bg-[#31209B] text-white font-bold inline-flex items-center gap-1.5 shrink-0"
                                          >
                                            <Send className="w-3.5 h-3.5" />
                                            <span>Send</span>
                                          </button>
                                        </div>
                                      )
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right: Direct Helpline + Seller Rules */}
                      <div className="lg:col-span-5 space-y-4">
                        <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                          <h4 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                            <PhoneCall className="w-4 h-4 text-[#3C29B7]" />
                            <span>Direct Seller Helpline</span>
                          </h4>
                          <p className="text-slate-600">
                            Phone / WhatsApp:{' '}
                            <strong className="text-slate-900">{settings.phone}</strong>
                          </p>
                          <p className="text-slate-600">
                            Email: <strong className="text-slate-900">{settings.email}</strong>
                          </p>
                        </div>

                        <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5">
                          <h4 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            <span>ZIVOKAM Seller Rules &amp; Payout Policy</span>
                          </h4>
                          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-950 font-semibold space-y-1">
                            <p>
                              ✓ ₹0 Paid Ads Guarantee: ZIVOKAM runs marketing directly for the whole app—your products show in Search &amp; Storefront automatically and you pay commission only on delivered orders.
                            </p>
                            <p>
                              ✓ Payment Settled After Delivery ({marketplaceConfig.returnWindowDays}–
                              {marketplaceConfig.returnWindowDays + 1} Days): Payout settles directly to your UPI ID within {marketplaceConfig.returnWindowDays}–{marketplaceConfig.returnWindowDays + 1} days after customer delivery.
                            </p>
                          </div>
                          <pre className="text-[11px] text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
                            {marketplaceConfig.sellerRulesText}
                          </pre>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </main>
          </div>
        </div>
      )}

      {/* Customer-Only Downloadable / Printable Invoice Modal (NO seller shop details) */}
      {slipOrder &&
        activeSeller &&
        (() => {
          const orderItemsForCustomer = getSellerItemsInOrder(
            slipOrder,
            activeSeller.id,
            products
          );
          const displayItems = orderItemsForCustomer.length
            ? orderItemsForCustomer
            : slipOrder.items;
          const customerSubtotal = displayItems.reduce(
            (s, it) => s + Number(it.price || 0) * Math.max(1, Number(it.qty || 1)),
            0
          );
          const ful = fulfillments[getFulfillmentKey(slipOrder.id, activeSeller.id)];
          const courierName =
            ful?.courierName || slipOrder.courier_name || 'Standard Express Courier';
          const trackingAwb = ful?.trackingId || slipOrder.tracking_id || 'Assigned Shortly';

          const handleDownloadCustomerInvoicePdf = () => {
            const doc = new jsPDF({ unit: 'pt', format: 'a4' });
            const pageW = doc.internal.pageSize.getWidth();
            const margin = 40;
            const contentW = pageW - margin * 2;
            let y = 44;

            doc.setFillColor(15, 23, 42);
            doc.rect(0, 0, pageW, 88, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(18);
            doc.text(pdfSafe(settings.storeName || 'ZIVOKAM'), margin, y);

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            doc.setTextColor(203, 213, 225);
            doc.text(pdfSafe(settings.storeTagline || 'Wholesale & Retail Mart'), margin, y + 15);
            doc.text(
              pdfSafe(`Support: ${settings.phone} | ${settings.email}`),
              margin,
              y + 29
            );

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(11);
            if (slipOrder.status === 'Cancelled') {
              doc.setTextColor(248, 113, 113);
              doc.text('CANCELLED ORDER INVOICE', pageW - margin, y - 2, { align: 'right' });
            } else {
              doc.setTextColor(251, 191, 36);
              doc.text('CUSTOMER ORDER INVOICE', pageW - margin, y - 2, { align: 'right' });
            }

            doc.setFontSize(10);
            doc.setTextColor(255, 255, 255);
            doc.text(`Order #: ${pdfSafe(slipOrder.id)}`, pageW - margin, y + 14, {
              align: 'right',
            });
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            doc.setTextColor(203, 213, 225);
            doc.text(pdfSafe(formatDateTimeIN(slipOrder.created_at)), pageW - margin, y + 28, {
              align: 'right',
            });

            y = 114;

            if (slipOrder.status === 'Cancelled') {
              doc.setFillColor(254, 242, 242);
              doc.setDrawColor(252, 165, 165);
              doc.roundedRect(margin, y, contentW, 38, 6, 6, 'FD');
              doc.setFont('helvetica', 'bold');
              doc.setFontSize(9.5);
              doc.setTextColor(185, 28, 28);
              doc.text(
                pdfSafe(`CANCELLED BY: ${slipOrder.cancelled_by || 'Admin / Customer'}`),
                margin + 12,
                y + 15
              );
              doc.setFont('helvetica', 'normal');
              doc.setFontSize(8.5);
              doc.text(
                pdfSafe(`Reason: ${slipOrder.cancel_reason || 'Order cancelled'}`),
                margin + 12,
                y + 29
              );
              y += 48;
            }

            const addrLines = doc.splitTextToSize(
              pdfSafe(slipOrder.delivery_address || 'Not provided'),
              contentW * 0.54
            );
            const boxHeight = Math.max(82, 42 + addrLines.length * 13);
            doc.setFillColor(248, 250, 252);
            doc.setDrawColor(226, 232, 240);
            doc.roundedRect(margin, y, contentW, boxHeight, 6, 6, 'FD');

            let leftY = y + 18;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8);
            doc.setTextColor(100, 116, 139);
            doc.text('DELIVER TO / CUSTOMER DETAILS', margin + 12, leftY);

            leftY += 14;
            doc.setFontSize(10);
            doc.setTextColor(15, 23, 42);
            doc.text(pdfSafe(slipOrder.customer_name), margin + 12, leftY);

            leftY += 13;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            doc.setTextColor(51, 65, 85);
            doc.text(`Mobile: +91 ${pdfSafe(slipOrder.customer_phone)}`, margin + 12, leftY);

            leftY += 13;
            doc.text(addrLines, margin + 12, leftY);

            let rightY = y + 18;
            const rightX = pageW - margin - 12;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8);
            doc.setTextColor(100, 116, 139);
            doc.text('PAYMENT & COURIER', rightX, rightY, { align: 'right' });

            rightY += 14;
            doc.setFontSize(9.5);
            doc.setTextColor(15, 23, 42);
            doc.text(`Payment: ${pdfSafe(slipOrder.payment_mode)}`, rightX, rightY, {
              align: 'right',
            });

            rightY += 13;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            doc.setTextColor(51, 65, 85);
            doc.text(`Courier: ${pdfSafe(courierName)}`, rightX, rightY, { align: 'right' });

            rightY += 13;
            doc.text(`AWB / Tracking: ${pdfSafe(trackingAwb)}`, rightX, rightY, {
              align: 'right',
            });

            y += boxHeight + 22;

            doc.setFillColor(241, 245, 249);
            doc.rect(margin, y, contentW, 24, 'F');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(51, 65, 85);
            doc.text('Item', margin + 10, y + 15);
            doc.text('Qty', margin + 320, y + 15, { align: 'center' });
            doc.text('Rate', margin + 405, y + 15, { align: 'right' });
            doc.text('Amount', pageW - margin - 10, y + 15, { align: 'right' });
            y += 32;

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9.5);
            displayItems.forEach((item) => {
              const variantLabel = [item.selectedColor, item.selectedSize]
                .filter(Boolean)
                .join(' / ');
              const fullLabel = `${item.title}${variantLabel ? ` (${variantLabel})` : ''}`;
              const titleLines = doc.splitTextToSize(pdfSafe(fullLabel), 270);
              const rowH = Math.max(20, titleLines.length * 13 + 6);
              doc.setTextColor(15, 23, 42);
              doc.text(titleLines, margin + 10, y);
              doc.text(String(item.qty), margin + 320, y, { align: 'center' });
              doc.text(`Rs. ${item.price}`, margin + 405, y, { align: 'right' });
              doc.setFont('helvetica', 'bold');
              doc.text(`Rs. ${item.price * item.qty}`, pageW - margin - 10, y, {
                align: 'right',
              });
              doc.setFont('helvetica', 'normal');
              doc.setDrawColor(226, 232, 240);
              doc.line(margin, y + rowH - 8, pageW - margin, y + rowH - 8);
              y += rowH;
            });

            y += 14;
            doc.setDrawColor(15, 23, 42);
            doc.line(pageW - margin - 190, y - 4, pageW - margin, y - 4);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(12);
            doc.setTextColor(15, 23, 42);
            doc.text(
              `Total Amount: Rs. ${
                orderItemsForCustomer.length === slipOrder.items.length
                  ? slipOrder.total
                  : customerSubtotal
              }`,
              pageW - margin - 10,
              y + 12,
              { align: 'right' }
            );

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(100, 116, 139);
            doc.text(
              pdfSafe(`Thank you for shopping with ${settings.storeName || 'ZIVOKAM'}!`),
              margin,
              800
            );
            doc.text(pdfSafe(settings.copyright), pageW - margin, 800, { align: 'right' });

            const safeBrand = (settings.storeName || 'ZIVOKAM').replace(/[^a-zA-Z0-9_-]/g, '');
            doc.save(`${safeBrand}_Customer_Invoice_${slipOrder.id}.pdf`);
            onToast('Customer Invoice PDF downloaded!', 'success');
          };

          const displayInvoiceTotal =
            orderItemsForCustomer.length === slipOrder.items.length
              ? slipOrder.total
              : customerSubtotal;

          return (
            <div
              className="fixed inset-0 z-[85] bg-slate-950/80 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
              onClick={(e) => {
                if (e.target === e.currentTarget) setSlipOrder(null);
              }}
            >
              <div
                id="printable-invoice"
                className="bg-white rounded-2xl max-w-lg w-full border border-slate-300 shadow-2xl overflow-hidden text-xs my-auto"
              >
                <div className="px-4 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 no-print">
                  <span className="font-bold">Customer Invoice · {slipOrder.id}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadCustomerInvoicePdf}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> Download PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-3 py-1.5 rounded-lg bg-[#3C29B7] text-white font-bold inline-flex items-center gap-1"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print
                    </button>
                    <button
                      type="button"
                      onClick={() => setSlipOrder(null)}
                      className="px-2 py-1 rounded-lg bg-white/10"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-3.5 text-slate-900">
                  <div className="flex items-center justify-between border-b-2 border-slate-900 pb-2.5">
                    <div>
                      <p className="text-base font-extrabold tracking-tight">
                        {settings.storeName}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        CUSTOMER ORDER INVOICE · {settings.storeTagline}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="font-mono font-extrabold text-sm">{slipOrder.id}</p>
                      <p className="text-[10px] font-bold uppercase">
                        {slipOrder.payment_mode} · {formatDateTimeIN(slipOrder.created_at)}
                      </p>
                    </div>
                  </div>

                  {slipOrder.status === 'Cancelled' && (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 space-y-0.5">
                      <p className="font-extrabold text-[11px]">
                        CANCELLED ORDER ({slipOrder.cancelled_by || 'Admin / Customer'})
                      </p>
                      <p className="text-[11px]">
                        Reason: {slipOrder.cancel_reason || 'No reason provided'}
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="border border-slate-300 rounded-xl p-3 space-y-1">
                      <p className="text-[10px] font-extrabold uppercase text-slate-500">
                        Deliver To (Customer):
                      </p>
                      <p className="font-extrabold text-sm">{slipOrder.customer_name}</p>
                      <p className="text-[11px]">Phone: +91 {slipOrder.customer_phone}</p>
                      <p className="text-[11px] leading-snug">{slipOrder.delivery_address}</p>
                    </div>

                    <div className="border border-slate-300 rounded-xl p-3 space-y-1">
                      <p className="text-[10px] font-extrabold uppercase text-slate-500">
                        Courier &amp; Tracking:
                      </p>
                      <p className="font-bold">Courier: {courierName}</p>
                      <p className="font-mono font-bold">AWB / ID: {trackingAwb}</p>
                      <p className="text-[11px] text-slate-600">Support: {settings.phone}</p>
                    </div>
                  </div>

                  <div className="border border-slate-300 rounded-xl overflow-hidden">
                    <div className="grid grid-cols-12 bg-slate-100 px-3 py-2 font-extrabold text-[10px] uppercase text-slate-600">
                      <span className="col-span-6">Product</span>
                      <span className="col-span-2 text-center">Qty</span>
                      <span className="col-span-2 text-right">Rate</span>
                      <span className="col-span-2 text-right">Total</span>
                    </div>
                    <div className="divide-y divide-slate-200 tabular-nums">
                      {displayItems.map((it, idx) => (
                        <div
                          key={`${it.id}-${idx}`}
                          className="grid grid-cols-12 px-3 py-2 text-[11px]"
                        >
                          <span className="col-span-6 font-bold text-slate-900 pr-2">
                            {it.title}
                            {it.selectedSize ? ` (${it.selectedSize})` : ''}
                          </span>
                          <span className="col-span-2 text-center">{it.qty}</span>
                          <span className="col-span-2 text-right">₹{it.price}</span>
                          <span className="col-span-2 text-right font-bold">
                            ₹{Number(it.price) * Number(it.qty)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t-2 border-slate-900 tabular-nums">
                    <span className="text-[11px] text-slate-500">
                      Thank you for shopping with {settings.storeName}!
                    </span>
                    <span className="text-sm font-extrabold">
                      Total Payable: ₹{displayInvoiceTotal}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
};
