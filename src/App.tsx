import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  AlertCircle,
  BellRing,
  Camera,
  CheckCircle2,
  ClipboardList,
  Flame,
  Gift,
  Globe,
  Headphones,
  Info,
  MessageCircle,
  Package,
  Phone,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Tag,
  Truck,
  User,
  Wallet,
  X,
} from 'lucide-react';
import {
  CartItem,
  Category,
  CouponCode,
  CustomerAddressBook,
  CustomerUser,
  LifecycleConfig,
  MarketplaceConfig,
  OrderMetaMap,
  OrderRecord,
  OrderStatus,
  OrderTrackingMap,
  Product,
  ProductSellerMetaMap,
  ProductVariantsMap,
  ReferralRecord,
  ReturnRequest,
  SavedCustomerAddress,
  SellerAccount,
  SellerCategoryRequest,
  SellerHelpTicket,
  SellerLedgerEntry,
  SellerOrderFulfillmentMap,
  SellerSession,
  StockNotifyEntry,
  StockNotifyMap,
  StoreSettings,
  StructuredAddress,
  SupportTicket,
  ToastItem,
  VisitedCustomer,
  WalletBalanceMap,
} from './types/store';
import {
  DEFAULT_LIFECYCLE_CONFIG,
  DEFAULT_MARKETPLACE_CONFIG,
  EMPTY_STRUCTURED_ADDRESS,
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_PRODUCTS,
  INITIAL_SETTINGS,
} from './data/defaults';
import {
  buildProductShareUrl,
  compressImageToBlob,
  compressProductPhotoToDataUrl,
  computeSellerWalletSummary,
  decodePhoneFromReferralCode,
  deleteReturnProofFromVault,
  DeviceGuardState,
  getCartItemKey,
  getCustomerTicketThread,
  getDeviceGuardState,
  getFulfillmentKey,
  getOrderSellers,
  getSellerTicketThread,
  hydrateDeviceGuardFromVault,
  isSameStructuredAddress,
  loadAllReturnProofsFromVault,
  loadJson,
  lockDeviceForReferral,
  normalizeColorVariants,
  normalizeImageList,
  normalizePhone10,
  parseFormattedAddress,
  recordPhoneOnDevice,
  saveJson,
  saveReturnProofToVault,
  shareWithFriend,
  STORAGE_KEYS,
  stripMediaForLocalStorage,
} from './utils/vault';
import {
  AppLang,
  loadSavedLang,
  localizeCategoryName,
  localizeLifecycleConfig,
  localizeStoreSettings,
  saveLang,
  UI_DICT,
} from './utils/i18n';
import { CategoryIcon, SafeImage } from './components/SafeImage';
import { TintedProductImage } from './components/common/TintedProductImage';
import { OfferCountdown } from './components/common/OfferCountdown';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { PolicyModal, PolicyTabKey } from './components/PolicyModal';
import { InvoiceModal } from './components/InvoiceModal';
import { CustomerModal } from './components/CustomerModal';
import { ReferEarnModal } from './components/ReferEarnModal';
import { AdminDashboard, AdminPassModal } from './components/AdminDashboard';
import { SellerPortalModal } from './components/SellerPortalModal';
import { buildSupportLinks, SupportChooserModal } from './components/SupportChooserModal';
import { initMetaPixel, trackMetaEvent } from './utils/metaPixel';
import {
  buildTrackedSellerUrl,
  setSelfDeviceExcluded,
  trackLinkEvent,
} from './utils/linkAnalytics';
import { RichHighlightText } from './utils/richText';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

type PriceFilterKey = 'ALL' | 'T1' | 'T2' | 'T3' | 'T4' | 'WHOLESALE';
type SortOption = 'featured' | 'low-high' | 'high-low';

function darkenHex(hex: string, amount = 18): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, (num >> 16) - amount);
  const g = Math.max(0, ((num >> 8) & 0x00ff) - amount);
  const b = Math.max(0, (num & 0x0000ff) - amount);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function extractSupabaseError(err: unknown): string {
  if (!err) return 'Unknown Supabase error';
  let raw = '';
  let code = '';
  let hint = '';

  if (err instanceof Error) {
    raw = err.message;
  } else if (typeof err === 'object') {
    const obj = err as Record<string, unknown>;
    raw = String(obj.message || obj.error_description || obj.error || obj.details || '');
    code = obj.code ? String(obj.code) : '';
    hint = obj.hint ? String(obj.hint) : '';
  } else {
    raw = String(err);
  }

  const lower = raw.toLowerCase();
  let friendly = '';
  if (lower.includes('invalid api key') || lower.includes('jwt') || code === '401') {
    friendly =
      "Invalid Anon Key: Supabase Settings -> API se poori 'anon' public key (eyJ...) bina space ke paste karein.";
  } else if (code === '42501' || lower.includes('permission denied')) {
    friendly =
      'Table permission missing hai: Niche Step 1 SQL copy karke Supabase SQL Editor me dubara Run karein (GRANT permissions ab add ho chuki hain).';
  } else if (
    code === 'PGRST205' ||
    lower.includes('schema cache') ||
    lower.includes('could not find the table') ||
    lower.includes('does not exist')
  ) {
    friendly =
      'Tables/Schema cache ready nahi hai: Supabase SQL Editor me Step 1 SQL dobara Run karein aur 5 sec wait karein.';
  } else if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    friendly =
      'Network/URL error: Project URL check karein (https://xxxx.supabase.co format me hona chahiye).';
  }

  const base = [code ? `[${code}]` : '', raw || 'Connection failed', hint ? `(${hint})` : '']
    .filter(Boolean)
    .join(' ');
  return friendly ? `${friendly} — Details: ${base}` : base;
}

function migrateZivokamBrand(s: StoreSettings): { next: StoreSettings; changed: boolean } {
  let changed = false;
  const next = { ...s };
  if (/^zivora$/i.test((next.storeName || '').trim())) {
    next.storeName = 'ZIVOKAM';
    changed = true;
  }
  if (/^zivora\.wholesale@upi$/i.test((next.upiId || '').trim())) {
    next.upiId = 'zivokam.wholesale@upi';
    changed = true;
  }
  if (/^zivora$/i.test((next.upiName || '').trim())) {
    next.upiName = 'ZIVOKAM';
    changed = true;
  }
  if (/^support@zivora\.in$/i.test((next.email || '').trim())) {
    next.email = 'support@zivokam.in';
    changed = true;
  }
  if (/zivora/i.test(next.copyright || '')) {
    next.copyright = next.copyright.replace(/ZIVORA/g, 'ZIVOKAM').replace(/Zivora/gi, 'Zivokam');
    changed = true;
  }
  return { next, changed };
}

function normalizeProductRow(raw: unknown): Product {
  const row = (raw || {}) as Record<string, unknown>;
  return {
    id: String(row.id || ''),
    title: String(row.title || ''),
    main_category: String(row.main_category || 'General'),
    sub_category: String(row.sub_category || ''),
    mrp: Number(row.mrp) || 0,
    price: Number(row.price) || 0,
    stock: Math.max(0, Number(row.stock) || 0),
    sizes: Array.isArray(row.sizes)
      ? row.sizes.map((s) => String(s || '').trim()).filter(Boolean)
      : [],
    images: normalizeImageList(row.images),
    color_variants: normalizeColorVariants(row.color_variants),
    material: String(row.material || ''),
    dimensions: String(row.dimensions || ''),
    care: String(row.care || ''),
    description: String(row.description || ''),
    return_policy: String(row.return_policy || ''),
    reviews: Array.isArray(row.reviews) ? (row.reviews as Product['reviews']) : [],
    ...(row.created_at ? { created_at: String(row.created_at) } : {}),
  };
}

function toDbProduct(
  prod: Product
): Omit<
  Product,
  | 'color_variants'
  | 'sellerId'
  | 'sellerShopName'
  | 'weightGrams'
  | 'approvalStatus'
  | 'rejectionReason'
  | 'noCoupons'
  | 'saleEndsAt'
> {
  const {
    color_variants: _omitVariants,
    sellerId: _s1,
    sellerShopName: _s2,
    weightGrams: _s3,
    approvalStatus: _s4,
    rejectionReason: _s5,
    noCoupons: _s6,
    saleEndsAt: _s7,
    ...rest
  } = prod;
  return rest;
}

function mergeMetadataIntoProducts(
  prodList: Product[],
  variantsMap: ProductVariantsMap,
  sellerMetaMap: ProductSellerMetaMap,
  noCouponIds: string[] = [],
  saleEndsMap: Record<string, string> = {}
): Product[] {
  const noCouponSet = new Set(noCouponIds.filter(Boolean));
  return prodList.map((p) => {
    const mappedVariants = variantsMap[p.id];
    const mappedSeller = sellerMetaMap[p.id];
    const isNoCoupon = noCouponSet.has(p.id);
    const saleEndsAt = saleEndsMap[p.id] || '';
    return {
      ...p,
      ...(Array.isArray(mappedVariants) && mappedVariants.length > 0
        ? { color_variants: mappedVariants }
        : {}),
      ...(mappedSeller
        ? {
            sellerId: mappedSeller.sellerId,
            sellerShopName: mappedSeller.sellerShopName,
            weightGrams: mappedSeller.weightGrams,
            approvalStatus: mappedSeller.approvalStatus,
            rejectionReason: mappedSeller.rejectionReason,
          }
        : {}),
      ...(isNoCoupon ? { noCoupons: true } : { noCoupons: false }),
      ...(saleEndsAt ? { saleEndsAt } : { saleEndsAt: '' }),
    };
  });
}

