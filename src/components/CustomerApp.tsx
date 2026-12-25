import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Compass,
  Copy,
  Heart,
  ImagePlus,
  MapPin,
  Minus,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  Star,
  Store,
  Tag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useZhingat } from '../lib/store';
import type {
  ComplaintCategory,
  MenuAddon,
  MenuItem,
  Order,
  PaymentMethod,
  Restaurant,
} from '../types/zhingat';
import { FoodImage } from './FoodImage';
import { LiveDeliveryMap } from './LiveDeliveryMap';
import { VegMark } from './VegMark';

type CustomerView = 'explore' | 'restaurant' | 'orders' | 'account';
type PolicyKind = 'privacy' | 'terms' | 'refund';

const COMPLAINT_CATEGORIES: ComplaintCategory[] = [
  'Missing item',
  'Wrong order',
  'Cold or stale food',
  'Late delivery',
  'Packaging or quality',
  'Payment or refund',
  'Other',
];

const BANNER_BG_CLASSES: Record<string, string> = {
  '#141210': 'bg-[#141210]',
  '#D92B3A': 'bg-[#D92B3A]',
  '#8F1D27': 'bg-[#8F1D27]',
  '#15803D': 'bg-[#15803D]',
  '#1D4ED8': 'bg-[#1D4ED8]',
  '#B45309': 'bg-[#B45309]',
  '#4C1D95': 'bg-[#4C1D95]',
};

function getBannerBgClass(hex?: string): string {
  if (!hex) return 'bg-[#141210]';
  return BANNER_BG_CLASSES[hex.toUpperCase()] || BANNER_BG_CLASSES[hex] || 'bg-[#141210]';
}

interface CustomerAppProps {
  onNavigatePartner: () => void;
  onOpenSecretAdmin?: () => void;
}

