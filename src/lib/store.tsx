import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  COUPONS,
  formatDateKey,
  RIDER_POOL,
  SEED_ADDRESSES,
  SEED_COMPLAINTS,
  SEED_INSPIRATION_ITEMS,
  SEED_MENU_ITEMS,
  SEED_NOTIFICATIONS,
  SEED_ORDERS,
  SEED_PAYOUTS,
  SEED_RESTAURANTS,
  SEED_REVIEWS,
  SEED_STORE_CONFIG,
} from './seed';
import { playOrderChime } from './sound';
import type {
  AdminCredentials,
  AppNotification,
  AuthSession,
  CartItem,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  Coupon,
  CustomerRecord,
  InspirationItem,
  MenuAddon,
  MenuItem,
  Order,
  OrderStatus,
  PaymentMethod,
  PayoutSettlement,
  Restaurant,
  Review,
  SavedAddress,
  StoreConfig,
  UserRole,
} from '../types/zhingat';

const STORAGE_KEY = 'zhingat_platform_state_v2';
const SESSION_KEY = 'zhingat_auth_session_v2';
const CART_KEY = 'zhingat_cart_v2';
const FAVORITES_KEY = 'zhingat_favorites_v2';
const DEVICE_KEY = 'zhingat_device_id';
const CHANNEL_NAME = 'zhingat_realtime_bus_v2';

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `dev-${crypto.randomUUID()}`
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_KEY, generated);
    return generated;
  } catch {
    return `dev-session-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function normalizePhoneDigits(phone?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function normalizeEmail(email?: string): string {
  return (email || '').trim().toLowerCase();
}

function buildIdentityKeys(input: { deviceId?: string; phone?: string; email?: string }): string[] {
  const keys = new Set<string>();
  if (input.deviceId) keys.add(`dev:${input.deviceId}`);
  const ph = normalizePhoneDigits(input.phone);
  if (ph.length >= 6) keys.add(`ph:${ph}`);
  const em = normalizeEmail(input.email);
  if (em) keys.add(`em:${em}`);
  return Array.from(keys);
}

interface PersistedData {
  restaurants: Restaurant[];
  menuItems: MenuItem[];
  orders: Order[];
  payouts: PayoutSettlement[];
  notifications: AppNotification[];
  addresses: SavedAddress[];
  customers: CustomerRecord[];
  reviews: Review[];
  complaints: Complaint[];
  coupons: Coupon[];
  inspirationItems: InspirationItem[];
  adminCredentials: AdminCredentials;
  storeConfig: StoreConfig;
}

interface ToastItem {
  id: string;
  title: string;
  message: string;
  tone: 'default' | 'success' | 'alert';
}

interface PlaceOrderInput {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  paymentMethod: PaymentMethod;
  couponCode?: string;
  discountAmount: number;
  deliveryFee: number;
  notes?: string;
}

interface RegisterRestaurantInput {
  name: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  password: string;
  cuisine: string[];
  address: string;
  city: string;
  fssaiLicense: string;
  fssaiDocUrl?: string;
  fssaiDocName?: string;
  gstNumber?: string;
  panNumber?: string;
  panDocUrl?: string;
  panDocName?: string;
  aadhaarNumber?: string;
  aadhaarDocUrl?: string;
  aadhaarDocName?: string;
  bankAccountHolder?: string;
  bankNameVerified?: boolean;
  bankName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  bankBranch?: string;
  upiId?: string;
  costForTwo: number;
  deliveryTimeMins: number;
  isPureVeg: boolean;
  coverImage: string;
}

interface AddComplaintInput {
  orderId?: string;
  orderNumber?: string;
  restaurantId?: string;
  restaurantName?: string;
  customerName: string;
  customerPhone: string;
  category: ComplaintCategory;
  description: string;
  evidenceImage?: string;
}

interface ZhingatContextValue {
  // Data
  restaurants: Restaurant[];
  approvedRestaurants: Restaurant[];
  pendingRestaurants: Restaurant[];
  menuItems: MenuItem[];
  orders: Order[];
  payouts: PayoutSettlement[];
  notifications: AppNotification[];
  addresses: SavedAddress[];
  customers: CustomerRecord[];
  reviews: Review[];
  complaints: Complaint[];
  coupons: Coupon[];
  inspirationItems: InspirationItem[];
  adminEmail: string;
  storeConfig: StoreConfig;
  deviceId: string;
  favorites: string[];
  cart: CartItem[];
  session: AuthSession | null;
  toasts: ToastItem[];

  // Cart
  addToCart: (item: MenuItem, restaurant: Restaurant, selectedAddons?: MenuAddon[], addonNote?: string) => void;
  updateCartQty: (cartKey: string, delta: number) => void;
  clearCart: () => void;

  // Customer actions
  validateCoupon: (
    code: string,
    subtotal: number,
    overrides?: { phone?: string; email?: string }
  ) => { ok: boolean; coupon?: Coupon; error?: string };
  placeOrder: (input: PlaceOrderInput) => Order | null;
  toggleFavorite: (restaurantId: string) => void;
  addAddress: (addr: Omit<SavedAddress, 'id'>) => void;
  removeAddress: (id: string) => void;
  advanceOrderTracking: (orderId: string) => void;
  submitReview: (input: {
    orderId: string;
    orderNumber: string;
    restaurantId: string;
    restaurantName: string;
    customerName: string;
    rating: number;
    comment: string;
  }) => void;
  submitComplaint: (input: AddComplaintInput) => void;

  // Restaurant partner actions
  registerRestaurant: (input: RegisterRestaurantInput) => Restaurant;
  toggleRestaurantOpen: (restaurantId: string) => void;
  updateRestaurantProfile: (restaurantId: string, patch: Partial<Restaurant>) => void;
  addMenuItem: (item: Omit<MenuItem, 'id'>) => MenuItem;
  updateMenuItem: (id: string, patch: Partial<MenuItem>) => void;
  deleteMenuItem: (id: string) => void;
  toggleMenuItemAvailability: (id: string) => void;
  addMenuCategory: (restaurantId: string, categoryName: string) => void;
  renameMenuCategory: (restaurantId: string, oldName: string, newName: string) => void;
  deleteMenuCategory: (restaurantId: string, categoryName: string) => void;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  assignOrderRider: (
    orderId: string,
    rider: { name: string; phone: string; vehicle?: string } | null
  ) => void;
  triggerPrepDelayAlert: (orderId: string) => void;
  replyToReview: (reviewId: string, reply: string) => void;
  updateComplaintStatus: (complaintId: string, status: ComplaintStatus, resolutionNote?: string) => void;
  issueComplaintRefund: (complaintId: string, refundAmount: number, reason: string) => { ok: boolean; error?: string };

  // Admin actions (Full A-to-Z + Delete Anything)
  approveRestaurant: (restaurantId: string) => void;
  rejectRestaurant: (restaurantId: string, reason: string) => void;
  suspendRestaurant: (restaurantId: string) => void;
  reactivateRestaurant: (restaurantId: string) => void;
  deleteRestaurant: (restaurantId: string) => void;
  deleteOrder: (orderId: string) => void;
  deleteReview: (reviewId: string) => void;
  deleteComplaint: (complaintId: string) => void;
  deletePayout: (payoutId: string) => void;
  deleteCustomer: (customerId: string) => void;
  adjustPayout: (payoutId: string, adjustmentAmount: number, remark: string) => void;
  settlePayout: (payoutId: string) => void;
  updateStoreConfig: (patch: Partial<StoreConfig>) => void;
  addCoupon: (coupon: Omit<Coupon, 'id'>) => void;
  updateCoupon: (id: string, patch: Partial<Coupon>) => void;
  resetCouponUsage: (id: string) => void;
  deleteCoupon: (id: string) => void;
  addInspirationItem: (item: Omit<InspirationItem, 'id'>) => void;
  updateInspirationItem: (id: string, patch: Partial<InspirationItem>) => void;
  deleteInspirationItem: (id: string) => void;
  updateAdminPassword: (currentPassword: string, newPassword: string, newEmail?: string) => { ok: boolean; error?: string };
  refreshState: () => void;

  // Notifications
  markRoleNotificationsRead: (role: UserRole, restaurantId?: string) => void;
  dismissToast: (id: string) => void;
  pushToast: (title: string, message: string, tone?: ToastItem['tone']) => void;

  // Auth
  loginCustomer: (name: string, email: string, phone: string) => void;
  loginPartner: (email: string, password?: string) => { ok: boolean; error?: string; restaurant?: Restaurant };
  loginAdmin: (email: string, password: string) => { ok: boolean; error?: string };
  logout: () => void;
}

const defaultData: PersistedData = {
  restaurants: SEED_RESTAURANTS,
  menuItems: SEED_MENU_ITEMS,
  orders: SEED_ORDERS,
  payouts: SEED_PAYOUTS,
  notifications: SEED_NOTIFICATIONS,
  addresses: SEED_ADDRESSES,
  customers: [],
  reviews: SEED_REVIEWS,
  complaints: SEED_COMPLAINTS,
  coupons: COUPONS,
  inspirationItems: SEED_INSPIRATION_ITEMS,
  adminCredentials: { email: 'admin@zhingat.in', password: 'admin123' },
  storeConfig: SEED_STORE_CONFIG,
};

function loadState(): PersistedData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultData;
    const parsed = JSON.parse(raw) as Partial<PersistedData>;
    const hydratedRestaurants = (parsed.restaurants?.length ? parsed.restaurants : defaultData.restaurants).map(
      (r) => {
        const seed = defaultData.restaurants.find((s) => s.id === r.id);
        if (!seed) return r;
        return {
          ...seed,
          ...r,
          panNumber: r.panNumber || seed.panNumber,
          bankAccountHolder: r.bankAccountHolder || seed.bankAccountHolder,
          bankName: r.bankName || seed.bankName,
          bankAccountNumber: r.bankAccountNumber || seed.bankAccountNumber,
          bankIfsc: r.bankIfsc || seed.bankIfsc,
          bankBranch: r.bankBranch || seed.bankBranch,
          upiId: r.upiId || seed.upiId,
          menuCategories: r.menuCategories?.length ? r.menuCategories : seed.menuCategories,
        };
      }
    );
    return {
      restaurants: hydratedRestaurants,
      menuItems: parsed.menuItems?.length ? parsed.menuItems : defaultData.menuItems,
      orders: parsed.orders ? parsed.orders : defaultData.orders,
      payouts: parsed.payouts ? parsed.payouts : defaultData.payouts,
      notifications: parsed.notifications ? parsed.notifications : defaultData.notifications,
      addresses: parsed.addresses?.length ? parsed.addresses : defaultData.addresses,
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      reviews: parsed.reviews ? parsed.reviews : defaultData.reviews,
      complaints: parsed.complaints ? parsed.complaints : defaultData.complaints,
      coupons: (parsed.coupons?.length ? parsed.coupons : defaultData.coupons).map((c) => ({
        ...c,
        singleUsePerUser: c.singleUsePerUser ?? true,
        firstOrderOnly: c.firstOrderOnly ?? c.code.toUpperCase() === 'FIRST100',
        usedByKeys: Array.isArray(c.usedByKeys) ? c.usedByKeys : [],
      })),
      inspirationItems: parsed.inspirationItems?.length
        ? parsed.inspirationItems
        : defaultData.inspirationItems,
      adminCredentials: parsed.adminCredentials?.email
        ? parsed.adminCredentials
        : defaultData.adminCredentials,
      storeConfig: {
        ...defaultData.storeConfig,
        ...(parsed.storeConfig || {}),
        cuisines: parsed.storeConfig?.cuisines?.length
          ? parsed.storeConfig.cuisines
          : defaultData.storeConfig.cuisines,
        offerBanners: parsed.storeConfig?.offerBanners?.length
          ? parsed.storeConfig.offerBanners
          : defaultData.storeConfig.offerBanners,
      },
    };
  } catch {
    return defaultData;
  }
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const STATUS_PROGRESS: Record<OrderStatus, { progress: number; eta: number }> = {
  placed: { progress: 4, eta: 28 },
  confirmed: { progress: 12, eta: 25 },
  preparing: { progress: 26, eta: 20 },
  ready: { progress: 38, eta: 16 },
  picked_up: { progress: 52, eta: 12 },
  out_for_delivery: { progress: 74, eta: 7 },
  delivered: { progress: 100, eta: 0 },
  cancelled: { progress: 0, eta: 0 },
};

const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  placed: 'confirmed',
  confirmed: 'preparing',
  preparing: 'ready',
  ready: 'picked_up',
  picked_up: 'out_for_delivery',
  out_for_delivery: 'delivered',
  delivered: null,
  cancelled: null,
};

function makeCartKey(itemId: string, addons: MenuAddon[]): string {
  const addonIds = addons.map((a) => a.id).sort().join(',');
  return `${itemId}__${addonIds}`;
}

export function calculatePrepTimeMins(items: { quantity: number }[], subtotal: number): number {
  const totalQty = items.reduce((s, i) => s + (i.quantity || 1), 0);
  if (totalQty >= 5 || subtotal >= 1200) return 30;
  if (totalQty >= 4 || subtotal >= 900) return 25;
  if (totalQty >= 3 || subtotal >= 600) return 20;
  return 15;
}

const ZhingatContext = createContext<ZhingatContextValue | null>(null);

export function ZhingatProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<PersistedData>(() => loadState());
  const [deviceId] = useState<string>(() => getOrCreateDeviceId());
  const [cart, setCart] = useState<CartItem[]>(() => loadJson<CartItem[]>(CART_KEY, []));
  const [favorites, setFavorites] = useState<string[]>(() => loadJson<string[]>(FAVORITES_KEY, ['rest-1']));
  const [session, setSession] = useState<AuthSession | null>(() => loadJson<AuthSession | null>(SESSION_KEY, null));
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const pushToast = useCallback((title: string, message: string, tone: ToastItem['tone'] = 'default') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ id, title, message, tone }, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const persistAndBroadcast = useCallback((next: PersistedData) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage quota guard
    }
    try {
      channelRef.current?.postMessage({ type: 'STATE_SYNC', payload: next });
    } catch {
      // Ignore BroadcastChannel errors
    }
  }, []);

  const mutateData = useCallback(
    (updater: (prev: PersistedData) => PersistedData) => {
      setData((prev) => {
        const next = updater(prev);
        persistAndBroadcast(next);
        return next;
      });
    },
    [persistAndBroadcast]
  );

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (ev) => {
        if (ev.data?.type === 'STATE_SYNC' && ev.data?.payload) {
          const incoming = ev.data.payload as PersistedData;
          setData((prev) => {
            if (incoming.orders.length > prev.orders.length) {
              const newest = incoming.orders[0];
              if (session?.role === 'restaurant' && session.restaurantId === newest.restaurantId) {
                playOrderChime();
                pushToast(
                  `New Order ${newest.orderNumber}`,
                  `${newest.customerName} ordered ₹${newest.totalAmount}`,
                  'alert'
                );
              }
            }
            if (incoming.restaurants.length > prev.restaurants.length && session?.role === 'admin') {
              const newest = incoming.restaurants[0];
              pushToast('New Shop Registration', `${newest.name} is awaiting approval.`, 'alert');
            }
            return incoming;
          });
        }
      };
      return () => ch.close();
    }
  }, [pushToast, session?.restaurantId, session?.role]);

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    if (session) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  }, [session]);

  const approvedRestaurants = useMemo(
    () => data.restaurants.filter((r) => r.status === 'approved'),
    [data.restaurants]
  );

  const pendingRestaurants = useMemo(
    () => data.restaurants.filter((r) => r.status === 'pending'),
    [data.restaurants]
  );

  // Cart Actions with Add-ons support
  const addToCart = useCallback(
    (item: MenuItem, restaurant: Restaurant, selectedAddons: MenuAddon[] = [], addonNote?: string) => {
      const cartKey = makeCartKey(item.id, selectedAddons);
      setCart((prev) => {
        const differentRest = prev.length > 0 && prev[0].restaurantId !== restaurant.id;
        if (differentRest) {
          pushToast('Cart replaced', `Started a new order from ${restaurant.name}.`, 'default');
          return [
            {
              cartKey,
              menuItem: item,
              restaurantId: restaurant.id,
              restaurantName: restaurant.name,
              quantity: 1,
              selectedAddons,
              addonNote,
            },
          ];
        }
        const existing = prev.find((c) => c.cartKey === cartKey);
        if (existing) {
          return prev.map((c) => (c.cartKey === cartKey ? { ...c, quantity: c.quantity + 1 } : c));
        }
        pushToast('Added to cart', `${item.name} added`, 'success');
        return [
          ...prev,
          {
            cartKey,
            menuItem: item,
            restaurantId: restaurant.id,
            restaurantName: restaurant.name,
            quantity: 1,
            selectedAddons,
            addonNote,
          },
        ];
      });
    },
    [pushToast]
  );

  const updateCartQty = useCallback((cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.cartKey === cartKey ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const validateCoupon = useCallback(
    (
      code: string,
      subtotal: number,
      overrides?: { phone?: string; email?: string }
    ): { ok: boolean; coupon?: Coupon; error?: string } => {
      const clean = code.trim().toUpperCase();
      if (!clean) return { ok: false, error: 'Enter a coupon code.' };
      const coupon = data.coupons.find((c) => c.code.toUpperCase() === clean && c.isActive);
      if (!coupon) {
        return { ok: false, error: `Coupon "${clean}" is invalid or inactive.` };
      }
      if (subtotal < coupon.minOrder) {
        return { ok: false, error: `Add ₹${coupon.minOrder - subtotal} more to use ${coupon.code}.` };
      }

      const phone = overrides?.phone ?? (session?.role === 'customer' ? session.phone : undefined);
      const email = overrides?.email ?? (session?.role === 'customer' ? session.email : undefined);
      const identityKeys = buildIdentityKeys({ deviceId, phone, email });
      const phoneNorm = normalizePhoneDigits(phone);
      const emailNorm = normalizeEmail(email);

      if (coupon.singleUsePerUser) {
        const usedKeys = coupon.usedByKeys || [];
        const usedByLock = identityKeys.some((k) => usedKeys.includes(k));
        const usedInOrders = data.orders.some((o) => {
          if (o.status === 'cancelled' || o.couponCode?.toUpperCase() !== coupon.code.toUpperCase()) return false;
          if (o.deviceId && o.deviceId === deviceId) return true;
          if (phoneNorm.length >= 6 && normalizePhoneDigits(o.customerPhone) === phoneNorm) return true;
          if (emailNorm && normalizeEmail(o.customerEmail || o.customerId) === emailNorm) return true;
          return false;
        });
        if (usedByLock || usedInOrders) {
          return {
            ok: false,
            error: `${coupon.code} can only be used once per customer, mobile number, or device.`,
          };
        }
      }

      if (coupon.firstOrderOnly) {
        const hasPreviousOrder = data.orders.some((o) => {
          if (o.status === 'cancelled') return false;
          if (o.deviceId && o.deviceId === deviceId) return true;
          if (phoneNorm.length >= 6 && normalizePhoneDigits(o.customerPhone) === phoneNorm) return true;
          if (emailNorm && normalizeEmail(o.customerEmail || o.customerId) === emailNorm) return true;
          return false;
        });
        if (hasPreviousOrder) {
          return {
            ok: false,
            error: `${coupon.code} is valid only on your first order.`,
          };
        }
      }

      return { ok: true, coupon };
    },
    [data.coupons, data.orders, deviceId, session]
  );

  // Place Order
  const placeOrder = useCallback(
    (input: PlaceOrderInput): Order | null => {
      if (cart.length === 0) return null;
      if (session?.role !== 'customer') {
        pushToast('Login required', 'Please login with your name, email & mobile number to order.', 'alert');
        return null;
      }
      if (!input.paymentMethod) {
        pushToast('Select payment method', 'Please choose Cash on Delivery or Online payment.', 'alert');
        return null;
      }
      const cleanName = (input.customerName || session.name || '').trim();
      const cleanPhone = (input.customerPhone || session.phone || '').trim();
      if (!cleanName || normalizePhoneDigits(cleanPhone).length < 6) {
        pushToast('Details required', 'Please enter a valid name and mobile number.', 'alert');
        return null;
      }

      const restaurantId = cart[0].restaurantId;
      const rest = data.restaurants.find((r) => r.id === restaurantId);
      if (!rest) return null;

      const subtotal = cart.reduce((sum, c) => {
        const addonsTotal = c.selectedAddons.reduce((s, a) => s + a.price, 0);
        return sum + (c.menuItem.price + addonsTotal) * c.quantity;
      }, 0);

      let verifiedCoupon: Coupon | undefined;
      let verifiedDiscount = 0;
      if (input.couponCode) {
        const check = validateCoupon(input.couponCode, subtotal, {
          phone: cleanPhone,
          email: session.email,
        });
        if (!check.ok || !check.coupon) {
          pushToast('Coupon not valid', check.error || 'Could not apply coupon.', 'alert');
          return null;
        }
        verifiedCoupon = check.coupon;
        const raw =
          verifiedCoupon.discountType === 'flat'
            ? verifiedCoupon.value
            : Math.round((subtotal * verifiedCoupon.value) / 100);
        verifiedDiscount = Math.min(raw, verifiedCoupon.maxDiscount);
      }

      const packagingFee = Math.max(0, Math.round(Number(data.storeConfig.packagingFee) || 0));
      const taxAmount = Math.round((subtotal * data.storeConfig.taxPercent) / 100);
      const totalAmount = Math.max(0, subtotal + input.deliveryFee + packagingFee + taxAmount - verifiedDiscount);
      const commissionAmount = Math.round((subtotal * rest.commissionRate) / 100);
      const restaurantPayout = subtotal - commissionAmount;
      const orderNum = `ZHG-${Math.floor(4900 + Math.random() * 4900)}`;
      const todayKey = formatDateKey(0);
      const nowIso = new Date().toISOString();
      const identityKeys = buildIdentityKeys({
        deviceId,
        phone: cleanPhone,
        email: session.email,
      });

      const newOrder: Order = {
        id: `ord-${Date.now()}`,
        orderNumber: orderNum,
        customerId: session.email,
        customerEmail: session.email,
        customerName: cleanName,
        customerPhone: cleanPhone,
        deviceId,
        restaurantId: rest.id,
        restaurantName: rest.name,
        restaurantPhone: rest.ownerPhone,
        deliveryAddress: input.deliveryAddress,
        items: cart.map((c) => {
          const addonsTotal = c.selectedAddons.reduce((s, a) => s + a.price, 0);
          return {
            menuItemId: c.menuItem.id,
            name: c.menuItem.name,
            basePrice: c.menuItem.price,
            price: c.menuItem.price + addonsTotal,
            quantity: c.quantity,
            isVeg: c.menuItem.isVeg,
            selectedAddons: c.selectedAddons,
            includes: c.menuItem.includes,
            addonNote: c.addonNote,
            imageUrl: c.menuItem.imageUrl,
          };
        }),
        subtotal,
        deliveryFee: input.deliveryFee,
        packagingFee,
        taxAmount,
        discountAmount: verifiedDiscount,
        couponCode: verifiedCoupon?.code,
        totalAmount,
        commissionAmount,
        restaurantPayout,
        paymentMethod: input.paymentMethod,
        status: 'placed',
        rider: undefined,
        riderProgress: 5,
        prepTimeMins: calculatePrepTimeMins(cart, subtotal),
        etaMinutes: Math.max(rest.deliveryTimeMins, calculatePrepTimeMins(cart, subtotal) + 12),
        notes: input.notes,
        dateKey: todayKey,
        placedAt: nowIso,
        updatedAt: nowIso,
      };

      mutateData((prev) => {
        const existingPayout = prev.payouts.find(
          (p) => p.restaurantId === rest.id && p.dateKey === todayKey
        );
        const nextPayouts = existingPayout
          ? prev.payouts.map((p) =>
              p.id === existingPayout.id
                ? {
                    ...p,
                    orderCount: p.orderCount + 1,
                    grossSales: p.grossSales + subtotal,
                    commissionDeducted: p.commissionDeducted + commissionAmount,
                    netPayout: p.netPayout + restaurantPayout,
                  }
                : p
            )
          : [
              {
                id: `pay-${Date.now()}`,
                restaurantId: rest.id,
                restaurantName: rest.name,
                dateKey: todayKey,
                orderCount: 1,
                grossSales: subtotal,
                commissionDeducted: commissionAmount,
                netPayout: restaurantPayout,
                status: 'pending' as const,
              },
              ...prev.payouts,
            ];

        const nextCoupons = verifiedCoupon
          ? prev.coupons.map((c) =>
              c.id === verifiedCoupon!.id
                ? {
                    ...c,
                    usedByKeys: Array.from(new Set([...(c.usedByKeys || []), ...identityKeys])),
                  }
                : c
            )
          : prev.coupons;

        const cleanEmail = normalizeEmail(session.email);
        const cleanPhoneNorm = normalizePhoneDigits(cleanPhone);
        const existingCust = prev.customers.find(
          (cu) =>
            normalizeEmail(cu.email) === cleanEmail ||
            (cleanPhoneNorm.length >= 6 && normalizePhoneDigits(cu.phone) === cleanPhoneNorm)
        );
        const parsedAddr: SavedAddress = {
          id: `addr-ord-${Date.now()}`,
          label: 'Other',
          line1: input.deliveryAddress,
          area: '',
          city: '',
          pincode: '',
        };
        const nextCustomers: CustomerRecord[] = existingCust
          ? prev.customers.map((cu) => {
              if (cu.id !== existingCust.id) return cu;
              const addrExists = cu.addresses.some(
                (a) => `${a.line1}, ${a.area}, ${a.city} - ${a.pincode}` === input.deliveryAddress || a.line1 === input.deliveryAddress
              );
              return {
                ...cu,
                name: cleanName,
                email: cleanEmail || cu.email,
                phone: cleanPhone,
                deviceId,
                addresses: addrExists ? cu.addresses : [parsedAddr, ...cu.addresses],
                totalOrders: cu.totalOrders + 1,
                totalSpent: cu.totalSpent + totalAmount,
                lastSeenAt: nowIso,
              };
            })
          : [
              {
                id: `cust-${Date.now()}`,
                name: cleanName,
                email: cleanEmail,
                phone: cleanPhone,
                addresses: [parsedAddr],
                deviceId,
                totalOrders: 1,
                totalSpent: totalAmount,
                createdAt: nowIso,
                lastSeenAt: nowIso,
              },
              ...prev.customers,
            ];

        const restNotif: AppNotification = {
          id: `notif-${Date.now()}-r`,
          recipientRole: 'restaurant',
          restaurantId: rest.id,
          title: `New Order ${orderNum}`,
          message: `${newOrder.customerName} placed a ₹${totalAmount} order (${newOrder.items.length} items).`,
          orderId: newOrder.id,
          isRead: false,
          createdAt: nowIso,
        };

        return {
          ...prev,
          orders: [newOrder, ...prev.orders],
          payouts: nextPayouts,
          coupons: nextCoupons,
          customers: nextCustomers,
          notifications: [restNotif, ...prev.notifications],
        };
      });

      setCart([]);
      pushToast(`Order ${orderNum} Placed`, `${rest.name} has been notified.`, 'success');
      return newOrder;
    },
    [
      cart,
      data.restaurants,
      data.storeConfig.packagingFee,
      data.storeConfig.taxPercent,
      deviceId,
      mutateData,
      pushToast,
      session,
      validateCoupon,
    ]
  );

  // Reviews & Complaints
  const submitReview = useCallback(
    (input: {
      orderId: string;
      orderNumber: string;
      restaurantId: string;
      restaurantName: string;
      customerName: string;
      rating: number;
      comment: string;
    }) => {
      const review: Review = {
        id: `rev-${Date.now()}`,
        ...input,
        createdAt: new Date().toISOString(),
      };
      mutateData((prev) => {
        const nextReviews = [review, ...prev.reviews];
        const restReviews = nextReviews.filter((r) => r.restaurantId === input.restaurantId);
        const avg = restReviews.reduce((s, r) => s + r.rating, 0) / restReviews.length;
        return {
          ...prev,
          reviews: nextReviews,
          restaurants: prev.restaurants.map((r) =>
            r.id === input.restaurantId
              ? { ...r, rating: Number(avg.toFixed(1)), reviewCount: r.reviewCount + 1 }
              : r
          ),
          notifications: [
            {
              id: `notif-${Date.now()}-rev`,
              recipientRole: 'restaurant',
              restaurantId: input.restaurantId,
              title: `New ${input.rating}-star review`,
              message: `${input.customerName} reviewed order ${input.orderNumber}.`,
              isRead: false,
              createdAt: new Date().toISOString(),
            },
            ...prev.notifications,
          ],
        };
      });
      pushToast('Review submitted', 'Thank you for rating your order!', 'success');
    },
    [mutateData, pushToast]
  );

  const replyToReview = useCallback(
    (reviewId: string, reply: string) => {
      mutateData((prev) => ({
        ...prev,
        reviews: prev.reviews.map((r) =>
          r.id === reviewId ? { ...r, restaurantReply: reply.trim() } : r
        ),
      }));
      pushToast('Reply posted', 'Your response is visible to customers.', 'success');
    },
    [mutateData, pushToast]
  );

  const submitComplaint = useCallback(
    (input: AddComplaintInput) => {
      const nowIso = new Date().toISOString();
      const complaint: Complaint = {
        id: `cmp-${Date.now()}`,
        ...input,
        status: 'open',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      mutateData((prev) => ({
        ...prev,
        complaints: [complaint, ...prev.complaints],
        notifications: [
          {
            id: `notif-${Date.now()}-ca`,
            recipientRole: 'admin',
            title: `New Complaint: ${input.category}`,
            message: `${input.customerName} reported an issue${input.orderNumber ? ` on ${input.orderNumber}` : ''}.`,
            isRead: false,
            createdAt: nowIso,
          },
          ...(input.restaurantId
            ? [
                {
                  id: `notif-${Date.now()}-cr`,
                  recipientRole: 'restaurant' as const,
                  restaurantId: input.restaurantId,
                  title: `Customer Complaint: ${input.category}`,
                  message: `${input.customerName} raised an issue${input.orderNumber ? ` on ${input.orderNumber}` : ''}.`,
                  isRead: false,
                  createdAt: nowIso,
                },
              ]
            : []),
          ...prev.notifications,
        ],
      }));
      pushToast('Complaint sent to Zhingat', 'Shared with both Zhingat Admin and the restaurant.', 'alert');
    },
    [mutateData, pushToast]
  );

  const updateComplaintStatus = useCallback(
    (complaintId: string, status: ComplaintStatus, resolutionNote?: string) => {
      mutateData((prev) => ({
        ...prev,
        complaints: prev.complaints.map((c) =>
          c.id === complaintId
            ? {
                ...c,
                status,
                resolutionNote: resolutionNote !== undefined ? resolutionNote : c.resolutionNote,
                updatedAt: new Date().toISOString(),
              }
            : c
        ),
      }));
      pushToast('Complaint updated', `Marked as ${status.replace('_', ' ')}.`, 'success');
    },
    [mutateData, pushToast]
  );

  const issueComplaintRefund = useCallback(
    (complaintId: string, refundAmount: number, reason: string): { ok: boolean; error?: string } => {
      const target = data.complaints.find((c) => c.id === complaintId);
      if (!target) return { ok: false, error: 'Complaint not found.' };
      if (!target.restaurantId) {
        return { ok: false, error: 'This complaint is not linked to a specific restaurant.' };
      }
      if (target.refundDeducted) {
        return { ok: false, error: 'Refund has already been deducted from payout for this complaint.' };
      }
      const cleanAmt = Math.round(Number(refundAmount) || 0);
      if (cleanAmt <= 0) {
        return { ok: false, error: 'Enter a valid refund amount greater than ₹0.' };
      }
      const cleanReason = reason.trim() || `${target.category} refund`;
      const nowIso = new Date().toISOString();
      const matchedOrder = target.orderId
        ? data.orders.find((o) => o.id === target.orderId)
        : target.orderNumber
        ? data.orders.find((o) => o.orderNumber === target.orderNumber)
        : undefined;
      const targetDateKey = matchedOrder?.dateKey || formatDateKey(0);
      const rest = data.restaurants.find((r) => r.id === target.restaurantId);
      const restName = target.restaurantName || rest?.name || 'Restaurant';
      const refundRemark = `Refund to ${target.customerName}${target.orderNumber ? ` (${target.orderNumber})` : ''}: ${cleanReason}`;

      let usedPayoutId = '';

      mutateData((prev) => {
        const restPayouts = prev.payouts.filter((p) => p.restaurantId === target.restaurantId);
        // Prefer pending payout for that order date, otherwise latest pending payout, else create one for today
        const pendingSameDate = restPayouts.find(
          (p) => p.dateKey === targetDateKey && p.status !== 'settled'
        );
        const latestPending = restPayouts
          .filter((p) => p.status !== 'settled')
          .sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0];
        const chosenPayout = pendingSameDate || latestPending;

        let nextPayouts: PayoutSettlement[];
        if (chosenPayout) {
          usedPayoutId = chosenPayout.id;
          nextPayouts = prev.payouts.map((p) => {
            if (p.id !== chosenPayout.id) return p;
            const nextAdj = (p.adjustmentAmount || 0) - cleanAmt;
            const nextRemark = p.adjustmentRemark
              ? `${p.adjustmentRemark} | ${refundRemark}`
              : refundRemark;
            return {
              ...p,
              adjustmentAmount: nextAdj,
              adjustmentRemark: nextRemark,
              adjustedAt: nowIso,
              netPayout: Math.max(0, p.grossSales - p.commissionDeducted + nextAdj),
            };
          });
        } else {
          usedPayoutId = `pay-ref-${Date.now()}`;
          const newPayout: PayoutSettlement = {
            id: usedPayoutId,
            restaurantId: target.restaurantId!,
            restaurantName: restName,
            dateKey: formatDateKey(0),
            orderCount: 0,
            grossSales: 0,
            commissionDeducted: 0,
            adjustmentAmount: -cleanAmt,
            adjustmentRemark: refundRemark,
            adjustedAt: nowIso,
            netPayout: 0,
            status: 'pending',
          };
          nextPayouts = [newPayout, ...prev.payouts];
        }

        const resolutionLine = `Refund of ₹${cleanAmt} issued to ${target.customerName} & auto-deducted from payout (${cleanReason}).`;

        return {
          ...prev,
          payouts: nextPayouts,
          complaints: prev.complaints.map((c) =>
            c.id === complaintId
              ? {
                  ...c,
                  status: 'resolved',
                  resolutionNote: resolutionLine,
                  refundAmount: cleanAmt,
                  refundReason: cleanReason,
                  refundDeducted: true,
                  refundPayoutId: usedPayoutId,
                  refundedAt: nowIso,
                  updatedAt: nowIso,
                }
              : c
          ),
          notifications: [
            {
              id: `notif-${Date.now()}-ref-r`,
              recipientRole: 'restaurant',
              restaurantId: target.restaurantId,
              title: `Refund Deducted (−₹${cleanAmt})${target.orderNumber ? ` · ${target.orderNumber}` : ''}`,
              message: `${refundRemark}. This amount has been automatically adjusted from your payout.`,
              isRead: false,
              createdAt: nowIso,
            },
            {
              id: `notif-${Date.now()}-ref-a`,
              recipientRole: 'admin',
              title: `Refund Auto-Deducted · ${restName}`,
              message: `−₹${cleanAmt} deducted from payout for ${target.customerName} (${cleanReason}).`,
              isRead: false,
              createdAt: nowIso,
            },
            ...prev.notifications,
          ],
        };
      });

      pushToast(
        `₹${cleanAmt} Refund Deducted`,
        `Auto-deducted from ${restName}'s payout with remark.`,
        'success'
      );
      return { ok: true };
    },
    [data.complaints, data.orders, data.payouts, data.restaurants, mutateData, pushToast]
  );

  // Favorites & Addresses
  const toggleFavorite = useCallback((restaurantId: string) => {
    setFavorites((prev) =>
      prev.includes(restaurantId) ? prev.filter((id) => id !== restaurantId) : [...prev, restaurantId]
    );
  }, []);

  const addAddress = useCallback(
    (addr: Omit<SavedAddress, 'id'>) => {
      const created: SavedAddress = { ...addr, id: `addr-${Date.now()}` };
      mutateData((prev) => ({
        ...prev,
        addresses: [created, ...prev.addresses],
        customers:
          session?.role === 'customer'
            ? prev.customers.map((cu) =>
                normalizeEmail(cu.email) === normalizeEmail(session.email)
                  ? {
                      ...cu,
                      addresses: [created, ...cu.addresses],
                      lastSeenAt: new Date().toISOString(),
                    }
                  : cu
              )
            : prev.customers,
      }));
      pushToast('Address saved', `${addr.label} address added.`, 'success');
    },
    [mutateData, pushToast, session]
  );

  const removeAddress = useCallback(
    (id: string) => {
      mutateData((prev) => ({
        ...prev,
        addresses: prev.addresses.filter((a) => a.id !== id),
      }));
    },
    [mutateData]
  );

  // Restaurant Registration
  const registerRestaurant = useCallback(
    (input: RegisterRestaurantInput): Restaurant => {
      const nowIso = new Date().toISOString();
      const newRest: Restaurant = {
        id: `rest-${Date.now()}`,
        name: input.name.trim(),
        ownerName: input.ownerName.trim(),
        ownerEmail: input.ownerEmail.trim().toLowerCase(),
        ownerPhone: input.ownerPhone.trim(),
        password: input.password,
        cuisine: input.cuisine.length ? input.cuisine : ['Indian'],
        address: input.address.trim(),
        city: input.city.trim(),
        fssaiLicense: input.fssaiLicense.trim(),
        fssaiDocUrl: input.fssaiDocUrl || undefined,
        fssaiDocName: input.fssaiDocName || undefined,
        gstNumber: input.gstNumber?.trim() || undefined,
        panNumber: input.panNumber?.trim().toUpperCase() || undefined,
        panDocUrl: input.panDocUrl || undefined,
        panDocName: input.panDocName || undefined,
        aadhaarNumber: input.aadhaarNumber?.replace(/\s+/g, '') || undefined,
        aadhaarDocUrl: input.aadhaarDocUrl || undefined,
        aadhaarDocName: input.aadhaarDocName || undefined,
        bankAccountHolder: input.bankAccountHolder?.trim() || undefined,
        bankNameVerified: Boolean(input.bankNameVerified),
        bankName: input.bankName?.trim() || undefined,
        bankAccountNumber: input.bankAccountNumber?.trim() || undefined,
        bankIfsc: input.bankIfsc?.trim().toUpperCase() || undefined,
        bankBranch: input.bankBranch?.trim() || undefined,
        upiId: input.upiId?.trim() || undefined,
        menuCategories: ['Main Course', 'Starters', 'Drinks'],
        coverImage: input.coverImage,
        rating: 4.5,
        reviewCount: 0,
        deliveryTimeMins: input.deliveryTimeMins || 30,
        costForTwo: input.costForTwo || 400,
        distanceKm: 1.9,
        isPureVeg: input.isPureVeg,
        isOpen: true,
        status: 'pending',
        commissionRate: data.storeConfig.defaultCommissionRate,
        openingHours: '10:00 AM – 11:00 PM',
        createdAt: nowIso,
      };

      mutateData((prev) => ({
        ...prev,
        restaurants: [newRest, ...prev.restaurants],
        notifications: [
          {
            id: `notif-${Date.now()}-a`,
            recipientRole: 'admin',
            title: 'New Restaurant Pending Approval',
            message: `${newRest.name} (${newRest.city}) by ${newRest.ownerName} submitted for review.`,
            isRead: false,
            createdAt: nowIso,
          },
          ...prev.notifications,
        ],
      }));

      setSession({
        role: 'restaurant',
        name: newRest.ownerName,
        email: newRest.ownerEmail,
        phone: newRest.ownerPhone,
        restaurantId: newRest.id,
      });

      pushToast('Registration Submitted', `${newRest.name} is sent to Admin for verification.`, 'success');
      return newRest;
    },
    [data.storeConfig.defaultCommissionRate, mutateData, pushToast]
  );

  const toggleRestaurantOpen = useCallback(
    (restaurantId: string) => {
      mutateData((prev) => ({
        ...prev,
        restaurants: prev.restaurants.map((r) =>
          r.id === restaurantId ? { ...r, isOpen: !r.isOpen } : r
        ),
      }));
    },
    [mutateData]
  );

  const updateRestaurantProfile = useCallback(
    (restaurantId: string, patch: Partial<Restaurant>) => {
      mutateData((prev) => ({
        ...prev,
        restaurants: prev.restaurants.map((r) =>
          r.id === restaurantId ? { ...r, ...patch } : r
        ),
      }));
      pushToast('Shop updated', 'Restaurant details saved and live.', 'success');
    },
    [mutateData, pushToast]
  );

  // Menu CRUD
  const addMenuItem = useCallback(
    (item: Omit<MenuItem, 'id'>): MenuItem => {
      const created: MenuItem = { ...item, id: `dish-${Date.now()}` };
      mutateData((prev) => ({
        ...prev,
        menuItems: [created, ...prev.menuItems],
        restaurants: prev.restaurants.map((r) => {
          if (r.id !== item.restaurantId) return r;
          const existing = r.menuCategories || [];
          if (existing.some((c) => c.toLowerCase() === item.category.trim().toLowerCase())) return r;
          return { ...r, menuCategories: [...existing, item.category.trim()] };
        }),
      }));
      pushToast('Dish added', `${created.name} is now live on the menu.`, 'success');
      return created;
    },
    [mutateData, pushToast]
  );

  const updateMenuItem = useCallback(
    (id: string, patch: Partial<MenuItem>) => {
      mutateData((prev) => ({
        ...prev,
        menuItems: prev.menuItems.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      }));
      pushToast('Menu updated', 'Item changes are live for customers.', 'success');
    },
    [mutateData, pushToast]
  );

  const deleteMenuItem = useCallback(
    (id: string) => {
      mutateData((prev) => ({
        ...prev,
        menuItems: prev.menuItems.filter((m) => m.id !== id),
      }));
      pushToast('Dish deleted', 'Food item permanently removed.', 'default');
    },
    [mutateData, pushToast]
  );

  const toggleMenuItemAvailability = useCallback(
    (id: string) => {
      mutateData((prev) => ({
        ...prev,
        menuItems: prev.menuItems.map((m) =>
          m.id === id ? { ...m, isAvailable: !m.isAvailable } : m
        ),
      }));
    },
    [mutateData]
  );

  const addMenuCategory = useCallback(
    (restaurantId: string, categoryName: string) => {
      const clean = categoryName.trim();
      if (!clean) return;
      mutateData((prev) => ({
        ...prev,
        restaurants: prev.restaurants.map((r) => {
          if (r.id !== restaurantId) return r;
          const existing = r.menuCategories || [];
          if (existing.some((c) => c.toLowerCase() === clean.toLowerCase())) return r;
          return { ...r, menuCategories: [...existing, clean] };
        }),
      }));
      pushToast('Category added', `"${clean}" is ready for items.`, 'success');
    },
    [mutateData, pushToast]
  );

  const renameMenuCategory = useCallback(
    (restaurantId: string, oldName: string, newName: string) => {
      const clean = newName.trim();
      if (!clean || clean === oldName) return;
      mutateData((prev) => ({
        ...prev,
        restaurants: prev.restaurants.map((r) => {
          if (r.id !== restaurantId) return r;
          const list = r.menuCategories || [];
          const next = list.map((c) => (c === oldName ? clean : c));
          if (!next.includes(clean)) next.push(clean);
          return { ...r, menuCategories: Array.from(new Set(next)) };
        }),
        menuItems: prev.menuItems.map((m) =>
          m.restaurantId === restaurantId && m.category === oldName ? { ...m, category: clean } : m
        ),
      }));
      pushToast('Category renamed', `Updated to "${clean}".`, 'success');
    },
    [mutateData, pushToast]
  );

  const deleteMenuCategory = useCallback(
    (restaurantId: string, categoryName: string) => {
      mutateData((prev) => ({
        ...prev,
        restaurants: prev.restaurants.map((r) =>
          r.id === restaurantId
            ? { ...r, menuCategories: (r.menuCategories || []).filter((c) => c !== categoryName) }
            : r
        ),
        menuItems: prev.menuItems.filter(
          (m) => !(m.restaurantId === restaurantId && m.category === categoryName)
        ),
      }));
      pushToast('Category deleted', `"${categoryName}" and its items were removed.`, 'default');
    },
    [mutateData, pushToast]
  );

  // Order Status
  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) => {
      const meta = STATUS_PROGRESS[status];
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      mutateData((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          const prepMins = o.prepTimeMins || calculatePrepTimeMins(o.items, o.subtotal);
          const isAccepting = status === 'confirmed' && !o.acceptedAt;
          const isReady = status === 'ready' && !o.readyAt;
          return {
            ...o,
            status,
            prepTimeMins: prepMins,
            acceptedAt: isAccepting ? nowIso : o.acceptedAt,
            prepDeadlineAt: isAccepting
              ? new Date(nowMs + prepMins * 60 * 1000).toISOString()
              : o.prepDeadlineAt,
            readyAt: isReady ? nowIso : o.readyAt,
            riderProgress: meta.progress,
            etaMinutes: meta.eta,
            updatedAt: nowIso,
          };
        }),
      }));
      pushToast('Order status updated', `Marked as ${status.replace(/_/g, ' ')}.`, 'success');
    },
    [mutateData, pushToast]
  );

  const assignOrderRider = useCallback(
    (
      orderId: string,
      rider: { name: string; phone: string; vehicle?: string } | null
    ) => {
      const target = data.orders.find((o) => o.id === orderId);
      if (!target) return;
      const nowIso = new Date().toISOString();
      const cleanRider =
        rider && rider.name.trim() && rider.phone.trim()
          ? {
              name: rider.name.trim(),
              phone: rider.phone.trim(),
              vehicle: rider.vehicle?.trim() || 'Rapido Delivery',
              rating: 4.8,
            }
          : undefined;

      mutateData((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId ? { ...o, rider: cleanRider, updatedAt: nowIso } : o
        ),
        notifications: cleanRider
          ? [
              {
                id: `notif-${Date.now()}-rider-r`,
                recipientRole: 'restaurant' as const,
                restaurantId: target.restaurantId,
                title: `Rider Assigned · ${target.orderNumber}`,
                message: `${cleanRider.name} (${cleanRider.phone}) · ${cleanRider.vehicle} assigned for pickup.`,
                orderId: target.id,
                isRead: false,
                createdAt: nowIso,
              },
              {
                id: `notif-${Date.now()}-rider-c`,
                recipientRole: 'customer' as const,
                title: `Rider Assigned · ${target.orderNumber}`,
                message: `${cleanRider.name} (${cleanRider.phone}) will deliver your order.`,
                orderId: target.id,
                isRead: false,
                createdAt: nowIso,
              },
              ...prev.notifications,
            ]
          : prev.notifications,
      }));
      if (cleanRider) {
        pushToast(
          'Rider assigned',
          `${cleanRider.name} (${cleanRider.phone}) is now visible to restaurant & customer.`,
          'success'
        );
      } else {
        pushToast('Rider removed', 'Order shows Assigning rider soon.', 'default');
      }
    },
    [data.orders, mutateData, pushToast]
  );

  const triggerPrepDelayAlert = useCallback(
    (orderId: string) => {
      const target = data.orders.find((o) => o.id === orderId);
      if (!target || target.delayAlertSent || target.status === 'ready' || target.status === 'delivered' || target.status === 'cancelled') {
        return;
      }
      const nowIso = new Date().toISOString();
      mutateData((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId ? { ...o, delayAlertSent: true, updatedAt: nowIso } : o
        ),
        notifications: [
          {
            id: `notif-${Date.now()}-delay-r`,
            recipientRole: 'restaurant' as const,
            restaurantId: target.restaurantId,
            title: `Delivery Delay Alert · ${target.orderNumber}`,
            message: `Preparation timer finished! Please mark ${target.orderNumber} as Order Ready immediately.`,
            orderId: target.id,
            isRead: false,
            createdAt: nowIso,
          },
          {
            id: `notif-${Date.now()}-delay-a`,
            recipientRole: 'admin' as const,
            title: `Kitchen Delay · ${target.orderNumber}`,
            message: `${target.restaurantName} exceeded its ${target.prepTimeMins || 15} min prep timer.`,
            orderId: target.id,
            isRead: false,
            createdAt: nowIso,
          },
          ...prev.notifications,
        ],
      }));
      pushToast(
        `Order ${target.orderNumber} Delayed!`,
        'Prep time ended. Please mark Order Ready immediately.',
        'alert'
      );
    },
    [data.orders, mutateData, pushToast]
  );

  const advanceOrderTracking = useCallback(
    (orderId: string) => {
      const order = data.orders.find((o) => o.id === orderId);
      if (!order) return;
      const next = NEXT_STATUS[order.status];
      if (!next) return;
      updateOrderStatus(orderId, next);
    },
    [data.orders, updateOrderStatus]
  );

  // Admin Approvals, Deletes & A-to-Z CMS
  const approveRestaurant = useCallback(
    (restaurantId: string) => {
      const rest = data.restaurants.find((r) => r.id === restaurantId);
      if (!rest) return;
      mutateData((prev) => ({
        ...prev,
        restaurants: prev.restaurants.map((r) =>
          r.id === restaurantId ? { ...r, status: 'approved', rejectionReason: undefined } : r
        ),
        notifications: [
          {
            id: `notif-${Date.now()}-ok`,
            recipientRole: 'restaurant',
            restaurantId,
            title: 'Shop Approved & Live!',
            message: `${rest.name} is now live on the customer app.`,
            isRead: false,
            createdAt: new Date().toISOString(),
          },
          ...prev.notifications,
        ],
      }));
      pushToast('Restaurant Approved', `${rest.name} is now live.`, 'success');
    },
    [data.restaurants, mutateData, pushToast]
  );

  const rejectRestaurant = useCallback(
    (restaurantId: string, reason: string) => {
      const rest = data.restaurants.find((r) => r.id === restaurantId);
      if (!rest) return;
      mutateData((prev) => ({
        ...prev,
        restaurants: prev.restaurants.map((r) =>
          r.id === restaurantId ? { ...r, status: 'rejected', rejectionReason: reason } : r
        ),
        notifications: [
          {
            id: `notif-${Date.now()}-rej`,
            recipientRole: 'restaurant',
            restaurantId,
            title: 'Approval Needs Changes',
            message: `Admin feedback: ${reason}`,
            isRead: false,
            createdAt: new Date().toISOString(),
          },
          ...prev.notifications,
        ],
      }));
      pushToast('Restaurant Rejected', `Sent review notes to ${rest.name}.`, 'default');
    },
    [data.restaurants, mutateData, pushToast]
  );

  const suspendRestaurant = useCallback(
    (restaurantId: string) => {
      mutateData((prev) => ({
        ...prev,
        restaurants: prev.restaurants.map((r) =>
          r.id === restaurantId ? { ...r, status: 'suspended' } : r
        ),
      }));
      pushToast('Restaurant Suspended', 'Hidden from customers.', 'default');
    },
    [mutateData, pushToast]
  );

  const reactivateRestaurant = useCallback(
    (restaurantId: string) => {
      mutateData((prev) => ({
        ...prev,
        restaurants: prev.restaurants.map((r) =>
          r.id === restaurantId ? { ...r, status: 'approved' } : r
        ),
      }));
      pushToast('Restaurant Reactivated', 'Live again on the customer app.', 'success');
    },
    [mutateData, pushToast]
  );

  const deleteRestaurant = useCallback(
    (restaurantId: string) => {
      mutateData((prev) => ({
        ...prev,
        restaurants: prev.restaurants.filter((r) => r.id !== restaurantId),
        menuItems: prev.menuItems.filter((m) => m.restaurantId !== restaurantId),
      }));
      pushToast('Restaurant Deleted', 'Shop and its menu items were removed.', 'default');
    },
    [mutateData, pushToast]
  );

  const deleteOrder = useCallback(
    (orderId: string) => {
      mutateData((prev) => ({
        ...prev,
        orders: prev.orders.filter((o) => o.id !== orderId),
      }));
      pushToast('Order Deleted', 'Order record removed permanently.', 'default');
    },
    [mutateData, pushToast]
  );

  const deleteReview = useCallback(
    (reviewId: string) => {
      mutateData((prev) => ({
        ...prev,
        reviews: prev.reviews.filter((r) => r.id !== reviewId),
      }));
      pushToast('Review Deleted', 'Review removed from the storefront.', 'default');
    },
    [mutateData, pushToast]
  );

  const deleteComplaint = useCallback(
    (complaintId: string) => {
      mutateData((prev) => ({
        ...prev,
        complaints: prev.complaints.filter((c) => c.id !== complaintId),
      }));
      pushToast('Complaint Deleted', 'Complaint removed permanently.', 'default');
    },
    [mutateData, pushToast]
  );

  const deletePayout = useCallback(
    (payoutId: string) => {
      mutateData((prev) => ({
        ...prev,
        payouts: prev.payouts.filter((p) => p.id !== payoutId),
      }));
      pushToast('Payout deleted', 'Settlement record removed permanently.', 'default');
    },
    [mutateData, pushToast]
  );

  const deleteCustomer = useCallback(
    (customerId: string) => {
      mutateData((prev) => ({
        ...prev,
        customers: prev.customers.filter((c) => c.id !== customerId),
      }));
      pushToast('Customer deleted', 'Customer record removed from Admin directory.', 'default');
    },
    [mutateData, pushToast]
  );

  const adjustPayout = useCallback(
    (payoutId: string, adjustmentAmount: number, remark: string) => {
      const target = data.payouts.find((p) => p.id === payoutId);
      if (!target) return;
      const cleanAdj = Math.round(Number(adjustmentAmount) || 0);
      const cleanRemark = remark.trim() || (cleanAdj < 0 ? 'Deduction by Zhingat Admin' : 'Adjustment by Zhingat Admin');
      const nowIso = new Date().toISOString();
      const nextNet = Math.max(0, target.grossSales - target.commissionDeducted + cleanAdj);
      const label = cleanAdj < 0 ? `−₹${Math.abs(cleanAdj)}` : cleanAdj > 0 ? `+₹${cleanAdj}` : '₹0';

      mutateData((prev) => ({
        ...prev,
        payouts: prev.payouts.map((p) =>
          p.id === payoutId
            ? {
                ...p,
                adjustmentAmount: cleanAdj,
                adjustmentRemark: cleanAdj === 0 ? undefined : cleanRemark,
                adjustedAt: nowIso,
                netPayout: Math.max(0, p.grossSales - p.commissionDeducted + cleanAdj),
              }
            : p
        ),
        notifications: [
          {
            id: `notif-${Date.now()}-adj`,
            recipientRole: 'restaurant',
            restaurantId: target.restaurantId,
            title: `Payout Adjusted (${label}) · ${target.dateKey}`,
            message: `${cleanRemark} — Updated net payout: ₹${nextNet.toLocaleString('en-IN')}.`,
            isRead: false,
            createdAt: nowIso,
          },
          ...prev.notifications,
        ],
      }));
      pushToast('Payout adjusted', `${label} saved with remark. Restaurant notified.`, 'success');
    },
    [data.payouts, mutateData, pushToast]
  );

  const settlePayout = useCallback(
    (payoutId: string) => {
      const utr = `ZHG${Date.now().toString().slice(-10)}`;
      mutateData((prev) => ({
        ...prev,
        payouts: prev.payouts.map((p) =>
          p.id === payoutId
            ? { ...p, status: 'settled', utrReference: utr, settledAt: new Date().toISOString() }
            : p
        ),
      }));
      pushToast('Payout Settled', `UTR ${utr} recorded.`, 'success');
    },
    [mutateData, pushToast]
  );

  const updateStoreConfig = useCallback(
    (patch: Partial<StoreConfig>) => {
      mutateData((prev) => ({
        ...prev,
        storeConfig: { ...prev.storeConfig, ...patch },
      }));
      pushToast('Store updated', 'Changes are now live across the app.', 'success');
    },
    [mutateData, pushToast]
  );

  const addCoupon = useCallback(
    (coupon: Omit<Coupon, 'id'>) => {
      const cleanCode = coupon.code.trim().toUpperCase();
      if (!cleanCode) return;
      mutateData((prev) => ({
        ...prev,
        coupons: [
          {
            ...coupon,
            id: `cpn-${Date.now()}`,
            code: cleanCode,
            singleUsePerUser: coupon.singleUsePerUser ?? true,
            firstOrderOnly: coupon.firstOrderOnly ?? false,
            usedByKeys: [],
          },
          ...prev.coupons,
        ],
      }));
      pushToast('Coupon created', `Code ${cleanCode} is now active.`, 'success');
    },
    [mutateData, pushToast]
  );

  const updateCoupon = useCallback(
    (id: string, patch: Partial<Coupon>) => {
      mutateData((prev) => ({
        ...prev,
        coupons: prev.coupons.map((c) =>
          c.id === id
            ? { ...c, ...patch, code: patch.code ? patch.code.trim().toUpperCase() : c.code }
            : c
        ),
      }));
      pushToast('Coupon updated', 'Coupon changes are live.', 'success');
    },
    [mutateData, pushToast]
  );

  const resetCouponUsage = useCallback(
    (id: string) => {
      mutateData((prev) => ({
        ...prev,
        coupons: prev.coupons.map((c) => (c.id === id ? { ...c, usedByKeys: [] } : c)),
      }));
      pushToast('Usage reset', 'Customers can now redeem this coupon again.', 'success');
    },
    [mutateData, pushToast]
  );

  const deleteCoupon = useCallback(
    (id: string) => {
      mutateData((prev) => ({
        ...prev,
        coupons: prev.coupons.filter((c) => c.id !== id),
      }));
      pushToast('Coupon deleted', 'Promo code removed.', 'default');
    },
    [mutateData, pushToast]
  );

  const addInspirationItem = useCallback(
    (item: Omit<InspirationItem, 'id'>) => {
      mutateData((prev) => ({
        ...prev,
        inspirationItems: [
          ...prev.inspirationItems,
          { ...item, id: `insp-${Date.now()}`, name: item.name.trim(), keyword: item.keyword.trim() || item.name.trim() },
        ],
      }));
      pushToast('Category tile added', `${item.name} added to customer storefront.`, 'success');
    },
    [mutateData, pushToast]
  );

  const updateInspirationItem = useCallback(
    (id: string, patch: Partial<InspirationItem>) => {
      mutateData((prev) => ({
        ...prev,
        inspirationItems: prev.inspirationItems.map((it) => (it.id === id ? { ...it, ...patch } : it)),
      }));
      pushToast('Category tile updated', 'Changes are live on the storefront.', 'success');
    },
    [mutateData, pushToast]
  );

  const deleteInspirationItem = useCallback(
    (id: string) => {
      mutateData((prev) => ({
        ...prev,
        inspirationItems: prev.inspirationItems.filter((it) => it.id !== id),
      }));
      pushToast('Category tile removed', 'Item removed from Inspiration row.', 'default');
    },
    [mutateData, pushToast]
  );

  const updateAdminPassword = useCallback(
    (currentPassword: string, newPassword: string, newEmail?: string) => {
      if (currentPassword !== data.adminCredentials.password) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
      if (newPassword.trim().length < 6) {
        return { ok: false, error: 'New password must be at least 6 characters.' };
      }
      const nextEmail = newEmail?.trim().toLowerCase() || data.adminCredentials.email;
      mutateData((prev) => ({
        ...prev,
        adminCredentials: { email: nextEmail, password: newPassword.trim() },
      }));
      setSession((prev) => (prev?.role === 'admin' ? { ...prev, email: nextEmail } : prev));
      pushToast('Admin password updated', 'Use your new password next time you sign in.', 'success');
      return { ok: true };
    },
    [data.adminCredentials.email, data.adminCredentials.password, mutateData, pushToast]
  );

  const refreshState = useCallback(() => {
    const fresh = loadState();
    setData(fresh);
    pushToast('Data refreshed', 'Latest orders, shops, and menus synced.', 'success');
  }, [pushToast]);

  const markRoleNotificationsRead = useCallback(
    (role: UserRole, restaurantId?: string) => {
      mutateData((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => {
          if (n.recipientRole !== role) return n;
          if (role === 'restaurant' && restaurantId && n.restaurantId !== restaurantId) return n;
          return { ...n, isRead: true };
        }),
      }));
    },
    [mutateData]
  );

  const loginCustomer = useCallback(
    (name: string, email: string, phone: string) => {
      const cleanName = name.trim();
      const cleanEmail = normalizeEmail(email);
      const cleanPhone = phone.trim();
      const phoneNorm = normalizePhoneDigits(cleanPhone);
      const nowIso = new Date().toISOString();

      setSession({ role: 'customer', name: cleanName, email: cleanEmail, phone: cleanPhone });

      mutateData((prev) => {
        const existing = prev.customers.find(
          (cu) =>
            normalizeEmail(cu.email) === cleanEmail ||
            (phoneNorm.length >= 6 && normalizePhoneDigits(cu.phone) === phoneNorm)
        );
        const nextCustomers: CustomerRecord[] = existing
          ? prev.customers.map((cu) =>
              cu.id === existing.id
                ? {
                    ...cu,
                    name: cleanName || cu.name,
                    email: cleanEmail || cu.email,
                    phone: cleanPhone || cu.phone,
                    deviceId,
                    addresses: cu.addresses.length ? cu.addresses : prev.addresses,
                    lastSeenAt: nowIso,
                  }
                : cu
            )
          : [
              {
                id: `cust-${Date.now()}`,
                name: cleanName,
                email: cleanEmail,
                phone: cleanPhone,
                addresses: prev.addresses,
                deviceId,
                totalOrders: 0,
                totalSpent: 0,
                createdAt: nowIso,
                lastSeenAt: nowIso,
              },
              ...prev.customers,
            ];

        return { ...prev, customers: nextCustomers };
      });

      pushToast(`Welcome, ${cleanName}`, 'Signed in to your account.', 'success');
    },
    [deviceId, mutateData, pushToast]
  );

  const loginPartner = useCallback(
    (email: string, password?: string) => {
      const cleanEmail = email.trim().toLowerCase();
      const rest = data.restaurants.find((r) => r.ownerEmail.toLowerCase() === cleanEmail);
      if (!rest) {
        return { ok: false, error: 'No restaurant account found for this email.' };
      }
      if (rest.password && password && rest.password !== password) {
        return { ok: false, error: 'Incorrect password for this partner account.' };
      }
      setSession({
        role: 'restaurant',
        name: rest.ownerName,
        email: rest.ownerEmail,
        phone: rest.ownerPhone,
        restaurantId: rest.id,
      });
      pushToast(`Welcome back, ${rest.name}`, 'Restaurant dashboard ready.', 'success');
      return { ok: true, restaurant: rest };
    },
    [data.restaurants, pushToast]
  );

  const loginAdmin = useCallback(
    (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      if (
        cleanEmail === data.adminCredentials.email.toLowerCase() &&
        password === data.adminCredentials.password
      ) {
        setSession({ role: 'admin', name: 'Master Admin', email: cleanEmail });
        pushToast('Admin Console Unlocked', 'Full A-to-Z controls active.', 'success');
        return { ok: true };
      }
      return { ok: false, error: 'Invalid admin credentials.' };
    },
    [data.adminCredentials.email, data.adminCredentials.password, pushToast]
  );

  const logout = useCallback(() => {
    setSession(null);
    pushToast('Signed out', 'You have been logged out safely.', 'default');
  }, [pushToast]);

  const value: ZhingatContextValue = {
    restaurants: data.restaurants,
    approvedRestaurants,
    pendingRestaurants,
    menuItems: data.menuItems,
    orders: data.orders,
    payouts: data.payouts,
    notifications: data.notifications,
    addresses: data.addresses,
    customers: data.customers,
    reviews: data.reviews,
    complaints: data.complaints,
    coupons: data.coupons,
    inspirationItems: data.inspirationItems,
    adminEmail: data.adminCredentials.email,
    storeConfig: data.storeConfig,
    deviceId,
    favorites,
    cart,
    session,
    toasts,
    addToCart,
    updateCartQty,
    clearCart,
    validateCoupon,
    placeOrder,
    toggleFavorite,
    addAddress,
    removeAddress,
    advanceOrderTracking,
    submitReview,
    submitComplaint,
    registerRestaurant,
    toggleRestaurantOpen,
    updateRestaurantProfile,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    toggleMenuItemAvailability,
    addMenuCategory,
    renameMenuCategory,
    deleteMenuCategory,
    updateOrderStatus,
    assignOrderRider,
    triggerPrepDelayAlert,
    replyToReview,
    updateComplaintStatus,
    issueComplaintRefund,
    approveRestaurant,
    rejectRestaurant,
    suspendRestaurant,
    reactivateRestaurant,
    deleteRestaurant,
    deleteOrder,
    deleteReview,
    deleteComplaint,
    deletePayout,
    deleteCustomer,
    adjustPayout,
    settlePayout,
    updateStoreConfig,
    addCoupon,
    updateCoupon,
    resetCouponUsage,
    deleteCoupon,
    addInspirationItem,
    updateInspirationItem,
    deleteInspirationItem,
    updateAdminPassword,
    refreshState,
    markRoleNotificationsRead,
    dismissToast,
    pushToast,
    loginCustomer,
    loginPartner,
    loginAdmin,
    logout,
  };

  return <ZhingatContext.Provider value={value}>{children}</ZhingatContext.Provider>;
}

export function useZhingat() {
  const ctx = useContext(ZhingatContext);
  if (!ctx) throw new Error('useZhingat must be used inside ZhingatProvider');
  return ctx;
}