export default function App() {
  /* =========================
   * BOOT CLOUD & CACHE CHECK
   * ========================= */
  const envSupabaseUrl = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
  const envSupabaseKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  let savedSbUrl = '';
  let savedSbKey = '';
  let hasLocalProdsOnBoot = false;
  try {
    savedSbUrl = localStorage.getItem(STORAGE_KEYS.SB_URL) || '';
    savedSbKey = localStorage.getItem(STORAGE_KEYS.SB_KEY) || '';
    hasLocalProdsOnBoot = Boolean(localStorage.getItem(STORAGE_KEYS.PRODUCTS));
  } catch {
    // Ignore storage access errors
  }
  const hasBootCloudCreds = Boolean(
    (envSupabaseUrl || savedSbUrl) && (envSupabaseKey || savedSbKey)
  );
  const hadLocalProductsOnBootRef = useRef(hasLocalProdsOnBoot);

  /* =========================
   * PERSISTENT APPLICATION STATE
   * ========================= */
  const [categories, setCategories] = useState<Category[]>(() =>
    loadJson(STORAGE_KEYS.CATEGORIES, INITIAL_CATEGORIES)
  );
  const [productVariantsMap, setProductVariantsMap] = useState<ProductVariantsMap>(() =>
    loadJson(STORAGE_KEYS.PRODUCT_VARIANTS, {})
  );
  const [productSellerMetaMap, setProductSellerMetaMap] = useState<ProductSellerMetaMap>(() =>
    loadJson(STORAGE_KEYS.PRODUCT_SELLER_META, {})
  );
  const [noCouponProductIds, setNoCouponProductIds] = useState<string[]>(() => {
    const raw = loadJson<unknown>(STORAGE_KEYS.NO_COUPON_PRODUCTS, []);
    return Array.isArray(raw) ? raw.map((x) => String(x || '').trim()).filter(Boolean) : [];
  });
  const [productSaleEndsMap, setProductSaleEndsMap] = useState<Record<string, string>>(() => {
    const raw = loadJson<unknown>(STORAGE_KEYS.PRODUCT_SALE_ENDS, {});
    return raw && typeof raw === 'object' ? (raw as Record<string, string>) : {};
  });
  const [products, setProducts] = useState<Product[]>(() => {
    const cachedProds = loadJson(STORAGE_KEYS.PRODUCTS, hasBootCloudCreds ? [] : INITIAL_PRODUCTS);
    const cachedVariants = loadJson<ProductVariantsMap>(STORAGE_KEYS.PRODUCT_VARIANTS, {});
    const cachedSellerMeta = loadJson<ProductSellerMetaMap>(STORAGE_KEYS.PRODUCT_SELLER_META, {});
    const cachedNoCouponRaw = loadJson<unknown>(STORAGE_KEYS.NO_COUPON_PRODUCTS, []);
    const cachedNoCouponIds = Array.isArray(cachedNoCouponRaw)
      ? cachedNoCouponRaw.map((x) => String(x || '').trim()).filter(Boolean)
      : [];
    const cachedSaleEndsRaw = loadJson<unknown>(STORAGE_KEYS.PRODUCT_SALE_ENDS, {});
    const cachedSaleEnds =
      cachedSaleEndsRaw && typeof cachedSaleEndsRaw === 'object'
        ? (cachedSaleEndsRaw as Record<string, string>)
        : {};
    return mergeMetadataIntoProducts(
      cachedProds,
      cachedVariants,
      cachedSellerMeta,
      cachedNoCouponIds,
      cachedSaleEnds
    );
  });
  const [orderMetaMap, setOrderMetaMap] = useState<OrderMetaMap>(() =>
    loadJson(STORAGE_KEYS.ORDER_META, {})
  );
  const [walletBalances, setWalletBalances] = useState<WalletBalanceMap>(() =>
    loadJson(STORAGE_KEYS.WALLETS, {})
  );
  const [referralRecords, setReferralRecords] = useState<ReferralRecord[]>(() =>
    loadJson(STORAGE_KEYS.REFERRALS, [])
  );
  const [deviceGuard, setDeviceGuard] = useState<DeviceGuardState>(() => getDeviceGuardState());
  const [pendingReferralCode, setPendingReferralCode] = useState<string>(() => {
    try {
      return (localStorage.getItem(STORAGE_KEYS.PENDING_REF) || '').trim().toUpperCase();
    } catch {
      return '';
    }
  });
  const [orders, setOrders] = useState<OrderRecord[]>(() => {
    const cachedOrders = loadJson<OrderRecord[]>(STORAGE_KEYS.ORDERS, []);
    const cachedTracking = loadJson<OrderTrackingMap>(STORAGE_KEYS.ORDER_TRACKING, {});
    const cachedMeta = loadJson<OrderMetaMap>(STORAGE_KEYS.ORDER_META, {});
    return cachedOrders.map((o) => {
      const t = cachedTracking[o.id];
      const m = cachedMeta[o.id];
      return {
        ...o,
        ...(t
          ? {
              courier_name: o.courier_name || t.courier_name || '',
              tracking_id: o.tracking_id || t.tracking_id || '',
              tracking_url: o.tracking_url || t.tracking_url || '',
              shipped_at: o.shipped_at || t.shipped_at,
            }
          : {}),
        ...(m
          ? {
              coupon_codes: o.coupon_codes?.length ? o.coupon_codes : m.couponCodes,
              base_shipping: o.base_shipping ?? m.baseShipping,
              cod_fee: o.cod_fee ?? m.codFee,
              wallet_used: o.wallet_used ?? m.walletUsed,
              referral_code: o.referral_code || m.referralCode,
              referrer_phone: o.referrer_phone || m.referrerPhone,
            }
          : {}),
      };
    });
  });
  const [coupons, setCoupons] = useState<CouponCode[]>(() =>
    loadJson(STORAGE_KEYS.COUPONS, INITIAL_COUPONS)
  );
  const [settings, setSettings] = useState<StoreSettings>(
    () =>
      migrateZivokamBrand({
        ...INITIAL_SETTINGS,
        ...loadJson(STORAGE_KEYS.SETTINGS, INITIAL_SETTINGS),
      }).next
  );
  const [lifecycleConfig, setLifecycleConfig] = useState<LifecycleConfig>(() => ({
    ...DEFAULT_LIFECYCLE_CONFIG,
    ...loadJson(STORAGE_KEYS.LIFECYCLE_CONFIG, DEFAULT_LIFECYCLE_CONFIG),
  }));
  const [marketplaceConfig, setMarketplaceConfig] = useState<MarketplaceConfig>(() => ({
    ...DEFAULT_MARKETPLACE_CONFIG,
    ...loadJson(STORAGE_KEYS.MARKETPLACE_CONFIG, DEFAULT_MARKETPLACE_CONFIG),
  }));
  const [sellers, setSellers] = useState<SellerAccount[]>(() =>
    loadJson(STORAGE_KEYS.SELLERS, [])
  );
  const [sellerSession, setSellerSession] = useState<SellerSession | null>(() =>
    loadJson(STORAGE_KEYS.SELLER_SESSION, null)
  );
  const [categoryRequests, setCategoryRequests] = useState<SellerCategoryRequest[]>(() =>
    loadJson(STORAGE_KEYS.CATEGORY_REQUESTS, [])
  );
  const [sellerFulfillments, setSellerFulfillments] = useState<SellerOrderFulfillmentMap>(() =>
    loadJson(STORAGE_KEYS.SELLER_FULFILLMENTS, {})
  );
  const [sellerLedger, setSellerLedger] = useState<SellerLedgerEntry[]>(() =>
    loadJson(STORAGE_KEYS.SELLER_LEDGER, [])
  );
  const [sellerHelpTickets, setSellerHelpTickets] = useState<SellerHelpTicket[]>(() =>
    loadJson(STORAGE_KEYS.SELLER_HELP_TICKETS, [])
  );
  const [cart, setCart] = useState<CartItem[]>(() => loadJson(STORAGE_KEYS.CART, []));
  const [user, setUser] = useState<CustomerUser | null>(() => loadJson(STORAGE_KEYS.USER, null));
  const [structuredAddress, setStructuredAddress] = useState<StructuredAddress>(() => ({
    ...EMPTY_STRUCTURED_ADDRESS,
    ...loadJson(STORAGE_KEYS.ADDRESS_OBJ, EMPTY_STRUCTURED_ADDRESS),
  }));
  const [tickets, setTickets] = useState<SupportTicket[]>(() =>
    loadJson(STORAGE_KEYS.SUPPORT_TICKETS, [])
  );
  const [returnRequests, setReturnRequests] = useState<ReturnRequest[]>(() =>
    loadJson(STORAGE_KEYS.RETURN_REQUESTS, [])
  );
  const [visitedCustomers, setVisitedCustomers] = useState<VisitedCustomer[]>(() =>
    loadJson(STORAGE_KEYS.VISITED_CUSTOMERS, [])
  );
  const [deletedCustomers, setDeletedCustomers] = useState<string[]>(() =>
    loadJson(STORAGE_KEYS.DELETED_CUSTOMERS, [])
  );
  const [orderTrackingMap, setOrderTrackingMap] = useState<OrderTrackingMap>(() =>
    loadJson(STORAGE_KEYS.ORDER_TRACKING, {})
  );
  const [customerAddresses, setCustomerAddresses] = useState<CustomerAddressBook>(() =>
    loadJson(STORAGE_KEYS.SAVED_ADDRESSES, {})
  );
  const [stockNotifyRequests, setStockNotifyRequests] = useState<StockNotifyMap>(() =>
    loadJson(STORAGE_KEYS.STOCK_NOTIFY_REQUESTS, {})
  );

  /* =========================
   * SUPABASE CLOUD STATE
   * ========================= */
  const [supabaseUrl, setSupabaseUrl] = useState<string>(() => envSupabaseUrl || savedSbUrl);
  const [supabaseKey, setSupabaseKey] = useState<string>(() => envSupabaseKey || savedSbKey);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [cloudBooting, setCloudBooting] = useState<boolean>(
    () => hasBootCloudCreds && !hasLocalProdsOnBoot
  );
  const [cloudError, setCloudError] = useState('');
  const sbClientRef = useRef<SupabaseClient | null>(null);
  const cloudPullEpochRef = useRef(0);
  const pendingSavedProductsRef = useRef<
    Map<string, { product: Product; expiresAt: number }>
  >(new Map());
  const pendingSavedOrdersRef = useRef<
    Map<string, { order: OrderRecord; expiresAt: number }>
  >(new Map());

  /* =========================
   * UI / FILTER / MODAL STATE
   * ========================= */
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [activeSubcategory, setActiveSubcategory] = useState<string>('ALL');
  const [activeSellerFilter, setActiveSellerFilter] = useState<string>('ALL');
  const [priceFilter, setPriceFilter] = useState<PriceFilterKey>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [lang, setLang] = useState<AppLang>(() => loadSavedLang());

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedProductInitialColorId, setSelectedProductInitialColorId] = useState<string>('');
  const [cardActiveColorIdMap, setCardActiveColorIdMap] = useState<Record<string, string>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [reopenCartAfterLogin, setReopenCartAfterLogin] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<CouponCode | null>(null);
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [referModalOpen, setReferModalOpen] = useState(false);
  const [sellerPortalOpen, setSellerPortalOpen] = useState(false);
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [policyTab, setPolicyTab] = useState<PolicyTabKey>('all');
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);

  const [adminMode, setAdminMode] = useState(false);
  const [heroBgRatio, setHeroBgRatio] = useState<number>(2.5);
  const [adminPassModalOpen, setAdminPassModalOpen] = useState(false);
  const [notifyPromptProduct, setNotifyPromptProduct] = useState<Product | null>(null);
  const [notifyGuestName, setNotifyGuestName] = useState('');
  const [notifyGuestPhone, setNotifyGuestPhone] = useState('');
  const tapStateRef = useRef<{ count: number; timer: number | null }>({ count: 0, timer: null });

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  /* =========================
   * SYNC CSS THEME & STORAGE
   * ========================= */
  useEffect(() => {
    const brand = settings.brandColor || '#ea580c';
    document.documentElement.style.setProperty('--brand-color', brand);
    document.documentElement.style.setProperty('--brand-hover', darkenHex(brand, 20));
    document.documentElement.style.setProperty('--brand-soft', `${brand}14`);
    document.title = `${settings.storeName} — ${settings.storeTagline}`;
    saveJson(STORAGE_KEYS.SETTINGS, settings);
  }, [settings]);

  useEffect(() => saveJson(STORAGE_KEYS.CATEGORIES, categories), [categories]);
  useEffect(() => {
    if (!cloudBooting) {
      saveJson(STORAGE_KEYS.PRODUCTS, products);
    }
  }, [products, cloudBooting]);
  useEffect(() => saveJson(STORAGE_KEYS.ORDERS, orders), [orders]);
  useEffect(() => saveJson(STORAGE_KEYS.COUPONS, coupons), [coupons]);
  useEffect(() => saveJson(STORAGE_KEYS.LIFECYCLE_CONFIG, lifecycleConfig), [lifecycleConfig]);
  useEffect(() => saveJson(STORAGE_KEYS.CART, cart), [cart]);
  useEffect(() => saveJson(STORAGE_KEYS.USER, user), [user]);
  useEffect(() => saveJson(STORAGE_KEYS.ADDRESS_OBJ, structuredAddress), [structuredAddress]);
  useEffect(() => saveJson(STORAGE_KEYS.SUPPORT_TICKETS, tickets), [tickets]);
  useEffect(
    () => saveJson(STORAGE_KEYS.RETURN_REQUESTS, stripMediaForLocalStorage(returnRequests)),
    [returnRequests]
  );
  useEffect(() => saveJson(STORAGE_KEYS.VISITED_CUSTOMERS, visitedCustomers), [visitedCustomers]);
  useEffect(() => saveJson(STORAGE_KEYS.DELETED_CUSTOMERS, deletedCustomers), [deletedCustomers]);
  useEffect(() => saveJson(STORAGE_KEYS.ORDER_TRACKING, orderTrackingMap), [orderTrackingMap]);
  useEffect(() => saveJson(STORAGE_KEYS.PRODUCT_VARIANTS, productVariantsMap), [productVariantsMap]);
  useEffect(
    () => saveJson(STORAGE_KEYS.PRODUCT_SELLER_META, productSellerMetaMap),
    [productSellerMetaMap]
  );
  useEffect(
    () => saveJson(STORAGE_KEYS.NO_COUPON_PRODUCTS, noCouponProductIds),
    [noCouponProductIds]
  );
  useEffect(
    () => saveJson(STORAGE_KEYS.PRODUCT_SALE_ENDS, productSaleEndsMap),
    [productSaleEndsMap]
  );
  useEffect(() => saveJson(STORAGE_KEYS.MARKETPLACE_CONFIG, marketplaceConfig), [marketplaceConfig]);
  useEffect(() => saveJson(STORAGE_KEYS.SELLERS, sellers), [sellers]);
  useEffect(() => saveJson(STORAGE_KEYS.SELLER_SESSION, sellerSession), [sellerSession]);
  useEffect(() => saveJson(STORAGE_KEYS.CATEGORY_REQUESTS, categoryRequests), [categoryRequests]);
  useEffect(
    () => saveJson(STORAGE_KEYS.SELLER_FULFILLMENTS, sellerFulfillments),
    [sellerFulfillments]
  );
  useEffect(() => saveJson(STORAGE_KEYS.SELLER_LEDGER, sellerLedger), [sellerLedger]);
  useEffect(
    () => saveJson(STORAGE_KEYS.SELLER_HELP_TICKETS, sellerHelpTickets),
    [sellerHelpTickets]
  );
  useEffect(() => saveJson(STORAGE_KEYS.SAVED_ADDRESSES, customerAddresses), [customerAddresses]);
  useEffect(
    () => saveJson(STORAGE_KEYS.STOCK_NOTIFY_REQUESTS, stockNotifyRequests),
    [stockNotifyRequests]
  );
  useEffect(() => saveJson(STORAGE_KEYS.ORDER_META, orderMetaMap), [orderMetaMap]);
  useEffect(() => saveJson(STORAGE_KEYS.WALLETS, walletBalances), [walletBalances]);
  useEffect(() => saveJson(STORAGE_KEYS.REFERRALS, referralRecords), [referralRecords]);
  useEffect(() => {
    try {
      if (pendingReferralCode) {
        localStorage.setItem(STORAGE_KEYS.PENDING_REF, pendingReferralCode);
      } else {
        localStorage.removeItem(STORAGE_KEYS.PENDING_REF);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [pendingReferralCode]);
  useEffect(() => saveLang(lang), [lang]);

  /* =========================
   * META PIXEL TRACKING
   * ========================= */
  useEffect(() => {
    initMetaPixel(settings.metaPixelId);
  }, [settings.metaPixelId]);

  useEffect(() => {
    if (!selectedProduct) return;
    trackMetaEvent('ViewContent', {
      content_ids: [selectedProduct.id],
      content_name: selectedProduct.title,
      content_category: selectedProduct.main_category,
      content_type: 'product',
      value: Number(selectedProduct.price || 0),
      currency: 'INR',
    });
  }, [selectedProduct]);

  const prevCartOpenRef = useRef(false);
  useEffect(() => {
    if (cartOpen && !prevCartOpenRef.current && cart.length > 0) {
      trackMetaEvent('InitiateCheckout', {
        content_ids: cart.map((c) => c.id),
        num_items: cart.reduce((sum, c) => sum + c.qty, 0),
        value: cart.reduce((sum, c) => sum + c.price * c.qty, 0),
        currency: 'INR',
      });
    }
    prevCartOpenRef.current = cartOpen;
  }, [cartOpen, cart]);

  /* =========================
   * HYDRATE RETURN PROOF MEDIA FROM INDEXEDDB
   * ========================= */
  useEffect(() => {
    let active = true;
    loadAllReturnProofsFromVault().then((vaultReqs) => {
      if (!active || !vaultReqs.length) return;
      const vaultMap = new Map(vaultReqs.map((r) => [String(r.id), r]));
      setReturnRequests((prev) => {
        const merged = prev.map((r) => vaultMap.get(String(r.id)) || r);
        const existingIds = new Set(merged.map((r) => String(r.id)));
        const extras = vaultReqs.filter((vr) => !existingIds.has(String(vr.id)));
        return [...extras, ...merged];
      });
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    hydrateDeviceGuardFromVault().then((dg) => {
      if (!active) return;
      if (user?.phone) {
        const updated = recordPhoneOnDevice(user.phone);
        setDeviceGuard(updated);
      } else {
        setDeviceGuard(dg);
      }
    });
    return () => {
      active = false;
    };
  }, [user?.phone]);

  const handledRefParamRef = useRef(false);
  useEffect(() => {
    if (handledRefParamRef.current) return;
    handledRefParamRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const refParam = (params.get('ref') || '').trim().toUpperCase();
    const decodedRef = decodePhoneFromReferralCode(refParam);
    if (refParam && decodedRef) {
      const dg = getDeviceGuardState();
      const activePhone10 = normalizePhone10(user?.phone);
      const isSameDeviceSelf =
        decodedRef === activePhone10 || dg.knownPhones.includes(decodedRef);
      if (dg.refLocked) {
        showToast(
          lang === 'hi'
            ? '⚠️ इस फ़ोन पर रेफरल लाभ पहले ही उपयोग हो चुका है (1 फ़ोन = 1 रेफरल)।'
            : '⚠️ Referral invite already used on this phone (1 referral per device).',
          'info'
        );
        return;
      }
      if (isSameDeviceSelf) {
        showToast(
          lang === 'hi'
            ? '⚠️ आप अपने ही फ़ोन पर अपना रेफरल लिंक उपयोग नहीं कर सकते।'
            : '⚠️ You cannot claim your own referral link on the same phone.',
          'error'
        );
        return;
      }
      setPendingReferralCode(refParam);
      try {
        localStorage.setItem(STORAGE_KEYS.PENDING_REF, refParam);
      } catch {
        // Ignore storage error
      }
      showToast(
        lang === 'hi'
          ? '🎁 रेफरल इनवाइट सक्रिय! पहले ऑर्डर पर WELCOME20 + ZIVO50 + ONLINE30 से ₹100 तक छूट पाएं!'
          : '🎁 Referral invite active! Use WELCOME20 + ZIVO50 + ONLINE30 to save up to ₹100 on your 1st order!',
        'success'
      );
    }
  }, [lang, showToast, user?.phone]);

  const handledDeepLinkRef = useRef(false);
  const handledSellDeepLinkRef = useRef(false);
  const trackedInitialVisitRef = useRef(false);
  const lastTrackedProductIdRef = useRef<string>('');

  // Auto-open Become a Seller portal when arriving via /sell, ?sell=1, or #sell
  useEffect(() => {
    if (handledSellDeepLinkRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const isSellPath = /^\/sell\/?$/i.test(window.location.pathname);
    const isSellQuery = params.get('sell') === '1' || params.get('sell') === 'true';
    const isSellHash = (window.location.hash || '').toLowerCase() === '#sell';
    if (isSellPath || isSellQuery || isSellHash) {
      handledSellDeepLinkRef.current = true;
      setSellerPortalOpen(true);
    }
  }, []);

  // Track unique-device visit IMMEDIATELY on page open (keepalive delivers even on quick close)
  useEffect(() => {
    if (trackedInitialVisitRef.current) return;
    trackedInitialVisitRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const isSellPath = /^\/sell\/?$/i.test(window.location.pathname);
    const isSellQuery = params.get('sell') === '1' || params.get('sell') === 'true';
    const isSellHash = (window.location.hash || '').toLowerCase() === '#sell';
    if (isSellPath || isSellQuery || isSellHash) {
      void trackLinkEvent({
        eventType: 'seller_link_visit',
        path: '/sell',
        targetLabel: 'Become a Seller (/sell)',
        supabaseClient: sbClientRef.current,
        supabaseUrl,
        supabaseKey,
      });
    } else {
      void trackLinkEvent({
        eventType: 'store_visit',
        path: window.location.pathname || '/',
        targetLabel: 'Store Homepage',
        supabaseClient: sbClientRef.current,
        supabaseUrl,
        supabaseKey,
      });
    }
  }, [supabaseUrl, supabaseKey]);

  // Track product opens (from /p/:id link clicks OR storefront card clicks)
  useEffect(() => {
    const pid = selectedProduct?.id ? String(selectedProduct.id) : '';
    if (!pid) {
      lastTrackedProductIdRef.current = '';
      return;
    }
    if (lastTrackedProductIdRef.current === pid) return;
    lastTrackedProductIdRef.current = pid;
    void trackLinkEvent({
      eventType: 'product_view',
      targetId: pid,
      targetLabel: selectedProduct?.title || pid,
      path: `/p/${encodeURIComponent(pid)}`,
      supabaseClient: sbClientRef.current,
      supabaseUrl,
      supabaseKey,
    });
  }, [selectedProduct?.id, selectedProduct?.title, supabaseUrl, supabaseKey]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedSellerId = params.get('seller');
    if (sharedSellerId) {
      setActiveSellerFilter(sharedSellerId);
    }
    if (handledDeepLinkRef.current || !products.length) return;
    const pathMatch = window.location.pathname.match(/^\/p\/([^/]+)\/?$/i);
    const sharedProdId =
      params.get('product') || (pathMatch ? decodeURIComponent(pathMatch[1]) : '');
    if (!sharedProdId) {
      handledDeepLinkRef.current = true;
      return;
    }
    const found = products.find((p) => String(p.id) === String(sharedProdId));
    if (found) {
      handledDeepLinkRef.current = true;
      setSelectedProduct(found);
    }
  }, [products]);

  useEffect(() => {
    const applyPolicyHash = () => {
      const h = (window.location.hash || '').toLowerCase();
      if (h === '#privacy-policy' || h === '#privacy') {
        setPolicyTab('privacy');
        setPolicyModalOpen(true);
      } else if (h === '#terms' || h === '#terms-and-conditions') {
        setPolicyTab('terms');
        setPolicyModalOpen(true);
      } else if (h === '#refund-policy' || h === '#refund' || h === '#cancellation') {
        setPolicyTab('refund');
        setPolicyModalOpen(true);
      } else if (h === '#shipping-policy' || h === '#shipping') {
        setPolicyTab('shipping');
        setPolicyModalOpen(true);
      } else if (h === '#contact' || h === '#contact-us') {
        setPolicyTab('contact');
        setPolicyModalOpen(true);
      }
    };
    applyPolicyHash();
    window.addEventListener('hashchange', applyPolicyHash);
    return () => window.removeEventListener('hashchange', applyPolicyHash);
  }, []);

  /* =========================
   * VISITOR TRACKING ON LOGIN
   * ========================= */
  const recordCustomerVisit = (u: CustomerUser) => {
    if (!u.phone || deletedCustomers.includes(u.phone)) return;
    const now = new Date().toISOString();
    const device = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'Mobile' : 'Desktop';
    const idx = visitedCustomers.findIndex((v) => v.phone === u.phone);
    let nextVisited: VisitedCustomer[];
    if (idx >= 0) {
      nextVisited = [...visitedCustomers];
      nextVisited[idx] = {
        ...nextVisited[idx],
        name: u.name || nextVisited[idx].name,
        visitCount: (nextVisited[idx].visitCount || 1) + 1,
        visitedAt: now,
        device,
      };
    } else {
      nextVisited = [
        {
          visitorId: `VIS-${u.phone}`,
          name: u.name,
          phone: u.phone,
          visitCount: 1,
          firstVisitAt: now,
          visitedAt: now,
          device,
        },
        ...visitedCustomers,
      ];
    }
    setVisitedCustomers(nextVisited);
    syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      nextVisited,
      returnRequests
    );
  };

  /* =========================
   * SUPABASE INTEGRATION
   * ========================= */
  const toDbOrder = (ord: OrderRecord) => {
    const {
      return_request: _omit,
      coupon_codes: _cc,
      base_shipping: _bs,
      cod_fee: _cf,
      wallet_used: _wu,
      referral_code: _rc,
      referrer_phone: _rp,
      ...rest
    } = ord;
    return rest;
  };

  const toDbOrderLegacy = (ord: OrderRecord) => {
    const {
      return_request: _omit,
      coupon_codes: _cc,
      base_shipping: _bs,
      cod_fee: _cf,
      wallet_used: _wu,
      referral_code: _rc,
      referrer_phone: _rp,
      courier_name: _c,
      tracking_id: _t,
      tracking_url: _u,
      shipped_at: _s,
      ...rest
    } = ord;
    return rest;
  };

  const isMissingColumnError = (err: unknown): boolean => {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code || '').toUpperCase()
        : '';
    const msg = extractSupabaseError(err).toLowerCase();
    return (
      code === '42703' ||
      code === 'PGRST204' ||
      msg.includes('column') ||
      msg.includes('pgrst204') ||
      msg.includes('schema cache') ||
      msg.includes('does not exist')
    );
  };

  const persistOrderUpdateToCloud = async (
    client: SupabaseClient,
    updated: OrderRecord
  ): Promise<{ ok: boolean; error: string }> => {
    const attempts: Record<string, unknown>[] = [
      toDbOrder(updated),
      toDbOrderLegacy(updated),
      {
        status: updated.status,
        cancel_reason: updated.cancel_reason || '',
        return_reason: updated.return_reason || '',
      },
      {
        status: updated.status,
      },
    ];

    let lastErr: unknown = null;
    for (let i = 0; i < attempts.length; i += 1) {
      const { data, error } = await client
        .from('zivora_orders')
        .update(attempts[i])
        .eq('id', updated.id)
        .select('id,status');

      if (!error) {
        if (Array.isArray(data) && data.length > 0) {
          return { ok: true, error: '' };
        }
        return {
          ok: false,
          error:
            'Order update was not saved (0 rows updated — check Supabase RLS UPDATE policy or order ID)',
        };
      }

      lastErr = error;
      if (!isMissingColumnError(error)) {
        return { ok: false, error: extractSupabaseError(error) };
      }
    }

    return { ok: false, error: extractSupabaseError(lastErr) };
  };

  const mergeTrackingIntoOrders = (
    ordList: OrderRecord[],
    trackingMap: OrderTrackingMap,
    metaMap: OrderMetaMap = orderMetaMap
  ): OrderRecord[] =>
    ordList.map((o) => {
      const t = trackingMap[o.id];
      const m = metaMap[o.id];
      if (!t && !m) return o;
      return {
        ...o,
        ...(t
          ? {
              courier_name: o.courier_name || t.courier_name || '',
              tracking_id: o.tracking_id || t.tracking_id || '',
              tracking_url: o.tracking_url || t.tracking_url || '',
              shipped_at: o.shipped_at || t.shipped_at,
            }
          : {}),
        ...(m
          ? {
              coupon_codes: o.coupon_codes?.length ? o.coupon_codes : m.couponCodes,
              base_shipping: o.base_shipping ?? m.baseShipping,
              cod_fee: o.cod_fee ?? m.codFee,
              wallet_used: o.wallet_used ?? m.walletUsed,
              referral_code: o.referral_code || m.referralCode,
              referrer_phone: o.referrer_phone || m.referrerPhone,
            }
          : {}),
      };
    });

  const compactReturnRequestsForCloud = (reqs: ReturnRequest[]): ReturnRequest[] =>
    reqs.map((r) => ({
      ...r,
      // Keep light thumbnail data under ~200KB per photo and omit multi-MB video blob from JSONB row
      photoPreviews: (r.photoPreviews || []).map((p) => ({
        ...p,
        dataUrl: p.dataUrl && p.dataUrl.length <= 260_000 ? p.dataUrl : '',
      })),
      videoDataUrl: '',
    }));

  const marketplaceSnapshotRef = useRef({
    marketplaceConfig,
    sellers,
    productSellerMetaMap,
    categoryRequests,
    sellerFulfillments,
    sellerLedger,
    sellerHelpTickets,
  });
  marketplaceSnapshotRef.current = {
    marketplaceConfig,
    sellers,
    productSellerMetaMap,
    categoryRequests,
    sellerFulfillments,
    sellerLedger,
    sellerHelpTickets,
  };

  const walletReferralSnapshotRef = useRef({
    orderMetaMap,
    walletBalances,
    referralRecords,
  });
  walletReferralSnapshotRef.current = {
    orderMetaMap,
    walletBalances,
    referralRecords,
  };

  const noCouponIdsRef = useRef<string[]>(noCouponProductIds);
  noCouponIdsRef.current = noCouponProductIds;

  const productSaleEndsRef = useRef<Record<string, string>>(productSaleEndsMap);
  productSaleEndsRef.current = productSaleEndsMap;

  const pullFromCloudWithClient = useCallback(
    async (client: SupabaseClient, silent = false) => {
      const pullEpoch = cloudPullEpochRef.current;
      try {
        const [
          { data: stateRow, error: stateErr },
          { data: prodRows, error: prodErr },
          { data: ordRows, error: ordErr },
        ] = await Promise.all([
          client.from('zivora_store_state').select('*').eq('id', 1).maybeSingle(),
          client.from('zivora_products').select('*').order('created_at', { ascending: false }),
          client.from('zivora_orders').select('*').order('created_at', { ascending: false }),
        ]);

        // Discard stale background pull if a newer local save/delete started mid-flight
        if (pullEpoch !== cloudPullEpochRef.current) {
          return;
        }

        if (stateErr) throw stateErr;
        if (prodErr) throw prodErr;
        if (ordErr) throw ordErr;

        let latestTrackingMap: OrderTrackingMap = {};
        let latestVariantsMap: ProductVariantsMap = {};
        let latestSellerMetaMap: ProductSellerMetaMap = marketplaceSnapshotRef.current.productSellerMetaMap;
        let latestNoCouponIds: string[] = noCouponIdsRef.current;
        let latestSaleEndsMap: Record<string, string> = productSaleEndsRef.current;
        let latestOrderMetaMap: OrderMetaMap = walletReferralSnapshotRef.current.orderMetaMap;
        if (stateRow?.payload) {
          const p = stateRow.payload as {
            categories?: Category[];
            coupons?: CouponCode[];
            settings?: StoreSettings;
            lifecycleConfig?: LifecycleConfig;
            tickets?: SupportTicket[];
            visitedCustomers?: VisitedCustomer[];
            returnRequests?: ReturnRequest[];
            orderTrackingMap?: OrderTrackingMap;
            customerAddresses?: CustomerAddressBook;
            stockNotifyRequests?: StockNotifyMap;
            productVariantsMap?: ProductVariantsMap;
            noCouponProductIds?: string[];
            productSaleEndsMap?: Record<string, string>;
            marketplaceConfig?: MarketplaceConfig;
            sellers?: SellerAccount[];
            productSellerMetaMap?: ProductSellerMetaMap;
            categoryRequests?: SellerCategoryRequest[];
            sellerFulfillments?: SellerOrderFulfillmentMap;
            sellerLedger?: SellerLedgerEntry[];
            sellerHelpTickets?: SellerHelpTicket[];
            orderMetaMap?: OrderMetaMap;
            walletBalances?: WalletBalanceMap;
            referralRecords?: ReferralRecord[];
          };
          if (p.categories?.length) {
            const uniqueCats = Array.from(
              new Map(p.categories.map((c) => [c.id, { ...c, subcategories: Array.from(new Set(c.subcategories || [])) }])).values()
            );
            setCategories(uniqueCats);
          }
          if (p.coupons) {
            const uniqueCoupons = Array.from(
              new Map(p.coupons.map((c) => [c.code.toUpperCase(), c])).values()
            );
            setCoupons(uniqueCoupons);
          }
          if (p.settings) {
            const { next: migratedCloudSettings, changed } = migrateZivokamBrand({
              ...INITIAL_SETTINGS,
              ...p.settings,
            });
            setSettings((prev) => {
              const merged = { ...prev, ...migratedCloudSettings };
              return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
            });
            if (changed) {
              void client
                .from('zivora_store_state')
                .upsert({
                  id: 1,
                  payload: { ...p, settings: migratedCloudSettings },
                });
            }
          }
          if (p.lifecycleConfig) {
            setLifecycleConfig((prev) => {
              const merged = { ...prev, ...p.lifecycleConfig };
              return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
            });
          }
          if (p.tickets) setTickets(p.tickets);
          if (p.visitedCustomers) setVisitedCustomers(p.visitedCustomers);
          if (p.orderTrackingMap) {
            latestTrackingMap = p.orderTrackingMap;
            setOrderTrackingMap((prev) => ({ ...prev, ...p.orderTrackingMap }));
          }
          if (p.customerAddresses && typeof p.customerAddresses === 'object') {
            setCustomerAddresses(p.customerAddresses);
          }
          if (p.stockNotifyRequests && typeof p.stockNotifyRequests === 'object') {
            setStockNotifyRequests(p.stockNotifyRequests);
          }
          if (p.productVariantsMap && typeof p.productVariantsMap === 'object') {
            const sanitized: ProductVariantsMap = {};
            Object.entries(p.productVariantsMap).forEach(([pid, arr]) => {
              const cleanArr = normalizeColorVariants(arr);
              if (cleanArr.length > 0) sanitized[pid] = cleanArr;
            });
            latestVariantsMap = sanitized;
            setProductVariantsMap(sanitized);
          }
          if (p.marketplaceConfig && typeof p.marketplaceConfig === 'object') {
            setMarketplaceConfig((prev) => ({
              ...DEFAULT_MARKETPLACE_CONFIG,
              ...prev,
              ...p.marketplaceConfig,
            }));
          }
          if (Array.isArray(p.sellers)) {
            setSellers(p.sellers);
          }
          if (p.productSellerMetaMap && typeof p.productSellerMetaMap === 'object') {
            latestSellerMetaMap = p.productSellerMetaMap;
            setProductSellerMetaMap(p.productSellerMetaMap);
          }
          if (Array.isArray(p.noCouponProductIds)) {
            latestNoCouponIds = Array.from(
              new Set(p.noCouponProductIds.map((x) => String(x || '').trim()).filter(Boolean))
            );
            noCouponIdsRef.current = latestNoCouponIds;
            setNoCouponProductIds(latestNoCouponIds);
          }
          if (p.productSaleEndsMap && typeof p.productSaleEndsMap === 'object') {
            const cleanEnds: Record<string, string> = {};
            Object.entries(p.productSaleEndsMap).forEach(([pid, val]) => {
              const str = String(val || '').trim();
              if (pid && str && Number.isFinite(Date.parse(str))) {
                cleanEnds[pid] = str;
              }
            });
            latestSaleEndsMap = cleanEnds;
            productSaleEndsRef.current = cleanEnds;
            setProductSaleEndsMap(cleanEnds);
          }
          if (Array.isArray(p.categoryRequests)) {
            setCategoryRequests(p.categoryRequests);
          }
          if (p.sellerFulfillments && typeof p.sellerFulfillments === 'object') {
            setSellerFulfillments(p.sellerFulfillments);
          }
          if (Array.isArray(p.sellerLedger)) {
            setSellerLedger(p.sellerLedger);
          }
          if (Array.isArray(p.sellerHelpTickets)) {
            setSellerHelpTickets(p.sellerHelpTickets);
          }
          if (p.orderMetaMap && typeof p.orderMetaMap === 'object') {
            latestOrderMetaMap = { ...latestOrderMetaMap, ...p.orderMetaMap };
            setOrderMetaMap((prev) => ({ ...prev, ...p.orderMetaMap }));
          }
          if (p.walletBalances && typeof p.walletBalances === 'object') {
            setWalletBalances(p.walletBalances);
          }
          if (Array.isArray(p.referralRecords)) {
            setReferralRecords(p.referralRecords);
          }
          if (p.returnRequests) {
            setReturnRequests((prev) => {
              const localMap = new Map(prev.map((r) => [String(r.id), r]));
              return p.returnRequests!.map((cr) => {
                const local = localMap.get(String(cr.id));
                return local && (local.videoDataUrl || local.photoPreviews?.some((x) => x.dataUrl))
                  ? { ...cr, photoPreviews: local.photoPreviews, videoDataUrl: local.videoDataUrl }
                  : cr;
              });
            });
          }
        }
        const hasCloudStoreRow = Boolean(stateRow?.payload);
        if (Array.isArray(prodRows)) {
          if (prodRows.length > 0 || hasCloudStoreRow) {
            const nowMs = Date.now();
            const normalizedCloud = mergeMetadataIntoProducts(
              prodRows.map(normalizeProductRow),
              latestVariantsMap,
              latestSellerMetaMap,
              latestNoCouponIds,
              latestSaleEndsMap
            );
            const cloudIds = new Set(normalizedCloud.map((cp) => cp.id));

            // Keep recently saved local edits intact for 20s against lagging realtime echoes
            const mergedCloud = normalizedCloud.map((cp) => {
              const pending = pendingSavedProductsRef.current.get(cp.id);
              if (!pending) return cp;
              if (pending.expiresAt <= nowMs) {
                pendingSavedProductsRef.current.delete(cp.id);
                return cp;
              }
              return pending.product;
            });

            const missingPending: Product[] = [];
            pendingSavedProductsRef.current.forEach((pending, pid) => {
              if (pending.expiresAt <= nowMs) {
                pendingSavedProductsRef.current.delete(pid);
              } else if (!cloudIds.has(pid)) {
                missingPending.push(pending.product);
              }
            });

            const combinedProducts = [...missingPending, ...mergedCloud];
            const uniqueProducts = Array.from(
              new Map(
                combinedProducts.map((item, i) => [item.id || `prod-${i}`, item])
              ).values()
            );
            setProducts(uniqueProducts);
          } else if (!hadLocalProductsOnBootRef.current) {
            setProducts((prev) => (prev.length ? prev : INITIAL_PRODUCTS));
          }
        }
        if (Array.isArray(ordRows)) {
          if (ordRows.length > 0 || hasCloudStoreRow) {
            const mergedOrds = mergeTrackingIntoOrders(
              ordRows as OrderRecord[],
              latestTrackingMap,
              latestOrderMetaMap
            );
            const nowOrdMs = Date.now();
            const uniqueOrders = Array.from(
              new Map(mergedOrds.map((o, i) => [o.id || `ord-${i}`, o])).values()
            ).map((co) => {
              const pending = pendingSavedOrdersRef.current.get(co.id);
              if (!pending) return co;
              if (pending.expiresAt <= nowOrdMs) {
                pendingSavedOrdersRef.current.delete(co.id);
                return co;
              }
              if (
                co.status === pending.order.status &&
                (co.cancel_reason || '') === (pending.order.cancel_reason || '') &&
                (co.cancelled_by || '') === (pending.order.cancelled_by || '') &&
                (co.tracking_id || '') === (pending.order.tracking_id || '')
              ) {
                pendingSavedOrdersRef.current.delete(co.id);
                return { ...pending.order, ...co };
              }
              return pending.order;
            });
            setOrders(uniqueOrders);
          } else if (
            Object.keys(latestTrackingMap).length > 0 ||
            Object.keys(latestOrderMetaMap).length > 0
          ) {
            setOrders((prev) =>
              mergeTrackingIntoOrders(prev, latestTrackingMap, latestOrderMetaMap)
            );
          }
        }
        setCloudError('');
        if (!silent) {
          showToast('Live cloud store synced!', 'success');
        }
      } catch (err) {
        const msg = extractSupabaseError(err);
        if (!hadLocalProductsOnBootRef.current) {
          setProducts((prev) => (prev.length ? prev : INITIAL_PRODUCTS));
        }
        if (!silent) {
          setCloudError(msg);
          showToast(`Cloud sync failed: ${msg}`, 'error');
        }
      }
    },
    [showToast]
  );

  const connectSupabase = useCallback(
    async (url: string, key: string, silent = false) => {
      const cleanUrl = url.trim().replace(/\/+$/, '');
      const cleanKey = key.trim();
      if (!cleanUrl || !cleanKey) {
        const msg = 'Enter both Supabase Project URL & Anon Public Key';
        setCloudBooting(false);
        if (!silent) {
          setCloudError(msg);
          showToast(msg, 'error');
        }
        return;
      }
      try {
        const parsed = new URL(cleanUrl);
        if (!/^https?:$/i.test(parsed.protocol)) {
          throw new Error('Project URL must start with https://');
        }
      } catch {
        const msg = 'Invalid Project URL. Example: https://your-project-id.supabase.co';
        setCloudBooting(false);
        if (!silent) {
          setCloudError(msg);
          showToast(msg, 'error');
        }
        return;
      }

      try {
        const client = createClient(cleanUrl, cleanKey);
        const { error } = await client.from('zivora_store_state').select('id').limit(1);
        if (error) throw error;
        sbClientRef.current = client;
        setSupabaseUrl(cleanUrl);
        setSupabaseKey(cleanKey);
        localStorage.setItem(STORAGE_KEYS.SB_URL, cleanUrl);
        localStorage.setItem(STORAGE_KEYS.SB_KEY, cleanKey);
        setCloudError('');
        setCloudConnected(true);
        await pullFromCloudWithClient(client, silent);
        if (!silent) showToast('Connected to Supabase Live Cloud!', 'success');
      } catch (err) {
        const msg = extractSupabaseError(err);
        setCloudConnected(false);
        sbClientRef.current = null;
        setCloudError(msg);
        if (!hadLocalProductsOnBootRef.current) {
          setProducts((prev) => (prev.length ? prev : INITIAL_PRODUCTS));
        }
        if (!silent) {
          showToast(`Supabase Error: ${msg}`, 'error');
        }
      } finally {
        setCloudBooting(false);
      }
    },
    [pullFromCloudWithClient, showToast]
  );

  useEffect(() => {
    if (supabaseUrl && supabaseKey) {
      connectSupabase(supabaseUrl, supabaseKey, true);
    }
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep products, orders & store state live across multiple customer & admin devices
  useEffect(() => {
    if (!cloudConnected || !sbClientRef.current) return;
    const client = sbClientRef.current;

    const channel = client
      .channel('zivora-live-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'zivora_orders' },
        () => {
          pullFromCloudWithClient(client, true);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'zivora_products' },
        () => {
          pullFromCloudWithClient(client, true);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'zivora_store_state' },
        () => {
          pullFromCloudWithClient(client, true);
        }
      )
      .subscribe();

    const intervalId = window.setInterval(() => {
      if (sbClientRef.current) {
        pullFromCloudWithClient(sbClientRef.current, true);
      }
    }, 25000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && sbClientRef.current) {
        pullFromCloudWithClient(sbClientRef.current, true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      client.removeChannel(channel);
    };
  }, [cloudConnected, pullFromCloudWithClient]);

  const syncStoreStateToCloud = async (
    nextCats = categories,
    nextCoupons = coupons,
    nextSettings = settings,
    nextLifecycle = lifecycleConfig,
    nextTickets = tickets,
    nextVisited = visitedCustomers,
    nextReturns = returnRequests,
    nextTrackingMap = orderTrackingMap,
    nextCustomerAddresses = customerAddresses,
    nextStockNotifyRequests = stockNotifyRequests,
    nextProductVariants = productVariantsMap,
    marketplaceOverrides?: {
      marketplaceConfig?: MarketplaceConfig;
      sellers?: SellerAccount[];
      productSellerMetaMap?: ProductSellerMetaMap;
      categoryRequests?: SellerCategoryRequest[];
      sellerFulfillments?: SellerOrderFulfillmentMap;
      sellerLedger?: SellerLedgerEntry[];
      sellerHelpTickets?: SellerHelpTicket[];
    },
    walletReferralOverrides?: {
      orderMetaMap?: OrderMetaMap;
      walletBalances?: WalletBalanceMap;
      referralRecords?: ReferralRecord[];
    }
  ) => {
    const client = sbClientRef.current;
    if (!client) return;
    const snap = marketplaceSnapshotRef.current;
    const wrSnap = walletReferralSnapshotRef.current;
    try {
      const { error } = await client.from('zivora_store_state').upsert({
        id: 1,
        payload: {
          categories: nextCats,
          coupons: nextCoupons,
          settings: nextSettings,
          lifecycleConfig: nextLifecycle,
          tickets: nextTickets,
          visitedCustomers: nextVisited,
          returnRequests: compactReturnRequestsForCloud(nextReturns),
          orderTrackingMap: nextTrackingMap,
          customerAddresses: nextCustomerAddresses,
          stockNotifyRequests: nextStockNotifyRequests,
          productVariantsMap: nextProductVariants,
          noCouponProductIds: noCouponIdsRef.current,
          productSaleEndsMap: productSaleEndsRef.current,
          marketplaceConfig: marketplaceOverrides?.marketplaceConfig ?? snap.marketplaceConfig,
          sellers: marketplaceOverrides?.sellers ?? snap.sellers,
          productSellerMetaMap:
            marketplaceOverrides?.productSellerMetaMap ?? snap.productSellerMetaMap,
          categoryRequests: marketplaceOverrides?.categoryRequests ?? snap.categoryRequests,
          sellerFulfillments: marketplaceOverrides?.sellerFulfillments ?? snap.sellerFulfillments,
          sellerLedger: marketplaceOverrides?.sellerLedger ?? snap.sellerLedger,
          sellerHelpTickets: marketplaceOverrides?.sellerHelpTickets ?? snap.sellerHelpTickets,
          orderMetaMap: walletReferralOverrides?.orderMetaMap ?? wrSnap.orderMetaMap,
          walletBalances: walletReferralOverrides?.walletBalances ?? wrSnap.walletBalances,
          referralRecords: walletReferralOverrides?.referralRecords ?? wrSnap.referralRecords,
        },
      });
      if (error) {
        setCloudError(extractSupabaseError(error));
      }
    } catch (err) {
      setCloudError(extractSupabaseError(err));
    }
  };

  const pushAllToCloud = async () => {
    const client = sbClientRef.current;
    if (!client) {
      showToast('Connect Supabase first', 'error');
      return;
    }
    try {
      const { error: stateErr } = await client.from('zivora_store_state').upsert({
        id: 1,
        payload: {
          categories,
          coupons,
          settings,
          lifecycleConfig,
          tickets,
          visitedCustomers,
          returnRequests: compactReturnRequestsForCloud(returnRequests),
          orderTrackingMap,
          customerAddresses,
          stockNotifyRequests,
          productVariantsMap,
          noCouponProductIds: noCouponIdsRef.current,
          productSaleEndsMap: productSaleEndsRef.current,
          marketplaceConfig,
          sellers,
          productSellerMetaMap,
          categoryRequests,
          sellerFulfillments,
          sellerLedger,
          sellerHelpTickets,
          orderMetaMap,
          walletBalances,
          referralRecords,
        },
      });
      if (stateErr) throw stateErr;

      if (products.length) {
        const { error: prodErr } = await client
          .from('zivora_products')
          .upsert(products.map(toDbProduct));
        if (prodErr) throw prodErr;
      }
      if (orders.length) {
        const { error: ordErr } = await client.from('zivora_orders').upsert(orders.map(toDbOrder));
        if (ordErr) {
          const msg = extractSupabaseError(ordErr).toLowerCase();
          if (msg.includes('column') || msg.includes('pgrst204') || msg.includes('schema cache')) {
            const { error: legacyErr } = await client
              .from('zivora_orders')
              .upsert(orders.map(toDbOrderLegacy));
            if (legacyErr) throw legacyErr;
          } else {
            throw ordErr;
          }
        }
      }
      setCloudError('');
      showToast('Full local store pushed to Supabase Cloud', 'success');
    } catch (err) {
      const msg = extractSupabaseError(err);
      setCloudError(msg);
      showToast(`Push failed: ${msg}`, 'error');
    }
  };

  /* =========================
   * CART & ORDER HANDLERS
   * ========================= */
  const handleAddToCart = (
    productId: string,
    qty: number,
    goToCart: boolean,
    options?: { size?: string; color?: string; colorHex?: string; image?: string }
  ) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    if (Number(prod.stock) <= 0) {
      showToast(
        lang === 'hi' ? 'माफ़ कीजिए, यह सामान स्टॉक में नहीं है' : 'Sorry, item is Out of Stock',
        'error'
      );
      return;
    }

    const firstVariant = prod.color_variants?.[0];
    const cleanSize = String(options?.size ?? prod.sizes?.[0] ?? '').trim();
    const cleanColor = String(options?.color ?? firstVariant?.name ?? '').trim();
    const cleanHex = String(options?.colorHex ?? firstVariant?.hex ?? '').trim();
    const cleanImage = String(
      options?.image || firstVariant?.images?.[0] || prod.images?.[0] || ''
    ).trim();

    const targetKey = getCartItemKey({
      id: prod.id,
      selectedColor: cleanColor,
      selectedSize: cleanSize,
    });

    setCart((prev) => {
      const totalExistingForProd = prev
        .filter((c) => c.id === prod.id)
        .reduce((sum, c) => sum + Number(c.qty || 0), 0);
      const maxAddable = Math.max(0, Number(prod.stock) - totalExistingForProd);
      if (maxAddable <= 0) {
        showToast(
          lang === 'hi'
            ? `स्टॉक में केवल ${prod.stock} पीस उपलब्ध हैं`
            : `Only ${prod.stock} units available in stock`,
          'error'
        );
        return prev;
      }
      const addQty = Math.min(maxAddable, Math.max(1, qty));
      const idx = prev.findIndex((c) => getCartItemKey(c) === targetKey);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = {
          ...copy[idx],
          qty: copy[idx].qty + addQty,
          ...(cleanImage ? { image: cleanImage } : {}),
        };
        return copy;
      }
      return [
        ...prev,
        {
          id: prod.id,
          title: prod.title,
          price: prod.price,
          image: cleanImage,
          qty: addQty,
          ...(cleanSize ? { selectedSize: cleanSize } : {}),
          ...(cleanColor ? { selectedColor: cleanColor } : {}),
          ...(cleanHex ? { selectedColorHex: cleanHex } : {}),
          ...(prod.sellerId ? { sellerId: prod.sellerId } : {}),
          ...(prod.sellerShopName ? { sellerShopName: prod.sellerShopName } : {}),
          ...(prod.weightGrams ? { weightGrams: prod.weightGrams } : {}),
          ...(prod.noCoupons ? { noCoupons: true } : {}),
        },
      ];
    });

    trackMetaEvent('AddToCart', {
      content_ids: [prod.id],
      content_name: prod.title,
      content_category: prod.main_category,
      content_type: 'product',
      value: Number(prod.price || 0) * Math.max(1, qty),
      currency: 'INR',
    });

    if (goToCart) {
      setCartOpen(true);
    } else {
      const variantTag = [cleanColor, cleanSize].filter(Boolean).join(' · ');
      showToast(
        lang === 'hi'
          ? `"${prod.title}"${variantTag ? ` (${variantTag})` : ''} कार्ट में जोड़ा गया`
          : `Added "${prod.title}"${variantTag ? ` (${variantTag})` : ''} to cart`,
        'success'
      );
    }
  };

  const handleChangeCartQty = (cartKeyOrProductId: string, delta: number) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (c) => getCartItemKey(c) === cartKeyOrProductId || c.id === cartKeyOrProductId
      );
      if (idx < 0) return prev;
      const target = prev[idx];
      const targetKey = getCartItemKey(target);
      const newQty = target.qty + delta;
      if (newQty <= 0) {
        return prev.filter((c) => getCartItemKey(c) !== targetKey);
      }
      const prod = products.find((p) => p.id === target.id);
      if (prod && delta > 0) {
        const totalForProd = prev
          .filter((c) => c.id === target.id)
          .reduce((sum, c) => sum + Number(c.qty || 0), 0);
        if (totalForProd + delta > Number(prod.stock)) {
          showToast(
            lang === 'hi'
              ? `स्टॉक में केवल ${prod.stock} पीस उपलब्ध हैं`
              : `Only ${prod.stock} units available in stock`,
            'error'
          );
          return prev;
        }
      }
      const copy = [...prev];
      copy[idx] = { ...copy[idx], qty: newQty };
      return copy;
    });
  };

  // Watch product stock changes to alert Admin in real-time when any item goes Out of Stock or Low Stock
  const prevStockMapRef = useRef<Map<string, number> | null>(null);
  useEffect(() => {
    if (!products.length) return;
    if (prevStockMapRef.current === null) {
      prevStockMapRef.current = new Map(products.map((p) => [p.id, Number(p.stock)]));
      return;
    }

    const prevMap = prevStockMapRef.current;
    const newlyOut: Product[] = [];
    const newlyLow: Product[] = [];
    const newlyRestockedForUser: Product[] = [];

    products.forEach((p) => {
      const nextStock = Number(p.stock);
      const prevStock = prevMap.get(p.id);
      if (typeof prevStock === 'number') {
        if (prevStock > 0 && nextStock <= 0) {
          newlyOut.push(p);
        } else if (prevStock > 5 && nextStock > 0 && nextStock <= 5) {
          newlyLow.push(p);
        } else if (prevStock <= 0 && nextStock > 0 && user?.phone) {
          const waiting = stockNotifyRequests[p.id] || [];
          if (waiting.some((w) => w.customerPhone === user.phone)) {
            newlyRestockedForUser.push(p);
          }
        }
      }
      prevMap.set(p.id, nextStock);
    });

    if (newlyRestockedForUser.length > 0 && !adminMode) {
      const names = newlyRestockedForUser.map((p) => p.title).join(', ');
      showToast(
        lang === 'hi'
          ? `खुशखबरी! "${names}" अब स्टॉक में आ गया है!`
          : `Good news! "${names}" is back in stock now!`,
        'success'
      );
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        try {
          new window.Notification(`${settings.storeName} — Back in Stock!`, {
            body: `${names} is back in stock. Order now before it sells out!`,
          });
        } catch {
          // Ignore browser restriction
        }
      }
    }

    if (newlyOut.length > 0) {
      const names = newlyOut.map((p) => p.title).join(', ');
      if (adminMode) {
        showToast(`⚠️ Out of Stock Alert: ${names}`, 'error');
      }
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        try {
          new window.Notification(`${settings.storeName} — Out of Stock Alert!`, {
            body: `${names} just went Out of Stock (0 left). Open Admin to restock.`,
          });
        } catch {
          // Ignore notification constructor restriction on mobile webviews
        }
      }
    } else if (newlyLow.length > 0 && adminMode) {
      const names = newlyLow.map((p) => `${p.title} (${p.stock} left)`).join(', ');
      showToast(`Low Stock Alert: ${names}`, 'info');
    }
  }, [products, adminMode, settings.storeName, showToast, stockNotifyRequests, user?.phone, lang]);

  const hasCustomerRequestedNotify = (productId: string): boolean => {
    if (!user?.phone) return false;
    const list = stockNotifyRequests[productId] || [];
    return list.some((e) => e.customerPhone === user.phone);
  };

  const submitStockNotify = (product: Product, customerName: string, customerPhone: string) => {
    const cleanName = customerName.trim() || 'Customer';
    const cleanPhone = customerPhone.trim();
    if (!/^\d{10}$/.test(cleanPhone)) return;

    const existing = stockNotifyRequests[product.id] || [];
    if (existing.some((e) => e.customerPhone === cleanPhone)) {
      showToast(t.notifyMeSuccessMsg, 'info');
      return;
    }

    const entry: StockNotifyEntry = {
      id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      productId: product.id,
      customerName: cleanName,
      customerPhone: cleanPhone,
      createdAt: new Date().toISOString(),
    };
    const nextMap: StockNotifyMap = {
      ...stockNotifyRequests,
      [product.id]: [entry, ...existing],
    };
    cloudPullEpochRef.current += 1;
    setStockNotifyRequests(nextMap);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      nextMap
    );
    showToast(t.notifyMeSuccessMsg, 'success');
  };

  const handleTriggerNotifyMe = (product: Product) => {
    if (user && /^\d{10}$/.test(user.phone)) {
      submitStockNotify(product, user.name, user.phone);
      return;
    }
    setNotifyGuestName(user?.name || '');
    setNotifyGuestPhone(user?.phone || '');
    setNotifyPromptProduct(product);
  };

  const handleClearStockNotify = (productId: string) => {
    const nextMap: StockNotifyMap = { ...stockNotifyRequests };
    delete nextMap[productId];
    cloudPullEpochRef.current += 1;
    setStockNotifyRequests(nextMap);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      nextMap
    );
    showToast('Interest waitlist cleared for product', 'info');
  };

  const handleValidateLiveStock = async (
    itemsToCheck: CartItem[]
  ): Promise<{ ok: boolean; message?: string; latestProducts?: Product[] }> => {
    if (!itemsToCheck.length) return { ok: false, message: 'Cart is empty' };

    let latestList = products;
    if (sbClientRef.current) {
      try {
        const ids = itemsToCheck.map((it) => it.id);
        const { data, error } = await sbClientRef.current
          .from('zivora_products')
          .select('id, title, stock')
          .in('id', ids);
        if (!error && Array.isArray(data) && data.length > 0) {
          const freshMap = new Map(
            data.map((row: Record<string, unknown>) => [
              String(row.id),
              Math.max(0, Number(row.stock) || 0),
            ])
          );
          latestList = products.map((p) =>
            freshMap.has(p.id) ? { ...p, stock: freshMap.get(p.id)! } : p
          );
          setProducts(latestList);
        }
      } catch {
        // Fallback to local state if temporary network glitch
      }
    }

    const qtyByProdId = new Map<string, number>();
    itemsToCheck.forEach((it) => {
      qtyByProdId.set(it.id, (qtyByProdId.get(it.id) || 0) + Number(it.qty || 0));
    });

    for (const [prodId, neededQty] of qtyByProdId.entries()) {
      const prod = latestList.find((p) => p.id === prodId);
      if (!prod) continue;
      if (Number(prod.stock) <= 0) {
        return {
          ok: false,
          message:
            lang === 'hi'
              ? `"${prod.title}" अभी Out of Stock हो गया है!`
              : `"${prod.title}" just went Out of Stock!`,
        };
      }
      if (neededQty > Number(prod.stock)) {
        return {
          ok: false,
          message:
            lang === 'hi'
              ? `"${prod.title}" के केवल ${prod.stock} पीस बचे हैं`
              : `Only ${prod.stock} unit(s) left for "${prod.title}"`,
        };
      }
    }
    return { ok: true, latestProducts: latestList };
  };

  const getSavedAddressesForPhone = (
    phone: string,
    book: CustomerAddressBook = customerAddresses,
    ordList: OrderRecord[] = orders
  ): SavedCustomerAddress[] => {
    const cleanPhone = String(phone || '').trim();
    if (!cleanPhone) return [];
    const stored = Array.isArray(book[cleanPhone]) ? [...book[cleanPhone]] : [];
    ordList.forEach((ord) => {
      if (String(ord.customer_phone || '').trim() !== cleanPhone || !ord.delivery_address) return;
      const parsed = parseFormattedAddress(
        ord.delivery_address,
        ord.customer_name || '',
        cleanPhone
      );
      if (!parsed || !parsed.house) return;
      if (!stored.some((sa) => isSameStructuredAddress(sa, parsed))) {
        stored.push({
          ...parsed,
          id: `ord-${ord.id}`,
          label: 'Previous Order',
          isDefault: stored.length === 0,
          updatedAt: ord.created_at || new Date().toISOString(),
        });
      }
    });
    return stored;
  };

  const activeUserSavedAddresses = useMemo(
    () => (user?.phone ? getSavedAddressesForPhone(user.phone, customerAddresses, orders) : []),
    [user?.phone, customerAddresses, orders]
  );

  // If saved addresses arrive from Supabase sync after login while address form is blank, pre-fill default address
  useEffect(() => {
    if (!user?.phone || !activeUserSavedAddresses.length) return;
    if (structuredAddress.house.trim() && structuredAddress.pincode.trim()) return;
    const def =
      activeUserSavedAddresses.find((a) => a.isDefault) || activeUserSavedAddresses[0];
    if (def) {
      setStructuredAddress({
        contactName: def.contactName,
        contactPhone: def.contactPhone,
        house: def.house,
        street: def.street,
        landmark: def.landmark,
        city: def.city,
        state: def.state,
        pincode: def.pincode,
      });
    }
  }, [user?.phone, activeUserSavedAddresses, structuredAddress.house, structuredAddress.pincode]);

  const saveAddressForPhone = (
    phone: string,
    addrInput: StructuredAddress & { label?: string },
    silentToast = false
  ): CustomerAddressBook => {
    const cleanPhone = String(phone || '').trim();
    if (!cleanPhone || !addrInput.house.trim()) return customerAddresses;

    const existing = Array.isArray(customerAddresses[cleanPhone])
      ? customerAddresses[cleanPhone]
      : [];
    const nowIso = new Date().toISOString();
    const cleanedStruct: StructuredAddress = {
      contactName: addrInput.contactName.trim(),
      contactPhone: addrInput.contactPhone.trim(),
      house: addrInput.house.trim(),
      street: addrInput.street.trim(),
      landmark: addrInput.landmark.trim(),
      city: addrInput.city.trim(),
      state: addrInput.state.trim(),
      pincode: addrInput.pincode.trim(),
    };

    const matchIdx = existing.findIndex((a) => isSameStructuredAddress(a, cleanedStruct));
    let nextList: SavedCustomerAddress[];
    if (matchIdx >= 0) {
      const updatedItem: SavedCustomerAddress = {
        ...existing[matchIdx],
        ...cleanedStruct,
        label: addrInput.label?.trim() || existing[matchIdx].label || 'Home',
        isDefault: true,
        updatedAt: nowIso,
      };
      nextList = [
        updatedItem,
        ...existing
          .filter((_, idx) => idx !== matchIdx)
          .map((a) => ({ ...a, isDefault: false })),
      ];
    } else {
      const newItem: SavedCustomerAddress = {
        ...cleanedStruct,
        id: `addr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        label: addrInput.label?.trim() || 'Home',
        isDefault: true,
        updatedAt: nowIso,
      };
      nextList = [newItem, ...existing.map((a) => ({ ...a, isDefault: false }))];
    }

    cloudPullEpochRef.current += 1;
    const nextBook: CustomerAddressBook = { ...customerAddresses, [cleanPhone]: nextList };
    setCustomerAddresses(nextBook);
    setStructuredAddress(cleanedStruct);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      nextBook
    );
    if (!silentToast) {
      showToast(t.addressSavedMsg, 'success');
    }
    return nextBook;
  };

  const handleDeleteSavedAddress = (addressId: string) => {
    if (!user?.phone) return;
    const cleanPhone = user.phone.trim();
    const existing = Array.isArray(customerAddresses[cleanPhone])
      ? customerAddresses[cleanPhone]
      : [];
    const nextList = existing.filter((a) => a.id !== addressId);
    cloudPullEpochRef.current += 1;
    const nextBook: CustomerAddressBook = { ...customerAddresses, [cleanPhone]: nextList };
    setCustomerAddresses(nextBook);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      nextBook
    );
    showToast(t.addressDeletedMsg, 'info');
  };

  const handleSelectSavedAddress = (addr: SavedCustomerAddress) => {
    setStructuredAddress({
      contactName: addr.contactName,
      contactPhone: addr.contactPhone,
      house: addr.house,
      street: addr.street,
      landmark: addr.landmark,
      city: addr.city,
      state: addr.state,
      pincode: addr.pincode,
    });
  };

  const handlePlaceOrder = async (payload: {
    paymentMode: 'RAZORPAY' | 'UPI' | 'COD';
    utrRef: string;
    fullAddress: string;
    subtotal: number;
    shipping: number;
    baseShipping?: number;
    codFee?: number;
    walletUsed?: number;
    discount: number;
    total: number;
    couponCode?: string;
    couponCodes?: string[];
    referralCode?: string;
  }): Promise<boolean> => {
    if (!user) return false;

    const orderPhones = Array.from(
      new Set(
        [normalizePhone10(user.phone), normalizePhone10(structuredAddress.contactPhone)].filter(
          Boolean
        )
      )
    );
    const primaryPhone10 = normalizePhone10(user.phone);

    const redeemedCodes = Array.from(
      new Set(
        (payload.couponCodes && payload.couponCodes.length > 0
          ? payload.couponCodes
          : payload.couponCode
          ? [payload.couponCode]
          : payload.discount > 0 && appliedCoupon?.code
          ? [appliedCoupon.code]
          : []
        )
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean)
      )
    );

    let nextCoupons = coupons;
    if (redeemedCodes.length > 0 && payload.discount > 0) {
      const couponEligibleSubtotal = cart.reduce((sum, item) => {
        const liveProd = products.find((p) => p.id === item.id);
        const blocked = liveProd ? Boolean(liveProd.noCoupons) : Boolean(item.noCoupons);
        return blocked ? sum : sum + Number(item.price || 0) * Number(item.qty || 0);
      }, 0);
      if (payload.discount > couponEligibleSubtotal) {
        setAppliedCoupon(null);
        showToast(
          lang === 'hi'
            ? 'इस ऑफर/कॉम्बो प्रोडक्ट पर कूपन लागू नहीं होता — कृपया बिना कूपन के ऑर्डर करें।'
            : 'Coupons cannot be applied to offer/combo items in your cart — please remove the coupon and retry.',
          'error'
        );
        return false;
      }
      for (const redeemedCode of redeemedCodes) {
        const targetCoupon = nextCoupons.find((c) => c.code.trim().toUpperCase() === redeemedCode);
        if (targetCoupon && (targetCoupon.oncePerCustomer || targetCoupon.firstOrderOnly)) {
          const usedSet = new Set(
            (targetCoupon.usedByPhones || []).map((p) => normalizePhone10(p)).filter(Boolean)
          );
          if (orderPhones.some((ph) => usedSet.has(ph))) {
            setAppliedCoupon(null);
            showToast(t.couponAlreadyUsedErr(targetCoupon.code), 'error');
            return false;
          }
          if (targetCoupon.firstOrderOnly) {
            const hasPriorOrder = orders.some((o) => {
              if (o.status === 'Cancelled') return false;
              const ordPh = normalizePhone10(o.customer_phone);
              return orderPhones.some(
                (ph) => ordPh === ph || String(o.delivery_address || '').includes(ph)
              );
            });
            if (hasPriorOrder) {
              setAppliedCoupon(null);
              showToast(t.couponFirstOrderOnlyErr(targetCoupon.code), 'error');
              return false;
            }
          }
        }
        if (targetCoupon && orderPhones.length > 0) {
          const mergedUsed = Array.from(
            new Set([
              ...(targetCoupon.usedByPhones || []).map((p) => normalizePhone10(p)).filter(Boolean),
              ...orderPhones,
            ])
          );
          nextCoupons = nextCoupons.map((c) =>
            c.code.trim().toUpperCase() === redeemedCode ? { ...c, usedByPhones: mergedUsed } : c
          );
        }
      }
    }

    // Verify stock one more time before committing order
    const stockCheck = await handleValidateLiveStock(cart);
    if (!stockCheck.ok) {
      showToast(stockCheck.message || 'Stock unavailable', 'error');
      return false;
    }

    const now = new Date().toISOString();
    const orderId = 'ZIV-' + Date.now().toString().slice(-6);
    const initialStatus: OrderStatus = payload.paymentMode === 'RAZORPAY' ? 'Confirmed' : 'Pending';

    // Validate Shopping Wallet deduction
    const availableWallet = primaryPhone10 ? Number(walletBalances[primaryPhone10] || 0) : 0;
    const requestedWallet = Math.max(0, Math.round(Number(payload.walletUsed || 0)));
    const appliedWallet = Math.min(availableWallet, requestedWallet);
    let nextWalletBalances = walletBalances;
    if (appliedWallet > 0 && primaryPhone10) {
      nextWalletBalances = {
        ...walletBalances,
        [primaryPhone10]: Math.max(0, availableWallet - appliedWallet),
      };
    }

    // Validate Pending Referral (strictly link-only, 1st order only, 1 claim per physical phone/device)
    const freshGuard = await hydrateDeviceGuardFromVault();
    const refCode = (payload.referralCode || pendingReferralCode || '').trim().toUpperCase();
    const decodedReferrerPhone = refCode ? decodePhoneFromReferralCode(refCode) : '';
    const hasPriorActiveOrder = orders.some((o) => {
      if (o.status === 'Cancelled') return false;
      const ordPh = normalizePhone10(o.customer_phone);
      return orderPhones.some((ph) => ordPh === ph);
    });
    const alreadyReferredBefore = referralRecords.some(
      (r) =>
        r.status !== 'Cancelled' &&
        orderPhones.some((ph) => normalizePhone10(r.referredPhone) === ph)
    );
    const isSameDeviceSelfReferral = Boolean(
      decodedReferrerPhone &&
        (orderPhones.includes(decodedReferrerPhone) ||
          freshGuard.knownPhones.includes(decodedReferrerPhone))
    );
    const isDeviceAlreadyClaimed =
      freshGuard.refLocked ||
      referralRecords.some(
        (r) =>
          r.status !== 'Cancelled' &&
          ((r.deviceId && r.deviceId === freshGuard.deviceId) ||
            freshGuard.knownPhones.includes(normalizePhone10(r.referredPhone)))
      );
    const isReferralEligible =
      settings.referralEnabled !== false &&
      Boolean(decodedReferrerPhone) &&
      !isSameDeviceSelfReferral &&
      !isDeviceAlreadyClaimed &&
      !hasPriorActiveOrder &&
      !alreadyReferredBefore;

    let nextReferralRecords = referralRecords;
    if (isReferralEligible && decodedReferrerPhone) {
      const rewardAmount = Math.max(0, Number(settings.referralRewardAmount ?? 100));
      const newRef: ReferralRecord = {
        id: `REF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        referrerPhone: decodedReferrerPhone,
        referralCode: refCode,
        referredPhone: primaryPhone10 || orderPhones[0] || '',
        referredName: user.name,
        deviceId: freshGuard.deviceId,
        orderId,
        rewardAmount,
        status: 'Pending',
        createdAt: now,
      };
      nextReferralRecords = [newRef, ...referralRecords];
    }

    // Lock this physical phone/device permanently once an order is placed so fake repeat IDs cannot claim referrals
    const nextLockedGuard = lockDeviceForReferral(orderPhones);
    setDeviceGuard(nextLockedGuard);

    const nextOrderMetaMap: OrderMetaMap = {
      ...orderMetaMap,
      [orderId]: {
        couponCodes: redeemedCodes,
        baseShipping: payload.baseShipping,
        codFee: payload.codFee,
        walletUsed: appliedWallet,
        referralCode: isReferralEligible ? refCode : undefined,
        referrerPhone: isReferralEligible ? decodedReferrerPhone : undefined,
      },
    };

    const newOrder: OrderRecord = {
      id: orderId,
      customer_name: user.name,
      customer_phone: user.phone,
      delivery_address: payload.fullAddress,
      items: cart.map((c) => ({ ...c })),
      subtotal: payload.subtotal,
      shipping: payload.shipping,
      discount: payload.discount,
      total: payload.total,
      payment_mode: payload.paymentMode,
      utr_ref: payload.utrRef,
      status: initialStatus,
      cancel_reason: '',
      return_reason: '',
      created_at: now,
      coupon_codes: redeemedCodes,
      base_shipping: payload.baseShipping,
      cod_fee: payload.codFee,
      wallet_used: appliedWallet,
      referral_code: isReferralEligible ? refCode : undefined,
      referrer_phone: isReferralEligible ? decodedReferrerPhone : undefined,
    };

    cloudPullEpochRef.current += 1;
    const baseProducts = stockCheck.latestProducts || products;
    const changedProducts: Product[] = [];
    const updatedProducts = baseProducts.map((p) => {
      const totalQtyInCart = cart
        .filter((c) => c.id === p.id)
        .reduce((sum, c) => sum + Number(c.qty || 0), 0);
      if (!totalQtyInCart) return p;
      const nextProd = { ...p, stock: Math.max(0, Number(p.stock) - totalQtyInCart) };
      changedProducts.push(nextProd);
      pendingSavedProductsRef.current.set(nextProd.id, {
        product: nextProd,
        expiresAt: Date.now() + 25_000,
      });
      return nextProd;
    });

    setProducts(updatedProducts);
    if (nextCoupons !== coupons) {
      setCoupons(nextCoupons);
    }
    setOrderMetaMap(nextOrderMetaMap);
    if (nextWalletBalances !== walletBalances) {
      setWalletBalances(nextWalletBalances);
    }
    if (nextReferralRecords !== referralRecords) {
      setReferralRecords(nextReferralRecords);
    }
    if (pendingReferralCode) {
      setPendingReferralCode('');
    }
    setOrders((prev) => [newOrder, ...prev]);
    setCart([]);
    setAppliedCoupon(null);
    setCartOpen(false);

    // Save address automatically for returning checkout convenience & cross-device sync
    const nextAddressBook = saveAddressForPhone(user.phone, structuredAddress, true);

    setCustomerModalOpen(true);
    trackMetaEvent('Purchase', {
      content_ids: newOrder.items.map((c) => c.id),
      content_type: 'product',
      num_items: newOrder.items.reduce((sum, c) => sum + c.qty, 0),
      value: Number(newOrder.total || 0),
      currency: 'INR',
    });
    showToast(
      lang === 'hi' ? `ऑर्डर ${orderId} कन्फर्म हो गया!` : `Order ${orderId} confirmed!`,
      'success'
    );

    if (sbClientRef.current) {
      try {
        const { error: ordErr } = await sbClientRef.current
          .from('zivora_orders')
          .insert(toDbOrder(newOrder));
        if (ordErr) throw ordErr;
        // Fire closed-app loud phone alert via server route (never blocks checkout)
        void fetch('/api/notify-order', {
          method: 'POST',
          keepalive: true,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: newOrder.id,
            customerName: newOrder.customer_name,
            customerPhone: newOrder.customer_phone,
            total: newOrder.total,
            paymentMode: newOrder.payment_mode,
            city: structuredAddress.city || '',
            itemsSummary: newOrder.items
              .map((it) => `${it.title} x${it.qty}`)
              .join(', ')
              .slice(0, 150),
          }),
        }).catch(() => {});
        if (changedProducts.length > 0) {
          const stockResults = await Promise.all(
            changedProducts.map((cp) =>
              sbClientRef.current!
                .from('zivora_products')
                .update({ stock: cp.stock })
                .eq('id', cp.id)
            )
          );
          const failedStock = stockResults.find((r) => r.error);
          if (failedStock?.error) throw failedStock.error;
        }
        await syncStoreStateToCloud(
          categories,
          nextCoupons,
          settings,
          lifecycleConfig,
          tickets,
          visitedCustomers,
          returnRequests,
          orderTrackingMap,
          nextAddressBook,
          stockNotifyRequests,
          productVariantsMap,
          undefined,
          {
            orderMetaMap: nextOrderMetaMap,
            walletBalances: nextWalletBalances,
            referralRecords: nextReferralRecords,
          }
        );
      } catch (err) {
        const msg = extractSupabaseError(err);
        setCloudError(msg);
        showToast(`Order saved locally — cloud sync note: ${msg}`, 'error');
      }
    }
    return true;
  };

  const applyReferralAndWalletOnStatusChange = (
    orderId: string,
    targetOrder: OrderRecord,
    nextStatus: OrderStatus
  ): {
    nextOrderMetaMap: OrderMetaMap;
    nextWalletBalances: WalletBalanceMap;
    nextReferralRecords: ReferralRecord[];
    changed: boolean;
  } => {
    const now = new Date().toISOString();
    let nextOrderMetaMap = orderMetaMap;
    let nextWalletBalances = walletBalances;
    let nextReferralRecords = referralRecords;
    let changed = false;

    const existingMeta = orderMetaMap[orderId];
    const buyerPhone10 = normalizePhone10(targetOrder.customer_phone);

    if (nextStatus === 'Delivered') {
      const refIdx = referralRecords.findIndex((r) => String(r.orderId) === String(orderId));
      if (refIdx >= 0) {
        const rec = referralRecords[refIdx];
        if (rec.status === 'Pending') {
          const refPhone10 = normalizePhone10(rec.referrerPhone);
          const reward = Math.max(
            0,
            Number(rec.rewardAmount ?? settings.referralRewardAmount ?? 100)
          );
          if (refPhone10 && reward > 0 && refPhone10 !== buyerPhone10) {
            nextWalletBalances = {
              ...nextWalletBalances,
              [refPhone10]: Number(nextWalletBalances[refPhone10] || 0) + reward,
            };
          }
          nextReferralRecords = nextReferralRecords.map((r, idx) =>
            idx === refIdx ? { ...r, status: 'Credited' as const, creditedAt: now } : r
          );
          changed = true;
          if (refPhone10 && reward > 0 && refPhone10 !== buyerPhone10) {
            showToast(
              `🎉 Referral ₹${reward} credited to +91 ${refPhone10} shopping wallet!`,
              'success'
            );
          }
        }
      } else if (
        existingMeta?.referrerPhone &&
        existingMeta.referrerPhone !== buyerPhone10 &&
        !referralRecords.some((r) => String(r.orderId) === String(orderId))
      ) {
        const refPhone10 = normalizePhone10(existingMeta.referrerPhone);
        const reward = Math.max(0, Number(settings.referralRewardAmount ?? 100));
        if (refPhone10 && reward > 0) {
          nextWalletBalances = {
            ...nextWalletBalances,
            [refPhone10]: Number(nextWalletBalances[refPhone10] || 0) + reward,
          };
          nextReferralRecords = [
            {
              id: `REF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              referrerPhone: refPhone10,
              referralCode: existingMeta.referralCode || '',
              referredPhone: buyerPhone10,
              referredName: targetOrder.customer_name,
              orderId,
              rewardAmount: reward,
              status: 'Credited',
              createdAt: targetOrder.created_at || now,
              creditedAt: now,
            },
            ...nextReferralRecords,
          ];
          changed = true;
          showToast(
            `🎉 Referral ₹${reward} credited to +91 ${refPhone10} shopping wallet!`,
            'success'
          );
        }
      }
    } else if (nextStatus === 'Cancelled') {
      const spentWallet = Math.max(
        0,
        Number(existingMeta?.walletUsed ?? targetOrder.wallet_used ?? 0)
      );
      if (spentWallet > 0 && !existingMeta?.walletRefunded && buyerPhone10) {
        nextWalletBalances = {
          ...nextWalletBalances,
          [buyerPhone10]: Number(nextWalletBalances[buyerPhone10] || 0) + spentWallet,
        };
        nextOrderMetaMap = {
          ...nextOrderMetaMap,
          [orderId]: {
            ...(existingMeta || {}),
            walletUsed: spentWallet,
            walletRefunded: true,
          },
        };
        changed = true;
        showToast(
          lang === 'hi'
            ? `₹${spentWallet} वॉलेट बैलेंस वापस क्रेडिट किया गया`
            : `₹${spentWallet} wallet balance refunded to customer`,
          'info'
        );
      }

      if (
        nextReferralRecords.some(
          (r) => String(r.orderId) === String(orderId) && r.status === 'Pending'
        )
      ) {
        nextReferralRecords = nextReferralRecords.map((r) =>
          String(r.orderId) === String(orderId) && r.status === 'Pending'
            ? { ...r, status: 'Cancelled' as const }
            : r
        );
        changed = true;
      }
    }

    if (changed) {
      if (nextOrderMetaMap !== orderMetaMap) setOrderMetaMap(nextOrderMetaMap);
      if (nextWalletBalances !== walletBalances) setWalletBalances(nextWalletBalances);
      if (nextReferralRecords !== referralRecords) setReferralRecords(nextReferralRecords);
    }

    return {
      nextOrderMetaMap,
      nextWalletBalances,
      nextReferralRecords,
      changed,
    };
  };

  const getProductsAfterStockRestore = (
    orderToCancel: OrderRecord
  ): { nextProducts: Product[]; changedProducts: Product[] } | null => {
    if (orderToCancel.status === 'Cancelled') return null;
    const changedProducts: Product[] = [];
    const nextProducts = products.map((p) => {
      const totalRestoreQty = orderToCancel.items
        .filter((it) => String(it.id) === String(p.id))
        .reduce((sum, it) => sum + Number(it.qty || 1), 0);
      if (!totalRestoreQty) return p;
      const updatedProd = { ...p, stock: Number(p.stock) + totalRestoreQty };
      changedProducts.push(updatedProd);
      pendingSavedProductsRef.current.set(updatedProd.id, {
        product: updatedProd,
        expiresAt: Date.now() + 30_000,
      });
      return updatedProd;
    });
    if (changedProducts.length > 0) {
      setProducts(nextProducts);
    }
    return { nextProducts, changedProducts };
  };

  const handleCustomerCancelOrder = async (orderId: string, reason: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target || target.status === 'Cancelled') return;

    const prevProducts = products;
    const prevOrderMetaMap = orderMetaMap;
    const prevWalletBalances = walletBalances;
    const prevReferralRecords = referralRecords;

    cloudPullEpochRef.current += 1;
    const restored = getProductsAfterStockRestore(target);
    const rw = applyReferralAndWalletOnStatusChange(orderId, target, 'Cancelled');

    const now = new Date().toISOString();
    const updatedOrder: OrderRecord = {
      ...target,
      status: 'Cancelled',
      cancelled_by: 'Customer',
      cancel_reason: reason,
      cancelled_at: now,
      updated_at: now,
    };

    pendingSavedOrdersRef.current.set(orderId, {
      order: updatedOrder,
      expiresAt: Date.now() + 30_000,
    });
    setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));

    if (!sbClientRef.current) {
      showToast(
        lang === 'hi'
          ? `ऑर्डर ${orderId} रद्द कर दिया गया`
          : `Order ${orderId} cancelled & stock restored`,
        'info'
      );
      return;
    }

    const res = await persistOrderUpdateToCloud(sbClientRef.current, updatedOrder);
    if (!res.ok) {
      pendingSavedOrdersRef.current.delete(orderId);
      restored?.changedProducts.forEach((cp) => {
        pendingSavedProductsRef.current.delete(cp.id);
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? target : o)));
      setProducts(prevProducts);
      setOrderMetaMap(prevOrderMetaMap);
      setWalletBalances(prevWalletBalances);
      setReferralRecords(prevReferralRecords);
      setCloudError(res.error);
      showToast(
        lang === 'hi'
          ? `ऑर्डर रद्द नहीं हो सका: ${res.error}`
          : `Could not cancel order: ${res.error}`,
        'error'
      );
      return;
    }

    setCloudError('');
    showToast(
      lang === 'hi'
        ? `ऑर्डर ${orderId} रद्द कर दिया गया`
        : `Order ${orderId} cancelled & stock restored`,
      'info'
    );

    if (restored && restored.changedProducts.length > 0) {
      try {
        const stockResults = await Promise.all(
          restored.changedProducts.map((cp) =>
            sbClientRef.current!
              .from('zivora_products')
              .update({ stock: cp.stock })
              .eq('id', cp.id)
          )
        );
        const failedStock = stockResults.find((r) => r.error);
        if (failedStock?.error) {
          setCloudError(extractSupabaseError(failedStock.error));
        }
      } catch (err) {
        setCloudError(extractSupabaseError(err));
      }
    }

    if (rw.changed) {
      try {
        await syncStoreStateToCloud(
          categories,
          coupons,
          settings,
          lifecycleConfig,
          tickets,
          visitedCustomers,
          returnRequests,
          orderTrackingMap,
          customerAddresses,
          stockNotifyRequests,
          productVariantsMap,
          undefined,
          {
            orderMetaMap: rw.nextOrderMetaMap,
            walletBalances: rw.nextWalletBalances,
            referralRecords: rw.nextReferralRecords,
          }
        );
      } catch (err) {
        setCloudError(extractSupabaseError(err));
      }
    }
  };

  const handleAdminUpdateOrderStatus = async (
    orderId: string,
    newStatus: OrderStatus,
    adminCancelReason?: string
  ) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;

    const prevProducts = products;
    const prevOrderMetaMap = orderMetaMap;
    const prevWalletBalances = walletBalances;
    const prevReferralRecords = referralRecords;

    cloudPullEpochRef.current += 1;
    let restored: { nextProducts: Product[]; changedProducts: Product[] } | null = null;
    if (newStatus === 'Cancelled') {
      restored = getProductsAfterStockRestore(target);
    }
    const rw = applyReferralAndWalletOnStatusChange(orderId, target, newStatus);

    const now = new Date().toISOString();
    const updated: OrderRecord = {
      ...target,
      status: newStatus,
      updated_at: now,
      ...(newStatus === 'Delivered' && !target.delivered_at ? { delivered_at: now } : {}),
      ...(newStatus === 'Cancelled'
        ? {
            cancelled_by: 'Admin',
            cancel_reason: adminCancelReason || target.cancel_reason || 'Cancelled by admin',
            cancelled_at: now,
          }
        : {}),
    };

    pendingSavedOrdersRef.current.set(orderId, {
      order: updated,
      expiresAt: Date.now() + 30_000,
    });
    setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));

    if (!sbClientRef.current) {
      showToast(`Order ${orderId} marked ${newStatus}`, 'success');
      return;
    }

    const res = await persistOrderUpdateToCloud(sbClientRef.current, updated);
    if (!res.ok) {
      pendingSavedOrdersRef.current.delete(orderId);
      restored?.changedProducts.forEach((cp) => {
        pendingSavedProductsRef.current.delete(cp.id);
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? target : o)));
      setProducts(prevProducts);
      setOrderMetaMap(prevOrderMetaMap);
      setWalletBalances(prevWalletBalances);
      setReferralRecords(prevReferralRecords);
      setCloudError(res.error);
      showToast(`Could not update order: ${res.error}`, 'error');
      return;
    }

    setCloudError('');
    showToast(`Order ${orderId} marked ${newStatus}`, 'success');

    if (restored && restored.changedProducts.length > 0) {
      try {
        const stockResults = await Promise.all(
          restored.changedProducts.map((cp) =>
            sbClientRef.current!
              .from('zivora_products')
              .update({ stock: cp.stock })
              .eq('id', cp.id)
          )
        );
        const failedStock = stockResults.find((r) => r.error);
        if (failedStock?.error) {
          setCloudError(extractSupabaseError(failedStock.error));
        }
      } catch (err) {
        setCloudError(extractSupabaseError(err));
      }
    }

    if (rw.changed) {
      try {
        await syncStoreStateToCloud(
          categories,
          coupons,
          settings,
          lifecycleConfig,
          tickets,
          visitedCustomers,
          returnRequests,
          orderTrackingMap,
          customerAddresses,
          stockNotifyRequests,
          productVariantsMap,
          undefined,
          {
            orderMetaMap: rw.nextOrderMetaMap,
            walletBalances: rw.nextWalletBalances,
            referralRecords: rw.nextReferralRecords,
          }
        );
      } catch (err) {
        setCloudError(extractSupabaseError(err));
      }
    }
  };

  const handleSaveOrderTracking = async (
    orderId: string,
    tracking: {
      status?: OrderStatus;
      courier_name: string;
      tracking_id: string;
      tracking_url: string;
    }
  ) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    cloudPullEpochRef.current += 1;
    const nextStatus = tracking.status || target.status;
    const rw = applyReferralAndWalletOnStatusChange(orderId, target, nextStatus);
    const now = new Date().toISOString();
    const shouldSetShippedAt =
      !target.shipped_at &&
      (nextStatus === 'Shipped' || Boolean(tracking.tracking_id || tracking.courier_name));

    const updated: OrderRecord = {
      ...target,
      status: nextStatus,
      courier_name: tracking.courier_name,
      tracking_id: tracking.tracking_id,
      tracking_url: tracking.tracking_url,
      ...(shouldSetShippedAt ? { shipped_at: now } : {}),
      ...(nextStatus === 'Delivered' && !target.delivered_at ? { delivered_at: now } : {}),
      updated_at: now,
    };

    const nextTrackingMap: OrderTrackingMap = {
      ...orderTrackingMap,
      [orderId]: {
        courier_name: updated.courier_name,
        tracking_id: updated.tracking_id,
        tracking_url: updated.tracking_url,
        shipped_at: updated.shipped_at,
      },
    };

    const orderSellers = getOrderSellers(updated, products, sellers);
    let nextFulfillments = sellerFulfillments;
    if (orderSellers.length > 0) {
      nextFulfillments = { ...sellerFulfillments };
      orderSellers.forEach((sg) => {
        const key = getFulfillmentKey(orderId, sg.sellerId);
        const existing = nextFulfillments[key];
        nextFulfillments[key] = {
          key,
          orderId,
          sellerId: sg.sellerId,
          sellerShopName: sg.sellerShopName,
          packedReady: existing?.packedReady ?? false,
          packedAt: existing?.packedAt,
          courierName: updated.courier_name,
          trackingId: updated.tracking_id,
          trackingUrl: updated.tracking_url,
          rtoMarked: existing?.rtoMarked ?? false,
          rtoCharge: existing?.rtoCharge ?? 0,
          rtoReason: existing?.rtoReason,
          rtoMarkedAt: existing?.rtoMarkedAt,
          rtoCleared: existing?.rtoCleared,
          settled: existing?.settled ?? false,
          settledAmount: existing?.settledAmount,
          settledUtr: existing?.settledUtr,
          settledAt: existing?.settledAt,
        };
      });
      setSellerFulfillments(nextFulfillments);
    }

    pendingSavedOrdersRef.current.set(orderId, {
      order: updated,
      expiresAt: Date.now() + 30_000,
    });
    setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    setOrderTrackingMap(nextTrackingMap);

    syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      nextTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { sellerFulfillments: nextFulfillments },
      rw.changed
        ? {
            orderMetaMap: rw.nextOrderMetaMap,
            walletBalances: rw.nextWalletBalances,
            referralRecords: rw.nextReferralRecords,
          }
        : undefined
    );

    if (!sbClientRef.current) {
      showToast(`Tracking details saved for ${orderId}`, 'success');
      return;
    }

    const res = await persistOrderUpdateToCloud(sbClientRef.current, updated);
    if (!res.ok) {
      pendingSavedOrdersRef.current.delete(orderId);
      setCloudError(res.error);
      showToast(`Cloud sync failed: ${res.error}`, 'error');
      return;
    }
    setCloudError('');
    showToast(`Tracking details saved for ${orderId}`, 'success');
  };

  const handleDeleteOrder = async (orderId: string) => {
    const nextReturns = returnRequests.filter((r) => String(r.orderId) !== String(orderId));
    const nextTickets = tickets.filter((t) => String(t.orderId) !== String(orderId));
    const nextOrderMetaMap = { ...orderMetaMap };
    delete nextOrderMetaMap[orderId];
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    setReturnRequests(nextReturns);
    setTickets(nextTickets);
    setOrderMetaMap(nextOrderMetaMap);
    showToast(`Order ${orderId} deleted`, 'info');
    syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      nextTickets,
      visitedCustomers,
      nextReturns,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      undefined,
      { orderMetaMap: nextOrderMetaMap }
    );
    if (sbClientRef.current) {
      try {
        const { error } = await sbClientRef.current.from('zivora_orders').delete().eq('id', orderId);
        if (error) throw error;
      } catch (err) {
        setCloudError(extractSupabaseError(err));
      }
    }
  };

  /* =========================
   * RETURNS, TICKETS & REVIEWS
   * ========================= */
  const handleRaiseTicket = (t: SupportTicket) => {
    const initializedTicket: SupportTicket = {
      ...t,
      messages:
        t.messages && t.messages.length > 0
          ? t.messages
          : [
              {
                id: `${t.id}-init`,
                sender: 'customer',
                senderName: t.customerName || 'Customer',
                text: t.message,
                createdAt: t.createdAt,
              },
            ],
    };
    const nextTickets = [initializedTicket, ...tickets];
    setTickets(nextTickets);
    syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      nextTickets,
      visitedCustomers,
      returnRequests
    );
    showToast(
      lang === 'hi' ? `सपोर्ट टिकट ${t.id} एडमिन को भेजा गया` : `Ticket ${t.id} submitted to admin`,
      'success'
    );
  };

  const handleCustomerReplyTicket = (ticketId: string, replyText: string) => {
    const clean = replyText.trim();
    if (!clean) {
      showToast(lang === 'hi' ? 'कृपया संदेश लिखें' : 'Please type a message first', 'error');
      return;
    }
    const target = tickets.find((t) => t.id === ticketId);
    if (!target) return;
    if (target.status === 'Resolved') {
      showToast('This conversation has been marked Resolved by Admin.', 'info');
      return;
    }
    const now = new Date().toISOString();
    const nextTickets = tickets.map((t) => {
      if (t.id !== ticketId) return t;
      const prevThread = getCustomerTicketThread(t);
      return {
        ...t,
        status: 'Open' as const,
        messages: [
          ...prevThread,
          {
            id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sender: 'customer' as const,
            senderName: t.customerName || user?.name || 'Customer',
            text: clean,
            createdAt: now,
          },
        ],
      };
    });
    setTickets(nextTickets);
    syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      nextTickets,
      visitedCustomers,
      returnRequests
    );
    showToast(lang === 'hi' ? 'संदेश सपोर्ट टीम को भेजा गया' : 'Message sent to Support', 'success');
  };

  const handleReplyTicket = (
    ticketId: string,
    replyText: string,
    nextStatus: 'Replied' | 'Resolved' | 'Open' = 'Replied'
  ) => {
    const clean = replyText.trim();
    if (nextStatus === 'Replied' && !clean) {
      showToast('Please write a reply first', 'error');
      return;
    }
    const now = new Date().toISOString();
    const nextTickets = tickets.map((t) => {
      if (t.id !== ticketId) return t;
      const prevThread = getCustomerTicketThread(t);
      const updatedThread =
        clean && nextStatus !== 'Open'
          ? [
              ...prevThread,
              {
                id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                sender: 'admin' as const,
                senderName: 'ZIVOKAM Support',
                text: clean,
                createdAt: now,
              },
            ]
          : prevThread;
      return {
        ...t,
        status: nextStatus,
        adminReply: clean || t.adminReply,
        repliedAt: clean ? now : t.repliedAt,
        resolvedAt: nextStatus === 'Resolved' ? now : undefined,
        messages: updatedThread,
      };
    });
    setTickets(nextTickets);
    syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      nextTickets,
      visitedCustomers,
      returnRequests
    );
    showToast(
      nextStatus === 'Resolved'
        ? `Ticket ${ticketId} marked Resolved — conversation closed`
        : nextStatus === 'Open'
        ? `Ticket ${ticketId} reopened`
        : 'Reply sent to customer conversation',
      'success'
    );
  };

  const handleSubmitReturnProof = async (req: ReturnRequest) => {
    await saveReturnProofToVault(req);
    const nextReturns = [req, ...returnRequests];
    setReturnRequests(nextReturns);
    const now = new Date().toISOString();
    const targetOrder = orders.find((o) => String(o.id) === String(req.orderId));
    const updatedOrder: OrderRecord | null = targetOrder
      ? {
          ...targetOrder,
          status: 'Return Requested',
          return_reason: `${req.reason}${req.note ? ` — ${req.note}` : ''}`,
          return_requested_at: now,
          updated_at: now,
        }
      : null;

    if (updatedOrder) {
      setOrders((prev) => prev.map((o) => (String(o.id) === String(req.orderId) ? updatedOrder : o)));
    }
    syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      nextReturns
    );
    if (sbClientRef.current && updatedOrder) {
      try {
        const { error } = await sbClientRef.current
          .from('zivora_orders')
          .update(toDbOrder(updatedOrder))
          .eq('id', updatedOrder.id);
        if (error) throw error;
      } catch (err) {
        setCloudError(extractSupabaseError(err));
      }
    }
    showToast(
      lang === 'hi'
        ? 'रिटर्न रिक्वेस्ट और प्रूफ सबमिट हो गए!'
        : 'Return request & proof submitted!',
      'success'
    );
  };

  const handleApproveReturn = async (retId: string, companyName: string, note: string) => {
    const target = returnRequests.find((r) => r.id === retId);
    if (!target) return;
    const now = new Date().toISOString();
    const updatedReq: ReturnRequest = {
      ...target,
      status: 'Return Approved',
      approveCompany: companyName,
      approveNote: note,
      updatedAt: now,
    };
    await saveReturnProofToVault(updatedReq);
    const nextReturns = returnRequests.map((r) => (r.id === retId ? updatedReq : r));
    setReturnRequests(nextReturns);

    const targetOrder = orders.find((o) => String(o.id) === String(target.orderId));
    const updatedOrder: OrderRecord | null = targetOrder
      ? {
          ...targetOrder,
          status: 'Return Approved',
          return_status: 'Return Approved',
          return_approve_company: companyName,
          return_approve_note: note,
          returned_at: now,
          updated_at: now,
        }
      : null;

    if (updatedOrder) {
      setOrders((prev) =>
        prev.map((o) => (String(o.id) === String(target.orderId) ? updatedOrder : o))
      );
    }
    syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      nextReturns
    );
    if (sbClientRef.current && updatedOrder) {
      try {
        const { error } = await sbClientRef.current
          .from('zivora_orders')
          .update(toDbOrder(updatedOrder))
          .eq('id', updatedOrder.id);
        if (error) throw error;
      } catch (err) {
        setCloudError(extractSupabaseError(err));
      }
    }
    showToast(`Return approved for ${target.orderId}`, 'success');
  };

  const handleRejectReturn = async (retId: string, reason: string) => {
    const target = returnRequests.find((r) => r.id === retId);
    if (!target) return;
    const now = new Date().toISOString();
    const updatedReq: ReturnRequest = {
      ...target,
      status: 'Return Rejected',
      rejectReason: reason,
      updatedAt: now,
    };
    await saveReturnProofToVault(updatedReq);
    const nextReturns = returnRequests.map((r) => (r.id === retId ? updatedReq : r));
    setReturnRequests(nextReturns);

    const targetOrder = orders.find((o) => String(o.id) === String(target.orderId));
    const updatedOrder: OrderRecord | null = targetOrder
      ? {
          ...targetOrder,
          status: 'Delivered',
          return_status: 'Return Rejected',
          return_reject_reason: reason,
          updated_at: now,
        }
      : null;

    if (updatedOrder) {
      setOrders((prev) =>
        prev.map((o) => (String(o.id) === String(target.orderId) ? updatedOrder : o))
      );
    }
    syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      nextReturns
    );
    if (sbClientRef.current && updatedOrder) {
      try {
        const { error } = await sbClientRef.current
          .from('zivora_orders')
          .update(toDbOrder(updatedOrder))
          .eq('id', updatedOrder.id);
        if (error) throw error;
      } catch (err) {
        setCloudError(extractSupabaseError(err));
      }
    }
    showToast(`Return rejected for ${target.orderId}`, 'info');
  };

  const handleDeleteReturnRequest = async (retId: string) => {
    await deleteReturnProofFromVault(retId);
    const nextReturns = returnRequests.filter((r) => r.id !== retId);
    setReturnRequests(nextReturns);
    syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      nextReturns
    );
    showToast('Return proof entry deleted', 'info');
  };

  const handleRateProduct = async (
    productId: string,
    rating: number,
    comment: string,
    photos: string[] = [],
    orderId?: string
  ) => {
    const reviewer = user ? user.name : 'Verified Buyer';
    const newReview = {
      id: `REV-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      user: reviewer,
      rating,
      comment,
      photos: photos.filter(Boolean).slice(0, 3),
      verifiedPurchase: Boolean(orderId),
      orderId: orderId || undefined,
      createdAt: new Date().toISOString(),
    };
    cloudPullEpochRef.current += 1;
    const nextProducts = products.map((p) =>
      p.id === productId
        ? { ...p, reviews: [newReview, ...(p.reviews || [])] }
        : p
    );
    const updatedTarget = nextProducts.find((p) => p.id === productId);
    if (updatedTarget) {
      pendingSavedProductsRef.current.set(updatedTarget.id, {
        product: updatedTarget,
        expiresAt: Date.now() + 20_000,
      });
    }
    setProducts(nextProducts);
    if (selectedProduct && selectedProduct.id === productId) {
      const updatedSelected = nextProducts.find((p) => p.id === productId) || null;
      setSelectedProduct(updatedSelected);
    }
    showToast(
      lang === 'hi'
        ? 'आपका फोटो रिव्यू और रेटिंग जुड़ गई है!'
        : 'Thank you! Your rating & review has been published.',
      'success'
    );
    if (sbClientRef.current) {
      const targetProd = nextProducts.find((p) => p.id === productId);
      if (targetProd) {
        try {
          const { error } = await sbClientRef.current
            .from('zivora_products')
            .upsert(toDbProduct(targetProd));
          if (error) throw error;
        } catch (err) {
          setCloudError(extractSupabaseError(err));
        }
      }
    }
  };

  /* =========================
   * CATALOG & PRODUCT ADMIN HANDLERS
   * ========================= */
  const handleSaveProduct = async (
    draft: Omit<Product, 'id' | 'reviews'>,
    editId?: string
  ): Promise<boolean> => {
    cloudPullEpochRef.current += 1;
    const cleanVariants = normalizeColorVariants(draft.color_variants);
    const cleanDraft: Omit<Product, 'id' | 'reviews'> = {
      ...draft,
      images: normalizeImageList(draft.images),
      color_variants: cleanVariants,
    };

    let savedProd: Product | null = null;
    let nextList: Product[];
    if (editId) {
      nextList = products.map((p) => {
        if (p.id !== editId) return p;
        savedProd = { ...p, ...cleanDraft };
        return savedProd;
      });
      if (!savedProd) {
        savedProd = {
          ...cleanDraft,
          id: editId,
          reviews: [],
        };
        nextList = [savedProd, ...products];
      }
    } else {
      savedProd = {
        ...cleanDraft,
        id: 'zv-prod-' + Date.now(),
        reviews: [],
      };
      nextList = [savedProd, ...products];
    }

    const nextVariantsMap: ProductVariantsMap = { ...productVariantsMap };
    if (cleanVariants.length > 0) {
      nextVariantsMap[savedProd.id] = cleanVariants;
    } else {
      delete nextVariantsMap[savedProd.id];
    }

    const nextNoCouponSet = new Set(noCouponIdsRef.current);
    if (savedProd.noCoupons) {
      nextNoCouponSet.add(savedProd.id);
    } else {
      nextNoCouponSet.delete(savedProd.id);
    }
    const nextNoCouponIds = Array.from(nextNoCouponSet);
    noCouponIdsRef.current = nextNoCouponIds;
    setNoCouponProductIds(nextNoCouponIds);

    const nextSaleEndsMap: Record<string, string> = { ...productSaleEndsRef.current };
    const cleanEndStr = String(savedProd.saleEndsAt || '').trim();
    if (cleanEndStr && Number.isFinite(Date.parse(cleanEndStr))) {
      nextSaleEndsMap[savedProd.id] = cleanEndStr;
    } else {
      delete nextSaleEndsMap[savedProd.id];
    }
    productSaleEndsRef.current = nextSaleEndsMap;
    setProductSaleEndsMap(nextSaleEndsMap);

    pendingSavedProductsRef.current.set(savedProd.id, {
      product: savedProd,
      expiresAt: Date.now() + 25_000,
    });
    setProductVariantsMap(nextVariantsMap);
    setProducts(nextList);

    if (sbClientRef.current) {
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const { error } = await sbClientRef.current
            .from('zivora_products')
            .upsert(toDbProduct(savedProd));
          if (error) throw error;
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
        }
      }
      if (lastErr) {
        const msg = extractSupabaseError(lastErr);
        setCloudError(msg);
        showToast(
          `Cloud sync failed: ${msg} — Photo dubara check karke Save karein`,
          'error'
        );
        return false;
      }
      await syncStoreStateToCloud(
        categories,
        coupons,
        settings,
        lifecycleConfig,
        tickets,
        visitedCustomers,
        returnRequests,
        orderTrackingMap,
        customerAddresses,
        stockNotifyRequests,
        nextVariantsMap
      );
      setCloudError('');
      showToast(
        editId ? 'Product updated & synced to Cloud!' : 'New product published & synced!',
        'success'
      );
      return true;
    }

    showToast(editId ? 'Product updated' : 'New product published!', 'success');
    return true;
  };

  const handleBulkSaveProducts = async (
    drafts: Array<Omit<Product, 'id' | 'reviews'>>
  ): Promise<number> => {
    if (!drafts.length) return 0;
    cloudPullEpochRef.current += 1;
    const baseTs = Date.now();
    const createdProducts: Product[] = drafts.map((draft, idx) => {
      const cleanVariants = normalizeColorVariants(draft.color_variants);
      return {
        ...draft,
        id: `zv-prod-${baseTs}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        images: normalizeImageList(draft.images),
        color_variants: cleanVariants,
        reviews: [],
      };
    });

    const expiry = Date.now() + 25_000;
    createdProducts.forEach((p) => {
      pendingSavedProductsRef.current.set(p.id, {
        product: p,
        expiresAt: expiry,
      });
    });

    const nextVariantsMap: ProductVariantsMap = { ...productVariantsMap };
    let variantsChanged = false;
    createdProducts.forEach((p) => {
      if (p.color_variants && p.color_variants.length > 0) {
        nextVariantsMap[p.id] = p.color_variants;
        variantsChanged = true;
      }
    });
    if (variantsChanged) {
      setProductVariantsMap(nextVariantsMap);
    }

    setProducts((prev) => [...createdProducts, ...prev]);

    if (sbClientRef.current) {
      try {
        const dbRows = createdProducts.map((p) => toDbProduct(p));
        const { error } = await sbClientRef.current.from('zivora_products').upsert(dbRows);
        if (error) throw error;
        if (variantsChanged) {
          await syncStoreStateToCloud(
            categories,
            coupons,
            settings,
            lifecycleConfig,
            tickets,
            visitedCustomers,
            returnRequests,
            orderTrackingMap,
            customerAddresses,
            stockNotifyRequests,
            nextVariantsMap
          );
        }
        setCloudError('');
        showToast(
          `${createdProducts.length} product(s) ek saath publish & Cloud sync ho gaye!`,
          'success'
        );
        return createdProducts.length;
      } catch (err) {
        const msg = extractSupabaseError(err);
        setCloudError(msg);
        showToast(
          `Local save ho gaya, lekin Cloud sync me error: ${msg}`,
          'error'
        );
        return createdProducts.length;
      }
    }

    showToast(`${createdProducts.length} product(s) ek saath publish ho gaye!`, 'success');
    return createdProducts.length;
  };

  const handleQuickRestock = async (productId: string, newStock: number): Promise<boolean> => {
    const cleanStock = Math.max(0, Math.round(Number(newStock) || 0));
    const target = products.find((p) => p.id === productId);
    if (!target) return false;
    cloudPullEpochRef.current += 1;
    const updatedProd: Product = { ...target, stock: cleanStock };
    pendingSavedProductsRef.current.set(productId, {
      product: updatedProd,
      expiresAt: Date.now() + 25_000,
    });
    setProducts((prev) => prev.map((p) => (p.id === productId ? updatedProd : p)));
    if (sbClientRef.current) {
      try {
        const { error } = await sbClientRef.current
          .from('zivora_products')
          .upsert(toDbProduct(updatedProd));
        if (error) throw error;
      } catch (err) {
        const msg = extractSupabaseError(err);
        setCloudError(msg);
        showToast(`Restock sync failed: ${msg}`, 'error');
        return false;
      }
    }
    showToast(`Restocked "${updatedProd.title}" → ${cleanStock} units`, 'success');
    return true;
  };

  const handleDeleteProduct = async (productId: string) => {
    cloudPullEpochRef.current += 1;
    pendingSavedProductsRef.current.delete(productId);
    const nextVariantsMap: ProductVariantsMap = { ...productVariantsMap };
    delete nextVariantsMap[productId];
    const nextSellerMetaMap: ProductSellerMetaMap = { ...productSellerMetaMap };
    delete nextSellerMetaMap[productId];
    const nextNoCouponIds = noCouponIdsRef.current.filter((id) => id !== productId);
    noCouponIdsRef.current = nextNoCouponIds;
    setNoCouponProductIds(nextNoCouponIds);
    const nextSaleEndsMap: Record<string, string> = { ...productSaleEndsRef.current };
    delete nextSaleEndsMap[productId];
    productSaleEndsRef.current = nextSaleEndsMap;
    setProductSaleEndsMap(nextSaleEndsMap);
    setProductVariantsMap(nextVariantsMap);
    setProductSellerMetaMap(nextSellerMetaMap);
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    setSelectedProduct((prev) => (prev?.id === productId ? null : prev));
    showToast('Product deleted', 'info');
    if (sbClientRef.current) {
      try {
        const { error } = await sbClientRef.current
          .from('zivora_products')
          .delete()
          .eq('id', productId);
        if (error) throw error;
        // Ensure store_state row exists so empty product arrays & variants sync cleanly across all devices
        void syncStoreStateToCloud(
          categories,
          coupons,
          settings,
          lifecycleConfig,
          tickets,
          visitedCustomers,
          returnRequests,
          orderTrackingMap,
          customerAddresses,
          stockNotifyRequests,
          nextVariantsMap,
          { productSellerMetaMap: nextSellerMetaMap }
        );
      } catch (err) {
        const msg = extractSupabaseError(err);
        setCloudError(msg);
        showToast(`Cloud sync failed: ${msg}`, 'error');
      }
    }
  };

  const handleUploadImageToCloud = async (
    file: File,
    folder = 'products',
    maxDim = 900
  ): Promise<{
    url: string;
    viaCloud: boolean;
    bucketSetupNeeded?: boolean;
    errorMsg?: string;
  }> => {
    const compressed = await compressImageToBlob(file, maxDim, 0.8);
    const client = sbClientRef.current;

    if (client && compressed?.blob) {
      const safeFolder = folder.replace(/[^a-z0-9_-]/gi, '').toLowerCase() || 'products';
      const filePath = `${safeFolder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${compressed.ext}`;
      try {
        const { error: upErr } = await client.storage
          .from('zivokam-media')
          .upload(filePath, compressed.blob, {
            contentType: compressed.mime,
            cacheControl: '31536000',
            upsert: false,
          });
        if (upErr) throw upErr;

        const { data: pubData } = client.storage
          .from('zivokam-media')
          .getPublicUrl(filePath);
        if (pubData?.publicUrl) {
          return { url: pubData.publicUrl, viaCloud: true };
        }
      } catch (err) {
        const msg = extractSupabaseError(err);
        const lower = msg.toLowerCase();
        const needsBucketSql =
          lower.includes('bucket') ||
          lower.includes('not found') ||
          lower.includes('row-level security') ||
          lower.includes('policy') ||
          lower.includes('403') ||
          lower.includes('404') ||
          lower.includes('unauthorized');
        const fallback = await compressProductPhotoToDataUrl(file, maxDim);
        return {
          url: fallback,
          viaCloud: false,
          bucketSetupNeeded: needsBucketSql,
          errorMsg: msg,
        };
      }
    }

    const fallback = await compressProductPhotoToDataUrl(file, maxDim);
    return {
      url: fallback,
      viaCloud: false,
      errorMsg: client ? undefined : 'Supabase not connected',
    };
  };

  /* =========================
   * MARKETPLACE & SELLER HANDLERS
   * ========================= */
  const activeSeller = useMemo(
    () => (sellerSession ? sellers.find((s) => s.id === sellerSession.sellerId) || null : null),
    [sellers, sellerSession]
  );

  const handleSellerLogin = (phone: string, passcode: string): boolean => {
    const cleanPhone = phone.replace(/[^0-9]/g, '').slice(-10);
    const matched = sellers.find(
      (s) => s.phone.replace(/[^0-9]/g, '').slice(-10) === cleanPhone && s.passcode === passcode
    );
    if (!matched) {
      showToast('Invalid Phone Number or 4-Digit PIN', 'error');
      return false;
    }
    setSellerSession({ sellerId: matched.id, phone: matched.phone });
    showToast(`Welcome back, ${matched.shopName}!`, 'success');
    return true;
  };

  const handleSellerRegister = (payload: {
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
  }): SellerAccount | null => {
    const cleanPhone = payload.phone.replace(/[^0-9]/g, '').slice(-10);
    if (sellers.some((s) => s.phone.replace(/[^0-9]/g, '').slice(-10) === cleanPhone)) {
      showToast('This mobile number is already registered as a Seller. Please Login.', 'error');
      return null;
    }
    const now = new Date().toISOString();
    const newSeller: SellerAccount = {
      id: `SELL-${Date.now().toString().slice(-6)}`,
      shopName: payload.shopName,
      ownerName: payload.ownerName,
      phone: cleanPhone,
      passcode: payload.passcode,
      email: payload.email || '',
      panNumber: payload.panNumber || '',
      panName: payload.panName || payload.ownerName,
      pickupAddress: payload.pickupAddress,
      pickupRoomBuilding: payload.pickupRoomBuilding || '',
      pickupStreetLocality: payload.pickupStreetLocality || '',
      pickupDistrict: payload.pickupDistrict || '',
      pickupCity: payload.pickupCity,
      pickupState: payload.pickupState,
      pickupPincode: payload.pickupPincode,
      upiId: payload.upiId,
      bankDetails: payload.bankDetails,
      bankAccountNumber: payload.bankAccountNumber || '',
      bankIfscCode: payload.bankIfscCode || '',
      gstOrPan: payload.gstOrPan || payload.panNumber || '',
      panCardDocUrl: payload.panCardDocUrl || '',
      categoryFocus: payload.categoryFocus,
      customCategoryNote: payload.customCategoryNote || '',
      status: 'pending',
      rulesAccepted: Boolean(payload.rulesAccepted),
      rulesAcceptedAt: now,
      unpaidRtoCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    const nextSellers = [newSeller, ...sellers];
    setSellers(nextSellers);
    setSellerSession({ sellerId: newSeller.id, phone: cleanPhone });
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { sellers: nextSellers }
    );
    void trackLinkEvent({
      eventType: 'seller_register_submit',
      targetId: newSeller.id,
      targetLabel: `${newSeller.shopName} (${newSeller.categoryFocus})`,
      path: '/sell',
      supabaseClient: sbClientRef.current,
      supabaseUrl,
      supabaseKey,
    });
    showToast('Seller application submitted! Pending Admin approval.', 'success');
    return newSeller;
  };

  const handleReapplySellerApplication = (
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
  ): boolean => {
    const target = sellers.find((s) => s.id === sellerId);
    if (!target) return false;
    const now = new Date().toISOString();
    const nextSellers = sellers.map((s) =>
      s.id === sellerId
        ? {
            ...s,
            shopName: payload.shopName,
            ownerName: payload.ownerName,
            email: payload.email ?? s.email ?? '',
            panNumber: payload.panNumber ?? s.panNumber ?? '',
            panName: payload.panName ?? payload.ownerName ?? s.panName ?? '',
            pickupAddress: payload.pickupAddress,
            pickupRoomBuilding: payload.pickupRoomBuilding ?? s.pickupRoomBuilding ?? '',
            pickupStreetLocality: payload.pickupStreetLocality ?? s.pickupStreetLocality ?? '',
            pickupDistrict: payload.pickupDistrict ?? s.pickupDistrict ?? '',
            pickupCity: payload.pickupCity,
            pickupState: payload.pickupState,
            pickupPincode: payload.pickupPincode,
            upiId: payload.upiId,
            bankDetails: payload.bankDetails,
            bankAccountNumber: payload.bankAccountNumber ?? s.bankAccountNumber ?? '',
            bankIfscCode: payload.bankIfscCode ?? s.bankIfscCode ?? '',
            gstOrPan: payload.gstOrPan || payload.panNumber || s.gstOrPan || '',
            panCardDocUrl: payload.panCardDocUrl !== undefined ? payload.panCardDocUrl : s.panCardDocUrl,
            categoryFocus: payload.categoryFocus,
            customCategoryNote: payload.customCategoryNote ?? s.customCategoryNote ?? '',
            reapplyNote: payload.reapplyNote,
            reapplyDocUrl: payload.reapplyDocUrl,
            rulesAccepted: Boolean(payload.rulesAccepted),
            rulesAcceptedAt: now,
            status: 'pending' as const,
            rejectedReason: '',
            updatedAt: now,
          }
        : s
    );
    setSellers(nextSellers);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { sellers: nextSellers }
    );
    showToast('Application updated & re-submitted for Admin approval!', 'success');
    return true;
  };

  const handleSellerLogout = () => {
    setSellerSession(null);
    showToast('Logged out of Seller Portal', 'info');
  };

  const handleSaveSellerProduct = async (
    seller: SellerAccount,
    draft: Omit<Product, 'id' | 'reviews'>,
    editId?: string
  ): Promise<boolean> => {
    cloudPullEpochRef.current += 1;
    const cleanVariants = normalizeColorVariants(draft.color_variants);
    const nextApprovalStatus = marketplaceConfig.requireProductApproval ? 'pending' : 'approved';
    const targetId = editId || `zv-sell-${Date.now()}`;
    const existing = editId ? products.find((p) => p.id === editId) : undefined;

    const savedProd: Product = {
      ...(existing || {}),
      ...draft,
      id: targetId,
      images: normalizeImageList(draft.images),
      color_variants: cleanVariants,
      return_policy: existing?.return_policy ?? '',
      noCoupons: existing?.noCoupons ?? false,
      saleEndsAt: existing?.saleEndsAt || '',
      reviews: existing?.reviews || [],
      sellerId: seller.id,
      sellerShopName: seller.shopName,
      weightGrams: draft.weightGrams || 250,
      approvalStatus: nextApprovalStatus,
      rejectionReason: '',
    };

    const nextList = editId
      ? products.map((p) => (p.id === targetId ? savedProd : p))
      : [savedProd, ...products];

    const nextVariantsMap: ProductVariantsMap = { ...productVariantsMap };
    if (cleanVariants.length > 0) {
      nextVariantsMap[targetId] = cleanVariants;
    } else {
      delete nextVariantsMap[targetId];
    }

    const nextSellerMetaMap: ProductSellerMetaMap = {
      ...productSellerMetaMap,
      [targetId]: {
        sellerId: seller.id,
        sellerShopName: seller.shopName,
        weightGrams: savedProd.weightGrams || 250,
        approvalStatus: nextApprovalStatus,
        rejectionReason: '',
      },
    };

    pendingSavedProductsRef.current.set(targetId, {
      product: savedProd,
      expiresAt: Date.now() + 25_000,
    });
    setProductVariantsMap(nextVariantsMap);
    setProductSellerMetaMap(nextSellerMetaMap);
    setProducts(nextList);

    if (sbClientRef.current) {
      try {
        const { error } = await sbClientRef.current
          .from('zivora_products')
          .upsert(toDbProduct(savedProd));
        if (error) throw error;
        await syncStoreStateToCloud(
          categories,
          coupons,
          settings,
          lifecycleConfig,
          tickets,
          visitedCustomers,
          returnRequests,
          orderTrackingMap,
          customerAddresses,
          stockNotifyRequests,
          nextVariantsMap,
          { productSellerMetaMap: nextSellerMetaMap }
        );
      } catch (err) {
        const msg = extractSupabaseError(err);
        setCloudError(msg);
        showToast(`Cloud sync failed: ${msg}`, 'error');
        return false;
      }
    }

    showToast(
      nextApprovalStatus === 'pending'
        ? `"${savedProd.title}" submitted for Admin approval!`
        : `"${savedProd.title}" published live!`,
      'success'
    );
    return true;
  };

  const handleDeleteSellerProduct = async (sellerId: string, productId: string) => {
    const target = products.find((p) => p.id === productId);
    if (!target || target.sellerId !== sellerId) return;
    await handleDeleteProduct(productId);
  };

  const handleQuickUpdateSellerStock = async (productId: string, newStock: number) => {
    await handleQuickRestock(productId, newStock);
  };

  const handleAcceptSellerOrder = (orderId: string, seller: SellerAccount) => {
    const now = new Date().toISOString();
    const key = getFulfillmentKey(orderId, seller.id);
    const existing = sellerFulfillments[key];
    const nextFulfillments: SellerOrderFulfillmentMap = {
      ...sellerFulfillments,
      [key]: {
        key,
        orderId,
        sellerId: seller.id,
        sellerShopName: seller.shopName,
        sellerAccepted: true,
        sellerAcceptedAt: now,
        packedReady: existing?.packedReady ?? false,
        packedAt: existing?.packedAt,
        courierName: existing?.courierName,
        trackingId: existing?.trackingId,
        trackingUrl: existing?.trackingUrl,
        rtoMarked: existing?.rtoMarked ?? false,
        rtoCharge: existing?.rtoCharge ?? 0,
        rtoReason: existing?.rtoReason,
        rtoMarkedAt: existing?.rtoMarkedAt,
        rtoCleared: existing?.rtoCleared,
        settled: existing?.settled ?? false,
        settledAmount: existing?.settledAmount,
        settledUtr: existing?.settledUtr,
        settledAt: existing?.settledAt,
      },
    };
    setSellerFulfillments(nextFulfillments);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { sellerFulfillments: nextFulfillments }
    );
    showToast(`Order ${orderId} accepted! Now pack it and mark Ready for Pickup.`, 'success');
  };

  const handleToggleSellerPackedReady = (
    orderId: string,
    seller: SellerAccount,
    nextPacked: boolean
  ) => {
    const now = new Date().toISOString();
    const key = getFulfillmentKey(orderId, seller.id);
    const existing = sellerFulfillments[key];
    const nextFulfillments: SellerOrderFulfillmentMap = {
      ...sellerFulfillments,
      [key]: {
        key,
        orderId,
        sellerId: seller.id,
        sellerShopName: seller.shopName,
        sellerAccepted: existing?.sellerAccepted ?? true,
        sellerAcceptedAt: existing?.sellerAcceptedAt || now,
        packedReady: nextPacked,
        packedAt: nextPacked ? now : undefined,
        courierName: existing?.courierName,
        trackingId: existing?.trackingId,
        trackingUrl: existing?.trackingUrl,
        rtoMarked: existing?.rtoMarked ?? false,
        rtoCharge: existing?.rtoCharge ?? 0,
        rtoReason: existing?.rtoReason,
        rtoMarkedAt: existing?.rtoMarkedAt,
        rtoCleared: existing?.rtoCleared,
        settled: existing?.settled ?? false,
        settledAmount: existing?.settledAmount,
        settledUtr: existing?.settledUtr,
        settledAt: existing?.settledAt,
      },
    };
    setSellerFulfillments(nextFulfillments);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { sellerFulfillments: nextFulfillments }
    );
    showToast(
      nextPacked
        ? `Order ${orderId} marked Packed & Ready for courier pickup!`
        : `Order ${orderId} marked Pending Pack`,
      'success'
    );
  };

  const handleSubmitSellerHelpTicket = (
    seller: SellerAccount,
    payload: { orderId?: string; topic: string; message: string }
  ) => {
    const now = new Date().toISOString();
    const ticketId = `STKT-${Date.now().toString().slice(-6)}`;
    const newTicket: SellerHelpTicket = {
      id: ticketId,
      sellerId: seller.id,
      sellerShopName: seller.shopName,
      sellerPhone: seller.phone,
      orderId: (payload.orderId || '').trim() || undefined,
      topic: payload.topic.trim() || 'Order Issue',
      message: payload.message.trim(),
      messages: [
        {
          id: `${ticketId}-init`,
          sender: 'seller',
          senderName: seller.shopName,
          text: payload.message.trim(),
          createdAt: now,
        },
      ],
      status: 'Open',
      createdAt: now,
    };
    const nextSellerTickets = [newTicket, ...sellerHelpTickets];
    setSellerHelpTickets(nextSellerTickets);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { sellerHelpTickets: nextSellerTickets }
    );
    showToast('Help ticket sent to ZIVOKAM Admin!', 'success');
  };

  const handleSendSellerTicketMessage = (
    ticketId: string,
    seller: SellerAccount,
    messageText: string
  ) => {
    const clean = messageText.trim();
    if (!clean) {
      showToast('Please write a message first', 'error');
      return;
    }
    const target = sellerHelpTickets.find((tk) => tk.id === ticketId);
    if (!target) return;
    if (target.status === 'Resolved') {
      showToast('Ticket is marked Resolved. Raise a new ticket if needed.', 'info');
      return;
    }
    const now = new Date().toISOString();
    const nextSellerTickets = sellerHelpTickets.map((tk) => {
      if (tk.id !== ticketId) return tk;
      const prevThread = getSellerTicketThread(tk);
      return {
        ...tk,
        status: 'Open' as const,
        messages: [
          ...prevThread,
          {
            id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sender: 'seller' as const,
            senderName: seller.shopName,
            text: clean,
            createdAt: now,
          },
        ],
      };
    });
    setSellerHelpTickets(nextSellerTickets);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { sellerHelpTickets: nextSellerTickets }
    );
    showToast('Message sent to ZIVOKAM Admin!', 'success');
  };

  const handleAdminReplySellerHelpTicket = (
    ticketId: string,
    replyText: string,
    nextStatus: 'Replied' | 'Resolved' | 'Open' = 'Replied'
  ) => {
    const clean = replyText.trim();
    if (nextStatus === 'Replied' && !clean) {
      showToast('Write reply message first', 'error');
      return;
    }
    const now = new Date().toISOString();
    const nextSellerTickets = sellerHelpTickets.map((tk) => {
      if (tk.id !== ticketId) return tk;
      const prevThread = getSellerTicketThread(tk);
      const updatedThread =
        clean && nextStatus !== 'Open'
          ? [
              ...prevThread,
              {
                id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                sender: 'admin' as const,
                senderName: 'ZIVOKAM Admin',
                text: clean,
                createdAt: now,
              },
            ]
          : prevThread;
      return {
        ...tk,
        adminReply: clean || tk.adminReply,
        status: nextStatus,
        repliedAt: clean ? now : tk.repliedAt,
        resolvedAt: nextStatus === 'Resolved' ? now : undefined,
        messages: updatedThread,
      };
    });
    setSellerHelpTickets(nextSellerTickets);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { sellerHelpTickets: nextSellerTickets }
    );
    showToast(
      nextStatus === 'Resolved'
        ? `Ticket ${ticketId} marked Resolved — chat closed`
        : nextStatus === 'Open'
        ? `Ticket ${ticketId} reopened`
        : `Reply sent on ${ticketId}`,
      'success'
    );
  };

  const handleAdminDeleteSellerHelpTicket = (ticketId: string) => {
    const nextSellerTickets = sellerHelpTickets.filter((tk) => tk.id !== ticketId);
    setSellerHelpTickets(nextSellerTickets);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { sellerHelpTickets: nextSellerTickets }
    );
    showToast('Seller help ticket deleted', 'info');
  };

  const handleSubmitCategoryRequest = (
    seller: SellerAccount,
    categoryName: string,
    subcategoryName: string,
    suggestedEmoji: string
  ) => {
    const now = new Date().toISOString();
    const req: SellerCategoryRequest = {
      id: `CATREQ-${Date.now().toString().slice(-6)}`,
      sellerId: seller.id,
      sellerShopName: seller.shopName,
      categoryName,
      subcategoryName,
      suggestedEmoji: suggestedEmoji || '🛍️',
      status: 'pending',
      createdAt: now,
    };
    const nextReqs = [req, ...categoryRequests];
    setCategoryRequests(nextReqs);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { categoryRequests: nextReqs }
    );
    showToast('Category request sent to Admin for approval!', 'success');
  };

  const handleSubmitRtoPaymentUtr = (sellerId: string, utrRef: string, note: string) => {
    const now = new Date().toISOString();
    const nextSellers = sellers.map((s) =>
      s.id === sellerId
        ? {
            ...s,
            rtoUnblockRequested: true,
            rtoUnblockUtr: utrRef,
            rtoUnblockNote: note,
            rtoUnblockRequestedAt: now,
            updatedAt: now,
          }
        : s
    );
    setSellers(nextSellers);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { sellers: nextSellers }
    );
    showToast('RTO Payment UTR submitted! Admin will verify & unblock your account shortly.', 'success');
  };

  /* --- Admin Marketplace Handlers --- */
  const handleSaveMarketplaceConfig = (nextCfg: MarketplaceConfig) => {
    setMarketplaceConfig(nextCfg);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { marketplaceConfig: nextCfg }
    );
    showToast(
      nextCfg.enabled
        ? 'Marketplace settings saved (Become a Seller is ON)'
        : 'Marketplace hidden cleanly (Become a Seller is OFF)',
      'success'
    );
  };

  const handleUpdateSellerStatus = (
    sellerId: string,
    status: SellerAccount['status'],
    reason?: string
  ) => {
    const now = new Date().toISOString();
    const nextSellers = sellers.map((s) =>
      s.id === sellerId
        ? {
            ...s,
            status,
            rejectedReason: reason || '',
            updatedAt: now,
          }
        : s
    );
    setSellers(nextSellers);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { sellers: nextSellers }
    );
    showToast(
      status === 'rejected'
        ? 'Seller application rejected with reason'
        : `Seller status updated to ${status}`,
      status === 'rejected' ? 'info' : 'success'
    );
  };

  const handleDeleteSellerApplication = async (sellerId: string) => {
    const target = sellers.find((s) => s.id === sellerId);
    if (!target) return;
    cloudPullEpochRef.current += 1;

    const removedProductIds = products
      .filter((p) => p.sellerId === sellerId)
      .map((p) => p.id);

    removedProductIds.forEach((pid) => pendingSavedProductsRef.current.delete(pid));

    const nextSellers = sellers.filter((s) => s.id !== sellerId);
    const nextProds = products.filter((p) => p.sellerId !== sellerId);
    const nextVariantsMap: ProductVariantsMap = { ...productVariantsMap };
    const nextSellerMetaMap: ProductSellerMetaMap = { ...productSellerMetaMap };
    removedProductIds.forEach((pid) => {
      delete nextVariantsMap[pid];
      delete nextSellerMetaMap[pid];
    });
    const nextCategoryReqs = categoryRequests.filter((r) => r.sellerId !== sellerId);

    setSellers(nextSellers);
    setProducts(nextProds);
    setProductVariantsMap(nextVariantsMap);
    setProductSellerMetaMap(nextSellerMetaMap);
    setCategoryRequests(nextCategoryReqs);

    if (sellerSession?.sellerId === sellerId) {
      setSellerSession(null);
    }

    if (sbClientRef.current) {
      try {
        if (removedProductIds.length > 0) {
          const { error: delErr } = await sbClientRef.current
            .from('zivora_products')
            .delete()
            .in('id', removedProductIds);
          if (delErr) throw delErr;
        }
      } catch (err) {
        setCloudError(extractSupabaseError(err));
      }
    }

    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      nextVariantsMap,
      {
        sellers: nextSellers,
        productSellerMetaMap: nextSellerMetaMap,
        categoryRequests: nextCategoryReqs,
      }
    );

    showToast(`Seller application "${target.shopName}" deleted`, 'info');
  };

  const handleUpdateSellerCommission = (sellerId: string, customCommissionPct: number | null) => {
    const now = new Date().toISOString();
    const nextSellers = sellers.map((s) =>
      s.id === sellerId
        ? {
            ...s,
            customCommissionPct: customCommissionPct === null ? undefined : customCommissionPct,
            updatedAt: now,
          }
        : s
    );
    setSellers(nextSellers);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { sellers: nextSellers }
    );
    showToast(
      customCommissionPct === null
        ? 'Seller commission reset to global default'
        : `Custom commission ${customCommissionPct}% saved`,
      'success'
    );
  };

  const handleVerifyRtoAndUnblockSeller = (sellerId: string, note?: string) => {
    const targetSeller = sellers.find((s) => s.id === sellerId);
    if (!targetSeller) return;
    const summary = computeSellerWalletSummary(
      targetSeller,
      orders,
      products,
      sellerFulfillments,
      sellerLedger,
      marketplaceConfig
    );
    const now = new Date().toISOString();

    // Mark all unpaid RTO fulfillments for this seller as cleared
    const nextFulfillments: SellerOrderFulfillmentMap = { ...sellerFulfillments };
    Object.entries(nextFulfillments).forEach(([k, ful]) => {
      if (ful.sellerId === sellerId && ful.rtoMarked && !ful.rtoCleared) {
        nextFulfillments[k] = { ...ful, rtoCleared: true };
      }
    });

    const newEntry: SellerLedgerEntry = {
      id: `LED-${Date.now()}-RTOCLR`,
      sellerId,
      type: 'rto_paid_unblock',
      amount: summary.rtoDueAmount,
      note: `RTO Dues Paid & Account Unblocked${targetSeller.rtoUnblockUtr ? ` (UTR: ${targetSeller.rtoUnblockUtr})` : ''}${note ? ` · ${note}` : ''}`,
      createdAt: now,
    };
    const nextLedger = [newEntry, ...sellerLedger];
    const nextSellers = sellers.map((s) =>
      s.id === sellerId
        ? {
            ...s,
            status: 'approved' as const,
            rejectedReason: '',
            unpaidRtoCount: 0,
            rtoUnblockRequested: false,
            rtoUnblockUtr: '',
            rtoUnblockNote: '',
            updatedAt: now,
          }
        : s
    );

    setSellerFulfillments(nextFulfillments);
    setSellerLedger(nextLedger);
    setSellers(nextSellers);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      {
        sellers: nextSellers,
        sellerFulfillments: nextFulfillments,
        sellerLedger: nextLedger,
      }
    );
    showToast(`${targetSeller.shopName} RTO dues cleared & account unblocked!`, 'success');
  };

  const handleSettleSellerPayout = (sellerId: string, payoutUtr: string) => {
    const targetSeller = sellers.find((s) => s.id === sellerId);
    if (!targetSeller) return;
    const summary = computeSellerWalletSummary(
      targetSeller,
      orders,
      products,
      sellerFulfillments,
      sellerLedger,
      marketplaceConfig
    );
    if (summary.netPayableBalance <= 0) {
      showToast('No positive payout balance available to settle yet', 'error');
      return;
    }

    const now = new Date().toISOString();
    const nextFulfillments: SellerOrderFulfillmentMap = { ...sellerFulfillments };
    const addedEntries: SellerLedgerEntry[] = [];

    // 1. Recover any unpaid RTOs from this payout
    if (summary.rtoDueAmount > 0) {
      Object.entries(nextFulfillments).forEach(([k, ful]) => {
        if (ful.sellerId === sellerId && ful.rtoMarked && !ful.rtoCleared) {
          nextFulfillments[k] = { ...ful, rtoCleared: true };
        }
      });
      addedEntries.push({
        id: `LED-${Date.now()}-RCV`,
        sellerId,
        type: 'rto_recovered',
        amount: summary.rtoDueAmount,
        note: `Auto-Recovered ₹${summary.rtoDueAmount} RTO Dues (${summary.unpaidRtoCount} prior RTO)`,
        createdAt: now,
      });
    }

    // 2. Mark all 'available' delivered order rows as settled
    summary.orderRows
      .filter((r) => r.stage === 'available')
      .forEach((row) => {
        const key = getFulfillmentKey(row.order.id, sellerId);
        const existing = nextFulfillments[key];
        nextFulfillments[key] = {
          key,
          orderId: row.order.id,
          sellerId,
          sellerShopName: targetSeller.shopName,
          packedReady: existing?.packedReady ?? true,
          packedAt: existing?.packedAt,
          courierName: existing?.courierName || row.order.courier_name,
          trackingId: existing?.trackingId || row.order.tracking_id,
          trackingUrl: existing?.trackingUrl || row.order.tracking_url,
          rtoMarked: existing?.rtoMarked ?? false,
          rtoCharge: existing?.rtoCharge ?? 0,
          rtoReason: existing?.rtoReason,
          rtoMarkedAt: existing?.rtoMarkedAt,
          rtoCleared: existing?.rtoCleared,
          settled: true,
          settledAmount: row.netPayout,
          settledUtr: payoutUtr,
          settledAt: now,
        };
      });

    addedEntries.unshift({
      id: `LED-${Date.now()}-PAY`,
      sellerId,
      type: 'order_settled',
      amount: summary.netPayableBalance,
      note:
        summary.rtoDueAmount > 0
          ? `Payout Settled (UTR: ${payoutUtr}) · Gross ₹${summary.grossAvailableBeforeRto} minus ₹${summary.rtoDueAmount} RTO`
          : `Payout Settled (UTR: ${payoutUtr}) · ${summary.orderRows.filter((r) => r.stage === 'available').length} order(s)`,
      createdAt: now,
    });

    const nextLedger = [...addedEntries, ...sellerLedger];
    const nextSellers = sellers.map((s) =>
      s.id === sellerId
        ? {
            ...s,
            unpaidRtoCount: 0,
            ...(s.status === 'blocked_rto'
              ? { status: 'approved' as const, rejectedReason: '' }
              : {}),
            updatedAt: now,
          }
        : s
    );

    setSellerFulfillments(nextFulfillments);
    setSellerLedger(nextLedger);
    setSellers(nextSellers);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      {
        sellers: nextSellers,
        sellerFulfillments: nextFulfillments,
        sellerLedger: nextLedger,
      }
    );
    showToast(`Settled ₹${summary.netPayableBalance} to ${targetSeller.shopName}!`, 'success');
  };

  const handleApproveSellerProduct = (productId: string) => {
    const existingMeta = productSellerMetaMap[productId];
    const targetProd = products.find((p) => p.id === productId);
    if (!targetProd) return;

    const nextMeta = {
      ...(existingMeta || {
        sellerId: targetProd.sellerId || '',
        sellerShopName: targetProd.sellerShopName || 'Seller',
        weightGrams: targetProd.weightGrams || 250,
      }),
      approvalStatus: 'approved' as const,
      rejectionReason: '',
    };
    const nextSellerMetaMap: ProductSellerMetaMap = {
      ...productSellerMetaMap,
      [productId]: nextMeta,
    };
    setProductSellerMetaMap(nextSellerMetaMap);
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId ? { ...p, approvalStatus: 'approved', rejectionReason: '' } : p
      )
    );
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { productSellerMetaMap: nextSellerMetaMap }
    );
    showToast(`"${targetProd.title}" approved & live on store!`, 'success');
  };

  const handleRejectSellerProduct = (productId: string, reason: string) => {
    const existingMeta = productSellerMetaMap[productId];
    const targetProd = products.find((p) => p.id === productId);
    if (!targetProd) return;

    const nextMeta = {
      ...(existingMeta || {
        sellerId: targetProd.sellerId || '',
        sellerShopName: targetProd.sellerShopName || 'Seller',
        weightGrams: targetProd.weightGrams || 250,
      }),
      approvalStatus: 'rejected' as const,
      rejectionReason: reason,
    };
    const nextSellerMetaMap: ProductSellerMetaMap = {
      ...productSellerMetaMap,
      [productId]: nextMeta,
    };
    setProductSellerMetaMap(nextSellerMetaMap);
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId ? { ...p, approvalStatus: 'rejected', rejectionReason: reason } : p
      )
    );
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { productSellerMetaMap: nextSellerMetaMap }
    );
    showToast(`"${targetProd.title}" rejected`, 'info');
  };

  const handleAdminResetSellerPin = (sellerId: string, newPin: string) => {
    const cleanPin = newPin.trim();
    if (cleanPin.length < 4) {
      showToast('Seller PIN must be at least 4 characters/digits', 'error');
      return;
    }
    const now = new Date().toISOString();
    const nextSellers = sellers.map((s) =>
      s.id === sellerId ? { ...s, passcode: cleanPin, updatedAt: now } : s
    );
    setSellers(nextSellers);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { sellers: nextSellers }
    );
    showToast(`Login PIN updated to "${cleanPin}"`, 'success');
  };

  const handleAdminSaveSellerProduct = async (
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
  ): Promise<boolean> => {
    const targetProd = products.find((p) => p.id === productId);
    if (!targetProd) return false;
    cloudPullEpochRef.current += 1;

    const cleanImages = normalizeImageList(updates.images);
    const nextApprovalStatus = approveNow ? 'approved' : targetProd.approvalStatus || 'pending';
    const cleanWeight = Math.max(50, Math.round(Number(updates.weightGrams) || 350));

    const updatedProd: Product = {
      ...targetProd,
      title: updates.title.trim() || targetProd.title,
      main_category: updates.main_category.trim() || targetProd.main_category,
      sub_category: updates.sub_category.trim(),
      mrp: Math.max(Number(updates.price) || 0, Math.round(Number(updates.mrp) || 0)),
      price: Math.max(1, Math.round(Number(updates.price) || targetProd.price)),
      stock: Math.max(0, Math.round(Number(updates.stock) || 0)),
      weightGrams: cleanWeight,
      sizes: updates.sizes,
      material: updates.material.trim(),
      dimensions: updates.dimensions.trim(),
      care: updates.care.trim(),
      description: updates.description.trim(),
      images: cleanImages.length ? cleanImages : targetProd.images,
      approvalStatus: nextApprovalStatus,
      rejectionReason: approveNow ? '' : targetProd.rejectionReason,
    };

    const existingMeta = productSellerMetaMap[productId];
    const nextSellerMetaMap: ProductSellerMetaMap = {
      ...productSellerMetaMap,
      [productId]: {
        sellerId: existingMeta?.sellerId || targetProd.sellerId || '',
        sellerShopName: existingMeta?.sellerShopName || targetProd.sellerShopName || 'Seller',
        weightGrams: cleanWeight,
        approvalStatus: nextApprovalStatus,
        rejectionReason: approveNow ? '' : existingMeta?.rejectionReason || '',
      },
    };

    pendingSavedProductsRef.current.set(productId, {
      product: updatedProd,
      expiresAt: Date.now() + 25_000,
    });
    setProductSellerMetaMap(nextSellerMetaMap);
    setProducts((prev) => prev.map((p) => (p.id === productId ? updatedProd : p)));

    if (sbClientRef.current) {
      try {
        const { error } = await sbClientRef.current
          .from('zivora_products')
          .upsert(toDbProduct(updatedProd));
        if (error) throw error;
        await syncStoreStateToCloud(
          categories,
          coupons,
          settings,
          lifecycleConfig,
          tickets,
          visitedCustomers,
          returnRequests,
          orderTrackingMap,
          customerAddresses,
          stockNotifyRequests,
          productVariantsMap,
          { productSellerMetaMap: nextSellerMetaMap }
        );
      } catch (err) {
        const msg = extractSupabaseError(err);
        setCloudError(msg);
        showToast(`Cloud sync failed: ${msg}`, 'error');
        return false;
      }
    }

    showToast(
      approveNow
        ? `"${updatedProd.title}" corrected & approved live!`
        : `"${updatedProd.title}" updated!`,
      'success'
    );
    return true;
  };

  const handleApproveCategoryRequest = (reqId: string, emojiOverride?: string) => {
    const req = categoryRequests.find((r) => r.id === reqId);
    if (!req) return;
    const now = new Date().toISOString();
    const emoji = (emojiOverride || req.suggestedEmoji || '🛍️').trim() || '🛍️';
    const existingCat = categories.find(
      (c) => c.name.trim().toLowerCase() === req.categoryName.trim().toLowerCase()
    );

    let nextCats: Category[];
    const cleanSub = (req.subcategoryName || '').trim();
    if (existingCat) {
      nextCats = categories.map((c) => {
        if (c.id !== existingCat.id) return c;
        if (cleanSub && !c.subcategories.some((s) => s.toLowerCase() === cleanSub.toLowerCase())) {
          return { ...c, subcategories: [...c.subcategories, cleanSub] };
        }
        return c;
      });
    } else {
      nextCats = [
        ...categories,
        {
          id: `mc-${Date.now()}`,
          name: req.categoryName.trim(),
          emoji,
          subcategories: cleanSub ? [cleanSub] : [],
        },
      ];
    }

    const nextReqs = categoryRequests.map((r) =>
      r.id === reqId ? { ...r, status: 'approved' as const, updatedAt: now } : r
    );
    setCategories(nextCats);
    setCategoryRequests(nextReqs);
    void syncStoreStateToCloud(
      nextCats,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { categoryRequests: nextReqs }
    );
    showToast(`Category "${req.categoryName}" approved & added to store catalog!`, 'success');
  };

  const handleRejectCategoryRequest = (reqId: string, note?: string) => {
    const now = new Date().toISOString();
    const nextReqs = categoryRequests.map((r) =>
      r.id === reqId ? { ...r, status: 'rejected' as const, adminNote: note || '', updatedAt: now } : r
    );
    setCategoryRequests(nextReqs);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { categoryRequests: nextReqs }
    );
    showToast('Category request rejected', 'info');
  };

  const handleDeleteCategoryRequest = (reqId: string) => {
    const nextReqs = categoryRequests.filter((r) => r.id !== reqId);
    setCategoryRequests(nextReqs);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      { categoryRequests: nextReqs }
    );
    showToast('Category request deleted', 'info');
  };

  const handleMarkSellerOrderRto = (
    orderId: string,
    sellerId: string,
    rtoCharge: number,
    reason: string
  ) => {
    const cleanCharge = Math.max(0, Math.round(Number(rtoCharge) || marketplaceConfig.defaultRtoCharge));
    const key = getFulfillmentKey(orderId, sellerId);
    if (sellerFulfillments[key]?.rtoMarked) {
      showToast('RTO already applied for this order & seller', 'info');
      return;
    }

    const now = new Date().toISOString();
    const existingFul = sellerFulfillments[key];
    const targetSeller = sellers.find((s) => s.id === sellerId);
    const nextFulfillments: SellerOrderFulfillmentMap = {
      ...sellerFulfillments,
      [key]: {
        key,
        orderId,
        sellerId,
        sellerShopName: targetSeller?.shopName || existingFul?.sellerShopName || 'Seller',
        packedReady: existingFul?.packedReady ?? true,
        packedAt: existingFul?.packedAt,
        courierName: existingFul?.courierName,
        trackingId: existingFul?.trackingId,
        trackingUrl: existingFul?.trackingUrl,
        rtoMarked: true,
        rtoCharge: cleanCharge,
        rtoReason: reason,
        rtoMarkedAt: now,
        rtoCleared: false,
        settled: existingFul?.settled ?? false,
        settledAmount: existingFul?.settledAmount,
        settledUtr: existingFul?.settledUtr,
        settledAt: existingFul?.settledAt,
      },
    };

    const unpaidRtoCount = Object.values(nextFulfillments).filter(
      (f) => f.sellerId === sellerId && f.rtoMarked && !f.rtoCleared
    ).length;
    const hitLimit = unpaidRtoCount >= Math.max(1, marketplaceConfig.maxUnpaidRtos);

    const nextSellers = sellers.map((s) => {
      if (s.id !== sellerId) return s;
      return {
        ...s,
        unpaidRtoCount,
        status: hitLimit ? ('blocked_rto' as const) : s.status,
        rejectedReason: hitLimit
          ? `Auto-blocked after ${unpaidRtoCount} unpaid RTOs (Limit: ${marketplaceConfig.maxUnpaidRtos})`
          : s.rejectedReason,
        updatedAt: now,
      };
    });

    const newLedgerEntry: SellerLedgerEntry = {
      id: `LED-${Date.now()}-RTO`,
      sellerId,
      orderId,
      type: 'rto_penalty',
      amount: -cleanCharge,
      note: `RTO Penalty on #${orderId} (${reason || 'Customer rejected / undelivered parcel'})`,
      createdAt: now,
    };
    const nextLedger = [newLedgerEntry, ...sellerLedger];

    setSellerFulfillments(nextFulfillments);
    setSellers(nextSellers);
    setSellerLedger(nextLedger);
    void syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      orderTrackingMap,
      customerAddresses,
      stockNotifyRequests,
      productVariantsMap,
      {
        sellers: nextSellers,
        sellerFulfillments: nextFulfillments,
        sellerLedger: nextLedger,
      }
    );

    if (hitLimit) {
      showToast(
        `RTO -₹${cleanCharge} applied! ${targetSeller?.shopName || 'Seller'} hit ${unpaidRtoCount}/${marketplaceConfig.maxUnpaidRtos} RTO limit & was AUTO-BLOCKED.`,
        'error'
      );
    } else {
      showToast(
        `RTO -₹${cleanCharge} debited from ${targetSeller?.shopName || 'Seller'} wallet (${unpaidRtoCount}/${marketplaceConfig.maxUnpaidRtos}).`,
        'info'
      );
    }
  };

  /* =========================
   * STOREFRONT FILTERED & SORTED PRODUCTS
   * ========================= */
  const sellerByIdMap = useMemo(
    () => new Map(sellers.map((s) => [s.id, s])),
    [sellers]
  );

  const storefrontVisibleProducts = useMemo(() => {
    return products.filter((p) => {
      if (!p.sellerId) return true;
      if (!marketplaceConfig.enabled) return false;
      const owner = sellerByIdMap.get(p.sellerId);
      if (!owner || owner.status !== 'approved') return false;
      return p.approvalStatus !== 'pending' && p.approvalStatus !== 'rejected';
    });
  }, [products, marketplaceConfig.enabled, sellerByIdMap]);

  const activeSellerFilterObj = useMemo(
    () => (activeSellerFilter !== 'ALL' ? sellerByIdMap.get(activeSellerFilter) || null : null),
    [activeSellerFilter, sellerByIdMap]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = storefrontVisibleProducts.filter((p) => {
      if (activeSellerFilter !== 'ALL' && p.sellerId !== activeSellerFilter) return false;
      if (activeCategory !== 'ALL' && p.main_category !== activeCategory) return false;
      if (activeSubcategory !== 'ALL' && p.sub_category !== activeSubcategory) return false;
      const pr = Number(p.price);
      if (priceFilter === 'T1' && pr > settings.priceZoneUnder1) return false;
      if (priceFilter === 'T2' && pr > settings.priceZoneUnder2) return false;
      if (priceFilter === 'T3' && pr > settings.priceZoneUnder3) return false;
      if (priceFilter === 'T4' && pr > settings.priceZoneUnder4) return false;
      if (priceFilter === 'WHOLESALE' && pr < settings.priceZoneWholesaleMin) return false;
      if (q) {
        const hay = `${p.title} ${p.main_category} ${p.sub_category} ${p.description} ${p.sellerShopName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'low-high') {
      return [...list].sort((a, b) => Number(a.price) - Number(b.price));
    }
    if (sortBy === 'high-low') {
      return [...list].sort((a, b) => Number(b.price) - Number(a.price));
    }
    return list;
  }, [
    storefrontVisibleProducts,
    activeSellerFilter,
    activeCategory,
    activeSubcategory,
    priceFilter,
    searchQuery,
    sortBy,
    settings,
  ]);

  const t = UI_DICT[lang];
  const displaySettings = useMemo(
    () => localizeStoreSettings(settings, lang),
    [settings, lang]
  );
  const displayLifecycle = useMemo(
    () => localizeLifecycleConfig(lifecycleConfig, lang),
    [lifecycleConfig, lang]
  );

  const activeCategoryObj = categories.find((c) => c.name === activeCategory);
  const cartCount = cart.reduce((s, item) => s + Number(item.qty || 0), 0);
  const activeUserPhone10 = normalizePhone10(user?.phone);
  const activeWalletBalance = activeUserPhone10 ? Number(walletBalances[activeUserPhone10] || 0) : 0;

  const sectionTitle = useMemo(() => {
    if (priceFilter === 'T1') return t.lootDealsTitle(displaySettings.priceZoneUnder1);
    if (priceFilter === 'T2') return t.underStoreTitle(displaySettings.priceZoneUnder2);
    if (priceFilter === 'T3') return t.underBestTitle(displaySettings.priceZoneUnder3);
    if (priceFilter === 'T4') return t.underPicksTitle(displaySettings.priceZoneUnder4);
    if (priceFilter === 'WHOLESALE')
      return t.wholesaleTitle(displaySettings.priceZoneWholesaleMin);
    if (activeCategory !== 'ALL') {
      const catLabel = localizeCategoryName(activeCategory, lang);
      return activeSubcategory !== 'ALL' ? `${catLabel} — ${activeSubcategory}` : catLabel;
    }
    if (searchQuery.trim()) return t.resultsFor(searchQuery.trim());
    return displaySettings.catalogHeading?.trim() || t.allDealsTitle;
  }, [priceFilter, activeCategory, activeSubcategory, searchQuery, displaySettings, t, lang]);

  const handleSecretCopyrightTap = () => {
    const ref = tapStateRef.current;
    ref.count += 1;
    if (ref.timer) window.clearTimeout(ref.timer);
    if (ref.count >= 4) {
      ref.count = 0;
      setAdminPassModalOpen(true);
      return;
    }
    ref.timer = window.setTimeout(() => {
      ref.count = 0;
    }, 2200);
  };

  /* =========================
   * RENDER: TOASTS + MODALS
   * ========================= */
  const toastOverlay = (
    <div className="fixed top-4 right-4 z-[95] flex flex-col gap-2 max-w-xs w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto bg-white border border-slate-200 rounded-xl p-3.5 shadow-lg flex items-center gap-2.5 text-xs font-semibold text-slate-800 animate-modal"
        >
          {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
          {t.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />}
          {t.type === 'info' && <Info className="w-4 h-4 text-brand shrink-0" />}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );

  if (adminMode) {
    return (
      <>
        {toastOverlay}
        <AdminDashboard
          settings={settings}
          categories={categories}
          products={products}
          orders={orders}
          coupons={coupons}
          lifecycleConfig={lifecycleConfig}
          returnRequests={returnRequests}
          tickets={tickets}
          visitedCustomers={visitedCustomers}
          deletedCustomers={deletedCustomers}
          stockNotifyRequests={stockNotifyRequests}
          walletBalances={walletBalances}
          referralRecords={referralRecords}
          marketplaceConfig={marketplaceConfig}
          sellers={sellers}
          categoryRequests={categoryRequests}
          sellerFulfillments={sellerFulfillments}
          sellerLedger={sellerLedger}
          sellerHelpTickets={sellerHelpTickets}
          supabaseUrl={supabaseUrl}
          supabaseKey={supabaseKey}
          supabaseClient={sbClientRef.current}
          cloudConnected={cloudConnected}
          cloudError={cloudError}
          onExit={() => setAdminMode(false)}
          onSaveLifecycleConfig={(cfg) => {
            setLifecycleConfig(cfg);
            syncStoreStateToCloud(categories, coupons, settings, cfg);
            showToast('Lifecycle & Return Rules saved', 'success');
          }}
          onUpdateOrderStatus={handleAdminUpdateOrderStatus}
          onSaveOrderTracking={handleSaveOrderTracking}
          onDeleteOrder={handleDeleteOrder}
          onOpenInvoice={(ord) => setInvoiceOrder(ord)}
          onSaveMarketplaceConfig={handleSaveMarketplaceConfig}
          onUpdateSellerStatus={handleUpdateSellerStatus}
          onDeleteSellerApplication={handleDeleteSellerApplication}
          onUpdateSellerCommission={handleUpdateSellerCommission}
          onResetSellerPin={handleAdminResetSellerPin}
          onVerifyRtoAndUnblockSeller={handleVerifyRtoAndUnblockSeller}
          onSettleSellerPayout={handleSettleSellerPayout}
          onApproveSellerProduct={handleApproveSellerProduct}
          onRejectSellerProduct={handleRejectSellerProduct}
          onSaveSellerProductEdit={handleAdminSaveSellerProduct}
          onApproveCategoryRequest={handleApproveCategoryRequest}
          onRejectCategoryRequest={handleRejectCategoryRequest}
          onDeleteCategoryRequest={handleDeleteCategoryRequest}
          onMarkSellerOrderRto={handleMarkSellerOrderRto}
          onReplySellerHelpTicket={handleAdminReplySellerHelpTicket}
          onDeleteSellerHelpTicket={handleAdminDeleteSellerHelpTicket}
          onAddCategory={(name, emoji) => {
            if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
              showToast('Category already exists', 'error');
              return;
            }
            const nextCats = [
              ...categories,
              { id: 'mc-' + Date.now(), name, emoji: (emoji || '').trim() || '🛍️', subcategories: [] },
            ];
            setCategories(nextCats);
            syncStoreStateToCloud(nextCats);
            showToast(`Category "${name}" added`, 'success');
          }}
          onUpdateCategoryEmoji={(catId, emoji) => {
            const nextCats = categories.map((c) =>
              c.id === catId ? { ...c, emoji: (emoji || '').trim() || '🛍️' } : c
            );
            setCategories(nextCats);
            syncStoreStateToCloud(nextCats);
          }}
          onRemoveCategory={(catId) => {
            const nextCats = categories.filter((c) => c.id !== catId);
            setCategories(nextCats);
            syncStoreStateToCloud(nextCats);
            showToast('Category removed', 'info');
          }}
          onAddSubcategory={(parentName, subName) => {
            const nextCats = categories.map((c) =>
              c.name === parentName && !c.subcategories.includes(subName)
                ? { ...c, subcategories: [...c.subcategories, subName] }
                : c
            );
            setCategories(nextCats);
            syncStoreStateToCloud(nextCats);
            showToast(`Subcategory "${subName}" added`, 'success');
          }}
          onRemoveSubcategory={(catId, subName) => {
            const nextCats = categories.map((c) =>
              c.id === catId
                ? { ...c, subcategories: c.subcategories.filter((s) => s !== subName) }
                : c
            );
            setCategories(nextCats);
            syncStoreStateToCloud(nextCats);
          }}
          onSaveProduct={handleSaveProduct}
          onBulkSaveProducts={handleBulkSaveProducts}
          onQuickRestock={handleQuickRestock}
          onClearStockNotify={handleClearStockNotify}
          onDeleteProduct={handleDeleteProduct}
          onAddCoupon={(coupon) => {
            const cleanCode = coupon.code.trim().toUpperCase();
            const cleanCompat = Array.from(
              new Set(
                (coupon.compatibleCodes || [])
                  .map((x) => x.trim().toUpperCase())
                  .filter((x) => x && x !== cleanCode)
              )
            );
            const updatedOthers = coupons
              .filter((c) => c.code.trim().toUpperCase() !== cleanCode)
              .map((c) => {
                const cCode = c.code.trim().toUpperCase();
                if (!cleanCompat.includes(cCode)) return c;
                const nextCompat = Array.from(
                  new Set([...(c.compatibleCodes || []).map((x) => x.trim().toUpperCase()), cleanCode])
                );
                return { ...c, compatibleCodes: nextCompat, stackable: nextCompat.length > 0 };
              });
            const next = [
              {
                ...coupon,
                code: cleanCode,
                compatibleCodes: cleanCompat,
                stackable: cleanCompat.length > 0,
                usedByPhones: coupon.usedByPhones || [],
              },
              ...updatedOthers,
            ];
            setCoupons(next);
            syncStoreStateToCloud(categories, next);
            showToast(`Coupon ${cleanCode} added`, 'success');
          }}
          onUpdateCoupon={(updated) => {
            const cleanCode = updated.code.trim().toUpperCase();
            const cleanCompat = Array.isArray(updated.compatibleCodes)
              ? Array.from(
                  new Set(
                    updated.compatibleCodes
                      .map((x) => x.trim().toUpperCase())
                      .filter((x) => x && x !== cleanCode)
                  )
                )
              : null;
            const next = coupons.map((c) => {
              const cCode = c.code.trim().toUpperCase();
              if (cCode === cleanCode) {
                return {
                  ...c,
                  ...updated,
                  code: cleanCode,
                  compatibleCodes: cleanCompat ?? c.compatibleCodes,
                  stackable: cleanCompat ? cleanCompat.length > 0 : updated.stackable,
                };
              }
              if (cleanCompat !== null) {
                const existing = (c.compatibleCodes || []).map((x) => x.trim().toUpperCase());
                const shouldLink = cleanCompat.includes(cCode);
                const nextOtherCompat = shouldLink
                  ? Array.from(new Set([...existing, cleanCode]))
                  : existing.filter((x) => x !== cleanCode);
                return {
                  ...c,
                  compatibleCodes: nextOtherCompat,
                  stackable: nextOtherCompat.length > 0,
                };
              }
              return c;
            });
            setCoupons(next);
            syncStoreStateToCloud(categories, next);
            showToast(`Coupon ${cleanCode} updated`, 'success');
          }}
          onToggleCoupon={(code) => {
            const next = coupons.map((c) =>
              c.code === code ? { ...c, active: !c.active } : c
            );
            setCoupons(next);
            syncStoreStateToCloud(categories, next);
          }}
          onDeleteCoupon={(code) => {
            const cleanCode = code.trim().toUpperCase();
            const next = coupons
              .filter((c) => c.code.trim().toUpperCase() !== cleanCode)
              .map((c) => {
                if (!Array.isArray(c.compatibleCodes)) return c;
                const nextCompat = c.compatibleCodes.filter(
                  (x) => x.trim().toUpperCase() !== cleanCode
                );
                return {
                  ...c,
                  compatibleCodes: nextCompat,
                  stackable: nextCompat.length > 0,
                };
              });
            setCoupons(next);
            syncStoreStateToCloud(categories, next);
            showToast(`Coupon ${code} deleted`, 'info');
          }}
          onApproveReturn={handleApproveReturn}
          onRejectReturn={handleRejectReturn}
          onDeleteReturnRequest={handleDeleteReturnRequest}
          onReplyTicket={handleReplyTicket}
          onDeleteTicket={(tid) => {
            const nextTickets = tickets.filter((t) => t.id !== tid);
            setTickets(nextTickets);
            syncStoreStateToCloud(
              categories,
              coupons,
              settings,
              lifecycleConfig,
              nextTickets,
              visitedCustomers,
              returnRequests
            );
            showToast('Support ticket deleted', 'info');
          }}
          onClearOrderLogEntry={(oid) => {
            handleDeleteOrder(oid);
          }}
          onSaveSettings={(nextSettings) => {
            setSettings(nextSettings);
            syncStoreStateToCloud(categories, coupons, nextSettings);
            showToast('All Storefront Settings Updated!', 'success');
          }}
          onDeleteCustomer={(customerKey) => {
            setDeletedCustomers((prev) =>
              prev.includes(customerKey) ? prev : [...prev, customerKey]
            );
            const nextVisited = visitedCustomers.filter(
              (v) =>
                v.phone !== customerKey &&
                v.visitorId !== customerKey &&
                v.name !== customerKey
            );
            const nextAddresses = { ...customerAddresses };
            delete nextAddresses[customerKey];
            setVisitedCustomers(nextVisited);
            setCustomerAddresses(nextAddresses);
            syncStoreStateToCloud(
              categories,
              coupons,
              settings,
              lifecycleConfig,
              tickets,
              nextVisited,
              returnRequests,
              orderTrackingMap,
              nextAddresses
            );
            showToast('Customer record deleted', 'info');
          }}
          onDeleteReview={async (productId, reviewIndex) => {
            const nextProds = products.map((p) =>
              p.id === productId
                ? { ...p, reviews: p.reviews.filter((_, i) => i !== reviewIndex) }
                : p
            );
            setProducts(nextProds);
            if (selectedProduct && selectedProduct.id === productId) {
              setSelectedProduct(nextProds.find((p) => p.id === productId) || null);
            }
            if (sbClientRef.current) {
              const targetProd = nextProds.find((p) => p.id === productId);
              if (targetProd) {
                const { error } = await sbClientRef.current
                  .from('zivora_products')
                  .upsert(toDbProduct(targetProd));
                if (error) setCloudError(extractSupabaseError(error));
              }
            }
            showToast('Review deleted', 'info');
          }}
          onAddAdminReview={async (productId, reviewerName, rating, comment, photos) => {
            const newRev = {
              id: `REV-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              user: reviewerName,
              rating,
              comment,
              photos: photos.filter(Boolean).slice(0, 3),
              verifiedPurchase: true,
              createdAt: new Date().toISOString(),
            };
            const nextProds = products.map((p) =>
              p.id === productId
                ? { ...p, reviews: [newRev, ...(p.reviews || [])] }
                : p
            );
            setProducts(nextProds);
            if (selectedProduct && selectedProduct.id === productId) {
              setSelectedProduct(nextProds.find((p) => p.id === productId) || null);
            }
            if (sbClientRef.current) {
              const targetProd = nextProds.find((p) => p.id === productId);
              if (targetProd) {
                const { error } = await sbClientRef.current
                  .from('zivora_products')
                  .upsert(toDbProduct(targetProd));
                if (error) setCloudError(extractSupabaseError(error));
              }
            }
            showToast('Customer photo review published!', 'success');
          }}
          onConnectSupabase={(u, k) => connectSupabase(u, k, false)}
          onPushToCloud={pushAllToCloud}
          onPullFromCloud={async () => {
            if (!sbClientRef.current) {
              showToast('Connect Supabase first', 'error');
              return;
            }
            await pullFromCloudWithClient(sbClientRef.current, false);
          }}
          onUploadMedia={handleUploadImageToCloud}
          onToast={showToast}
        />
        <InvoiceModal
          order={invoiceOrder}
          settings={settings}
          onClose={() => setInvoiceOrder(null)}
        />
      </>
    );
  }

  /* =========================
   * RENDER: CUSTOMER STOREFRONT
   * ========================= */
  return (
    <div className="min-h-screen overflow-x-hidden flex flex-col bg-slate-50 text-slate-800 antialiased">
      {toastOverlay}

      {/* Top Announcement Ticker */}
      <div
        className="text-xs font-semibold py-2 tracking-wide border-b border-slate-800 marquee-wrap"
        style={{
          backgroundColor: displaySettings.announcementBgColor || '#0f172a',
          color: displaySettings.announcementTextColor || '#fcd34d',
        }}
      >
        <div className="animate-marquee">
          <div className="flex items-center gap-10 pr-10 shrink-0">
            <RichHighlightText text={displaySettings.announcement} className="whitespace-nowrap" />
            <span aria-hidden="true" className="opacity-50">•</span>
            <RichHighlightText text={displaySettings.announcement} className="whitespace-nowrap" />
            <span aria-hidden="true" className="opacity-50">•</span>
          </div>
          <div className="flex items-center gap-10 pr-10 shrink-0" aria-hidden="true">
            <RichHighlightText text={displaySettings.announcement} className="whitespace-nowrap" />
            <span className="opacity-50">•</span>
            <RichHighlightText text={displaySettings.announcement} className="whitespace-nowrap" />
            <span className="opacity-50">•</span>
          </div>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-3">
          {/* Logo & Store Name */}
          <button
            type="button"
            onClick={() => {
              setActiveCategory('ALL');
              setActiveSubcategory('ALL');
              setActiveSellerFilter('ALL');
              setPriceFilter('ALL');
              setSearchQuery('');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2 sm:gap-2.5 text-left min-w-0"
          >
            {displaySettings.logoUrl ? (
              <SafeImage
                src={displaySettings.logoUrl}
                alt={displaySettings.storeName}
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl object-cover shadow-sm shrink-0"
              />
            ) : (
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-brand flex items-center justify-center text-white shadow-sm shrink-0">
                <Store className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-base sm:text-xl font-extrabold tracking-tight text-slate-900 leading-none truncate">
                {displaySettings.storeName}
              </div>
              <p className="hidden sm:block text-[11px] font-medium text-slate-500 mt-0.5 line-clamp-1">
                {displaySettings.storeTagline}
              </p>
            </div>
          </button>

          {/* Desktop Search Bar */}
          <div className="hidden md:flex flex-1 max-w-lg mx-3 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholderDesktop}
              className="w-full pl-10 pr-4 py-2 text-sm bg-slate-100 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-brand transition"
            />
          </div>

          {/* User Actions & Language Switcher */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {cloudConnected && (
              <span className="hidden xl:inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700 whitespace-nowrap">
                {t.cloudLive}
              </span>
            )}

            <div className="hidden md:inline-flex">
              <PWAInstallButton
                storeName={displaySettings.storeName}
                variant="header"
                lang={lang}
              />
            </div>

            <button
              type="button"
              onClick={() => {
                const nextLang: AppLang = lang === 'en' ? 'hi' : 'en';
                setLang(nextLang);
                showToast(UI_DICT[nextLang].langSwitchedToast, 'info');
              }}
              aria-label="Switch language between English and Hindi"
              title={lang === 'en' ? 'Switch to हिन्दी' : 'Switch to English'}
              className="px-2 sm:px-2.5 py-1.5 rounded-xl border border-slate-200 hover:border-brand bg-slate-50 hover:bg-white text-[11px] font-bold text-slate-800 flex items-center gap-1 sm:gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <Globe className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-brand shrink-0" />
              <span className={lang === 'en' ? 'text-brand font-extrabold' : 'text-slate-400'}>
                EN
              </span>
              <span className="text-slate-300">/</span>
              <span className={lang === 'hi' ? 'text-brand font-extrabold' : 'text-slate-500'}>
                हिं
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCustomerModalOpen(true)}
              className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl border border-slate-200 hover:border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-700 flex items-center gap-1 sm:gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-600 shrink-0" />
              <span className="max-w-[64px] sm:max-w-none truncate">
                {user ? user.name.split(' ')[0] : t.login}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCustomerModalOpen(true)}
              className="hidden md:flex px-3 py-2 rounded-xl border border-slate-200 hover:border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-700 items-center gap-1.5 transition whitespace-nowrap"
            >
              <ClipboardList className="w-4 h-4 text-slate-600" />
              <span>{t.myOrders}</span>
            </button>

            {marketplaceConfig.enabled && (
              <button
                type="button"
                onClick={() => {
                  void trackLinkEvent({
                    eventType: 'seller_cta_click',
                    targetLabel: 'Header Become a Seller',
                    path: '/sell',
                    supabaseClient: sbClientRef.current,
                    supabaseUrl,
                    supabaseKey,
                  });
                  setSellerPortalOpen(true);
                }}
                className="hidden md:flex px-3 py-2 rounded-xl border border-slate-300 bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs sm:text-sm font-bold items-center gap-1.5 transition whitespace-nowrap"
              >
                <Store className="w-4 h-4 shrink-0" />
                <span>
                  {activeSeller ? activeSeller.shopName.split(' ')[0] : 'Become a Seller'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-brand text-white text-xs sm:text-sm font-bold flex items-center gap-1 sm:gap-1.5 shadow-sm transition whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="hidden sm:inline">{t.cart}</span>
              <span className="bg-slate-900 text-amber-300 text-[11px] font-extrabold px-1.5 py-0.5 rounded-md tabular-nums">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar & Full Quick Actions */}
        <div className="md:hidden px-3 pb-2.5 space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholderMobile}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-100 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-brand"
            />
          </div>

          <div className="flex items-center gap-1.5">
            {marketplaceConfig.enabled && (
              <button
                type="button"
                onClick={() => {
                  void trackLinkEvent({
                    eventType: 'seller_cta_click',
                    targetLabel: 'Mobile Bar Become a Seller',
                    path: '/sell',
                    supabaseClient: sbClientRef.current,
                    supabaseUrl,
                    supabaseKey,
                  });
                  setSellerPortalOpen(true);
                }}
                className="flex-1 min-w-0 justify-center px-2.5 py-1.5 rounded-xl border border-slate-300 bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition"
              >
                <Store className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {activeSeller ? activeSeller.shopName : 'Become a Seller'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCustomerModalOpen(true)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 shrink-0 transition"
            >
              <ClipboardList className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              <span>{t.myOrders}</span>
            </button>

            <PWAInstallButton
              storeName={displaySettings.storeName}
              variant="header"
              lang={lang}
            />
          </div>
        </div>

        {/* Main Categories Bar */}
        <div className="border-t border-slate-100 bg-white">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center gap-2 overflow-x-auto no-scrollbar py-2.5">
            <button
              type="button"
              onClick={() => {
                setActiveCategory('ALL');
                setActiveSubcategory('ALL');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition ${
                activeCategory === 'ALL'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {t.allCatalogs}
            </button>
            {categories.map((cat, idx) => {
              const active = activeCategory === cat.name;
              return (
                <button
                  key={`${cat.id}-${idx}`}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat.name);
                    setActiveSubcategory('ALL');
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition flex items-center gap-1.5 ${
                    active
                      ? 'bg-brand text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <CategoryIcon
                    icon={cat.emoji}
                    alt={cat.name}
                    imgClassName="w-4 h-4 rounded object-cover shrink-0"
                    emojiClassName="leading-none"
                  />
                  <span>{localizeCategoryName(cat.name, lang)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Subcategories Bar */}
        {activeCategory !== 'ALL' && activeCategoryObj && activeCategoryObj.subcategories.length > 0 && (
          <div className="border-t border-slate-100 bg-slate-50/90">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center gap-2 overflow-x-auto no-scrollbar py-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
                {t.subcategories}
              </span>
              <button
                type="button"
                onClick={() => setActiveSubcategory('ALL')}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 border transition ${
                  activeSubcategory === 'ALL'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {t.all}
              </button>
              {activeCategoryObj.subcategories.map((sub, idx) => (
                <button
                  key={`${sub}-${idx}`}
                  type="button"
                  onClick={() => setActiveSubcategory(sub)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 border transition ${
                    activeSubcategory === sub
                      ? 'bg-brand text-white border-transparent'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-6 sm:space-y-8">
        {/* Highlighted Promo / New Offer Strip */}
        {displaySettings.promoBannerText?.trim() && (
          <div className="px-4 py-2.5 rounded-2xl bg-slate-900 text-white border border-slate-800 shadow-sm text-center text-xs sm:text-sm font-medium">
            <RichHighlightText text={displaySettings.promoBannerText} />
          </div>
        )}

        {/* Hero Banner */}
        <section
          className={`relative overflow-hidden rounded-2xl sm:rounded-3xl text-white shadow-xl border border-slate-800 ${
            displaySettings.heroBgImg?.trim()
              ? 'flex items-center'
              : ''
          }`}
          style={{
            backgroundColor: displaySettings.heroBgColor || '#0f172a',
            ...(displaySettings.heroBgImg?.trim()
              ? { aspectRatio: String(Math.max(1.2, Math.min(4.0, heroBgRatio || 2.5))) }
              : {
                  backgroundImage: `linear-gradient(135deg, ${displaySettings.heroBgColor || '#0f172a'} 0%, #1e293b 55%, ${displaySettings.heroBgColor || '#0f172a'} 100%)`,
                }),
          }}
        >
          {displaySettings.heroBgImg?.trim() ? (
            <>
              {/* Subtle blurred backdrop fills any extra vertical space on narrow phones with zero harsh bars */}
              <img
                src={displaySettings.heroBgImg.trim()}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover object-center blur-2xl opacity-45 scale-110 pointer-events-none"
              />
              {/* Sharp foreground banner image always shows 100% uncropped on mobile & desktop */}
              <img
                src={displaySettings.heroBgImg.trim()}
                alt={displaySettings.storeName}
                onLoad={(e) => {
                  const w = e.currentTarget.naturalWidth;
                  const h = e.currentTarget.naturalHeight;
                  if (w > 0 && h > 0) setHeroBgRatio(w / h);
                }}
                className="absolute inset-0 w-full h-full object-contain object-center pointer-events-none"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/50 via-45% to-transparent pointer-events-none" />
            </>
          ) : (
            <div
              className="absolute inset-0 opacity-25 pointer-events-none"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 80% 20%, var(--brand-color), transparent 55%)',
              }}
            />
          )}
          <div
            className={`relative z-10 w-full grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-6 items-center ${
              displaySettings.heroBgImg?.trim()
                ? 'p-2.5 sm:p-6 lg:p-10'
                : 'p-4 sm:p-8 lg:p-10'
            }`}
          >
            <div
              className={`${
                displaySettings.heroImg
                  ? 'lg:col-span-7 space-y-2 sm:space-y-4'
                  : displaySettings.heroBgImg?.trim()
                  ? 'w-[54%] sm:w-[52%] lg:w-[50%] lg:max-w-xl lg:col-span-12 space-y-1.5 sm:space-y-3 lg:space-y-4'
                  : 'lg:col-span-12 space-y-3 sm:space-y-4'
              }`}
            >
              <span
                className={`inline-flex items-center gap-1 sm:gap-1.5 rounded-md sm:rounded-lg bg-amber-400/15 border border-amber-400/30 text-amber-300 font-bold leading-none max-w-full ${
                  displaySettings.heroBgImg?.trim()
                    ? 'px-1.5 py-0.5 sm:px-3 sm:py-1 text-[8px] sm:text-xs'
                    : 'px-3 py-1 text-xs'
                }`}
              >
                <Sparkles
                  className={
                    displaySettings.heroBgImg?.trim()
                      ? 'w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 shrink-0'
                      : 'w-3.5 h-3.5 shrink-0'
                  }
                />
                <span className="truncate">{displaySettings.heroBadge}</span>
              </span>
              <h1
                className={`font-extrabold tracking-tight ${
                  displaySettings.heroBgImg?.trim()
                    ? 'text-[14px] sm:text-3xl lg:text-5xl leading-[1.18] sm:leading-tight'
                    : 'text-2xl sm:text-4xl lg:text-5xl leading-tight'
                }`}
              >
                {displaySettings.heroTitle}
              </h1>
              <p
                className={`text-slate-300 max-w-xl ${
                  displaySettings.heroBgImg?.trim()
                    ? 'hidden sm:block text-sm lg:text-base leading-relaxed'
                    : 'text-sm sm:text-base leading-relaxed'
                }`}
              >
                {displaySettings.heroSubtitle}
              </p>

              <div
                className={`flex flex-wrap items-center ${
                  displaySettings.heroBgImg?.trim()
                    ? 'gap-1 sm:gap-3 pt-0.5 sm:pt-1 max-w-full'
                    : 'gap-2 sm:gap-3 pt-1'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setPriceFilter('T3');
                    document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`rounded-md sm:rounded-xl bg-brand text-white font-bold shadow-lg transition flex items-center whitespace-nowrap ${
                    displaySettings.heroBgImg?.trim()
                      ? 'px-2 py-1 sm:px-5 sm:py-3 text-[9px] sm:text-sm leading-none gap-1 sm:gap-2'
                      : 'px-3.5 py-2 sm:px-5 sm:py-3 text-xs sm:text-sm gap-1.5 sm:gap-2'
                  }`}
                >
                  <Flame
                    className={
                      displaySettings.heroBgImg?.trim()
                        ? 'w-2.5 h-2.5 sm:w-4 sm:h-4 shrink-0'
                        : 'w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0'
                    }
                  />
                  <span>{displaySettings.heroCta}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPolicyModalOpen(true)}
                  className={`rounded-md sm:rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold transition whitespace-nowrap ${
                    displaySettings.heroBgImg?.trim()
                      ? 'px-2 py-1 sm:px-5 sm:py-3 text-[9px] sm:text-sm leading-none'
                      : 'px-3.5 py-2 sm:px-5 sm:py-3 text-xs sm:text-sm'
                  }`}
                >
                  {t.returnShippingPolicyBtn}
                </button>
              </div>

              <div
                className={`flex flex-wrap items-center border-t border-white/10 ${
                  displaySettings.heroBgImg?.trim()
                    ? 'gap-x-1.5 gap-y-0.5 sm:gap-6 pt-1 sm:pt-4 text-[7.5px] sm:text-xs'
                    : 'gap-6 pt-4 text-xs'
                }`}
              >
                {displaySettings.trust2?.trim() && (
                  <div className="flex items-center gap-1 sm:gap-2 text-slate-300">
                    <Truck
                      className={`text-emerald-400 shrink-0 ${
                        displaySettings.heroBgImg?.trim() ? 'w-2.5 h-2.5 sm:w-4 sm:h-4' : 'w-4 h-4'
                      }`}
                    />
                    <span>{displaySettings.trust2}</span>
                  </div>
                )}
                {displaySettings.trust3?.trim() && (
                  <div className="flex items-center gap-1 sm:gap-2 text-slate-300">
                    <ShieldCheck
                      className={`text-sky-400 shrink-0 ${
                        displaySettings.heroBgImg?.trim() ? 'w-2.5 h-2.5 sm:w-4 sm:h-4' : 'w-4 h-4'
                      }`}
                    />
                    <span>{displaySettings.trust3}</span>
                  </div>
                )}
                {displaySettings.trust4?.trim() && (
                  <div className="flex items-center gap-1 sm:gap-2 text-slate-300">
                    <Tag
                      className={`text-amber-400 shrink-0 ${
                        displaySettings.heroBgImg?.trim() ? 'w-2.5 h-2.5 sm:w-4 sm:h-4' : 'w-4 h-4'
                      }`}
                    />
                    <span>{displaySettings.trust4}</span>
                  </div>
                )}
                {displaySettings.trust5?.trim() && (
                  <div className="flex items-center gap-1 sm:gap-2 text-slate-300">
                    <RotateCcw
                      className={`text-rose-400 shrink-0 ${
                        displaySettings.heroBgImg?.trim() ? 'w-2.5 h-2.5 sm:w-4 sm:h-4' : 'w-4 h-4'
                      }`}
                    />
                    <span>{displaySettings.trust5}</span>
                  </div>
                )}
              </div>
            </div>

            {displaySettings.heroImg && (
              <div className="lg:col-span-5">
                <div className="rounded-2xl overflow-hidden border border-white/15 bg-slate-950/40 shadow-xl flex items-center justify-center">
                  <SafeImage
                    src={displaySettings.heroImg}
                    alt={displaySettings.storeName}
                    className="w-full h-auto max-h-[380px] object-contain"
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Prominent Refer & Earn ₹100 Shopping Wallet Banner */}
        {displaySettings.referralEnabled !== false && (
          <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-r from-emerald-950 via-slate-900 to-amber-950 text-white border border-emerald-700/60 shadow-lg p-4 sm:p-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-md">
                  <Gift className="w-6 h-6" />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider">
                      REFER &amp; EARN ₹{Number(displaySettings.referralRewardAmount ?? 100)}
                    </span>
                    {activeWalletBalance > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-extrabold inline-flex items-center gap-1 tabular-nums">
                        <Wallet className="w-3 h-3" />
                        <span>Wallet: ₹{activeWalletBalance}</span>
                      </span>
                    )}
                  </div>
                  <h2 className="text-base sm:text-xl font-extrabold text-white leading-snug">
                    {t.referBannerTitle(Number(displaySettings.referralRewardAmount ?? 100))}
                  </h2>
                  <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed max-w-2xl">
                    {t.referBannerSub(Number(displaySettings.referralRewardAmount ?? 100))}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setReferModalOpen(true)}
                  className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm shadow-md transition flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Share2 className="w-4 h-4" />
                  <span>
                    {t.referNowBtn} &bull; ₹{Number(displaySettings.referralRewardAmount ?? 100)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setReferModalOpen(true)}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs sm:text-sm transition whitespace-nowrap"
                >
                  {t.howItWorksBtn}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Shop by Catalog Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                {t.shopByCatalog}
              </h2>
              <p className="text-xs text-slate-500">{t.tapCategoryHint}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('ALL');
                setActiveSubcategory('ALL');
                setPriceFilter('ALL');
              }}
              className="text-xs font-bold text-brand hover:underline"
            >
              {t.resetView}
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {categories.map((cat, idx) => {
              const count = storefrontVisibleProducts.filter(
                (p) => p.main_category === cat.name
              ).length;
              const active = activeCategory === cat.name;
              const displayName = localizeCategoryName(cat.name, lang);
              return (
                <button
                  key={`${cat.id}-${idx}`}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat.name);
                    setActiveSubcategory('ALL');
                    document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`p-3.5 rounded-2xl border text-left transition flex flex-col justify-between gap-2 ${
                    active
                      ? 'border-brand bg-brand-soft shadow-sm'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <CategoryIcon
                      icon={cat.emoji}
                      alt={displayName}
                      imgClassName="w-8 h-8 rounded-lg object-cover shrink-0"
                      emojiClassName="text-2xl leading-none"
                    />
                    <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                      {count}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                      {displayName}
                    </h3>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {cat.subcategories.slice(0, 2).join(', ') || t.wholesaleDeals}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Budget Price Zones Bar */}
        <section className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-brand" />
              <span className="text-sm font-bold text-slate-900">{t.budgetPriceZones}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 tabular-nums">
              {[
                { key: 'ALL' as const, label: t.allDeals },
                { key: 'T1' as const, label: `₹${displaySettings.priceZoneUnder1} ${t.lootSuffix}` },
                {
                  key: 'T2' as const,
                  label:
                    lang === 'hi'
                      ? `₹${displaySettings.priceZoneUnder2} के अंदर`
                      : `${t.underPrefix} ₹${displaySettings.priceZoneUnder2}`,
                },
                {
                  key: 'T3' as const,
                  label:
                    lang === 'hi'
                      ? `₹${displaySettings.priceZoneUnder3} के अंदर`
                      : `${t.underPrefix} ₹${displaySettings.priceZoneUnder3}`,
                },
                {
                  key: 'T4' as const,
                  label:
                    lang === 'hi'
                      ? `₹${displaySettings.priceZoneUnder4} के अंदर`
                      : `${t.underPrefix} ₹${displaySettings.priceZoneUnder4}`,
                },
                {
                  key: 'WHOLESALE' as const,
                  label: `₹${displaySettings.priceZoneWholesaleMin}+ ${t.wholesaleSuffix}`,
                },
              ].map((btn) => (
                <button
                  key={btn.key}
                  type="button"
                  onClick={() => setPriceFilter(btn.key)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                    priceFilter === btn.key
                      ? 'bg-brand text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Seller Shop Filter Banner (when viewing a specific seller shop link) */}
        {marketplaceConfig.enabled && activeSellerFilter !== 'ALL' && (
          <div className="bg-slate-900 text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm border border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  Verified Seller Storefront
                </p>
                <h2 className="text-sm sm:text-base font-extrabold text-white">
                  {activeSellerFilterObj?.shopName || 'Partner Seller Shop'}
                  {activeSellerFilterObj?.pickupCity
                    ? ` · ${activeSellerFilterObj.pickupCity}`
                    : ''}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveSellerFilter('ALL');
                if (window.location.search.includes('seller=')) {
                  window.history.replaceState(null, '', window.location.pathname);
                }
              }}
              className="px-3.5 py-2 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold transition"
            >
              View All Store Products
            </button>
          </div>
        )}

        {/* Become a Seller Recruitment Banner (Multi-Category Focus) */}
        {marketplaceConfig.enabled && activeSellerFilter === 'ALL' && (
          <section className="rounded-2xl bg-slate-900 border border-slate-800 text-white p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-2 text-amber-300 text-[11px] font-extrabold uppercase tracking-wider">
                <Store className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'hi'
                    ? `${displaySettings.storeName} पर अपनी दुकान खोलें — बिल्कुल फ्री`
                    : `Sell Across Every Category on ${displaySettings.storeName}`}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                {lang === 'hi'
                  ? 'सिर्फ टी-शर्ट ही नहीं — साड़ी, कुर्ती, जूते, वॉच, बैग, किचन, ब्यूटी और इलेक्ट्रॉनिक्स बेचें!'
                  : 'List Sarees, Kurtis, Footwear, Watches, Bags, Home, Beauty & Electronics'}
              </h2>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300 pt-0.5">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  {lang === 'hi' ? 'फ्री सेलर रजिस्ट्रेशन' : 'Free Shop Setup'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  {lang === 'hi' ? 'ऑल-इंडिया ऑर्डर और COD' : 'Pan-India COD & Orders'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  {lang === 'hi' ? 'सीधा UPI / बैंक पेआउट' : 'Direct UPI / Bank Payouts'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  void trackLinkEvent({
                    eventType: 'seller_cta_click',
                    targetLabel: 'Homepage Seller Banner',
                    path: '/sell',
                    supabaseClient: sbClientRef.current,
                    supabaseUrl,
                    supabaseKey,
                  });
                  setSellerPortalOpen(true);
                }}
                className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition shadow-sm"
              >
                <Store className="w-4 h-4 shrink-0" />
                <span>
                  {activeSeller
                    ? lang === 'hi'
                      ? 'सेलर डैशबोर्ड खोलें'
                      : 'Open Seller Dashboard'
                    : lang === 'hi'
                    ? 'फ्री में सेलर बनें'
                    : 'Start Selling Free'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const url = buildTrackedSellerUrl('whatsapp');
                  void shareWithFriend({
                    title: `Become a Seller on ${displaySettings.storeName}`,
                    text: `Apni dukaan ya wholesale products ${displaySettings.storeName} par list karein — Free Registration, Pan-India Orders & Direct Payouts!`,
                    url,
                  }).then((res) => {
                    if (res === 'copied') {
                      showToast(
                        lang === 'hi'
                          ? 'सेलर इनवाइट लिंक कॉपी हो गया!'
                          : 'Seller invite link copied!',
                        'success'
                      );
                    }
                  });
                }}
                className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 transition"
                title="Share Become a Seller Link"
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'hi' ? 'लिंक शेयर करें' : 'Invite Sellers'}</span>
              </button>
            </div>
          </section>
        )}

        {/* Product Grid Section */}
        <section id="catalog-section" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">{sectionTitle}</h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {t.showingProducts(filteredProducts.length)}
              </p>
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="text-xs font-semibold border border-slate-200 rounded-xl px-3 py-2 bg-white text-slate-700 outline-none focus:border-brand"
            >
              <option value="featured">{t.sortFeatured}</option>
              <option value="low-high">{t.sortLowHigh}</option>
              <option value="high-low">{t.sortHighLow}</option>
            </select>
          </div>

          {cloudBooting && filteredProducts.length === 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-slate-100" />
                  <div className="p-3.5 space-y-2.5">
                    <div className="h-2.5 w-16 rounded bg-slate-100" />
                    <div className="h-3.5 w-4/5 rounded bg-slate-200" />
                    <div className="h-4 w-20 rounded bg-slate-200" />
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="h-8 rounded-xl bg-slate-100" />
                      <div className="h-8 rounded-xl bg-slate-100" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-16 text-center bg-white rounded-3xl border border-slate-200">
              <Package className="w-10 h-10 mx-auto text-slate-300 mb-3" />
              <h3 className="text-base font-bold text-slate-700">
                {storefrontVisibleProducts.length === 0 ? t.catalogUpdatingTitle : t.noProductsTitle}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {storefrontVisibleProducts.length === 0 ? t.catalogUpdatingHint : t.noProductsHint}
              </p>
              {storefrontVisibleProducts.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('ALL');
                    setActiveSubcategory('ALL');
                    setActiveSellerFilter('ALL');
                    setPriceFilter('ALL');
                    setSearchQuery('');
                  }}
                  className="mt-4 px-4 py-2 rounded-xl bg-brand text-white text-xs font-bold"
                >
                  {t.showAllProducts}
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
              {filteredProducts.map((p, idx) => {
                const disc =
                  p.mrp > p.price
                    ? Math.max(0, Math.round(((p.mrp - p.price) / p.mrp) * 100))
                    : 0;
                const soldOut = Number(p.stock) <= 0;
                const variants = p.color_variants || [];
                const activeColorId = cardActiveColorIdMap[p.id] || variants[0]?.id || '';
                const activeVariant =
                  variants.find((v) => v.id === activeColorId) || variants[0] || null;
                const firstRealVariantImg =
                  variants.find((v) => v.images && v.images.length > 0)?.images?.[0] || '';
                const cardDisplayImage =
                  activeVariant?.images?.[0] || p.images?.[0] || firstRealVariantImg;
                const cardTintHex =
                  activeVariant?.autoTint &&
                  (!activeVariant.images || activeVariant.images.length === 0)
                    ? activeVariant.hex
                    : null;
                const openProductWithColor = () => {
                  setSelectedProductInitialColorId(activeVariant?.id || '');
                  setSelectedProduct(p);
                };
                return (
                  <article
                    key={`${p.id}-${idx}`}
                    className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden hover:shadow-lg transition-all duration-200 flex flex-col justify-between"
                  >
                    <div
                      onClick={openProductWithColor}
                      className="relative aspect-square bg-white border-b border-slate-100 overflow-hidden cursor-pointer"
                    >
                      <TintedProductImage
                        key={`${cardDisplayImage || 'card-img'}-${cardTintHex || 'orig'}`}
                        src={cardDisplayImage}
                        tintHex={cardTintHex}
                        alt={p.title}
                        fallbackLabel={p.title}
                        className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-300"
                      />
                      {disc > 0 && (
                        <span className="absolute top-2.5 left-2.5 bg-emerald-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md tabular-nums">
                          {disc}% {t.offLabel}
                        </span>
                      )}
                      <button
                        type="button"
                        aria-label={`Share ${p.title}`}
                        onClick={async (e) => {
                          e.stopPropagation();
                          const url = buildProductShareUrl(p.id);
                          const res = await shareWithFriend({
                            title: `${p.title} — ${displaySettings.storeName}`,
                            text:
                              lang === 'hi'
                                ? `${displaySettings.storeName} पर "${p.title}" सिर्फ ₹${p.price}${p.mrp > p.price ? ` (MRP ₹${p.mrp})` : ''} में देखें!`
                                : `Check out "${p.title}" at ₹${p.price}${p.mrp > p.price ? ` (MRP ₹${p.mrp})` : ''} on ${displaySettings.storeName}!`,
                            url,
                          });
                          if (res === 'copied') {
                            showToast(
                              lang === 'hi'
                                ? 'प्रोडक्ट लिंक कॉपी हो गया! अपने दोस्त के साथ शेयर करें।'
                                : 'Product link copied! Share it with your friend.',
                              'success'
                            );
                          } else if (res === 'shared') {
                            showToast(
                              lang === 'hi' ? 'प्रोडक्ट शेयर किया गया!' : 'Shared with friend!',
                              'success'
                            );
                          } else if (res === 'failed') {
                            showToast(
                              lang === 'hi'
                                ? 'शेयर करने के लिए एड्रेस बार से लिंक कॉपी करें।'
                                : 'Copy link from address bar to share.',
                              'error'
                            );
                          }
                        }}
                        className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-white/95 hover:bg-white text-slate-800 hover:text-brand shadow-sm border border-slate-200 inline-flex items-center gap-1 text-[10px] font-bold transition z-10"
                      >
                        <Share2 className="w-3 h-3" />
                        <span>{t.share}</span>
                      </button>
                      {soldOut && (
                        <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center">
                          <span className="bg-rose-600 text-white text-xs font-bold px-3 py-1 rounded-lg">
                            {t.outOfStock}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                      <div onClick={openProductWithColor} className="cursor-pointer">
                        <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-slate-400 uppercase">
                          <span className="truncate">
                            {localizeCategoryName(p.main_category, lang)}
                          </span>
                          {p.sub_category && (
                            <span className="text-brand truncate">{p.sub_category}</span>
                          )}
                        </div>
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900 mt-1 line-clamp-2 leading-snug">
                          {p.title}
                        </h3>
                        {marketplaceConfig.enabled && p.sellerId && p.sellerShopName && (
                          <p className="text-[11px] font-semibold text-slate-500 truncate mt-0.5 flex items-center gap-1">
                            <Store className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>Sold by {p.sellerShopName}</span>
                          </p>
                        )}
                        {variants.length > 0 && (
                          <div
                            className="flex items-center gap-1.5 mt-1.5 flex-wrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {variants.slice(0, 6).map((cv) => {
                              const isSelected = activeVariant?.id === cv.id;
                              return (
                                <button
                                  key={cv.id}
                                  type="button"
                                  title={cv.name}
                                  aria-label={`${p.title} - ${cv.name}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCardActiveColorIdMap((prev) => ({
                                      ...prev,
                                      [p.id]: cv.id,
                                    }));
                                  }}
                                  className={`w-4 h-4 rounded-full border transition shrink-0 ${
                                    isSelected
                                      ? 'ring-2 ring-offset-1 ring-slate-900 border-white scale-105'
                                      : 'border-slate-300 hover:scale-110'
                                  }`}
                                  style={{ backgroundColor: cv.hex }}
                                />
                              );
                            })}
                            {variants.length > 6 && (
                              <span className="text-[10px] font-bold text-slate-400 tabular-nums">
                                +{variants.length - 6}
                              </span>
                            )}
                            {activeVariant?.name && (
                              <span className="text-[10px] font-semibold text-slate-500 truncate ml-0.5">
                                {activeVariant.name}
                              </span>
                            )}
                          </div>
                        )}
                        {p.reviews && p.reviews.length > 0 && (() => {
                          const rCount = p.reviews.length;
                          const rAvg = (
                            p.reviews.reduce((s, r) => s + (Number(r.rating) || 5), 0) / rCount
                          ).toFixed(1);
                          const pCount = p.reviews.reduce(
                            (s, r) => s + ((r.photos || []).filter(Boolean).length > 0 ? 1 : 0),
                            0
                          );
                          return (
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-600 mt-1 tabular-nums">
                              <span className="inline-flex items-center gap-0.5 font-bold text-amber-600">
                                <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                                <span>{rAvg}</span>
                              </span>
                              <span className="text-slate-400">({rCount})</span>
                              {pCount > 0 && (
                                <>
                                  <span aria-hidden="true" className="text-slate-300">·</span>
                                  <span className="inline-flex items-center gap-0.5 text-slate-500 font-semibold">
                                    <Camera className="w-3 h-3 text-brand" />
                                    <span>{pCount}</span>
                                  </span>
                                </>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      <div className="space-y-2.5">
                        {p.saleEndsAt && (
                          <OfferCountdown endsAt={p.saleEndsAt} variant="compact" lang={lang} />
                        )}
                        <div className="flex items-baseline gap-2 tabular-nums">
                          <span className="text-base sm:text-lg font-extrabold text-brand">
                            ₹{p.price}
                          </span>
                          {p.mrp > p.price && (
                            <span className="text-xs text-slate-400 line-through">₹{p.mrp}</span>
                          )}
                          <span
                            className={`ml-auto text-[10px] font-bold ${
                              soldOut
                                ? 'text-rose-600'
                                : Number(p.stock) <= 5
                                ? 'text-amber-600'
                                : 'text-slate-400'
                            }`}
                          >
                            {soldOut
                              ? t.outOfStock
                              : Number(p.stock) <= 5
                              ? `${lang === 'hi' ? 'सिर्फ' : 'Only'} ${p.stock} ${t.leftSuffix}`
                              : `${p.stock} ${t.leftSuffix}`}
                          </span>
                        </div>

                        {soldOut ? (
                          <button
                            type="button"
                            onClick={() => handleTriggerNotifyMe(p)}
                            className={`w-full py-2 px-2.5 rounded-xl text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                              hasCustomerRequestedNotify(p.id)
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-slate-900 hover:bg-slate-800 text-white'
                            }`}
                          >
                            {hasCustomerRequestedNotify(p.id) ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>{t.notifyMeSavedBtn}</span>
                              </>
                            ) : (
                              <>
                                <BellRing className="w-3.5 h-3.5 text-amber-400" />
                                <span>{t.notifyMeBtn}</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleAddToCart(p.id, 1, false, {
                                  size: p.sizes?.[0] || '',
                                  color: activeVariant?.name || '',
                                  colorHex: activeVariant?.hex || '',
                                  image: cardDisplayImage || '',
                                })
                              }
                              className="flex-1 py-2 px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] sm:text-xs font-bold transition whitespace-nowrap"
                            >
                              {t.addBtn}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleAddToCart(p.id, 1, true, {
                                  size: p.sizes?.[0] || '',
                                  color: activeVariant?.name || '',
                                  colorHex: activeVariant?.hex || '',
                                  image: cardDisplayImage || '',
                                })
                              }
                              className="flex-1 py-2 px-2.5 rounded-xl bg-brand text-white text-[11px] sm:text-xs font-bold transition whitespace-nowrap"
                            >
                              {t.buyNow}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Storefront Footer */}
      <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-4 gap-8 text-xs">
          <div className="space-y-3">
            <h3 className="text-base font-extrabold text-white">{displaySettings.storeName}</h3>
            <p className="leading-relaxed text-slate-400">{displaySettings.footerAbout}</p>
            <p className="text-slate-400">
              <span>
                {t.warehouse} {displaySettings.address}
              </span>
            </p>
          </div>
          <div className="space-y-2.5">
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px]">
              {t.popularCategories}
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {(displaySettings.footerCategories.trim()
                ? displaySettings.footerCategories
                    .split(/[,·|\n]+/)
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((rawLabel, idx) => {
                      const matched = categories.find(
                        (c) =>
                          rawLabel.toLowerCase() === c.name.toLowerCase() ||
                          rawLabel.toLowerCase().includes(c.name.toLowerCase())
                      );
                      return {
                        key: matched ? matched.id : `custom-${idx}`,
                        label: matched ? localizeCategoryName(matched.name, lang) : rawLabel,
                        icon: matched?.emoji,
                        matchedCategory: matched?.name || null,
                      };
                    })
                : categories.map((c) => ({
                    key: c.id,
                    label: localizeCategoryName(c.name, lang),
                    icon: c.emoji,
                    matchedCategory: c.name,
                  }))
              ).map((item) => {
                const isSelected =
                  item.matchedCategory !== null && activeCategory === item.matchedCategory;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      if (item.matchedCategory) {
                        setActiveCategory(item.matchedCategory);
                        setSearchQuery('');
                      } else {
                        setActiveCategory('ALL');
                        setSearchQuery(item.label);
                      }
                      setActiveSubcategory('ALL');
                      setPriceFilter('ALL');
                      document
                        .getElementById('catalog-section')
                        ?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                      isSelected
                        ? 'bg-brand text-white border-transparent'
                        : 'bg-slate-800/80 hover:bg-brand text-slate-200 hover:text-white border-slate-700 hover:border-transparent'
                    }`}
                  >
                    {item.icon && (
                      <CategoryIcon
                        icon={item.icon}
                        alt={item.label}
                        imgClassName="w-3.5 h-3.5 rounded object-cover shrink-0"
                        emojiClassName="text-xs leading-none"
                      />
                    )}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-2.5">
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px]">
              {t.customerCareOrders}
            </h4>
            {(() => {
              const { telHref, waHref } = buildSupportLinks(
                displaySettings.phone,
                displaySettings.whatsappNumber,
                lang === 'hi'
                  ? `नमस्ते ${displaySettings.storeName}, मुझे मदद चाहिए।`
                  : `Hi ${displaySettings.storeName}, I need help.`
              );
              return (
                <>
                  <p className="text-slate-300 font-semibold tabular-nums">
                    {t.phone} {displaySettings.phone}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{t.whatsappChatBtn}</span>
                    </a>
                    <a
                      href={telHref}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-[11px] font-bold transition"
                    >
                      <Phone className="w-3.5 h-3.5 text-amber-300" />
                      <span>{t.callNowBtn}</span>
                    </a>
                    {displaySettings.whatsappGroupUrl?.trim() && (
                      <a
                        href={displaySettings.whatsappGroupUrl.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-300 text-[11px] font-bold transition"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>{t.joinWhatsappGroupBtn}</span>
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSupportModalOpen(true)}
                    className="inline-flex items-center gap-1.5 text-emerald-300 hover:underline font-semibold pt-0.5"
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    <span>{t.chooseHelpTopicBtn}</span>
                  </button>
                </>
              );
            })()}
            <p className="text-slate-400">
              {t.email} {displaySettings.email}
            </p>
            <button
              type="button"
              onClick={() => setCustomerModalOpen(true)}
              className="text-amber-300 hover:underline font-semibold block pt-0.5"
            >
              {t.trackOrdersInvoice}
            </button>
            {marketplaceConfig.enabled && (
              <button
                type="button"
                onClick={() => {
                  void trackLinkEvent({
                    eventType: 'seller_cta_click',
                    targetLabel: 'Footer Become a Seller',
                    path: '/sell',
                    supabaseClient: sbClientRef.current,
                    supabaseUrl,
                    supabaseKey,
                  });
                  setSellerPortalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 text-amber-300 hover:underline font-bold pt-0.5"
              >
                <Store className="w-3.5 h-3.5" />
                <span>Become a Seller on {displaySettings.storeName}</span>
              </button>
            )}
            <div className="pt-1">
              <PWAInstallButton
                storeName={displaySettings.storeName}
                variant="footer"
                lang={lang}
              />
            </div>
          </div>
          <div className="space-y-2.5">
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px]">
              {t.policiesSupport}
            </h4>
            <p className="text-slate-400 leading-relaxed">{displaySettings.returnPolicy}</p>
            <div className="flex flex-col items-start gap-1.5 pt-0.5">
              <a
                href="#refund-policy"
                onClick={(e) => {
                  e.preventDefault();
                  setPolicyTab('refund');
                  setPolicyModalOpen(true);
                }}
                className="text-slate-300 hover:text-amber-300 hover:underline font-medium"
              >
                {t.refundCancellationLink}
              </a>
              <a
                href="#shipping-policy"
                onClick={(e) => {
                  e.preventDefault();
                  setPolicyTab('shipping');
                  setPolicyModalOpen(true);
                }}
                className="text-slate-300 hover:text-amber-300 hover:underline font-medium"
              >
                {t.shippingPolicyLink}
              </a>
              <a
                href="#privacy-policy"
                onClick={(e) => {
                  e.preventDefault();
                  setPolicyTab('privacy');
                  setPolicyModalOpen(true);
                }}
                className="text-slate-300 hover:text-amber-300 hover:underline font-medium"
              >
                {t.privacyPolicyLink}
              </a>
              <a
                href="#terms"
                onClick={(e) => {
                  e.preventDefault();
                  setPolicyTab('terms');
                  setPolicyModalOpen(true);
                }}
                className="text-slate-300 hover:text-amber-300 hover:underline font-medium"
              >
                {t.termsConditionsLink}
              </a>
              <a
                href="#contact"
                onClick={(e) => {
                  e.preventDefault();
                  setPolicyTab('contact');
                  setPolicyModalOpen(true);
                }}
                className="text-slate-300 hover:text-amber-300 hover:underline font-medium"
              >
                {t.contactUsLink}
              </a>
              <button
                type="button"
                onClick={() => {
                  setPolicyTab('all');
                  setPolicyModalOpen(true);
                }}
                className="text-amber-300 hover:underline font-semibold pt-1"
              >
                {t.viewFullPolicy}
              </button>
            </div>
          </div>
        </div>

        {/* Secret 4-Click Admin Trigger on Copyright Line */}
        <div className="border-t border-slate-800 bg-slate-950 py-4 px-4 text-center">
          <p
            onClick={handleSecretCopyrightTap}
            title={displaySettings.copyright}
            className="text-xs text-slate-500 select-none cursor-default inline-block"
          >
            {displaySettings.copyright}
          </p>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <ProductDetailModal
        product={selectedProduct}
        allProducts={storefrontVisibleProducts}
        initialColorId={selectedProductInitialColorId}
        settings={displaySettings}
        lang={lang}
        isNotified={selectedProduct ? hasCustomerRequestedNotify(selectedProduct.id) : false}
        notifyCount={
          selectedProduct ? (stockNotifyRequests[selectedProduct.id]?.length || 0) : 0
        }
        onRequestNotify={handleTriggerNotifyMe}
        onSelectProduct={(p) => {
          setSelectedProductInitialColorId(p.color_variants?.[0]?.id || '');
          setSelectedProduct(p);
        }}
        onFilterBySeller={
          marketplaceConfig.enabled
            ? (sid) => {
                setSelectedProduct(null);
                setActiveSellerFilter(sid);
                setActiveCategory('ALL');
                setActiveSubcategory('ALL');
                window.setTimeout(() => {
                  document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
                }, 80);
              }
            : undefined
        }
        onClose={() => {
          setSelectedProduct(null);
          setSelectedProductInitialColorId('');
        }}
        onAddToCart={handleAddToCart}
        onSubmitReview={handleRateProduct}
        onToast={showToast}
      />

      <CartDrawer
        open={cartOpen}
        cart={cart}
        products={products}
        user={user}
        address={structuredAddress}
        savedAddresses={activeUserSavedAddresses}
        coupons={coupons}
        appliedCoupon={appliedCoupon}
        orders={orders}
        walletBalance={activeWalletBalance}
        pendingReferralCode={pendingReferralCode}
        deviceLockedForReferral={
          deviceGuard.refLocked ||
          referralRecords.some(
            (r) =>
              r.status !== 'Cancelled' &&
              ((r.deviceId && r.deviceId === deviceGuard.deviceId) ||
                deviceGuard.knownPhones.includes(normalizePhone10(r.referredPhone)))
          )
        }
        deviceKnownPhones={deviceGuard.knownPhones}
        settings={displaySettings}
        lang={lang}
        onClose={() => setCartOpen(false)}
        onChangeQty={handleChangeCartQty}
        onOpenLogin={() => {
          setReopenCartAfterLogin(true);
          setCartOpen(false);
          setCustomerModalOpen(true);
        }}
        onUpdateAddress={setStructuredAddress}
        onSelectSavedAddress={handleSelectSavedAddress}
        onSaveAddress={(addr) => {
          if (user?.phone) {
            saveAddressForPhone(user.phone, addr);
          }
        }}
        onDeleteAddress={handleDeleteSavedAddress}
        onApplyCoupon={setAppliedCoupon}
        onValidateLiveStock={handleValidateLiveStock}
        onPlaceOrder={handlePlaceOrder}
        onToast={showToast}
      />

      <CustomerModal
        open={customerModalOpen}
        storeName={displaySettings.storeName}
        lang={lang}
        user={user}
        orders={orders}
        products={products}
        tickets={tickets}
        returnRequests={returnRequests}
        lifecycleConfig={displayLifecycle}
        savedAddresses={activeUserSavedAddresses}
        walletBalance={activeWalletBalance}
        referralEnabled={displaySettings.referralEnabled !== false}
        referralRewardAmount={Number(displaySettings.referralRewardAmount ?? 100)}
        onOpenReferEarn={() => setReferModalOpen(true)}
        onSaveAddress={(addr) => {
          if (user?.phone) {
            saveAddressForPhone(user.phone, addr);
          }
        }}
        onDeleteAddress={handleDeleteSavedAddress}
        onSelectSavedAddress={handleSelectSavedAddress}
        onClose={() => {
          setCustomerModalOpen(false);
          setReopenCartAfterLogin(false);
        }}
        onLogin={(u) => {
          setUser(u);
          recordCustomerVisit(u);
          const existingSaved = getSavedAddressesForPhone(u.phone);
          if (existingSaved.length > 0) {
            const def = existingSaved.find((a) => a.isDefault) || existingSaved[0];
            setStructuredAddress({
              contactName: def.contactName,
              contactPhone: def.contactPhone,
              house: def.house,
              street: def.street,
              landmark: def.landmark,
              city: def.city,
              state: def.state,
              pincode: def.pincode,
            });
          } else {
            setStructuredAddress({
              ...EMPTY_STRUCTURED_ADDRESS,
              contactName: u.name,
              contactPhone: u.phone,
            });
          }
          showToast(lang === 'hi' ? `स्वागत है, ${u.name}!` : `Welcome, ${u.name}!`, 'success');
          if (reopenCartAfterLogin) {
            setReopenCartAfterLogin(false);
            setCustomerModalOpen(false);
            setCartOpen(true);
          }
        }}
        onLogout={() => {
          setUser(null);
          setStructuredAddress(EMPTY_STRUCTURED_ADDRESS);
          showToast(
            lang === 'hi' ? 'सफलतापूर्वक लॉगआउट हो गया' : 'Logged out successfully',
            'info'
          );
        }}
        onOpenInvoice={(ord) => setInvoiceOrder(ord)}
        onCustomerCancelOrder={handleCustomerCancelOrder}
        onRaiseTicket={handleRaiseTicket}
        onCustomerReplyTicket={handleCustomerReplyTicket}
        onSubmitReturnProof={handleSubmitReturnProof}
        onRateProduct={handleRateProduct}
        onOpenProduct={(prod) => {
          setCustomerModalOpen(false);
          setSelectedProduct(prod);
        }}
        onToast={showToast}
      />

      <ReferEarnModal
        open={referModalOpen}
        storeName={displaySettings.storeName}
        lang={lang}
        user={user}
        walletBalance={activeWalletBalance}
        rewardAmount={Number(displaySettings.referralRewardAmount ?? 100)}
        referralRecords={referralRecords}
        onClose={() => setReferModalOpen(false)}
        onLogin={(u) => {
          setUser(u);
          setDeviceGuard(recordPhoneOnDevice(u.phone));
          recordCustomerVisit(u);
          const existingSaved = getSavedAddressesForPhone(u.phone);
          if (existingSaved.length > 0) {
            const def = existingSaved.find((a) => a.isDefault) || existingSaved[0];
            setStructuredAddress({
              contactName: def.contactName,
              contactPhone: def.contactPhone,
              house: def.house,
              street: def.street,
              landmark: def.landmark,
              city: def.city,
              state: def.state,
              pincode: def.pincode,
            });
          } else {
            setStructuredAddress({
              ...EMPTY_STRUCTURED_ADDRESS,
              contactName: u.name,
              contactPhone: u.phone,
            });
          }
          showToast(
            lang === 'hi'
              ? `वॉलेट और रेफरल लिंक तैयार है, ${u.name}!`
              : `Referral link & wallet ready, ${u.name}!`,
            'success'
          );
        }}
        onShopNow={() => {
          document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
        }}
        onToast={showToast}
      />

      <PolicyModal
        open={policyModalOpen}
        initialTab={policyTab}
        settings={displaySettings}
        lang={lang}
        onClose={() => {
          setPolicyModalOpen(false);
          if (window.location.hash) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        }}
      />

      <SupportChooserModal
        open={supportModalOpen}
        storeName={displaySettings.storeName}
        phone={displaySettings.phone}
        whatsappNumber={displaySettings.whatsappNumber}
        customerName={user?.name}
        lang={lang}
        onClose={() => setSupportModalOpen(false)}
      />

      <InvoiceModal
        order={invoiceOrder}
        settings={displaySettings}
        lang={lang}
        onClose={() => setInvoiceOrder(null)}
      />

      <AdminPassModal
        open={adminPassModalOpen}
        expectedPassword={settings.adminPassword}
        onClose={() => setAdminPassModalOpen(false)}
        onUnlock={() => {
          setAdminPassModalOpen(false);
          setSelfDeviceExcluded(true);
          setAdminMode(true);
          showToast('Welcome to ZIVOKAM Admin Dashboard (Your device excluded from click stats)', 'success');
        }}
        onToast={showToast}
      />

      <SellerPortalModal
        open={sellerPortalOpen && marketplaceConfig.enabled}
        marketplaceConfig={marketplaceConfig}
        settings={displaySettings}
        categories={categories}
        products={products}
        orders={orders}
        sellers={sellers}
        activeSeller={activeSeller}
        categoryRequests={categoryRequests}
        fulfillments={sellerFulfillments}
        ledger={sellerLedger}
        helpTickets={sellerHelpTickets}
        onClose={() => setSellerPortalOpen(false)}
        onSellerLogin={handleSellerLogin}
        onSellerRegister={handleSellerRegister}
        onSellerReapply={handleReapplySellerApplication}
        onSellerLogout={handleSellerLogout}
        onSaveSellerProduct={handleSaveSellerProduct}
        onDeleteSellerProduct={handleDeleteSellerProduct}
        onQuickUpdateSellerStock={handleQuickUpdateSellerStock}
        onAcceptSellerOrder={handleAcceptSellerOrder}
        onTogglePackedReady={handleToggleSellerPackedReady}
        onSubmitCategoryRequest={handleSubmitCategoryRequest}
        onSubmitRtoPaymentUtr={handleSubmitRtoPaymentUtr}
        onSubmitHelpTicket={handleSubmitSellerHelpTicket}
        onSendHelpTicketMessage={handleSendSellerTicketMessage}
        onUploadMedia={handleUploadImageToCloud}
        onToast={showToast}
      />

      {notifyPromptProduct && (
        <div
          className="fixed inset-0 z-[75] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setNotifyPromptProduct(null);
          }}
        >
          <div className="bg-white rounded-2xl max-w-sm w-full overflow-hidden shadow-2xl border border-slate-200 animate-modal">
            <div className="px-4 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-amber-400" />
                <h3 className="font-bold text-sm">{t.notifyMeModalTitle}</h3>
              </div>
              <button
                type="button"
                onClick={() => setNotifyPromptProduct(null)}
                aria-label="Close notify dialog"
                className="p-1 rounded-lg hover:bg-white/10 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2.5">
                <SafeImage
                  src={notifyPromptProduct.images?.[0]}
                  alt={notifyPromptProduct.title}
                  className="w-11 h-11 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {notifyPromptProduct.title}
                  </p>
                  <p className="text-[11px] font-bold text-rose-600">{t.outOfStock}</p>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{t.notifyMeModalHint}</p>
              <div className="space-y-2.5">
                <input
                  type="text"
                  value={notifyGuestName}
                  onChange={(e) => setNotifyGuestName(e.target.value)}
                  placeholder={t.enterFullName}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-brand"
                />
                <input
                  type="tel"
                  maxLength={10}
                  value={notifyGuestPhone}
                  onChange={(e) => setNotifyGuestPhone(e.target.value.replace(/[^0-9]/g, ''))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const cleanName = notifyGuestName.trim();
                      const cleanPhone = notifyGuestPhone.trim();
                      if (!cleanName || !/^\d{10}$/.test(cleanPhone)) {
                        showToast(
                          lang === 'hi'
                            ? 'कृपया नाम और 10-अंकों का मोबाइल नंबर लिखें'
                            : 'Please enter your Name & 10-digit Mobile Number',
                          'error'
                        );
                        return;
                      }
                      const nextUser = { name: cleanName, phone: cleanPhone };
                      setUser(nextUser);
                      recordCustomerVisit(nextUser);
                      submitStockNotify(notifyPromptProduct, cleanName, cleanPhone);
                      setNotifyPromptProduct(null);
                    }
                  }}
                  placeholder={t.mobile10Digit}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-brand"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const cleanName = notifyGuestName.trim();
                  const cleanPhone = notifyGuestPhone.trim();
                  if (!cleanName) {
                    showToast(
                      lang === 'hi' ? 'कृपया अपना नाम लिखें' : 'Please enter your Name',
                      'error'
                    );
                    return;
                  }
                  if (!/^\d{10}$/.test(cleanPhone)) {
                    showToast(
                      lang === 'hi'
                        ? 'कृपया सही 10-अंकों का मोबाइल नंबर दर्ज करें'
                        : 'Please enter a valid 10-digit Mobile Number',
                      'error'
                    );
                    return;
                  }
                  const nextUser = { name: cleanName, phone: cleanPhone };
                  setUser(nextUser);
                  recordCustomerVisit(nextUser);
                  submitStockNotify(notifyPromptProduct, cleanName, cleanPhone);
                  setNotifyPromptProduct(null);
                }}
                className="w-full py-2.5 rounded-xl bg-brand text-white text-sm font-bold hover:opacity-95 transition"
              >
                {t.notifyMeSubmitBtn}
              </button>
            </div>
          </div>
        </div>
      )}
      <OfflineIndicator />
    </div>
  );
}