export function CustomerApp({ onNavigatePartner, onOpenSecretAdmin }: CustomerAppProps) {
  const adminTapCountRef = useRef(0);
  const adminTapTimerRef = useRef<number | null>(null);

  const handleSecretTap = () => {
    if (!onOpenSecretAdmin) return;
    adminTapCountRef.current += 1;
    if (adminTapTimerRef.current) window.clearTimeout(adminTapTimerRef.current);
    if (adminTapCountRef.current >= 5) {
      adminTapCountRef.current = 0;
      onOpenSecretAdmin();
      return;
    }
    adminTapTimerRef.current = window.setTimeout(() => {
      adminTapCountRef.current = 0;
    }, 1800);
  };

  const {
    approvedRestaurants,
    menuItems,
    orders,
    addresses,
    reviews,
    complaints,
    coupons,
    inspirationItems,
    storeConfig,
    favorites,
    cart,
    session,
    addToCart,
    updateCartQty,
    clearCart,
    placeOrder,
    validateCoupon,
    toggleFavorite,
    addAddress,
    removeAddress,
    advanceOrderTracking,
    submitReview,
    submitComplaint,
    loginCustomer,
    logout,
    pushToast,
  } = useZhingat();

  const [view, setView] = useState<CustomerView>('explore');
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState<string>('All');
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'nonveg'>('all');
  const [topRatedOnly, setTopRatedOnly] = useState(false);
  const [fastOnly, setFastOnly] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [menuDietFilter, setMenuDietFilter] = useState<'all' | 'veg' | 'nonveg'>('all');
  const [menuSearch, setMenuSearch] = useState('');
  const [bannerIndex, setBannerIndex] = useState(0);
  const [bannerPaused, setBannerPaused] = useState(false);
  const [activeInspiration, setActiveInspiration] = useState<string | null>(null);
  const inspirationScrollRef = useRef<HTMLDivElement | null>(null);
  const brandsScrollRef = useRef<HTMLDivElement | null>(null);

  // Dish Customize & Includes Modal
  const [customDish, setCustomDish] = useState<MenuItem | null>(null);
  const [selectedAddons, setSelectedAddons] = useState<MenuAddon[]>([]);
  const [addonNote, setAddonNote] = useState('');

  // Cart Drawer State
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState<string>(addresses[0]?.id || '');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('');
  const [customerName, setCustomerName] = useState(session?.role === 'customer' ? session.name : '');
  const [customerPhone, setCustomerPhone] = useState(session?.role === 'customer' ? (session.phone || '') : '');
  const [orderNotes, setOrderNotes] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [inlineLoginName, setInlineLoginName] = useState('');
  const [inlineLoginEmail, setInlineLoginEmail] = useState('');
  const [inlineLoginPhone, setInlineLoginPhone] = useState('');

  useEffect(() => {
    if (session?.role === 'customer') {
      setCustomerName(session.name);
      if (session.phone) setCustomerPhone(session.phone);
      setCheckoutError(null);
    }
  }, [session]);

  // Active Tracked Order
  const [trackedOrderId, setTrackedOrderId] = useState<string | null>(orders[0]?.id || null);

  // Review Modal
  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  // Complaint Modal
  const [complaintOpen, setComplaintOpen] = useState(false);
  const [complaintOrder, setComplaintOrder] = useState<Order | null>(null);
  const [complaintCategory, setComplaintCategory] = useState<ComplaintCategory>('Missing item');
  const [complaintDesc, setComplaintDesc] = useState('');
  const [complaintEvidence, setComplaintEvidence] = useState<string | undefined>(undefined);

  // Policy Modal
  const [policyModal, setPolicyModal] = useState<PolicyKind | null>(null);

  // Add Address Form
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [newAddrLabel, setNewAddrLabel] = useState<'Home' | 'Work' | 'Other'>('Home');
  const [newAddrLine1, setNewAddrLine1] = useState('');
  const [newAddrArea, setNewAddrArea] = useState('');
  const [newAddrCity, setNewAddrCity] = useState('Mumbai');
  const [newAddrPin, setNewAddrPin] = useState('');

  // Customer Sign In Form
  const [loginName, setLoginName] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPhone, setLoginPhone] = useState('');

  const topRatedBanners = useMemo(
    () =>
      [...approvedRestaurants]
        .sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount)
        .slice(0, 5),
    [approvedRestaurants]
  );

  useEffect(() => {
    if (topRatedBanners.length <= 1 || bannerPaused || view !== 'explore') return;
    const id = window.setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % topRatedBanners.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [bannerPaused, topRatedBanners.length, view]);

  useEffect(() => {
    if (bannerIndex >= topRatedBanners.length) {
      setBannerIndex(0);
    }
  }, [bannerIndex, topRatedBanners.length]);

  const cuisines = useMemo(() => {
    const adminList = (storeConfig.cuisines || []).map((c) => c.trim()).filter(Boolean);
    if (adminList.length > 0) {
      return ['All', ...Array.from(new Set(adminList))];
    }
    const set = new Set<string>(['All']);
    approvedRestaurants.forEach((r) => r.cuisine.forEach((c) => set.add(c)));
    return Array.from(set).slice(0, 10);
  }, [approvedRestaurants, storeConfig.cuisines]);

  const activeCoupons = useMemo(() => coupons.filter((c) => c.isActive), [coupons]);

  const activeOfferBanners = useMemo(
    () => (storeConfig.offerBanners || []).filter((b) => b.isActive),
    [storeConfig.offerBanners]
  );

  const selectedInspirationObj = useMemo(
    () => inspirationItems.find((it) => it.id === activeInspiration) || null,
    [activeInspiration, inspirationItems]
  );

  const inspirationDishes = useMemo(() => {
    if (!selectedInspirationObj) return [];
    const kw = selectedInspirationObj.keyword.toLowerCase();
    const nm = selectedInspirationObj.name.toLowerCase();
    const liveIds = new Set(approvedRestaurants.map((r) => r.id));
    return menuItems
      .filter((m) => {
        if (!liveIds.has(m.restaurantId) || !m.isAvailable) return false;
        if (dietFilter === 'veg' && !m.isVeg) return false;
        if (dietFilter === 'nonveg' && m.isVeg) return false;
        const hay = `${m.name} ${m.category} ${m.description}`.toLowerCase();
        return hay.includes(kw) || hay.includes(nm);
      })
      .map((dish) => ({
        dish,
        restaurant: approvedRestaurants.find((r) => r.id === dish.restaurantId)!,
      }))
      .filter((x) => Boolean(x.restaurant));
  }, [approvedRestaurants, dietFilter, menuItems, selectedInspirationObj]);

  const filteredRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return approvedRestaurants.filter((r) => {
      if (dietFilter === 'veg' && !r.isPureVeg) return false;
      if (dietFilter === 'nonveg' && r.isPureVeg) return false;
      if (topRatedOnly && r.rating < 4.6) return false;
      if (fastOnly && r.deliveryTimeMins > 25) return false;
      if (favoritesOnly && !favorites.includes(r.id)) return false;
      if (selectedCuisine !== 'All' && !r.cuisine.includes(selectedCuisine)) return false;
      if (q) {
        const matchesRest =
          r.name.toLowerCase().includes(q) ||
          r.cuisine.some((c) => c.toLowerCase().includes(q)) ||
          r.address.toLowerCase().includes(q);
        const matchesDish = menuItems.some(
          (m) => m.restaurantId === r.id && m.isAvailable && m.name.toLowerCase().includes(q)
        );
        if (!matchesRest && !matchesDish) return false;
      }
      return true;
    });
  }, [approvedRestaurants, dietFilter, favorites, favoritesOnly, fastOnly, menuItems, searchQuery, selectedCuisine, topRatedOnly]);

  const selectedRestaurant: Restaurant | undefined = useMemo(
    () => approvedRestaurants.find((r) => r.id === selectedRestaurantId),
    [approvedRestaurants, selectedRestaurantId]
  );

  const selectedMenuAll = useMemo(
    () => (selectedRestaurant ? menuItems.filter((m) => m.restaurantId === selectedRestaurant.id) : []),
    [menuItems, selectedRestaurant]
  );

  const selectedMenu = useMemo(() => {
    if (!selectedRestaurant) return [];
    const q = menuSearch.trim().toLowerCase();
    return selectedMenuAll.filter((m) => {
      if (menuDietFilter === 'veg' && !m.isVeg) return false;
      if (menuDietFilter === 'nonveg' && m.isVeg) return false;
      if (q && !m.name.toLowerCase().includes(q) && !m.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [menuDietFilter, menuSearch, selectedMenuAll, selectedRestaurant]);

  const selectedRestReviews = useMemo(
    () =>
      selectedRestaurant
        ? reviews.filter((r) => r.restaurantId === selectedRestaurant.id)
        : [],
    [reviews, selectedRestaurant]
  );

  const cartCount = useMemo(() => cart.reduce((sum, c) => sum + c.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () =>
      cart.reduce((sum, c) => {
        const addTotal = c.selectedAddons.reduce((s, a) => s + a.price, 0);
        return sum + (c.menuItem.price + addTotal) * c.quantity;
      }, 0),
    [cart]
  );
  const deliveryFee =
    cartSubtotal === 0
      ? 0
      : cartSubtotal >= storeConfig.freeDeliveryThreshold
      ? 0
      : storeConfig.deliveryFee;

  const appliedCoupon = useMemo(
    () => activeCoupons.find((c) => c.code === appliedCouponCode && cartSubtotal >= c.minOrder) || null,
    [activeCoupons, appliedCouponCode, cartSubtotal]
  );

  const discountAmount = useMemo(() => {
    if (!appliedCoupon) return 0;
    const raw =
      appliedCoupon.discountType === 'flat'
        ? appliedCoupon.value
        : Math.round((cartSubtotal * appliedCoupon.value) / 100);
    return Math.min(raw, appliedCoupon.maxDiscount);
  }, [appliedCoupon, cartSubtotal]);

  const packagingFee =
    cartSubtotal === 0 ? 0 : Math.max(0, Math.round(Number(storeConfig.packagingFee) || 0));
  const taxAmount = Math.round((cartSubtotal * storeConfig.taxPercent) / 100);
  const grandTotal = Math.max(0, cartSubtotal + deliveryFee + packagingFee + taxAmount - discountAmount);

  const activeTrackedOrder: Order | undefined = useMemo(() => {
    if (trackedOrderId) {
      const found = orders.find((o) => o.id === trackedOrderId);
      if (found) return found;
    }
    return orders.find((o) => o.status !== 'delivered' && o.status !== 'cancelled') || orders[0];
  }, [orders, trackedOrderId]);

  const openRestaurant = (id: string) => {
    setSelectedRestaurantId(id);
    setMenuDietFilter('all');
    setMenuSearch('');
    setView('restaurant');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCustomizeModal = (dish: MenuItem) => {
    setCustomDish(dish);
    setSelectedAddons([]);
    setAddonNote('');
  };

  const toggleAddon = (addon: MenuAddon) => {
    setSelectedAddons((prev) =>
      prev.some((a) => a.id === addon.id)
        ? prev.filter((a) => a.id !== addon.id)
        : [...prev, addon]
    );
  };

  const handleConfirmCustomAdd = () => {
    if (!customDish || !selectedRestaurant) return;
    addToCart(customDish, selectedRestaurant, selectedAddons, addonNote.trim() || undefined);
    setCustomDish(null);
  };

  const getDishTotalQty = (menuItemId: string) =>
    cart.filter((c) => c.menuItem.id === menuItemId).reduce((s, c) => s + c.quantity, 0);

  const copyCouponCode = (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    navigator.clipboard?.writeText(clean).catch(() => {});
    setCouponInput(clean);
    pushToast(`Code ${clean} copied`, 'Paste or tap Apply at checkout to save.', 'success');
  };

  const scrollRow = (ref: React.RefObject<HTMLDivElement | null>, dir: -1 | 1) => {
    ref.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  const handleApplyCoupon = () => {
    setCouponError(null);
    const res = validateCoupon(couponInput, cartSubtotal, {
      phone: customerPhone || session?.phone,
      email: session?.role === 'customer' ? session.email : undefined,
    });
    if (!res.ok || !res.coupon) {
      setAppliedCouponCode(null);
      setCouponError(res.error || 'Invalid coupon.');
      pushToast('Coupon not applied', res.error || 'Invalid coupon.', 'alert');
      return;
    }
    setAppliedCouponCode(res.coupon.code);
    pushToast('Coupon applied', `${res.coupon.code} discount added.`, 'success');
  };

  const handleInlineLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineLoginName.trim() || !inlineLoginEmail.trim() || inlineLoginPhone.replace(/\D/g, '').length < 6) {
      setCheckoutError('Please enter your full name, email, and valid mobile number.');
      return;
    }
    loginCustomer(inlineLoginName, inlineLoginEmail, inlineLoginPhone);
    setCustomerName(inlineLoginName.trim());
    setCustomerPhone(inlineLoginPhone.trim());
    setInlineLoginName('');
    setInlineLoginEmail('');
    setInlineLoginPhone('');
    setCheckoutError(null);
    setCouponError(null);
  };

  const handleCheckout = () => {
    setCheckoutError(null);
    if (session?.role !== 'customer') {
      const msg = 'Please login with your name, email & mobile number before placing an order.';
      setCheckoutError(msg);
      pushToast('Login required', msg, 'alert');
      return;
    }
    if (!paymentMethod) {
      const msg = 'Please select Cash on Delivery or Online payment (UPI / Card).';
      setCheckoutError(msg);
      pushToast('Payment mode required', msg, 'alert');
      return;
    }
    const addr = addresses.find((a) => a.id === selectedAddressId) || addresses[0];
    if (!addr) {
      const msg = 'Please add a delivery address first.';
      setCheckoutError(msg);
      pushToast('Add delivery address', msg, 'default');
      return;
    }
    if (appliedCouponCode) {
      const recheck = validateCoupon(appliedCouponCode, cartSubtotal, {
        phone: customerPhone || session.phone,
        email: session.email,
      });
      if (!recheck.ok) {
        setAppliedCouponCode(null);
        setCouponError(recheck.error || 'Coupon is no longer valid.');
        pushToast('Coupon removed', recheck.error || 'Coupon cannot be used.', 'alert');
        return;
      }
    }
    const order = placeOrder({
      customerName: customerName || session.name,
      customerPhone: customerPhone || session.phone || '',
      deliveryAddress: `${addr.line1}, ${addr.area}, ${addr.city} - ${addr.pincode}`,
      paymentMethod,
      couponCode: appliedCoupon?.code,
      discountAmount,
      deliveryFee,
      notes: orderNotes,
    });
    if (order) {
      setTrackedOrderId(order.id);
      setCartOpen(false);
      setAppliedCouponCode(null);
      setCouponInput('');
      setCouponError(null);
      setCheckoutError(null);
      setPaymentMethod('');
      setOrderNotes('');
      setView('orders');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleReorder = (order: Order) => {
    const rest = approvedRestaurants.find((r) => r.id === order.restaurantId);
    if (!rest) {
      pushToast('Restaurant unavailable', 'This kitchen is currently offline.', 'default');
      return;
    }
    order.items.forEach((oi) => {
      const dish = menuItems.find((m) => m.id === oi.menuItemId);
      if (dish && dish.isAvailable) {
        addToCart(dish, rest, oi.selectedAddons || []);
      }
    });
    setCartOpen(true);
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewOrder) return;
    submitReview({
      orderId: reviewOrder.id,
      orderNumber: reviewOrder.orderNumber,
      restaurantId: reviewOrder.restaurantId,
      restaurantName: reviewOrder.restaurantName,
      customerName: customerName || reviewOrder.customerName,
      rating: reviewRating,
      comment: reviewComment.trim() || 'Great food and prompt delivery!',
    });
    setReviewOrder(null);
    setReviewComment('');
    setReviewRating(5);
  };

  const handleComplaintSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaintDesc.trim()) return;
    submitComplaint({
      orderId: complaintOrder?.id,
      orderNumber: complaintOrder?.orderNumber,
      restaurantId: complaintOrder?.restaurantId,
      restaurantName: complaintOrder?.restaurantName,
      customerName: customerName || complaintOrder?.customerName || 'Guest Customer',
      customerPhone: customerPhone || complaintOrder?.customerPhone || '+91 98200 00000',
      category: complaintCategory,
      description: complaintDesc.trim(),
      evidenceImage: complaintEvidence,
    });
    setComplaintOpen(false);
    setComplaintOrder(null);
    setComplaintDesc('');
    setComplaintEvidence(undefined);
  };

  const handleEvidenceFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setComplaintEvidence(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleAddAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddrLine1.trim() || !newAddrArea.trim() || !newAddrPin.trim()) return;
    addAddress({
      label: newAddrLabel,
      line1: newAddrLine1.trim(),
      area: newAddrArea.trim(),
      city: newAddrCity.trim() || 'Mumbai',
      pincode: newAddrPin.trim(),
    });
    setNewAddrLine1('');
    setNewAddrArea('');
    setNewAddrPin('');
    setShowAddrForm(false);
  };

  const handleCustomerLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginName.trim() || !loginEmail.trim()) return;
    loginCustomer(loginName, loginEmail, loginPhone);
    setCustomerName(loginName.trim());
    setCustomerPhone(loginPhone.trim() || customerPhone);
    setLoginName('');
    setLoginEmail('');
    setLoginPhone('');
  };

  const hasReviewedOrder = (orderId: string) => reviews.some((r) => r.orderId === orderId);

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#141210]">
      {/* Optional Admin-Controlled Announcement Banner */}
      {storeConfig.announcementEnabled && storeConfig.announcementText && (
        <div
          className={`${getBannerBgClass(storeConfig.announcementBg)} px-4 py-2 text-center text-xs font-medium text-white`}
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-2">
            <span>{storeConfig.announcementText}</span>
            {storeConfig.announcementCouponCode && (
              <button
                type="button"
                onClick={() => copyCouponCode(storeConfig.announcementCouponCode!)}
                className="inline-flex items-center gap-1 rounded bg-white/15 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wide text-white hover:bg-white/25 cursor-pointer"
              >
                <Tag className="h-3 w-3" />
                <span>{storeConfig.announcementCouponCode.toUpperCase()}</span>
                <Copy className="h-2.5 w-2.5 opacity-80" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Clean 3-Zone Top Bar (NO Offers / Hyperpure / Ads) */}
      <header className="sticky top-0 z-30 border-b border-[#E6E2DC] bg-[#F8F7F4]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <button
            onClick={() => setView('explore')}
            className="font-display text-xl font-bold tracking-tight text-[#D92B3A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {storeConfig.brandName}
          </button>

          <nav className="hidden items-center gap-2 text-sm font-medium text-[#6B655E] md:flex">
            <button
              onClick={() => setView('explore')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                view === 'explore' || view === 'restaurant'
                  ? 'bg-[#D92B3A]/10 text-[#D92B3A] font-semibold'
                  : 'hover:bg-[#EDE9E2]/60 hover:text-[#141210]'
              }`}
            >
              <Compass className="h-4 w-4" />
              <span>Explore</span>
            </button>
            <button
              onClick={() => setView('orders')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                view === 'orders'
                  ? 'bg-[#D92B3A]/10 text-[#D92B3A] font-semibold'
                  : 'hover:bg-[#EDE9E2]/60 hover:text-[#141210]'
              }`}
            >
              <ClipboardList className="h-4 w-4" />
              <span className="tabular-nums">My Orders ({orders.length})</span>
            </button>
            <button
              onClick={() => setView('account')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                view === 'account'
                  ? 'bg-[#D92B3A]/10 text-[#D92B3A] font-semibold'
                  : 'hover:bg-[#EDE9E2]/60 hover:text-[#141210]'
              }`}
            >
              <User className="h-4 w-4" />
              <span>{session?.role === 'customer' ? session.name.split(' ')[0] : 'Account'}</span>
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onNavigatePartner}
              className="hidden sm:inline-flex items-center gap-2 rounded-lg border-2 border-[#D92B3A] bg-[#FEF2F2] px-4 py-2 text-sm font-bold text-[#D92B3A] transition-colors hover:bg-[#D92B3A] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Store className="h-4 w-4" />
              <span>Partner with {storeConfig.brandName}</span>
            </button>
            <button
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#D92B3A] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#B91E2C] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="tabular-nums">Cart ({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Prominent Partner Strip for Mobile (visible right at the top) */}
      <div className="border-b border-[#E6E2DC] bg-[#FEF2F2] px-4 py-2.5 sm:hidden">
        <button
          type="button"
          onClick={onNavigatePartner}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#D92B3A] bg-white px-4 py-2 text-sm font-bold text-[#D92B3A] cursor-pointer"
        >
          <Store className="h-4 w-4" />
          <span>Partner with {storeConfig.brandName}</span>
        </button>
      </div>

      {/* Mobile Secondary Tabs */}
      <div className="flex items-center justify-around gap-2 border-b border-[#E6E2DC] bg-white px-4 py-2.5 text-xs font-medium text-[#6B655E] md:hidden">
        <button
          onClick={() => setView('explore')}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap pb-1 cursor-pointer ${
            view === 'explore' || view === 'restaurant'
              ? 'border-b-2 border-[#D92B3A] font-semibold text-[#D92B3A]'
              : ''
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span>Explore</span>
        </button>
        <button
          onClick={() => setView('orders')}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap pb-1 cursor-pointer ${
            view === 'orders' ? 'border-b-2 border-[#D92B3A] font-semibold text-[#D92B3A]' : ''
          }`}
        >
          <ClipboardList className="h-3.5 w-3.5" />
          <span>My Orders</span>
        </button>
        <button
          onClick={() => setView('account')}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap pb-1 cursor-pointer ${
            view === 'account' ? 'border-b-2 border-[#D92B3A] font-semibold text-[#D92B3A]' : ''
          }`}
        >
          <User className="h-3.5 w-3.5" />
          <span>Account</span>
        </button>
      </div>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6">
        {view === 'explore' && (
          <div className="space-y-6 sm:space-y-8">
            {/* Compact Search Bar */}
            <section className="space-y-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#847D73]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search biryani, pizza, burgers, or restaurants..."
                  className="w-full rounded-xl border border-[#E6E2DC] bg-white py-3 pl-11 pr-10 text-sm text-[#141210] shadow-xs placeholder:text-[#847D73] focus:border-[#D92B3A] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[#847D73] transition-colors hover:bg-[#F4F1EC] hover:text-[#141210] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Auto-Rotating Top-Rated Restaurant Banner Carousel (Full Uncropped Photo Framing) */}
              <div
                className="relative overflow-hidden rounded-2xl border border-[#E6E2DC] bg-[#141210]"
                onMouseEnter={() => setBannerPaused(true)}
                onMouseLeave={() => setBannerPaused(false)}
              >
                {topRatedBanners.length === 0 ? (
                  <FoodImage
                    src={storeConfig.heroImage}
                    alt={storeConfig.heroHeadline}
                    className="aspect-[16/9] max-h-[340px] w-full object-cover object-center"
                  />
                ) : (
                  <div className="relative">
                    {topRatedBanners.map((rest, idx) => {
                      const active = idx === bannerIndex;
                      return (
                        <div
                          key={rest.id}
                          className={`grid items-stretch transition-opacity duration-500 md:grid-cols-12 ${
                            active
                              ? 'relative z-10 opacity-100'
                              : 'pointer-events-none absolute inset-0 z-0 opacity-0'
                          }`}
                        >
                          {/* Full Food Photo — Proper Aspect Ratio, Never Chopped */}
                          <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#1D1A17] md:order-2 md:col-span-7 md:aspect-[16/9] md:max-h-[340px]">
                            <FoodImage
                              src={rest.coverImage}
                              alt={rest.name}
                              className="h-full w-full object-cover object-center"
                            />
                          </div>

                          {/* Clean Dark Editorial Info Panel */}
                          <div className="flex flex-col justify-between gap-4 bg-[#141210] p-5 text-white md:order-1 md:col-span-5 md:p-8">
                            <div className="space-y-3">
                              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                                <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1 text-[#FBBF24]">
                                  <Star className="h-3.5 w-3.5 fill-[#FBBF24] text-[#FBBF24]" />
                                  Top Rated #{idx + 1} · {rest.rating.toFixed(1)}
                                </span>
                                <span className="rounded-md bg-white/10 px-2.5 py-1 text-white/90">
                                  {rest.isPureVeg ? 'Pure Veg' : 'Veg & Non-Veg'}
                                </span>
                              </div>
                              <div>
                                <p className="text-xs text-white/70">
                                  {rest.cuisine.slice(0, 3).join(' · ')}
                                </p>
                                <h2 className="mt-1 font-display text-2xl font-bold leading-tight text-white md:text-3xl">
                                  {rest.name}
                                </h2>
                                <p className="mt-1.5 text-xs text-white/75 tabular-nums">
                                  {rest.deliveryTimeMins} min delivery · ₹{rest.costForTwo} for two
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                              <button
                                onClick={() => openRestaurant(rest.id)}
                                className="rounded-lg bg-[#D92B3A] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#B91E2C] whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                View menu
                              </button>
                              {topRatedBanners.length > 1 && (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBannerIndex(
                                        (prev) => (prev - 1 + topRatedBanners.length) % topRatedBanners.length
                                      )
                                    }
                                    aria-label="Previous top-rated restaurant"
                                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 text-white transition-colors hover:bg-white/15 cursor-pointer"
                                  >
                                    <ChevronLeft className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBannerIndex((prev) => (prev + 1) % topRatedBanners.length)
                                    }
                                    aria-label="Next top-rated restaurant"
                                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 text-white transition-colors hover:bg-white/15 cursor-pointer"
                                  >
                                    <ChevronRight className="h-4 w-4" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Progress Dots */}
                    {topRatedBanners.length > 1 && (
                      <div className="absolute bottom-3 right-4 z-20 flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 backdrop-blur-sm">
                        {topRatedBanners.map((r, idx) => (
                          <button
                            key={r.id}
                            type="button"
                            aria-label={`Show ${r.name}`}
                            onClick={() => setBannerIndex(idx)}
                            className={`h-1.5 rounded-full transition-all cursor-pointer ${
                              idx === bannerIndex ? 'w-5 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* Admin-Managed Offer / Coupon Banner Strip */}
            {activeOfferBanners.length > 0 && (
              <section className="grid gap-4 md:grid-cols-2">
                {activeOfferBanners.map((bnr) => (
                  <div
                    key={bnr.id}
                    className={`relative flex items-center justify-between gap-4 overflow-hidden rounded-2xl ${getBannerBgClass(bnr.bgColor)} p-6 text-white shadow-sm`}
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="font-display text-xl font-bold leading-tight">{bnr.title}</p>
                      <p className="text-xs leading-relaxed text-white/80">{bnr.subtitle}</p>
                      {bnr.couponCode && (
                        <button
                          type="button"
                          onClick={() => copyCouponCode(bnr.couponCode!)}
                          className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#141210] transition-colors hover:bg-[#F4F1EC] cursor-pointer"
                        >
                          <Tag className="h-3.5 w-3.5 text-[#D92B3A]" />
                          <span>Use {bnr.couponCode.toUpperCase()}</span>
                          <Copy className="h-3 w-3 text-[#6B655E]" />
                        </button>
                      )}
                    </div>
                    {bnr.imageUrl && (
                      <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-black/20 sm:h-28 sm:w-28">
                        <FoodImage src={bnr.imageUrl} alt={bnr.title} className="h-full w-full object-cover" />
                      </div>
                    )}
                  </div>
                ))}
              </section>
            )}

            {/* Inspiration for your first order — Circular Dish Photo Row */}
            {storeConfig.showInspiration && inspirationItems.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-[#141210]">
                    {storeConfig.inspirationTitle || 'Inspiration for your first order'}
                  </h2>
                  <div className="flex items-center gap-2 shrink-0">
                    {activeInspiration && (
                      <button
                        type="button"
                        onClick={() => setActiveInspiration(null)}
                        className="mr-1 rounded-lg border border-[#E6E2DC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#6B655E] hover:text-[#141210] cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => scrollRow(inspirationScrollRef, -1)}
                      aria-label="Scroll categories left"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E6E2DC] bg-white text-[#141210] hover:bg-[#F4F1EC] cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollRow(inspirationScrollRef, 1)}
                      aria-label="Scroll categories right"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E6E2DC] bg-white text-[#141210] hover:bg-[#F4F1EC] cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div
                  ref={inspirationScrollRef}
                  className="flex items-start gap-6 overflow-x-auto pb-2 scroll-smooth"
                >
                  {inspirationItems.map((it) => {
                    const isSelected = activeInspiration === it.id;
                    return (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => setActiveInspiration(isSelected ? null : it.id)}
                        className="group flex w-28 shrink-0 flex-col items-center gap-2.5 text-center cursor-pointer sm:w-32"
                      >
                        <div
                          className={`h-24 w-24 overflow-hidden rounded-full border-2 bg-[#EDE9E2] transition-transform duration-200 group-hover:scale-105 sm:h-28 sm:w-28 ${
                            isSelected ? 'border-[#D92B3A] shadow-md' : 'border-transparent'
                          }`}
                        >
                          <FoodImage src={it.imageUrl} alt={it.name} className="h-full w-full object-cover" />
                        </div>
                        <span
                          className={`text-sm font-medium leading-tight ${
                            isSelected ? 'font-semibold text-[#D92B3A]' : 'text-[#141210]'
                          }`}
                        >
                          {it.name}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Matching Dishes Panel when customer clicks an Inspiration circle */}
                {selectedInspirationObj && (
                  <div className="space-y-4 rounded-2xl border border-[#E6E2DC] bg-white p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-lg font-bold text-[#141210]">
                          {selectedInspirationObj.name} items near you
                        </h3>
                        <p className="text-xs text-[#6B655E] tabular-nums">
                          {inspirationDishes.length} matching{' '}
                          {inspirationDishes.length === 1 ? 'dish' : 'dishes'} across live kitchens
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveInspiration(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E6E2DC] px-3 py-1.5 text-xs font-medium text-[#6B655E] hover:text-[#141210] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Close</span>
                      </button>
                    </div>

                    {inspirationDishes.length === 0 ? (
                      <p className="py-6 text-center text-sm text-[#6B655E]">
                        No live dishes match &quot;{selectedInspirationObj.name}&quot; right now. Try another category.
                      </p>
                    ) : (
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {inspirationDishes.map(({ dish, restaurant }) => (
                          <div
                            key={dish.id}
                            className="flex gap-3 rounded-xl border border-[#F0ECE6] bg-[#FAF9F7] p-3 transition-shadow hover:shadow-sm"
                          >
                            <FoodImage
                              src={dish.imageUrl}
                              alt={dish.name}
                              className="h-20 w-20 shrink-0 rounded-lg object-cover"
                            />
                            <div className="flex min-w-0 flex-1 flex-col justify-between">
                              <div>
                                <div className="flex items-center gap-1.5 text-[11px] text-[#6B655E]">
                                  <VegMark isVeg={dish.isVeg} showLabel />
                                </div>
                                <p className="mt-0.5 truncate text-sm font-semibold text-[#141210]">
                                  {dish.name}
                                </p>
                                <p className="truncate text-[11px] text-[#6B655E]">{restaurant.name}</p>
                              </div>
                              <div className="mt-2 flex items-center justify-between gap-2">
                                <span className="font-mono text-xs font-bold tabular-nums">₹{dish.price}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedRestaurantId(restaurant.id);
                                    setMenuDietFilter('all');
                                    setMenuSearch('');
                                    setView('restaurant');
                                    setCustomDish(dish);
                                    setSelectedAddons([]);
                                    setAddonNote('');
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                  }}
                                  className="rounded-md bg-[#D92B3A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#B91E2C] cursor-pointer"
                                >
                                  Order
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* Top brands for you — Circular Restaurant Row */}
            {storeConfig.showTopBrands && approvedRestaurants.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-[#141210]">
                    {storeConfig.topBrandsTitle || 'Top brands for you'}
                  </h2>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => scrollRow(brandsScrollRef, -1)}
                      aria-label="Scroll brands left"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E6E2DC] bg-white text-[#141210] hover:bg-[#F4F1EC] cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollRow(brandsScrollRef, 1)}
                      aria-label="Scroll brands right"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E6E2DC] bg-white text-[#141210] hover:bg-[#F4F1EC] cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div
                  ref={brandsScrollRef}
                  className="flex items-start gap-6 overflow-x-auto pb-2 scroll-smooth"
                >
                  {approvedRestaurants.map((rest) => (
                    <button
                      key={rest.id}
                      type="button"
                      onClick={() => openRestaurant(rest.id)}
                      className="group flex w-28 shrink-0 flex-col items-center gap-2 text-center cursor-pointer sm:w-32"
                    >
                      <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border border-[#E6E2DC] bg-white p-1 shadow-xs transition-transform duration-200 group-hover:scale-105 sm:h-28 sm:w-28">
                        <FoodImage
                          src={rest.coverImage}
                          alt={rest.name}
                          className="h-full w-full rounded-full object-cover"
                        />
                      </div>
                      <span className="line-clamp-2 text-xs font-semibold leading-snug text-[#141210]">
                        {rest.name}
                      </span>
                      <span className="text-[11px] text-[#6B655E] tabular-nums">
                        {rest.deliveryTimeMins} min
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Filter Toolbar */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {cuisines.map((c) => (
                    <button
                      key={c}
                      onClick={() => setSelectedCuisine(c)}
                      className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedCuisine === c
                          ? 'bg-[#141210] text-white'
                          : 'border border-[#E6E2DC] bg-white text-[#6B655E] hover:text-[#141210]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* All / Veg / Non-Veg Segmented Filter */}
                  <div className="inline-flex overflow-hidden rounded-lg border border-[#E6E2DC] bg-white p-0.5">
                    <button
                      onClick={() => setDietFilter('all')}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                        dietFilter === 'all' ? 'bg-[#141210] text-white' : 'text-[#6B655E]'
                      }`}
                    >
                      All
                    </button>
                    <button
                      onClick={() => setDietFilter(dietFilter === 'veg' ? 'all' : 'veg')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                        dietFilter === 'veg' ? 'bg-[#15803D]/15 text-[#15803D]' : 'text-[#6B655E]'
                      }`}
                    >
                      <VegMark isVeg={true} />
                      <span>Pure Veg</span>
                    </button>
                    <button
                      onClick={() => setDietFilter(dietFilter === 'nonveg' ? 'all' : 'nonveg')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                        dietFilter === 'nonveg' ? 'bg-[#B91C1C]/15 text-[#B91C1C]' : 'text-[#6B655E]'
                      }`}
                    >
                      <VegMark isVeg={false} />
                      <span>Non-Veg</span>
                    </button>
                  </div>
                  <button
                    onClick={() => setTopRatedOnly((v) => !v)}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                      topRatedOnly
                        ? 'border-[#141210] bg-[#141210]/5 text-[#141210]'
                        : 'border-[#E6E2DC] bg-white text-[#6B655E]'
                    }`}
                  >
                    Rating 4.6+
                  </button>
                  <button
                    onClick={() => setFastOnly((v) => !v)}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                      fastOnly
                        ? 'border-[#141210] bg-[#141210]/5 text-[#141210]'
                        : 'border-[#E6E2DC] bg-white text-[#6B655E]'
                    }`}
                  >
                    Under 25 min
                  </button>
                  <button
                    onClick={() => setFavoritesOnly((v) => !v)}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                      favoritesOnly
                        ? 'border-[#D92B3A] bg-[#D92B3A]/10 text-[#D92B3A]'
                        : 'border-[#E6E2DC] bg-white text-[#6B655E]'
                    }`}
                  >
                    Favorites
                  </button>
                </div>
              </div>

              <div className="flex items-baseline justify-between pt-2">
                <h2 className="font-display text-2xl font-semibold tracking-tight text-[#141210]">
                  Restaurants near you
                </h2>
                <p className="text-xs text-[#6B655E] tabular-nums">
                  {filteredRestaurants.length} live {filteredRestaurants.length === 1 ? 'kitchen' : 'kitchens'}
                </p>
              </div>

              {filteredRestaurants.length === 0 ? (
                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-12 text-center">
                  <p className="text-base font-semibold">No matching restaurants found</p>
                  <p className="mt-1 text-sm text-[#6B655E]">Try clearing a filter or searching another dish.</p>
                </div>
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredRestaurants.map((rest) => {
                    const isFav = favorites.includes(rest.id);
                    const restDishCount = menuItems.filter((m) => m.restaurantId === rest.id && m.isAvailable).length;
                    return (
                      <article
                        key={rest.id}
                        className="group overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <div className="relative aspect-[4/3] overflow-hidden bg-[#EDE9E2]">
                          <button
                            onClick={() => openRestaurant(rest.id)}
                            className="block h-full w-full cursor-pointer"
                            aria-label={`Open ${rest.name} menu`}
                          >
                            <FoodImage
                              src={rest.coverImage}
                              alt={rest.name}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(rest.id);
                            }}
                            aria-label={isFav ? 'Remove from favorites' : 'Save to favorites'}
                            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#141210] shadow-sm cursor-pointer"
                          >
                            <Heart className={`h-4 w-4 ${isFav ? 'fill-[#D92B3A] text-[#D92B3A]' : ''}`} />
                          </button>
                          {!rest.isOpen && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/55">
                              <span className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold">
                                Currently closed
                              </span>
                            </div>
                          )}
                        </div>

                        <div onClick={() => openRestaurant(rest.id)} className="flex cursor-pointer flex-col gap-1.5 p-5">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-lg font-semibold leading-snug text-[#141210]">
                              {rest.name}
                            </h3>
                            <span className="inline-flex items-center gap-1 text-sm font-semibold tabular-nums shrink-0">
                              <Star className="h-3.5 w-3.5 fill-[#15803D] text-[#15803D]" />
                              {rest.rating.toFixed(1)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <p className="truncate text-[#6B655E]">{rest.cuisine.join(', ')}</p>
                            <span
                              className={`inline-flex shrink-0 items-center gap-1 font-semibold ${
                                rest.isPureVeg ? 'text-[#15803D]' : 'text-[#B91C1C]'
                              }`}
                            >
                              <VegMark isVeg={rest.isPureVeg} />
                              {rest.isPureVeg ? 'Pure Veg' : 'Veg & Non-Veg'}
                            </span>
                          </div>
                          <p className="text-xs text-[#6B655E] truncate tabular-nums">
                            Call: {rest.ownerPhone}
                          </p>
                          <div className="mt-1 flex items-center justify-between border-t border-[#F0ECE6] pt-3 text-xs text-[#6B655E] tabular-nums">
                            <span>{rest.deliveryTimeMins} min · {restDishCount} dishes</span>
                            <span className="font-medium text-[#141210]">₹{rest.costForTwo} for two</span>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Quick Active Delivery Teaser */}
            {activeTrackedOrder && activeTrackedOrder.status !== 'delivered' && (
              <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#141210] px-6 py-5 text-white">
                <div>
                  <p className="text-xs text-white/70 tabular-nums">
                    Active delivery · {activeTrackedOrder.orderNumber}
                  </p>
                  <p className="mt-0.5 font-display text-lg font-semibold">
                    {activeTrackedOrder.restaurantName} · ETA {activeTrackedOrder.etaMinutes} min
                  </p>
                </div>
                <button
                  onClick={() => setView('orders')}
                  className="rounded-lg bg-[#D92B3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91E2C] cursor-pointer"
                >
                  Track live on map
                </button>
              </section>
            )}
          </div>
        )}

        {view === 'restaurant' && selectedRestaurant && (
          <div className="space-y-8">
            <button
              onClick={() => setView('explore')}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#6B655E] hover:text-[#141210] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to restaurants</span>
            </button>

            {/* Full Restaurant Details Card (including Phone, Address, Hours, FSSAI) */}
            <div className="grid items-stretch gap-6 rounded-2xl border border-[#E6E2DC] bg-white p-6 md:grid-cols-12">
              <div className="overflow-hidden rounded-xl bg-[#EDE9E2] md:col-span-4">
                <FoodImage
                  src={selectedRestaurant.coverImage}
                  alt={selectedRestaurant.name}
                  className="aspect-[4/3] h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-col justify-between md:col-span-8">
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h1 className="font-display text-3xl font-bold tracking-tight text-[#141210]">
                        {selectedRestaurant.name}
                      </h1>
                      <p className="mt-1 text-sm text-[#6B655E]">
                        {selectedRestaurant.cuisine.join(' · ')}
                        {selectedRestaurant.isPureVeg ? ' · Pure Veg' : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${selectedRestaurant.ownerPhone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#141210] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2B2723]"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span>Call Restaurant</span>
                      </a>
                      <button
                        onClick={() => toggleFavorite(selectedRestaurant.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs font-medium cursor-pointer"
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${
                            favorites.includes(selectedRestaurant.id) ? 'fill-[#D92B3A] text-[#D92B3A]' : ''
                          }`}
                        />
                        <span>{favorites.includes(selectedRestaurant.id) ? 'Saved' : 'Save'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Full Kitchen Contact Details */}
                  <div className="mt-4 grid gap-2 rounded-xl bg-[#F8F7F4] p-4 text-xs text-[#6B655E] sm:grid-cols-2">
                    <p>
                      <strong className="text-[#141210]">Owner / Kitchen Contact:</strong>{' '}
                      {selectedRestaurant.ownerName}
                    </p>
                    <p className="tabular-nums">
                      <strong className="text-[#141210]">Phone:</strong>{' '}
                      <a
                        href={`tel:${selectedRestaurant.ownerPhone.replace(/\s+/g, '')}`}
                        className="font-mono font-medium text-[#D92B3A] hover:underline"
                      >
                        {selectedRestaurant.ownerPhone}
                      </a>
                    </p>
                    <p>
                      <strong className="text-[#141210]">Address:</strong>{' '}
                      {selectedRestaurant.address}, {selectedRestaurant.city}
                    </p>
                    <p className="tabular-nums">
                      <strong className="text-[#141210]">Hours:</strong>{' '}
                      {selectedRestaurant.openingHours || '10:00 AM – 11:00 PM'} · FSSAI {selectedRestaurant.fssaiLicense}
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-6 border-t border-[#F0ECE6] pt-4 text-sm tabular-nums">
                  <div className="flex items-center gap-1.5 font-semibold text-[#141210]">
                    <Star className="h-4 w-4 fill-[#15803D] text-[#15803D]" />
                    <span>{selectedRestaurant.rating.toFixed(1)}</span>
                    <span className="font-normal text-[#6B655E]">({selectedRestaurant.reviewCount} ratings)</span>
                  </div>
                  <span className="flex items-center gap-1.5 text-[#6B655E]">
                    <Clock className="h-4 w-4" />
                    {selectedRestaurant.deliveryTimeMins} mins
                  </span>
                  <span className="text-[#6B655E]">₹{selectedRestaurant.costForTwo} for two</span>
                  <span className={selectedRestaurant.isOpen ? 'font-semibold text-[#15803D]' : 'font-semibold text-[#D92B3A]'}>
                    {selectedRestaurant.isOpen ? 'Open now' : 'Closed'}
                  </span>
                </div>
              </div>
            </div>

            {/* Menu Filter */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#847D73]" />
                <input
                  type="text"
                  value={menuSearch}
                  onChange={(e) => setMenuSearch(e.target.value)}
                  placeholder="Search dishes in this menu..."
                  className="w-full rounded-lg border border-[#E6E2DC] bg-white py-2.5 pl-9 pr-3 text-sm focus:border-[#D92B3A] focus:outline-none"
                />
              </div>
              <div className="inline-flex overflow-hidden rounded-lg border border-[#E6E2DC] bg-white p-1">
                <button
                  onClick={() => setMenuDietFilter('all')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    menuDietFilter === 'all' ? 'bg-[#141210] text-white' : 'text-[#6B655E]'
                  }`}
                >
                  All ({selectedMenuAll.length})
                </button>
                <button
                  onClick={() => setMenuDietFilter('veg')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    menuDietFilter === 'veg' ? 'bg-[#15803D]/15 text-[#15803D]' : 'text-[#6B655E]'
                  }`}
                >
                  <VegMark isVeg={true} />
                  <span>Veg ({selectedMenuAll.filter((m) => m.isVeg).length})</span>
                </button>
                <button
                  onClick={() => setMenuDietFilter('nonveg')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    menuDietFilter === 'nonveg' ? 'bg-[#B91C1C]/15 text-[#B91C1C]' : 'text-[#6B655E]'
                  }`}
                >
                  <VegMark isVeg={false} />
                  <span>Non-Veg ({selectedMenuAll.filter((m) => !m.isVeg).length})</span>
                </button>
              </div>
            </div>

            {/* Menu Cards showing Includes + Add-ons count */}
            <div className="grid gap-5 md:grid-cols-2">
              {selectedMenu.map((dish) => {
                const qty = getDishTotalQty(dish.id);
                return (
                  <div
                    key={dish.id}
                    className={`flex gap-4 rounded-2xl border border-[#E6E2DC] bg-white p-4 transition-shadow hover:shadow-sm ${
                      !dish.isAvailable ? 'opacity-65' : ''
                    }`}
                  >
                    <button
                      onClick={() => openCustomizeModal(dish)}
                      className="h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-[#EDE9E2] cursor-pointer"
                    >
                      <FoodImage src={dish.imageUrl} alt={dish.name} className="h-full w-full object-cover" />
                    </button>
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B655E]">
                          <VegMark isVeg={dish.isVeg} showLabel />
                          <span aria-hidden="true">·</span>
                          <span>{dish.category}</span>
                          {dish.isBestseller && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-[#D92B3A]">Bestseller</span>
                            </>
                          )}
                        </div>
                        <button
                          onClick={() => openCustomizeModal(dish)}
                          className="mt-1 block max-w-full truncate text-left font-display text-base font-semibold text-[#141210] hover:text-[#D92B3A] cursor-pointer"
                        >
                          {dish.name}
                        </button>
                        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[#6B655E]">
                          {dish.description}
                        </p>
                        {(dish.includes?.length > 0 || dish.addons?.length > 0) && (
                          <p className="mt-1.5 text-[11px] font-medium text-[#141210]/80 truncate">
                            {dish.includes?.length > 0 ? `Includes: ${dish.includes.slice(0, 2).join(', ')}` : ''}
                            {dish.includes?.length > 0 && dish.addons?.length > 0 ? ' · ' : ''}
                            {dish.addons?.length > 0 ? `${dish.addons.length} add-ons available` : ''}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-semibold tabular-nums">₹{dish.price}</span>
                        {!selectedRestaurant.isOpen ? (
                          <span className="text-xs text-[#6B655E]">Closed</span>
                        ) : !dish.isAvailable ? (
                          <span className="text-xs text-[#6B655E]">Sold out</span>
                        ) : (
                          <button
                            onClick={() => openCustomizeModal(dish)}
                            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                              qty > 0
                                ? 'bg-[#D92B3A] text-white'
                                : 'border border-[#D92B3A] text-[#D92B3A] hover:bg-[#D92B3A] hover:text-white'
                            }`}
                          >
                            {qty > 0 ? `Added (${qty}) +` : dish.addons?.length > 0 ? 'Customize & Add' : 'Add'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Customer Reviews Section on Restaurant Page */}
            <section className="space-y-4 border-t border-[#E6E2DC] pt-8">
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-2xl font-semibold">Customer reviews</h2>
                <span className="text-xs text-[#6B655E] tabular-nums">
                  {selectedRestReviews.length} recent reviews
                </span>
              </div>
              {selectedRestReviews.length === 0 ? (
                <p className="rounded-xl border border-[#E6E2DC] bg-white p-6 text-sm text-[#6B655E]">
                  No reviews yet. Order and share your feedback from My Orders!
                </p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {selectedRestReviews.map((rev) => (
                    <div key={rev.id} className="rounded-2xl border border-[#E6E2DC] bg-white p-5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#141210]">{rev.customerName}</p>
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#15803D]">
                          <Star className="h-3.5 w-3.5 fill-[#15803D]" />
                          {rev.rating}.0
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[#6B655E]">{rev.comment}</p>
                      {rev.restaurantReply && (
                        <div className="mt-3 rounded-lg bg-[#F8F7F4] p-3 text-xs">
                          <p className="font-semibold text-[#141210]">Restaurant reply:</p>
                          <p className="mt-0.5 text-[#6B655E]">{rev.restaurantReply}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {view === 'orders' && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl font-bold tracking-tight">My Orders</h1>
                <p className="mt-1 text-sm text-[#6B655E]">
                  Track live deliveries on the map, review delivered food, or raise a complaint anytime.
                </p>
              </div>
              <button
                onClick={() => {
                  setComplaintOrder(null);
                  setComplaintOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E2DC] bg-white px-4 py-2 text-xs font-semibold text-[#D92B3A] hover:bg-[#FAF9F7] cursor-pointer"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Report an issue</span>
              </button>
            </div>

            {activeTrackedOrder && activeTrackedOrder.status !== 'delivered' && activeTrackedOrder.status !== 'cancelled' && (
              <LiveDeliveryMap
                order={activeTrackedOrder}
                onCallRider={(phone) => pushToast('Calling rider', `Connecting to ${phone}...`, 'default')}
              />
            )}

            <div className="grid gap-4 md:grid-cols-2">
              {orders.map((ord) => {
                const reviewed = hasReviewedOrder(ord.id);
                const ordComplaints = complaints.filter((c) => c.orderId === ord.id);
                return (
                  <div
                    key={ord.id}
                    className={`rounded-2xl border bg-white p-5 ${
                      activeTrackedOrder?.id === ord.id ? 'border-[#D92B3A]' : 'border-[#E6E2DC]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#6B655E] tabular-nums">
                          {ord.orderNumber} · {ord.dateKey} · {ord.paymentMethod}
                        </p>
                        <h3 className="mt-0.5 font-display text-lg font-semibold text-[#141210]">
                          {ord.restaurantName}
                        </h3>
                        {ord.restaurantPhone && ord.status !== 'delivered' && ord.status !== 'cancelled' && (
                          <p className="text-xs text-[#6B655E] tabular-nums">
                            Restaurant phone: {ord.restaurantPhone}
                          </p>
                        )}
                      </div>
                      <span
                        className={`text-xs font-semibold capitalize ${
                          ord.status === 'delivered'
                            ? 'text-[#15803D]'
                            : ord.status === 'cancelled'
                            ? 'text-[#6B655E]'
                            : 'text-[#D92B3A]'
                        }`}
                      >
                        {ord.status.replace(/_/g, ' ')}
                      </span>
                    </div>

                    {ord.status !== 'delivered' && ord.status !== 'cancelled' && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F8F7F4] px-3 py-2 text-xs">
                        {ord.rider ? (
                          <>
                            <span className="font-medium text-[#141210]">
                              Rider: <strong>{ord.rider.name}</strong> ({ord.rider.vehicle})
                            </span>
                            <a
                              href={`tel:${ord.rider.phone.replace(/\s+/g, '')}`}
                              className="inline-flex items-center gap-1 font-mono font-semibold text-[#D92B3A] hover:underline"
                            >
                              <Phone className="h-3 w-3" />
                              {ord.rider.phone}
                            </a>
                          </>
                        ) : (
                          <span className="font-semibold text-[#B45309]">Assigning rider soon</span>
                        )}
                      </div>
                    )}

                    <div className="mt-3 space-y-1.5 border-t border-[#F0ECE6] pt-3 text-xs">
                      {ord.items.map((i, idx) => (
                        <div key={`${i.menuItemId}-${idx}`}>
                          <div className="flex justify-between">
                            <span className="font-medium text-[#141210]">
                              {i.quantity}x {i.name}
                            </span>
                            <span className="font-mono tabular-nums">₹{i.price * i.quantity}</span>
                          </div>
                          {i.selectedAddons && i.selectedAddons.length > 0 && (
                            <p className="text-[11px] text-[#6B655E]">
                              Add-ons: {i.selectedAddons.map((a) => `${a.name} (+₹${a.price})`).join(', ')}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>

                    {ordComplaints.length > 0 && (
                      <div className="mt-3 rounded-lg bg-[#FFFBEB] px-3 py-2 text-[11px] text-[#92400E]">
                        Complaint status: <strong className="capitalize">{ordComplaints[0].status.replace('_', ' ')}</strong>
                        {ordComplaints[0].resolutionNote ? ` — ${ordComplaints[0].resolutionNote}` : ''}
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0ECE6] pt-3">
                      <span className="font-mono text-sm font-bold tabular-nums">₹{ord.totalAmount}</span>
                      <div className="flex flex-wrap items-center gap-2">
                        {ord.status !== 'delivered' && (
                          <button
                            onClick={() => setTrackedOrderId(ord.id)}
                            className="rounded-lg border border-[#E6E2DC] px-3 py-1.5 text-xs font-medium cursor-pointer"
                          >
                            Live map
                          </button>
                        )}
                        {ord.status === 'delivered' && !reviewed && (
                          <button
                            onClick={() => {
                              setReviewOrder(ord);
                              setReviewRating(5);
                              setReviewComment('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#15803D] px-3 py-1.5 text-xs font-semibold text-[#15803D] hover:bg-[#15803D] hover:text-white cursor-pointer"
                          >
                            <Star className="h-3.5 w-3.5" />
                            Rate & Review
                          </button>
                        )}
                        {ord.status === 'delivered' && reviewed && (
                          <span className="text-xs font-medium text-[#15803D]">Reviewed</span>
                        )}
                        <button
                          onClick={() => {
                            setComplaintOrder(ord);
                            setComplaintOpen(true);
                          }}
                          className="rounded-lg border border-[#E6E2DC] px-3 py-1.5 text-xs font-medium text-[#D92B3A] hover:bg-[#FAF9F7] cursor-pointer"
                        >
                          Complaint
                        </button>
                        <button
                          onClick={() => handleReorder(ord)}
                          className="rounded-lg bg-[#141210] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          Reorder
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {view === 'account' && (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#E6E2DC] bg-white p-6 lg:col-span-5">
              <h2 className="font-display text-xl font-semibold">Your account</h2>
              {session?.role === 'customer' ? (
                <div className="mt-5 space-y-4">
                  <div className="rounded-xl bg-[#F8F7F4] p-4">
                    <p className="font-semibold text-[#141210]">{session.name}</p>
                    <p className="text-xs text-[#6B655E]">{session.email}</p>
                    {session.phone && <p className="mt-1 text-xs text-[#6B655E] tabular-nums">{session.phone}</p>}
                  </div>
                  <button
                    onClick={logout}
                    className="rounded-lg border border-[#E6E2DC] px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCustomerLogin} className="mt-4 space-y-3">
                  <input
                    type="text"
                    required
                    value={loginName}
                    onChange={(e) => setLoginName(e.target.value)}
                    placeholder="Full name"
                    className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm"
                  />
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="Email address"
                    className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm"
                  />
                  <input
                    type="tel"
                    value={loginPhone}
                    onChange={(e) => setLoginPhone(e.target.value)}
                    placeholder="Mobile number (+91)"
                    className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-[#D92B3A] px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
                  >
                    Continue as Customer
                  </button>
                </form>
              )}
            </div>

            <div className="rounded-2xl border border-[#E6E2DC] bg-white p-6 lg:col-span-7">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-xl font-semibold">Saved addresses</h2>
                <button
                  onClick={() => setShowAddrForm((v) => !v)}
                  className="rounded-lg bg-[#141210] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  {showAddrForm ? 'Cancel' : 'Add address'}
                </button>
              </div>
              {showAddrForm && (
                <form onSubmit={handleAddAddressSubmit} className="mt-4 grid gap-3 rounded-xl bg-[#F8F7F4] p-4 sm:grid-cols-2">
                  <select
                    value={newAddrLabel}
                    onChange={(e) => setNewAddrLabel(e.target.value as 'Home' | 'Work' | 'Other')}
                    className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-sm"
                  >
                    <option value="Home">Home</option>
                    <option value="Work">Work</option>
                    <option value="Other">Other</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={newAddrPin}
                    onChange={(e) => setNewAddrPin(e.target.value)}
                    placeholder="Pincode"
                    className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={newAddrLine1}
                    onChange={(e) => setNewAddrLine1(e.target.value)}
                    placeholder="Flat / Building / Street"
                    className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-sm sm:col-span-2"
                  />
                  <input
                    type="text"
                    required
                    value={newAddrArea}
                    onChange={(e) => setNewAddrArea(e.target.value)}
                    placeholder="Area / Locality"
                    className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    value={newAddrCity}
                    onChange={(e) => setNewAddrCity(e.target.value)}
                    placeholder="City"
                    className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[#D92B3A] px-4 py-2 text-xs font-semibold text-white sm:col-span-2 cursor-pointer"
                  >
                    Save address
                  </button>
                </form>
              )}
              <div className="mt-5 space-y-3">
                {addresses.map((addr) => (
                  <div key={addr.id} className="flex items-start justify-between gap-4 rounded-xl border border-[#E6E2DC] p-4">
                    <div className="flex gap-3">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#D92B3A]" />
                      <div>
                        <p className="text-sm font-semibold">{addr.label}</p>
                        <p className="mt-0.5 text-xs text-[#6B655E]">
                          {addr.line1}, {addr.area}, {addr.city} - {addr.pincode}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => removeAddress(addr.id)}
                      className="rounded p-1.5 text-[#847D73] hover:text-[#D92B3A] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer with Policy Links, Complaint Link & Secret 5-tap Admin Trigger */}
      <footer className="mt-16 border-t border-[#E6E2DC] bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-6 py-10 text-xs text-[#6B655E] sm:grid-cols-3">
          <div>
            <span className="font-display text-base font-bold text-[#141210]">{storeConfig.brandName}</span>
            <p className="mt-2 leading-relaxed">{storeConfig.tagline}</p>
            <p className="mt-2 tabular-nums">Support: {storeConfig.supportPhone} · {storeConfig.supportEmail}</p>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-[#141210]">Policies & Support</p>
            <div className="flex flex-col items-start gap-1.5">
              <button onClick={() => setPolicyModal('privacy')} className="hover:text-[#141210] cursor-pointer">
                Privacy Policy
              </button>
              <button onClick={() => setPolicyModal('terms')} className="hover:text-[#141210] cursor-pointer">
                Terms of Service
              </button>
              <button onClick={() => setPolicyModal('refund')} className="hover:text-[#141210] cursor-pointer">
                Refund & Cancellation Policy
              </button>
              <button
                onClick={() => {
                  setComplaintOrder(null);
                  setComplaintOpen(true);
                }}
                className="font-medium text-[#D92B3A] hover:underline cursor-pointer"
              >
                File a Complaint
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-[#141210]">Quick Links</p>
            <div className="flex flex-col items-start gap-1.5">
              <button onClick={() => setView('orders')} className="hover:text-[#141210] cursor-pointer">
                My Orders & Live Map
              </button>
              <button onClick={onNavigatePartner} className="text-sm font-bold text-[#D92B3A] hover:underline cursor-pointer">
                Partner with {storeConfig.brandName}
              </button>
            </div>
          </div>
        </div>
        <div className="border-t border-[#F0ECE6] px-6 py-4 text-center text-xs text-[#847D73]">
          <span onClick={handleSecretTap} className="select-none">
            {storeConfig.footerCopyright || `© 2026 ${storeConfig.brandName} Foods`}
          </span>
        </div>
      </footer>

      {/* Dish Detail, What's Included & Add-ons Modal */}
      {customDish && selectedRestaurant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="relative h-48 shrink-0 bg-[#EDE9E2]">
              <FoodImage src={customDish.imageUrl} alt={customDish.name} className="h-full w-full object-cover" />
              <button
                onClick={() => setCustomDish(null)}
                aria-label="Close"
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#141210] shadow cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#6B655E]">
                  <VegMark isVeg={customDish.isVeg} showLabel />
                  <span>·</span>
                  <span>{customDish.category}</span>
                </div>
                <h2 className="mt-1 font-display text-2xl font-bold">{customDish.name}</h2>
                <p className="mt-1 text-sm text-[#6B655E]">{customDish.description}</p>
                <p className="mt-2 font-mono text-base font-bold tabular-nums">₹{customDish.price}</p>
              </div>

              {/* What You Will Get */}
              {customDish.includes?.length > 0 && (
                <div className="rounded-xl bg-[#F8F7F4] p-4">
                  <p className="text-xs font-semibold text-[#141210]">What you&apos;ll get in this order</p>
                  <ul className="mt-2 space-y-1.5">
                    {customDish.includes.map((inc, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-[#141210]">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                        <span>{inc}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Optional Add-ons */}
              {customDish.addons?.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#141210]">Customize with Add-ons (optional)</p>
                  <div className="divide-y divide-[#F0ECE6] rounded-xl border border-[#E6E2DC]">
                    {customDish.addons.map((addon) => {
                      const checked = selectedAddons.some((a) => a.id === addon.id);
                      return (
                        <label
                          key={addon.id}
                          className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-xs hover:bg-[#FAF9F7]"
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleAddon(addon)}
                              className="h-4 w-4 accent-[#D92B3A]"
                            />
                            <VegMark isVeg={addon.isVeg} />
                            <span className="font-medium text-[#141210]">{addon.name}</span>
                          </div>
                          <span className="font-mono font-semibold text-[#141210] tabular-nums">
                            {addon.price === 0 ? 'Free' : `+₹${addon.price}`}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-[#141210]">Special instructions</label>
                <input
                  type="text"
                  value={addonNote}
                  onChange={(e) => setAddonNote(e.target.value)}
                  placeholder="Less spicy, no onions, extra tissues..."
                  className="mt-1.5 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="border-t border-[#E6E2DC] p-4">
              <button
                onClick={handleConfirmCustomAdd}
                className="w-full rounded-xl bg-[#D92B3A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#B91E2C] cursor-pointer"
              >
                Add to Cart · ₹
                {customDish.price + selectedAddons.reduce((s, a) => s + a.price, 0)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rate & Review Modal */}
      {reviewOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleReviewSubmit} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Rate your order</h3>
              <button type="button" onClick={() => setReviewOrder(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#6B655E]" />
              </button>
            </div>
            <p className="text-xs text-[#6B655E]">
              {reviewOrder.restaurantName} · Order {reviewOrder.orderNumber}
            </p>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  onClick={() => setReviewRating(n)}
                  className="p-1 cursor-pointer"
                >
                  <Star
                    className={`h-7 w-7 ${
                      n <= reviewRating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#D6D0C7]'
                    }`}
                  />
                </button>
              ))}
              <span className="ml-2 text-xs font-semibold">{reviewRating} / 5</span>
            </div>
            <textarea
              rows={3}
              required
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="How was the taste, packaging, and delivery?"
              className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-[#D92B3A] px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              Submit review
            </button>
          </form>
        </div>
      )}

      {/* Raise Complaint Modal */}
      {complaintOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleComplaintSubmit} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Report a complaint</h3>
              <button type="button" onClick={() => setComplaintOpen(false)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#6B655E]" />
              </button>
            </div>
            {complaintOrder && (
              <p className="text-xs text-[#6B655E]">
                Order {complaintOrder.orderNumber} · {complaintOrder.restaurantName}
              </p>
            )}
            <p className="rounded-lg bg-[#FFFBEB] px-3 py-2 text-[11px] leading-relaxed text-[#92400E]">
              Complaints go directly to <strong>{storeConfig.brandName} Support</strong> and are shared with both Admin and the restaurant for quick resolution or refund.
            </p>
            <select
              value={complaintCategory}
              onChange={(e) => setComplaintCategory(e.target.value as ComplaintCategory)}
              className="w-full rounded-lg border border-[#E6E2DC] bg-white px-3 py-2.5 text-sm"
            >
              {COMPLAINT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <textarea
              rows={3}
              required
              value={complaintDesc}
              onChange={(e) => setComplaintDesc(e.target.value)}
              placeholder="Describe the issue clearly so we can resolve or refund quickly..."
              className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
            />
            <div className="flex items-center justify-between gap-3 rounded-lg bg-[#F8F7F4] p-3 text-xs">
              <span>{complaintEvidence ? 'Photo attached' : 'Attach photo proof (optional)'}</span>
              <label className="inline-flex items-center gap-1 font-semibold text-[#D92B3A] cursor-pointer">
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Upload</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleEvidenceFile} />
              </label>
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-[#141210] px-4 py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              Submit complaint
            </button>
          </form>
        </div>
      )}

      {/* Policy Modal */}
      {policyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold">
                {policyModal === 'privacy'
                  ? 'Privacy Policy'
                  : policyModal === 'terms'
                  ? 'Terms of Service'
                  : 'Refund & Cancellation Policy'}
              </h3>
              <button onClick={() => setPolicyModal(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#6B655E]" />
              </button>
            </div>
            <p className="text-sm leading-relaxed text-[#6B655E]">
              {policyModal === 'privacy'
                ? storeConfig.privacyPolicy
                : policyModal === 'terms'
                ? storeConfig.termsPolicy
                : storeConfig.refundPolicy}
            </p>
            <div className="flex items-center justify-between border-t border-[#F0ECE6] pt-4 text-xs text-[#6B655E]">
              <span>Need help? {storeConfig.supportPhone}</span>
              <button
                onClick={() => {
                  setPolicyModal(null);
                  setComplaintOrder(null);
                  setComplaintOpen(true);
                }}
                className="font-semibold text-[#D92B3A] cursor-pointer"
              >
                File a complaint
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Cart & Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/40">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6E2DC] px-6 py-4">
              <div>
                <h2 className="font-display text-lg font-bold">Your cart</h2>
                {cart[0] && <p className="text-xs text-[#6B655E]">From {cart[0].restaurantName}</p>}
              </div>
              <button
                onClick={() => setCartOpen(false)}
                aria-label="Close cart"
                className="rounded-lg p-1.5 text-[#6B655E] hover:bg-[#F4F1EC] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <ShoppingBag className="h-10 w-10 text-[#C8C1B7]" />
                <p className="mt-3 text-base font-semibold">Your cart is empty</p>
                <p className="mt-1 text-sm text-[#6B655E]">Add dishes from any live kitchen.</p>
                <button
                  onClick={() => {
                    setCartOpen(false);
                    setView('explore');
                  }}
                  className="mt-5 rounded-lg bg-[#D92B3A] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
                >
                  Browse restaurants
                </button>
              </div>
            ) : (
              <>
                <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                  <div className="space-y-3">
                    {cart.map((c) => {
                      const unitPrice =
                        c.menuItem.price + c.selectedAddons.reduce((s, a) => s + a.price, 0);
                      return (
                        <div key={c.cartKey} className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 gap-2.5">
                            <span className="mt-1">
                              <VegMark isVeg={c.menuItem.isVeg} />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">{c.menuItem.name}</p>
                              {c.selectedAddons.length > 0 && (
                                <p className="text-[11px] text-[#6B655E]">
                                  + {c.selectedAddons.map((a) => a.name).join(', ')}
                                </p>
                              )}
                              <p className="font-mono text-xs text-[#6B655E] tabular-nums">₹{unitPrice}</p>
                            </div>
                          </div>
                          <div className="inline-flex items-center gap-2 rounded-lg border border-[#E6E2DC] px-2 py-1 shrink-0">
                            <button onClick={() => updateCartQty(c.cartKey, -1)} className="cursor-pointer">
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-[1.25rem] text-center text-xs font-semibold tabular-nums">
                              {c.quantity}
                            </span>
                            <button onClick={() => updateCartQty(c.cartKey, 1)} className="cursor-pointer">
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    <button onClick={clearCart} className="text-xs font-medium text-[#6B655E] hover:text-[#D92B3A] cursor-pointer">
                      Clear cart
                    </button>
                  </div>

                  <div className="border-t border-[#E6E2DC] pt-4">
                    <label className="text-xs font-semibold">Promo code</label>
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => {
                          setCouponInput(e.target.value.toUpperCase());
                          setCouponError(null);
                        }}
                        placeholder="ZHINGAT50"
                        className="flex-1 rounded-lg border border-[#E6E2DC] px-3 py-2 font-mono text-xs uppercase"
                      />
                      <button
                        type="button"
                        onClick={handleApplyCoupon}
                        className="rounded-lg bg-[#141210] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                      >
                        Apply
                      </button>
                    </div>
                    {couponError && (
                      <p className="mt-1.5 rounded-md bg-[#D92B3A]/10 px-2.5 py-1.5 text-[11px] font-medium text-[#D92B3A]">
                        {couponError}
                      </p>
                    )}
                    {appliedCoupon && (
                      <div className="mt-1.5 flex items-center justify-between text-xs font-medium text-[#15803D]">
                        <span>Saved ₹{discountAmount} with {appliedCoupon.code}</span>
                        <button
                          type="button"
                          onClick={() => setAppliedCouponCode(null)}
                          className="text-[11px] text-[#6B655E] underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                    {activeCoupons.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {activeCoupons.slice(0, 4).map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setCouponInput(c.code);
                              setCouponError(null);
                              const res = validateCoupon(c.code, cartSubtotal, {
                                phone: customerPhone || session?.phone,
                                email: session?.role === 'customer' ? session.email : undefined,
                              });
                              if (res.ok && res.coupon) {
                                setAppliedCouponCode(res.coupon.code);
                                pushToast('Coupon applied', `${res.coupon.code} discount added.`, 'success');
                              } else {
                                setAppliedCouponCode(null);
                                setCouponError(res.error || 'Coupon not eligible.');
                                pushToast('Coupon not applied', res.error || 'Coupon not eligible.', 'alert');
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded border border-[#E6E2DC] bg-[#F8F7F4] px-2 py-1 font-mono text-[10px] font-semibold text-[#141210] hover:border-[#D92B3A] cursor-pointer"
                          >
                            <Tag className="h-2.5 w-2.5 text-[#D92B3A]" />
                            <span>{c.code}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Login Gate or Customer Details */}
                  {session?.role !== 'customer' ? (
                    <form
                      onSubmit={handleInlineLogin}
                      className="space-y-2.5 rounded-xl border border-[#D92B3A]/30 bg-[#FEF2F2] p-4"
                    >
                      <div className="flex items-start gap-2">
                        <User className="mt-0.5 h-4 w-4 text-[#D92B3A] shrink-0" />
                        <div>
                          <p className="text-xs font-bold text-[#141210]">
                            Login required to place order
                          </p>
                          <p className="text-[11px] text-[#6B655E]">
                            Enter your details once so we can confirm your order and lock offers securely.
                          </p>
                        </div>
                      </div>
                      <input
                        type="text"
                        required
                        value={inlineLoginName}
                        onChange={(e) => setInlineLoginName(e.target.value)}
                        placeholder="Full name *"
                        className="w-full rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-xs"
                      />
                      <input
                        type="email"
                        required
                        value={inlineLoginEmail}
                        onChange={(e) => setInlineLoginEmail(e.target.value)}
                        placeholder="Email address *"
                        className="w-full rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-xs"
                      />
                      <input
                        type="tel"
                        required
                        value={inlineLoginPhone}
                        onChange={(e) => setInlineLoginPhone(e.target.value)}
                        placeholder="Mobile number (+91 98...) *"
                        className="w-full rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="submit"
                        className="w-full rounded-lg bg-[#141210] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2A2622] cursor-pointer"
                      >
                        Login &amp; Continue
                      </button>
                    </form>
                  ) : (
                    <div className="space-y-3 border-t border-[#E6E2DC] pt-4">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold">Delivery address</label>
                        <span className="text-[11px] font-medium text-[#15803D]">
                          Signed in as {session.name}
                        </span>
                      </div>
                      <select
                        value={selectedAddressId}
                        onChange={(e) => setSelectedAddressId(e.target.value)}
                        className="w-full rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-xs"
                      >
                        {addresses.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.label} — {a.line1}, {a.area}
                          </option>
                        ))}
                      </select>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Your name"
                          className="rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs"
                        />
                        <input
                          type="tel"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="Mobile number"
                          className="rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs"
                        />
                      </div>
                      <input
                        type="text"
                        value={orderNotes}
                        onChange={(e) => setOrderNotes(e.target.value)}
                        placeholder="Order note (optional)"
                        className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs"
                      />
                    </div>
                  )}

                  {/* Explicit Payment Mode Selection */}
                  <div className="border-t border-[#E6E2DC] pt-4">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold">
                        Payment method <span className="text-[#D92B3A]">*</span>
                      </label>
                      {!paymentMethod && (
                        <span className="text-[11px] font-medium text-[#B45309]">Required</span>
                      )}
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('COD');
                          setCheckoutError(null);
                        }}
                        className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          paymentMethod === 'COD'
                            ? 'border-[#D92B3A] bg-[#D92B3A]/10 text-[#D92B3A]'
                            : 'border-[#E6E2DC] text-[#141210] hover:bg-[#F8F7F4]'
                        }`}
                      >
                        <p className="text-xs font-bold">Cash on Delivery</p>
                        <p className="text-[10px] text-[#6B655E]">Pay cash at doorstep</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('UPI');
                          setCheckoutError(null);
                        }}
                        className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          paymentMethod === 'UPI' || paymentMethod === 'Card'
                            ? 'border-[#D92B3A] bg-[#D92B3A]/10 text-[#D92B3A]'
                            : 'border-[#E6E2DC] text-[#141210] hover:bg-[#F8F7F4]'
                        }`}
                      >
                        <p className="text-xs font-bold">Online Payment</p>
                        <p className="text-[10px] text-[#6B655E]">UPI or Debit/Credit Card</p>
                      </button>
                    </div>
                    {(paymentMethod === 'UPI' || paymentMethod === 'Card') && (
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        {(['UPI', 'Card'] as PaymentMethod[]).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setPaymentMethod(m)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                              paymentMethod === m
                                ? 'border-[#141210] bg-[#141210] text-white'
                                : 'border-[#E6E2DC] text-[#6B655E]'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    )}
                    {!paymentMethod && (
                      <p className="mt-1.5 text-[11px] text-[#6B655E]">
                        Please choose Cash on Delivery or Online payment to continue.
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5 border-t border-[#E6E2DC] pt-4 text-xs tabular-nums">
                    <div className="flex justify-between text-[#6B655E]">
                      <span>Item total</span>
                      <span className="font-mono">₹{cartSubtotal}</span>
                    </div>
                    <div className="flex justify-between text-[#6B655E]">
                      <span>
                        Delivery fee
                        {deliveryFee === 0 && storeConfig.freeDeliveryThreshold > 0 && (
                          <span className="ml-1 text-[10px] text-[#15803D]">
                            (Free above ₹{storeConfig.freeDeliveryThreshold})
                          </span>
                        )}
                      </span>
                      <span className="font-mono">{deliveryFee === 0 ? 'Free' : `₹${deliveryFee}`}</span>
                    </div>
                    {packagingFee > 0 && (
                      <div className="flex justify-between text-[#6B655E]">
                        <span>Packaging charge</span>
                        <span className="font-mono">₹{packagingFee}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[#6B655E]">
                      <span>GST / Tax ({storeConfig.taxPercent}%)</span>
                      <span className="font-mono">₹{taxAmount}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between font-medium text-[#15803D]">
                        <span>Coupon discount ({appliedCoupon?.code})</span>
                        <span className="font-mono">-₹{discountAmount}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-[#E6E2DC] pt-2 text-sm font-bold">
                      <span>To pay</span>
                      <span className="font-mono">₹{grandTotal}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 border-t border-[#E6E2DC] p-5">
                  {checkoutError && (
                    <p className="rounded-lg bg-[#D92B3A]/10 px-3 py-2 text-[11px] font-medium text-[#D92B3A]">
                      {checkoutError}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={handleCheckout}
                    className={`w-full rounded-xl px-5 py-3 text-sm font-semibold text-white cursor-pointer ${
                      session?.role === 'customer' && paymentMethod
                        ? 'bg-[#D92B3A] hover:bg-[#B91E2C]'
                        : 'bg-[#141210] hover:bg-[#2A2622]'
                    }`}
                  >
                    {session?.role !== 'customer'
                      ? 'Login above to place order'
                      : !paymentMethod
                      ? 'Select Cash or Online payment'
                      : `Place order (${paymentMethod === 'COD' ? 'Cash' : paymentMethod}) · ₹${grandTotal}`}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
