import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  AlertCircle,
  BellRing,
  Camera,
  CheckCircle2,
  ClipboardList,
  Flame,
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
  X,
} from 'lucide-react';
import {
  CartItem,
  Category,
  CouponCode,
  CustomerAddressBook,
  CustomerUser,
  LifecycleConfig,
  OrderRecord,
  OrderStatus,
  OrderTrackingMap,
  Product,
  ProductVariantsMap,
  ReturnRequest,
  SavedCustomerAddress,
  StockNotifyEntry,
  StockNotifyMap,
  StoreSettings,
  StructuredAddress,
  SupportTicket,
  ToastItem,
  VisitedCustomer,
} from './types/store';
import {
  DEFAULT_LIFECYCLE_CONFIG,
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
  deleteReturnProofFromVault,
  getCartItemKey,
  isSameStructuredAddress,
  loadAllReturnProofsFromVault,
  loadJson,
  normalizeColorVariants,
  normalizeImageList,
  parseFormattedAddress,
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
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { PolicyModal, PolicyTabKey } from './components/PolicyModal';
import { InvoiceModal } from './components/InvoiceModal';
import { CustomerModal } from './components/CustomerModal';
import { AdminDashboard, AdminPassModal } from './components/AdminDashboard';
import { buildSupportLinks, SupportChooserModal } from './components/SupportChooserModal';
import { initMetaPixel, trackMetaEvent } from './utils/metaPixel';
import { RichHighlightText } from './utils/richText';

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

function toDbProduct(prod: Product): Omit<Product, 'color_variants'> {
  const { color_variants: _omitVariants, ...rest } = prod;
  return rest;
}

function mergeVariantsIntoProducts(
  prodList: Product[],
  variantsMap: ProductVariantsMap
): Product[] {
  return prodList.map((p) => {
    const mapped = variantsMap[p.id];
    if (Array.isArray(mapped) && mapped.length > 0) {
      return { ...p, color_variants: mapped };
    }
    return p;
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
  const [products, setProducts] = useState<Product[]>(() => {
    const cachedProds = loadJson(STORAGE_KEYS.PRODUCTS, hasBootCloudCreds ? [] : INITIAL_PRODUCTS);
    const cachedVariants = loadJson<ProductVariantsMap>(STORAGE_KEYS.PRODUCT_VARIANTS, {});
    return mergeVariantsIntoProducts(cachedProds, cachedVariants);
  });
  const [orders, setOrders] = useState<OrderRecord[]>(() => loadJson(STORAGE_KEYS.ORDERS, []));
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

  /* =========================
   * UI / FILTER / MODAL STATE
   * ========================= */
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [activeSubcategory, setActiveSubcategory] = useState<string>('ALL');
  const [priceFilter, setPriceFilter] = useState<PriceFilterKey>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [lang, setLang] = useState<AppLang>(() => loadSavedLang());

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedProductInitialColorId, setSelectedProductInitialColorId] = useState<string>('');
  const [cardActiveColorIdMap, setCardActiveColorIdMap] = useState<Record<string, string>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<CouponCode | null>(null);
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [policyTab, setPolicyTab] = useState<PolicyTabKey>('all');
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);

  const [adminMode, setAdminMode] = useState(false);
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
  useEffect(() => saveJson(STORAGE_KEYS.SAVED_ADDRESSES, customerAddresses), [customerAddresses]);
  useEffect(
    () => saveJson(STORAGE_KEYS.STOCK_NOTIFY_REQUESTS, stockNotifyRequests),
    [stockNotifyRequests]
  );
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

  const handledDeepLinkRef = useRef(false);
  useEffect(() => {
    if (handledDeepLinkRef.current || !products.length) return;
    const params = new URLSearchParams(window.location.search);
    const sharedProdId = params.get('product');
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
    const { return_request: _omit, ...rest } = ord;
    return rest;
  };

  const toDbOrderLegacy = (ord: OrderRecord) => {
    const {
      return_request: _omit,
      courier_name: _c,
      tracking_id: _t,
      tracking_url: _u,
      shipped_at: _s,
      ...rest
    } = ord;
    return rest;
  };

  const mergeTrackingIntoOrders = (
    ordList: OrderRecord[],
    trackingMap: OrderTrackingMap
  ): OrderRecord[] =>
    ordList.map((o) => {
      const t = trackingMap[o.id];
      if (!t) return o;
      return {
        ...o,
        courier_name: o.courier_name || t.courier_name || '',
        tracking_id: o.tracking_id || t.tracking_id || '',
        tracking_url: o.tracking_url || t.tracking_url || '',
        shipped_at: o.shipped_at || t.shipped_at,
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
            const normalizedCloud = mergeVariantsIntoProducts(
              prodRows.map(normalizeProductRow),
              latestVariantsMap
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
            const mergedOrds = mergeTrackingIntoOrders(ordRows as OrderRecord[], latestTrackingMap);
            const uniqueOrders = Array.from(
              new Map(mergedOrds.map((o, i) => [o.id || `ord-${i}`, o])).values()
            );
            setOrders(uniqueOrders);
          } else if (Object.keys(latestTrackingMap).length > 0) {
            setOrders((prev) => mergeTrackingIntoOrders(prev, latestTrackingMap));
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
    nextProductVariants = productVariantsMap
  ) => {
    const client = sbClientRef.current;
    if (!client) return;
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
    discount: number;
    total: number;
  }): Promise<boolean> => {
    if (!user) return false;

    // Verify stock one more time before committing order
    const stockCheck = await handleValidateLiveStock(cart);
    if (!stockCheck.ok) {
      showToast(stockCheck.message || 'Stock unavailable', 'error');
      return false;
    }

    const now = new Date().toISOString();
    const orderId = 'ZIV-' + Date.now().toString().slice(-6);
    const initialStatus: OrderStatus = payload.paymentMode === 'RAZORPAY' ? 'Confirmed' : 'Pending';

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
          coupons,
          settings,
          lifecycleConfig,
          tickets,
          visitedCustomers,
          returnRequests,
          orderTrackingMap,
          nextAddressBook
        );
      } catch (err) {
        const msg = extractSupabaseError(err);
        setCloudError(msg);
        showToast(`Order saved locally — cloud sync note: ${msg}`, 'error');
      }
    }
    return true;
  };

  const getProductsAfterStockRestore = (orderToCancel: OrderRecord): Product[] | null => {
    if (orderToCancel.status === 'Cancelled') return null;
    const next = products.map((p) => {
      const totalRestoreQty = orderToCancel.items
        .filter((it) => String(it.id) === String(p.id))
        .reduce((sum, it) => sum + Number(it.qty || 1), 0);
      if (!totalRestoreQty) return p;
      return { ...p, stock: Number(p.stock) + totalRestoreQty };
    });
    setProducts(next);
    return next;
  };

  const handleCustomerCancelOrder = async (orderId: string, reason: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target || target.status === 'Cancelled') return;
    const restoredProducts = getProductsAfterStockRestore(target);

    const now = new Date().toISOString();
    const updatedOrder: OrderRecord = {
      ...target,
      status: 'Cancelled',
      cancelled_by: 'Customer',
      cancel_reason: reason,
      cancelled_at: now,
      updated_at: now,
    };

    setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
    showToast(
      lang === 'hi' ? `ऑर्डर ${orderId} रद्द कर दिया गया` : `Order ${orderId} cancelled & stock restored`,
      'info'
    );
    if (sbClientRef.current) {
      try {
        const { error: ordErr } = await sbClientRef.current
          .from('zivora_orders')
          .update(toDbOrder(updatedOrder))
          .eq('id', orderId);
        if (ordErr) throw ordErr;
        if (restoredProducts) {
          const { error: prodErr } = await sbClientRef.current
            .from('zivora_products')
            .upsert(restoredProducts.map(toDbProduct));
          if (prodErr) throw prodErr;
        }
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
    let restoredProducts: Product[] | null = null;
    if (newStatus === 'Cancelled') {
      restoredProducts = getProductsAfterStockRestore(target);
    }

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

    setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    showToast(`Order ${orderId} marked ${newStatus}`, 'success');
    if (sbClientRef.current) {
      try {
        const { error: ordErr } = await sbClientRef.current
          .from('zivora_orders')
          .update(toDbOrder(updated))
          .eq('id', orderId);
        if (ordErr) throw ordErr;
        if (restoredProducts) {
          const { error: prodErr } = await sbClientRef.current
            .from('zivora_products')
            .upsert(restoredProducts.map(toDbProduct));
          if (prodErr) throw prodErr;
        }
      } catch (err) {
        const msg = extractSupabaseError(err);
        setCloudError(msg);
        showToast(`Cloud sync failed: ${msg}`, 'error');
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
    const nextStatus = tracking.status || target.status;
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

    setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    setOrderTrackingMap(nextTrackingMap);
    showToast(`Tracking details saved for ${orderId}`, 'success');

    syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      tickets,
      visitedCustomers,
      returnRequests,
      nextTrackingMap
    );

    if (sbClientRef.current) {
      try {
        const { error: ordErr } = await sbClientRef.current
          .from('zivora_orders')
          .update(toDbOrder(updated))
          .eq('id', orderId);
        if (ordErr) {
          const msg = extractSupabaseError(ordErr).toLowerCase();
          if (msg.includes('column') || msg.includes('pgrst204') || msg.includes('schema cache')) {
            const { error: legacyErr } = await sbClientRef.current
              .from('zivora_orders')
              .update(toDbOrderLegacy(updated))
              .eq('id', orderId);
            if (legacyErr) throw legacyErr;
          } else {
            throw ordErr;
          }
        }
      } catch (err) {
        const msg = extractSupabaseError(err);
        setCloudError(msg);
        showToast(`Cloud sync failed: ${msg}`, 'error');
      }
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    const nextReturns = returnRequests.filter((r) => String(r.orderId) !== String(orderId));
    const nextTickets = tickets.filter((t) => String(t.orderId) !== String(orderId));
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    setReturnRequests(nextReturns);
    setTickets(nextTickets);
    showToast(`Order ${orderId} deleted`, 'info');
    syncStoreStateToCloud(
      categories,
      coupons,
      settings,
      lifecycleConfig,
      nextTickets,
      visitedCustomers,
      nextReturns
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
    const nextTickets = [t, ...tickets];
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

  const handleReplyTicket = (ticketId: string, replyText: string) => {
    if (!replyText.trim()) {
      showToast('Please write a reply first', 'error');
      return;
    }
    const now = new Date().toISOString();
    const nextTickets = tickets.map((t) =>
      t.id === ticketId
        ? { ...t, status: 'Replied' as const, adminReply: replyText.trim(), repliedAt: now }
        : t
    );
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
    showToast('Reply sent to customer My Orders view', 'success');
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
    setProductVariantsMap(nextVariantsMap);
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
          nextVariantsMap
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
   * STOREFRONT FILTERED & SORTED PRODUCTS
   * ========================= */
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (activeCategory !== 'ALL' && p.main_category !== activeCategory) return false;
      if (activeSubcategory !== 'ALL' && p.sub_category !== activeSubcategory) return false;
      const pr = Number(p.price);
      if (priceFilter === 'T1' && pr > settings.priceZoneUnder1) return false;
      if (priceFilter === 'T2' && pr > settings.priceZoneUnder2) return false;
      if (priceFilter === 'T3' && pr > settings.priceZoneUnder3) return false;
      if (priceFilter === 'T4' && pr > settings.priceZoneUnder4) return false;
      if (priceFilter === 'WHOLESALE' && pr < settings.priceZoneWholesaleMin) return false;
      if (q) {
        const hay = `${p.title} ${p.main_category} ${p.sub_category} ${p.description}`.toLowerCase();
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
  }, [products, activeCategory, activeSubcategory, priceFilter, searchQuery, sortBy, settings]);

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
          stockNotifyRequests={stockNotifyRequests}
          supabaseUrl={supabaseUrl}
          supabaseKey={supabaseKey}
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
          onQuickRestock={handleQuickRestock}
          onClearStockNotify={handleClearStockNotify}
          onDeleteProduct={handleDeleteProduct}
          onAddCoupon={(coupon) => {
            const cleanCode = coupon.code.trim().toUpperCase();
            const next = [
              { ...coupon, code: cleanCode },
              ...coupons.filter((c) => c.code.trim().toUpperCase() !== cleanCode),
            ];
            setCoupons(next);
            syncStoreStateToCloud(categories, next);
            showToast(`Coupon ${cleanCode} added`, 'success');
          }}
          onToggleCoupon={(code) => {
            const next = coupons.map((c) =>
              c.code === code ? { ...c, active: !c.active } : c
            );
            setCoupons(next);
            syncStoreStateToCloud(categories, next);
          }}
          onDeleteCoupon={(code) => {
            const next = coupons.filter((c) => c.code !== code);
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
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800 antialiased">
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
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-2 sm:gap-3">
          {/* Logo & Store Name */}
          <button
            type="button"
            onClick={() => {
              setActiveCategory('ALL');
              setActiveSubcategory('ALL');
              setPriceFilter('ALL');
              setSearchQuery('');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            {displaySettings.logoUrl ? (
              <SafeImage
                src={displaySettings.logoUrl}
                alt={displaySettings.storeName}
                className="w-10 h-10 rounded-xl object-cover shadow-sm"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-brand flex items-center justify-center text-white shadow-sm">
                <Store className="w-5 h-5" />
              </div>
            )}
            <div>
              <div className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 leading-none">
                {displaySettings.storeName}
              </div>
              <p className="text-[11px] font-medium text-slate-500 mt-0.5 line-clamp-1">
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
          <div className="flex items-center gap-1.5 sm:gap-2">
            {cloudConnected && (
              <span className="hidden xl:inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700 whitespace-nowrap">
                {t.cloudLive}
              </span>
            )}

            <button
              type="button"
              onClick={() => {
                const nextLang: AppLang = lang === 'en' ? 'hi' : 'en';
                setLang(nextLang);
                showToast(UI_DICT[nextLang].langSwitchedToast, 'info');
              }}
              aria-label="Switch language between English and Hindi"
              title={lang === 'en' ? 'Switch to हिन्दी' : 'Switch to English'}
              className="px-2 sm:px-2.5 py-1.5 rounded-xl border border-slate-200 hover:border-brand bg-slate-50 hover:bg-white text-[11px] font-bold text-slate-800 flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-brand shrink-0" />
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
              className="px-2.5 sm:px-3 py-2 rounded-xl border border-slate-200 hover:border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-700 flex items-center gap-1.5 transition whitespace-nowrap"
            >
              <User className="w-4 h-4 text-slate-600" />
              <span>{user ? user.name.split(' ')[0] : t.login}</span>
            </button>

            <button
              type="button"
              onClick={() => setCustomerModalOpen(true)}
              className="hidden sm:flex px-3 py-2 rounded-xl border border-slate-200 hover:border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-700 items-center gap-1.5 transition whitespace-nowrap"
            >
              <ClipboardList className="w-4 h-4 text-slate-600" />
              <span>{t.myOrders}</span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative px-3 sm:px-3.5 py-2 rounded-xl bg-brand text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-sm transition whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">{t.cart}</span>
              <span className="bg-slate-900 text-amber-300 text-[11px] font-extrabold px-1.5 py-0.5 rounded-md tabular-nums">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden px-3 pb-2.5">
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
          className="relative overflow-hidden rounded-3xl text-white shadow-xl border border-slate-800"
          style={{
            backgroundColor: displaySettings.heroBgColor || '#0f172a',
            backgroundImage: displaySettings.heroBgImg?.trim()
              ? undefined
              : `linear-gradient(135deg, ${displaySettings.heroBgColor || '#0f172a'} 0%, #1e293b 55%, ${displaySettings.heroBgColor || '#0f172a'} 100%)`,
          }}
        >
          {displaySettings.heroBgImg?.trim() ? (
            <>
              <img
                src={displaySettings.heroBgImg.trim()}
                alt={displaySettings.storeName}
                className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-900/70 to-slate-950/50 pointer-events-none" />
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
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center p-6 sm:p-10">
            <div className={`${displaySettings.heroImg ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4`}>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{displaySettings.heroBadge}</span>
              </span>
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold leading-tight tracking-tight">
                {displaySettings.heroTitle}
              </h1>
              <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
                {displaySettings.heroSubtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPriceFilter('T3');
                    document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="px-5 py-3 rounded-xl bg-brand text-white font-bold text-sm shadow-lg transition flex items-center gap-2"
                >
                  <Flame className="w-4 h-4" />
                  <span>{displaySettings.heroCta}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPolicyModalOpen(true)}
                  className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-sm transition"
                >
                  {t.returnShippingPolicyBtn}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-4 border-t border-white/10 text-xs">
                {displaySettings.trust2?.trim() && (
                  <div className="flex items-center gap-2 text-slate-300">
                    <Truck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{displaySettings.trust2}</span>
                  </div>
                )}
                {displaySettings.trust3?.trim() && (
                  <div className="flex items-center gap-2 text-slate-300">
                    <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>{displaySettings.trust3}</span>
                  </div>
                )}
                {displaySettings.trust4?.trim() && (
                  <div className="flex items-center gap-2 text-slate-300">
                    <Tag className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>{displaySettings.trust4}</span>
                  </div>
                )}
                {displaySettings.trust5?.trim() && (
                  <div className="flex items-center gap-2 text-slate-300">
                    <RotateCcw className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{displaySettings.trust5}</span>
                  </div>
                )}
              </div>
            </div>

            {displaySettings.heroImg && (
              <div className="lg:col-span-5">
                <div className="rounded-2xl overflow-hidden border border-white/15 bg-white/5 shadow-xl aspect-[4/3]">
                  <SafeImage
                    src={displaySettings.heroImg}
                    alt={displaySettings.storeName}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}
          </div>
        </section>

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
              const count = products.filter((p) => p.main_category === cat.name).length;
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
                {products.length === 0 ? t.catalogUpdatingTitle : t.noProductsTitle}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {products.length === 0 ? t.catalogUpdatingHint : t.noProductsHint}
              </p>
              {products.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('ALL');
                    setActiveSubcategory('ALL');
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
                const cardDisplayImage = activeVariant?.images?.[0] || p.images?.[0];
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
                      <SafeImage
                        key={cardDisplayImage || 'card-img'}
                        src={cardDisplayImage}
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
        allProducts={products}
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
        settings={displaySettings}
        lang={lang}
        onClose={() => setCartOpen(false)}
        onChangeQty={handleChangeCartQty}
        onOpenLogin={() => {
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
        onSaveAddress={(addr) => {
          if (user?.phone) {
            saveAddressForPhone(user.phone, addr);
          }
        }}
        onDeleteAddress={handleDeleteSavedAddress}
        onSelectSavedAddress={handleSelectSavedAddress}
        onClose={() => setCustomerModalOpen(false)}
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
        onSubmitReturnProof={handleSubmitReturnProof}
        onRateProduct={handleRateProduct}
        onOpenProduct={(prod) => {
          setCustomerModalOpen(false);
          setSelectedProduct(prod);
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
          setAdminMode(true);
          showToast('Welcome to ZIVOKAM Admin Dashboard', 'success');
        }}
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
    </div>
  );
}
