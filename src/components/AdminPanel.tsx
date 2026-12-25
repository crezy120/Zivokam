import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Bike,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  LogOut,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Star,
  Tag,
  Trash2,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDateKey, IMAGES } from '../lib/seed';
import { isSupabaseConfigured } from '../lib/supabase';
import { useZhingat } from '../lib/store';
import type {
  Complaint,
  ComplaintStatus,
  Coupon,
  InspirationItem,
  MenuAddon,
  MenuItem,
  OfferBanner,
  Order,
  OrderStatus,
  PayoutSettlement,
  Restaurant,
  StoreConfig,
} from '../types/zhingat';
import { FoodImage } from './FoodImage';
import { VegMark } from './VegMark';

const BANNER_SWATCHES: { hex: string; label: string; bgClass: string }[] = [
  { hex: '#141210', label: 'Charcoal', bgClass: 'bg-[#141210]' },
  { hex: '#D92B3A', label: 'Zhingat Red', bgClass: 'bg-[#D92B3A]' },
  { hex: '#8F1D27', label: 'Burgundy', bgClass: 'bg-[#8F1D27]' },
  { hex: '#15803D', label: 'Emerald', bgClass: 'bg-[#15803D]' },
  { hex: '#1D4ED8', label: 'Royal Blue', bgClass: 'bg-[#1D4ED8]' },
  { hex: '#B45309', label: 'Amber', bgClass: 'bg-[#B45309]' },
  { hex: '#4C1D95', label: 'Plum', bgClass: 'bg-[#4C1D95]' },
];

function getSwatchBgClass(hex?: string): string {
  const match = BANNER_SWATCHES.find((s) => s.hex.toLowerCase() === (hex || '').toLowerCase());
  return match ? match.bgClass : 'bg-[#141210]';
}

type AdminTab =
  | 'approvals'
  | 'restaurants'
  | 'food'
  | 'orders'
  | 'customers'
  | 'complaints'
  | 'reviews'
  | 'wallet'
  | 'payouts'
  | 'coupons'
  | 'cms'
  | 'settings'
  | 'overview';

interface AdminPanelProps {
  onBackToStorefront: () => void;
}

interface ConfirmDeleteState {
  title: string;
  message: string;
  onConfirm: () => void;
}

interface DishEditorState {
  mode: 'add' | 'edit';
  restaurantId: string;
  dishId?: string;
}

export function AdminPanel({ onBackToStorefront }: AdminPanelProps) {
  const {
    restaurants,
    approvedRestaurants,
    pendingRestaurants,
    menuItems,
    orders,
    customers,
    payouts,
    reviews,
    complaints,
    coupons,
    inspirationItems,
    adminEmail,
    notifications,
    storeConfig,
    session,
    approveRestaurant,
    rejectRestaurant,
    suspendRestaurant,
    reactivateRestaurant,
    updateRestaurantProfile,
    deleteRestaurant,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    toggleMenuItemAvailability,
    updateOrderStatus,
    assignOrderRider,
    deleteOrder,
    deleteReview,
    deleteComplaint,
    updateComplaintStatus,
    issueComplaintRefund,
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
    loginAdmin,
    logout,
    pushToast,
  } = useZhingat();

  const [email, setEmail] = useState(adminEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setEmail(adminEmail);
  }, [adminEmail]);

  const [tab, setTab] = useState<AdminTab>('approvals');
  const [rejectModalId, setRejectModalId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('Please upload a clearer FSSAI certificate copy.');
  const [confirmDelete, setConfirmDelete] = useState<ConfirmDeleteState | null>(null);
  const [payoutFilterDate, setPayoutFilterDate] = useState('');
  const [payoutBankModalId, setPayoutBankModalId] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [cmpDrafts, setCmpDrafts] = useState<Record<string, string>>({});
  const [inspectRestaurantId, setInspectRestaurantId] = useState<string | null>(null);
  const [inspectTab, setInspectTab] = useState<'menu' | 'bank' | 'orders' | 'reviews' | 'complaints'>('menu');
  const [inspectCategory, setInspectCategory] = useState<string>('ALL');
  const [foodRestFilter, setFoodRestFilter] = useState<string>('all');
  const [walletFromDate, setWalletFromDate] = useState<string>('');
  const [walletToDate, setWalletToDate] = useState<string>('');
  const [adjustModalPayout, setAdjustModalPayout] = useState<PayoutSettlement | null>(null);
  const [adjustForm, setAdjustForm] = useState<{
    type: 'deduct' | 'credit';
    amount: string;
    remark: string;
  }>({
    type: 'deduct',
    amount: '',
    remark: '',
  });

  const openAdjustModal = (p: PayoutSettlement) => {
    const existing = p.adjustmentAmount || 0;
    setAdjustModalPayout(p);
    setAdjustForm({
      type: existing > 0 ? 'credit' : 'deduct',
      amount: existing === 0 ? '' : String(Math.abs(existing)),
      remark: p.adjustmentRemark || '',
    });
  };

  const handleSaveAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModalPayout) return;
    const rawAmt = Math.max(0, Math.round(Number(adjustForm.amount) || 0));
    const signed = adjustForm.type === 'deduct' ? -rawAmt : rawAmt;
    if (rawAmt > 0 && !adjustForm.remark.trim()) {
      pushToast('Remark required', 'Please enter why this amount is being adjusted/deducted.', 'default');
      return;
    }
    adjustPayout(adjustModalPayout.id, signed, adjustForm.remark.trim());
    setAdjustModalPayout(null);
  };

  // Date-wise Wallet Sales Aggregation (Orders + Payout Adjustments)
  const walletDailyRows = useMemo(() => {
    const dateSet = new Set<string>();
    orders.forEach((o) => dateSet.add(o.dateKey));
    payouts.forEach((p) => dateSet.add(p.dateKey));

    return Array.from(dateSet)
      .filter((d) => (!walletFromDate || d >= walletFromDate) && (!walletToDate || d <= walletToDate))
      .sort((a, b) => b.localeCompare(a))
      .map((dateKey) => {
        const dayOrders = orders.filter((o) => o.dateKey === dateKey && o.status !== 'cancelled');
        const deliveredOrders = dayOrders.filter((o) => o.status === 'delivered').length;
        const dayPayouts = payouts.filter((p) => p.dateKey === dateKey);

        const orderGross = dayOrders.reduce((s, o) => s + o.subtotal, 0);
        const payoutGross = dayPayouts.reduce((s, p) => s + p.grossSales, 0);
        const grossSales = Math.max(orderGross, payoutGross);

        const orderCount = Math.max(dayOrders.length, dayPayouts.reduce((s, p) => s + p.orderCount, 0));
        const commission = Math.max(
          dayOrders.reduce((s, o) => s + o.commissionAmount, 0),
          dayPayouts.reduce((s, p) => s + p.commissionDeducted, 0)
        );
        const adjustments = dayPayouts.reduce((s, p) => s + (p.adjustmentAmount || 0), 0);
        const netRestaurantPayout = Math.max(0, grossSales - commission + adjustments);
        const settledPayout = dayPayouts
          .filter((p) => p.status === 'settled')
          .reduce((s, p) => s + p.netPayout, 0);
        const pendingPayout = Math.max(0, netRestaurantPayout - settledPayout);

        return {
          dateKey,
          orderCount,
          deliveredOrders,
          grossSales,
          commission,
          adjustments,
          netRestaurantPayout,
          settledPayout,
          pendingPayout,
        };
      });
  }, [orders, payouts, walletFromDate, walletToDate]);

  const walletTotals = useMemo(
    () =>
      walletDailyRows.reduce(
        (acc, r) => ({
          orderCount: acc.orderCount + r.orderCount,
          grossSales: acc.grossSales + r.grossSales,
          commission: acc.commission + r.commission,
          adjustments: acc.adjustments + r.adjustments,
          netRestaurantPayout: acc.netRestaurantPayout + r.netRestaurantPayout,
          pendingPayout: acc.pendingPayout + r.pendingPayout,
        }),
        { orderCount: 0, grossSales: 0, commission: 0, adjustments: 0, netRestaurantPayout: 0, pendingPayout: 0 }
      ),
    [walletDailyRows]
  );

  const walletChartData = useMemo(
    () =>
      [...walletDailyRows]
        .reverse()
        .map((r) => ({
          date: r.dateKey.slice(5),
          Sales: r.grossSales,
          Commission: r.commission,
          Payout: r.netRestaurantPayout,
        })),
    [walletDailyRows]
  );

  const [riderModalOrder, setRiderModalOrder] = useState<Order | null>(null);
  const [riderForm, setRiderForm] = useState({
    name: '',
    phone: '',
    vehicle: 'Rapido Delivery',
  });

  const openRiderModal = (ord: Order) => {
    setRiderModalOrder(ord);
    setRiderForm({
      name: ord.rider?.name || '',
      phone: ord.rider?.phone || '',
      vehicle: ord.rider?.vehicle || 'Rapido Delivery',
    });
  };

  const handleSaveRider = (e: React.FormEvent) => {
    e.preventDefault();
    if (!riderModalOrder) return;
    if (!riderForm.name.trim() || !riderForm.phone.trim()) {
      pushToast('Rider details required', 'Enter both rider name and phone number.', 'default');
      return;
    }
    assignOrderRider(riderModalOrder.id, riderForm);
    setRiderModalOrder(null);
  };

  // Admin Dish Editor Modal state
  const [dishEditor, setDishEditor] = useState<DishEditorState | null>(null);
  const [dishForm, setDishForm] = useState({
    name: '',
    category: '',
    price: 199,
    prepTimeMins: 20,
    description: '',
    isVeg: true,
    isAvailable: true,
    isBestseller: false,
    imageUrl: IMAGES.biryani,
    includesText: '',
    addons: [] as MenuAddon[],
  });
  const [newAddonName, setNewAddonName] = useState('');
  const [newAddonPrice, setNewAddonPrice] = useState('40');
  const [newAddonVeg, setNewAddonVeg] = useState(true);

  // Admin Restaurant Profile Editor Modal state
  const [editingRestId, setEditingRestId] = useState<string | null>(null);
  const [restForm, setRestForm] = useState({
    name: '',
    ownerName: '',
    ownerPhone: '',
    ownerEmail: '',
    password: '',
    cuisineText: '',
    address: '',
    city: '',
    openingHours: '',
    deliveryTimeMins: 25,
    costForTwo: 450,
    commissionRate: 18,
    isPureVeg: false,
    coverImage: IMAGES.biryani,
    fssaiLicense: '',
    gstNumber: '',
    panNumber: '',
    bankAccountHolder: '',
    bankName: '',
    bankBranch: '',
    bankAccountNumber: '',
    bankIfsc: '',
    upiId: '',
  });
  const [showInspectorPass, setShowInspectorPass] = useState(false);
  const [resetPassDraft, setResetPassDraft] = useState('');
  const [refundModalComplaint, setRefundModalComplaint] = useState<Complaint | null>(null);
  const [refundForm, setRefundForm] = useState({ amount: '', reason: '' });
  const [refundError, setRefundError] = useState('');

  // Coupons Manager local state
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [couponForm, setCouponForm] = useState({
    code: '',
    label: '',
    minOrder: 199,
    discountType: 'flat' as 'flat' | 'percent',
    value: 50,
    maxDiscount: 100,
    isActive: true,
    singleUsePerUser: true,
    firstOrderOnly: false,
  });
  const [customerSearch, setCustomerSearch] = useState('');

  // Admin Settings local state (Password + Cuisines + Inspiration)
  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNewEmail, setPwNewEmail] = useState(adminEmail);
  const [pwNew, setPwNew] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwError, setPwError] = useState('');

  useEffect(() => {
    setPwNewEmail(adminEmail);
  }, [adminEmail]);

  const [newCuisineName, setNewCuisineName] = useState('');
  const [editingCuisineIdx, setEditingCuisineIdx] = useState<number | null>(null);
  const [editingCuisineVal, setEditingCuisineVal] = useState('');

  const [editingInspId, setEditingInspId] = useState<string | null>(null);
  const [inspForm, setInspForm] = useState({
    name: '',
    keyword: '',
    imageUrl: IMAGES.biryani,
  });

  // Store Editor offer banner quick-add
  const [newBanner, setNewBanner] = useState({
    title: '',
    subtitle: '',
    couponCode: '',
    bgColor: '#141210',
    imageUrl: IMAGES.biryani,
  });

  const inspectedRestaurant = useMemo(
    () => (inspectRestaurantId ? restaurants.find((r) => r.id === inspectRestaurantId) : undefined),
    [inspectRestaurantId, restaurants]
  );

  useEffect(() => {
    setInspectCategory('ALL');
  }, [inspectRestaurantId]);

  const inspectedMenu = useMemo(
    () => (inspectedRestaurant ? menuItems.filter((m) => m.restaurantId === inspectedRestaurant.id) : []),
    [inspectedRestaurant, menuItems]
  );

  const inspectedCategories = useMemo(() => {
    const saved = inspectedRestaurant?.menuCategories || [];
    const fromDishes = inspectedMenu.map((m) => m.category);
    return Array.from(new Set([...saved, ...fromDishes].map((s) => s.trim()).filter(Boolean)));
  }, [inspectedMenu, inspectedRestaurant?.menuCategories]);

  const filteredInspectedMenu = useMemo(
    () =>
      inspectCategory === 'ALL'
        ? inspectedMenu
        : inspectedMenu.filter((m) => m.category.toLowerCase() === inspectCategory.toLowerCase()),
    [inspectCategory, inspectedMenu]
  );

  const inspectedOrders = useMemo(
    () => (inspectedRestaurant ? orders.filter((o) => o.restaurantId === inspectedRestaurant.id) : []),
    [inspectedRestaurant, orders]
  );

  const inspectedReviews = useMemo(
    () => (inspectedRestaurant ? reviews.filter((r) => r.restaurantId === inspectedRestaurant.id) : []),
    [inspectedRestaurant, reviews]
  );

  const inspectedComplaints = useMemo(
    () => (inspectedRestaurant ? complaints.filter((c) => c.restaurantId === inspectedRestaurant.id) : []),
    [complaints, inspectedRestaurant]
  );

  const filteredFoodItems = useMemo(
    () =>
      foodRestFilter === 'all'
        ? menuItems
        : menuItems.filter((m) => m.restaurantId === foodRestFilter),
    [foodRestFilter, menuItems]
  );

  const payoutModalData = useMemo(() => {
    if (!payoutBankModalId) return null;
    const payout = payouts.find((p) => p.id === payoutBankModalId);
    const rest = payout ? restaurants.find((r) => r.id === payout.restaurantId) : undefined;
    return payout && rest ? { payout, rest } : null;
  }, [payoutBankModalId, payouts, restaurants]);

  const copyText = (label: string, value?: string) => {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
    pushToast('Copied', `${label} copied to clipboard.`, 'success');
  };

  // A-to-Z Store CMS Editor local state
  const [cms, setCms] = useState<StoreConfig>(storeConfig);
  useEffect(() => {
    setCms(storeConfig);
  }, [storeConfig]);

  const adminNotifs = useMemo(
    () => notifications.filter((n) => n.recipientRole === 'admin'),
    [notifications]
  );
  const unreadAdmin = adminNotifs.filter((n) => !n.isRead).length;

  const totals = useMemo(() => {
    const gmv = payouts.reduce((s, p) => s + p.grossSales, 0);
    const commission = payouts.reduce((s, p) => s + p.commissionDeducted, 0);
    const pendingPayoutSum = payouts
      .filter((p) => p.status !== 'settled')
      .reduce((s, p) => s + p.netPayout, 0);
    const openComplaints = complaints.filter((c) => c.status !== 'resolved').length;
    return {
      gmv,
      commission,
      pendingPayoutSum,
      openComplaints,
      approvedCount: approvedRestaurants.length,
    };
  }, [approvedRestaurants.length, complaints, payouts]);

  const dailyChartData = useMemo(() => {
    const map = new Map<string, { date: string; GMV: number; Commission: number }>();
    payouts.forEach((p) => {
      const prev = map.get(p.dateKey) || { date: p.dateKey.slice(5), GMV: 0, Commission: 0 };
      prev.GMV += p.grossSales;
      prev.Commission += p.commissionDeducted;
      map.set(p.dateKey, prev);
    });
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([, v]) => v);
  }, [payouts]);

  const filteredPayouts = useMemo(
    () =>
      payouts
        .filter((p) => !payoutFilterDate || p.dateKey === payoutFilterDate)
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [payoutFilterDate, payouts]
  );

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const res = loginAdmin(email, password);
    if (!res.ok) setError(res.error || 'Access denied.');
    else setError('');
  };

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalId) return;
    rejectRestaurant(rejectModalId, rejectReason.trim() || 'Verification details incomplete.');
    setRejectModalId(null);
  };

  const handleHeroUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2.5 * 1024 * 1024) {
      pushToast('File too large', 'Upload an image under 2.5 MB.', 'default');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setCms((prev) => ({ ...prev, heroImage: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  const handleSaveCms = (e: React.FormEvent) => {
    e.preventDefault();
    updateStoreConfig(cms);
  };

  const readImageFile = (file: File, onDone: (dataUrl: string) => void) => {
    if (file.size > 2.5 * 1024 * 1024) {
      pushToast('File too large', 'Upload an image under 2.5 MB.', 'default');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => onDone(String(reader.result));
    reader.readAsDataURL(file);
  };

  const openAddDish = (restaurantId: string) => {
    const rest = restaurants.find((r) => r.id === restaurantId);
    const defaultCat = rest?.menuCategories?.[0] || 'Main Course';
    setDishForm({
      name: '',
      category: defaultCat,
      price: 199,
      prepTimeMins: 20,
      description: '',
      isVeg: rest?.isPureVeg ?? true,
      isAvailable: true,
      isBestseller: false,
      imageUrl: rest?.coverImage || IMAGES.biryani,
      includesText: '',
      addons: [],
    });
    setNewAddonName('');
    setNewAddonPrice('40');
    setNewAddonVeg(true);
    setDishEditor({ mode: 'add', restaurantId });
  };

  const openEditDish = (dish: MenuItem) => {
    setDishForm({
      name: dish.name,
      category: dish.category,
      price: dish.price,
      prepTimeMins: dish.prepTimeMins || 20,
      description: dish.description,
      isVeg: dish.isVeg,
      isAvailable: dish.isAvailable,
      isBestseller: Boolean(dish.isBestseller),
      imageUrl: dish.imageUrl,
      includesText: (dish.includes || []).join('\n'),
      addons: dish.addons ? [...dish.addons] : [],
    });
    setNewAddonName('');
    setNewAddonPrice('40');
    setNewAddonVeg(true);
    setDishEditor({ mode: 'edit', restaurantId: dish.restaurantId, dishId: dish.id });
  };

  const handleSaveDish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dishEditor || !dishForm.name.trim()) return;
    const payload = {
      restaurantId: dishEditor.restaurantId,
      name: dishForm.name.trim(),
      category: dishForm.category.trim() || 'Main Course',
      price: Math.max(0, Number(dishForm.price) || 0),
      prepTimeMins: Math.max(5, Number(dishForm.prepTimeMins) || 20),
      description: dishForm.description.trim(),
      isVeg: dishForm.isVeg,
      isAvailable: dishForm.isAvailable,
      isBestseller: dishForm.isBestseller,
      imageUrl: dishForm.imageUrl.trim() || IMAGES.biryani,
      includes: dishForm.includesText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      addons: dishForm.addons,
    };
    if (dishEditor.mode === 'add') {
      addMenuItem(payload);
    } else if (dishEditor.dishId) {
      updateMenuItem(dishEditor.dishId, payload);
    }
    setDishEditor(null);
  };

  const handleAddAddonToForm = () => {
    if (!newAddonName.trim()) return;
    setDishForm((prev) => ({
      ...prev,
      addons: [
        ...prev.addons,
        {
          id: `add-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: newAddonName.trim(),
          price: Math.max(0, Number(newAddonPrice) || 0),
          isVeg: newAddonVeg,
        },
      ],
    }));
    setNewAddonName('');
    setNewAddonPrice('40');
  };

  const openEditRestaurant = (r: Restaurant) => {
    setRestForm({
      name: r.name,
      ownerName: r.ownerName,
      ownerPhone: r.ownerPhone,
      ownerEmail: r.ownerEmail,
      password: r.password || '',
      cuisineText: r.cuisine.join(', '),
      address: r.address,
      city: r.city,
      openingHours: r.openingHours || '10:00 AM – 11:00 PM',
      deliveryTimeMins: r.deliveryTimeMins,
      costForTwo: r.costForTwo,
      commissionRate: r.commissionRate,
      isPureVeg: r.isPureVeg,
      coverImage: r.coverImage,
      fssaiLicense: r.fssaiLicense,
      gstNumber: r.gstNumber || '',
      panNumber: r.panNumber || '',
      bankAccountHolder: r.bankAccountHolder || '',
      bankName: r.bankName || '',
      bankBranch: r.bankBranch || '',
      bankAccountNumber: r.bankAccountNumber || '',
      bankIfsc: r.bankIfsc || '',
      upiId: r.upiId || '',
    });
    setEditingRestId(r.id);
  };

  const handleSaveRestaurant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRestId || !restForm.name.trim()) return;
    updateRestaurantProfile(editingRestId, {
      name: restForm.name.trim(),
      ownerName: restForm.ownerName.trim(),
      ownerPhone: restForm.ownerPhone.trim(),
      ownerEmail: restForm.ownerEmail.trim(),
      ...(restForm.password.trim() ? { password: restForm.password.trim() } : {}),
      cuisine: restForm.cuisineText
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      address: restForm.address.trim(),
      city: restForm.city.trim(),
      openingHours: restForm.openingHours.trim(),
      deliveryTimeMins: Math.max(5, Number(restForm.deliveryTimeMins) || 25),
      costForTwo: Math.max(50, Number(restForm.costForTwo) || 400),
      commissionRate: Math.max(0, Math.min(60, Number(restForm.commissionRate) || 18)),
      isPureVeg: restForm.isPureVeg,
      coverImage: restForm.coverImage.trim() || IMAGES.biryani,
      fssaiLicense: restForm.fssaiLicense.trim(),
      gstNumber: restForm.gstNumber.trim() || undefined,
      panNumber: restForm.panNumber.trim().toUpperCase() || undefined,
      bankAccountHolder: restForm.bankAccountHolder.trim() || undefined,
      bankName: restForm.bankName.trim() || undefined,
      bankBranch: restForm.bankBranch.trim() || undefined,
      bankAccountNumber: restForm.bankAccountNumber.trim() || undefined,
      bankIfsc: restForm.bankIfsc.trim().toUpperCase() || undefined,
      upiId: restForm.upiId.trim() || undefined,
    });
    setEditingRestId(null);
  };

  const handleSaveCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponForm.code.trim()) return;
    const payload = {
      code: couponForm.code.trim().toUpperCase(),
      label:
        couponForm.label.trim() ||
        (couponForm.discountType === 'flat'
          ? `Flat ₹${couponForm.value} off on orders above ₹${couponForm.minOrder}`
          : `${couponForm.value}% off up to ₹${couponForm.maxDiscount} above ₹${couponForm.minOrder}`),
      minOrder: Math.max(0, Number(couponForm.minOrder) || 0),
      discountType: couponForm.discountType,
      value: Math.max(1, Number(couponForm.value) || 1),
      maxDiscount: Math.max(1, Number(couponForm.maxDiscount) || Number(couponForm.value) || 1),
      isActive: couponForm.isActive,
      singleUsePerUser: couponForm.singleUsePerUser,
      firstOrderOnly: couponForm.firstOrderOnly,
    };
    if (editingCouponId) {
      updateCoupon(editingCouponId, payload);
      setEditingCouponId(null);
    } else {
      addCoupon(payload);
    }
    setCouponForm({
      code: '',
      label: '',
      minOrder: 199,
      discountType: 'flat',
      value: 50,
      maxDiscount: 100,
      isActive: true,
      singleUsePerUser: true,
      firstOrderOnly: false,
    });
  };

  const startEditCoupon = (c: Coupon) => {
    setEditingCouponId(c.id);
    setCouponForm({
      code: c.code,
      label: c.label,
      minOrder: c.minOrder,
      discountType: c.discountType,
      value: c.value,
      maxDiscount: c.maxDiscount,
      isActive: c.isActive,
      singleUsePerUser: c.singleUsePerUser ?? true,
      firstOrderOnly: c.firstOrderOnly ?? false,
    });
  };

  const handleChangeAdminPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    if (pwNew !== pwConfirm) {
      setPwError('New password and confirm password do not match.');
      return;
    }
    const res = updateAdminPassword(pwCurrent, pwNew, pwNewEmail);
    if (!res.ok) {
      setPwError(res.error || 'Could not update password.');
      return;
    }
    setPwCurrent('');
    setPwNew('');
    setPwConfirm('');
  };

  const handleAddCuisine = () => {
    const clean = newCuisineName.trim();
    if (!clean) return;
    const current = storeConfig.cuisines || [];
    if (current.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      pushToast('Already exists', `"${clean}" is already in your cuisines list.`, 'default');
      return;
    }
    updateStoreConfig({ cuisines: [...current, clean] });
    setNewCuisineName('');
  };

  const handleSaveCuisineEdit = (idx: number) => {
    const clean = editingCuisineVal.trim();
    if (!clean) return;
    const next = [...(storeConfig.cuisines || [])];
    next[idx] = clean;
    updateStoreConfig({ cuisines: next });
    setEditingCuisineIdx(null);
    setEditingCuisineVal('');
  };

  const handleDeleteCuisine = (idx: number) => {
    const next = (storeConfig.cuisines || []).filter((_, i) => i !== idx);
    updateStoreConfig({ cuisines: next });
  };

  const handleSaveInspiration = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspForm.name.trim()) return;
    const payload = {
      name: inspForm.name.trim(),
      keyword: inspForm.keyword.trim() || inspForm.name.trim().toLowerCase(),
      imageUrl: inspForm.imageUrl.trim() || IMAGES.biryani,
    };
    if (editingInspId) {
      updateInspirationItem(editingInspId, payload);
      setEditingInspId(null);
    } else {
      addInspirationItem(payload);
    }
    setInspForm({ name: '', keyword: '', imageUrl: IMAGES.biryani });
  };

  const startEditInspiration = (it: InspirationItem) => {
    setEditingInspId(it.id);
    setInspForm({ name: it.name, keyword: it.keyword, imageUrl: it.imageUrl });
  };

  const handleAddOfferBanner = () => {
    if (!newBanner.title.trim()) {
      pushToast('Title required', 'Enter an offer headline first.', 'default');
      return;
    }
    const created: OfferBanner = {
      id: `bnr-${Date.now()}`,
      title: newBanner.title.trim(),
      subtitle: newBanner.subtitle.trim(),
      couponCode: newBanner.couponCode.trim().toUpperCase() || undefined,
      bgColor: newBanner.bgColor,
      imageUrl: newBanner.imageUrl.trim() || undefined,
      isActive: true,
    };
    setCms((prev) => ({
      ...prev,
      offerBanners: [...(prev.offerBanners || []), created],
    }));
    setNewBanner({
      title: '',
      subtitle: '',
      couponCode: '',
      bgColor: '#141210',
      imageUrl: IMAGES.biryani,
    });
    pushToast('Banner added', 'Click "Save & Publish Live" to push to storefront.', 'success');
  };

  const updateCmsBanner = (id: string, patch: Partial<OfferBanner>) => {
    setCms((prev) => ({
      ...prev,
      offerBanners: (prev.offerBanners || []).map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  };

  const deleteCmsBanner = (id: string) => {
    setCms((prev) => ({
      ...prev,
      offerBanners: (prev.offerBanners || []).filter((b) => b.id !== id),
    }));
  };

  // Locked Master Admin Login Gate
  if (session?.role !== 'admin') {
    return (
      <div className="flex min-h-screen flex-col bg-[#141210] text-white">
        <header className="border-b border-white/10">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <span className="font-display text-lg font-bold tracking-tight">
              {storeConfig.brandName} Admin
            </span>
            <button
              onClick={onBackToStorefront}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-white/70 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Return to storefront</span>
            </button>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-6 py-12">
          <form
            onSubmit={handleLogin}
            className="w-full max-w-md space-y-5 rounded-2xl border border-white/10 bg-[#1D1A17] p-8"
          >
            <div>
              <ShieldCheck className="h-8 w-8 text-[#D92B3A]" />
              <h1 className="mt-3 font-display text-2xl font-bold">Master Admin Console</h1>
              <p className="mt-1 text-sm text-white/60">
                Full control over restaurant approvals, food items, complaints, reviews, payouts, and A-to-Z store settings.
              </p>
            </div>
            {error && (
              <p className="rounded-lg bg-[#D92B3A]/20 px-3 py-2 text-xs font-medium text-[#FCA5A5]">
                {error}
              </p>
            )}
            <div className="space-y-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Admin email"
                className="w-full rounded-lg border border-white/15 bg-[#141210] px-3.5 py-2.5 text-sm text-white"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Admin password"
                className="w-full rounded-lg border border-white/15 bg-[#141210] px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-[#D92B3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#B91E2C] cursor-pointer"
            >
              Unlock Admin Panel
            </button>
            <p className="border-t border-white/10 pt-4 text-xs text-white/50">
              Default login: <span className="font-mono text-white/80">{adminEmail}</span> (default password: <span className="font-mono text-white/80">admin123</span>, changeable inside Settings).
            </p>
          </form>
        </main>
      </div>
    );
  }

  const allCustomerRows = (() => {
    const map = new Map<
      string,
      {
        id: string;
        canDelete: boolean;
        name: string;
        email: string;
        phone: string;
        addresses: string[];
        deviceId: string;
        totalOrders: number;
        totalSpent: number;
        lastSeenAt: string;
      }
    >();

    customers.forEach((c) => {
      const key = (c.email || c.phone || c.id).toLowerCase();
      map.set(key, {
        id: c.id,
        canDelete: true,
        name: c.name,
        email: c.email,
        phone: c.phone,
        addresses: c.addresses
          .map((a) => [a.line1, a.area, a.city].filter(Boolean).join(', ') + (a.pincode ? ` - ${a.pincode}` : ''))
          .filter(Boolean),
        deviceId: c.deviceId || '—',
        totalOrders: c.totalOrders,
        totalSpent: c.totalSpent,
        lastSeenAt: c.lastSeenAt,
      });
    });

    orders.forEach((o) => {
      const key = (o.customerEmail || o.customerId || o.customerPhone || o.id).toLowerCase();
      const existing = map.get(key);
      if (existing) {
        if (o.deliveryAddress && !existing.addresses.includes(o.deliveryAddress)) {
          existing.addresses.push(o.deliveryAddress);
        }
        return;
      }
      const matchingOrders = orders.filter(
        (x) => (x.customerEmail || x.customerId || x.customerPhone).toLowerCase() === key && x.status !== 'cancelled'
      );
      map.set(key, {
        id: `ord-cust-${o.id}`,
        canDelete: false,
        name: o.customerName,
        email: o.customerEmail || (o.customerId.includes('@') ? o.customerId : '—'),
        phone: o.customerPhone,
        addresses: Array.from(new Set(matchingOrders.map((x) => x.deliveryAddress).filter(Boolean))),
        deviceId: o.deviceId || '—',
        totalOrders: matchingOrders.length,
        totalSpent: matchingOrders.reduce((s, x) => s + x.totalAmount, 0),
        lastSeenAt: o.placedAt,
      });
    });

    const q = customerSearch.trim().toLowerCase();
    return Array.from(map.values())
      .filter((row) => {
        if (!q) return true;
        return (
          row.name.toLowerCase().includes(q) ||
          row.phone.toLowerCase().includes(q) ||
          row.email.toLowerCase().includes(q) ||
          row.addresses.some((a) => a.toLowerCase().includes(q)) ||
          row.deviceId.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.lastSeenAt || '').localeCompare(a.lastSeenAt || ''));
  })();

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'approvals', label: `Approvals (${pendingRestaurants.length})` },
    { id: 'restaurants', label: 'Restaurants' },
    { id: 'food', label: 'Food Items' },
    { id: 'orders', label: 'Orders' },
    { id: 'customers', label: `Customers (${allCustomerRows.length})` },
    { id: 'complaints', label: `Complaints (${totals.openComplaints})` },
    { id: 'reviews', label: 'Reviews' },
    { id: 'wallet', label: 'Wallet' },
    { id: 'payouts', label: 'Payouts' },
    { id: 'coupons', label: `Coupons (${coupons.length})` },
    { id: 'cms', label: 'Store Editor' },
    { id: 'settings', label: 'Settings' },
    { id: 'overview', label: 'Analytics' },
  ];

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#141210]">
      {/* Dark Master Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#141210] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-6 py-4">
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            {storeConfig.brandName} Admin
          </span>

          <div className="relative flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={refreshState}
              title="Refresh latest data"
              aria-label="Refresh latest data"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium hover:bg-white/10 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              onClick={onBackToStorefront}
              className="hidden rounded-lg border border-white/15 px-3 py-2 text-xs font-medium hover:bg-white/10 sm:inline-flex cursor-pointer"
            >
              View Live Store
            </button>
            <button
              onClick={() => {
                setNotifOpen((v) => !v);
                markRoleNotificationsRead('admin');
              }}
              aria-label="Admin notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 hover:bg-white/10 cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadAdmin > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#D92B3A] px-1 text-[10px] font-bold tabular-nums">
                  {unreadAdmin}
                </span>
              )}
            </button>
            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium hover:bg-white/10 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 z-50 w-80 rounded-xl border border-[#E6E2DC] bg-white p-3 text-[#141210] shadow-xl">
                <div className="flex items-center justify-between border-b border-[#F0ECE6] pb-2">
                  <span className="text-xs font-semibold">Platform Alerts</span>
                  <button onClick={() => setNotifOpen(false)} className="cursor-pointer">
                    <X className="h-3.5 w-3.5 text-[#6B655E]" />
                  </button>
                </div>
                <div className="mt-2 max-h-60 space-y-2 overflow-y-auto">
                  {adminNotifs.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#6B655E]">All caught up.</p>
                  ) : (
                    adminNotifs.slice(0, 8).map((n) => (
                      <div key={n.id} className="rounded-lg bg-[#F8F7F4] p-2.5">
                        <p className="text-xs font-semibold">{n.title}</p>
                        <p className="mt-0.5 text-[11px] text-[#6B655E]">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Clean Scrollable Secondary Nav Bar for 9 Admin Sections */}
        <div className="border-t border-white/10 bg-[#1B1815]">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-6 py-2.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setInspectRestaurantId(null);
                  setTab(t.id);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  tab === t.id && !inspectRestaurantId
                    ? 'bg-[#D92B3A] text-white'
                    : 'text-white/70 hover:bg-white/10 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        {/* Top Platform KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E6E2DC] bg-white p-5">
            <p className="text-xs text-[#6B655E]">Pending Approvals</p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#D92B3A] tabular-nums">{pendingRestaurants.length}</p>
          </div>
          <div className="rounded-2xl border border-[#E6E2DC] bg-white p-5">
            <p className="text-xs text-[#6B655E]">Open Complaints</p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#B45309] tabular-nums">{totals.openComplaints}</p>
          </div>
          <div className="rounded-2xl border border-[#E6E2DC] bg-white p-5">
            <p className="text-xs text-[#6B655E]">Platform GMV</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums">₹{totals.gmv.toLocaleString('en-IN')}</p>
          </div>
          <div className="rounded-2xl border border-[#E6E2DC] bg-white p-5">
            <p className="text-xs text-[#6B655E]">Live Restaurants</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums">{totals.approvedCount}</p>
          </div>
        </div>

        {/* Supabase Status */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6E2DC] bg-white px-5 py-3 text-xs">
          <div className="flex items-center gap-2 text-[#6B655E]">
            <Database className="h-4 w-4 text-[#141210]" />
            <span>
              Database:{' '}
              <strong className="text-[#141210]">
                {isSupabaseConfigured ? 'Supabase Live Connected' : 'Local real-time sync (ready for Supabase keys)'}
              </strong>
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#6B655E]">supabase/schema.sql</span>
        </div>

        {/* RESTAURANT STORE INSPECTOR (Zomato-style pre-approval & item moderation view) */}
        {inspectedRestaurant && (
          <div className="space-y-6">
            <button
              onClick={() => setInspectRestaurantId(null)}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#6B655E] hover:text-[#141210] cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to {tab === 'approvals' ? 'Approvals Queue' : 'Restaurants'}</span>
            </button>

            {/* Status Banner */}
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-5 py-3.5 text-xs ${
                inspectedRestaurant.status === 'approved'
                  ? 'border-[#15803D]/30 bg-[#F0FDF4] text-[#166534]'
                  : 'border-[#D97706]/30 bg-[#FFFBEB] text-[#92400E]'
              }`}
            >
              <span className="font-semibold">
                {inspectedRestaurant.status === 'approved'
                  ? 'LIVE ON CUSTOMER APP — Customers can currently order all visible items below.'
                  : inspectedRestaurant.status === 'pending'
                  ? 'PENDING REVIEW (HIDDEN FROM CUSTOMERS) — Check every uploaded item below before approving.'
                  : `STATUS: ${inspectedRestaurant.status.toUpperCase()} — Currently hidden from customers.`}
              </span>
              <span className="font-mono tabular-nums">{inspectedMenu.length} dishes uploaded</span>
            </div>

            {/* Full Restaurant Card + Admin Moderation Actions */}
            <div className="grid items-stretch gap-6 rounded-2xl border border-[#E6E2DC] bg-white p-6 md:grid-cols-12">
              <div className="overflow-hidden rounded-xl bg-[#EDE9E2] md:col-span-4">
                <FoodImage
                  src={inspectedRestaurant.coverImage}
                  alt={inspectedRestaurant.name}
                  className="aspect-[4/3] h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-col justify-between gap-4 md:col-span-8">
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-2xl font-bold">{inspectedRestaurant.name}</h2>
                      <p className="mt-1 text-xs text-[#6B655E]">
                        {inspectedRestaurant.cuisine.join(' · ')}
                        {inspectedRestaurant.isPureVeg ? ' · Pure Veg' : ''}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold uppercase ${
                        inspectedRestaurant.status === 'approved'
                          ? 'text-[#15803D]'
                          : inspectedRestaurant.status === 'pending'
                          ? 'text-[#B45309]'
                          : 'text-[#D92B3A]'
                      }`}
                    >
                      {inspectedRestaurant.status}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-2 rounded-xl bg-[#F8F7F4] p-4 text-xs text-[#6B655E] sm:grid-cols-2">
                    <p><strong className="text-[#141210]">Owner:</strong> {inspectedRestaurant.ownerName}</p>
                    <p className="tabular-nums">
                      <strong className="text-[#141210]">Phone:</strong>{' '}
                      <a href={`tel:${inspectedRestaurant.ownerPhone.replace(/\s+/g, '')}`} className="inline-flex items-center gap-1 font-mono font-medium text-[#D92B3A] hover:underline">
                        <Phone className="h-3 w-3" /> {inspectedRestaurant.ownerPhone}
                      </a>
                    </p>
                    <p><strong className="text-[#141210]">Email:</strong> {inspectedRestaurant.ownerEmail}</p>
                    <p className="font-mono"><strong className="text-[#141210] font-sans">FSSAI:</strong> {inspectedRestaurant.fssaiLicense}</p>
                    <p className="sm:col-span-2"><strong className="text-[#141210]">Address:</strong> {inspectedRestaurant.address}, {inspectedRestaurant.city}</p>
                    <p><strong className="text-[#141210]">GSTIN:</strong> <span className="font-mono">{inspectedRestaurant.gstNumber || 'Not provided'}</span></p>
                    <p><strong className="text-[#141210]">Hours:</strong> {inspectedRestaurant.openingHours || '10:00 AM – 11:00 PM'}</p>
                  </div>
                </div>

                {/* Admin Decision Controls */}
                <div className="flex flex-wrap items-center gap-2 border-t border-[#F0ECE6] pt-4">
                  <button
                    onClick={() => openEditRestaurant(inspectedRestaurant)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#141210] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2B2723] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Restaurant Details
                  </button>
                  {inspectedRestaurant.status !== 'approved' && (
                    <button
                      onClick={() => approveRestaurant(inspectedRestaurant.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve &amp; Go Live
                    </button>
                  )}
                  {inspectedRestaurant.status === 'pending' && (
                    <button
                      onClick={() => setRejectModalId(inspectedRestaurant.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E2DC] bg-white px-4 py-2 text-xs font-semibold text-[#D92B3A] cursor-pointer"
                    >
                      <XCircle className="h-4 w-4" />
                      Reject Shop
                    </button>
                  )}
                  {inspectedRestaurant.status === 'approved' && (
                    <button
                      onClick={() => suspendRestaurant(inspectedRestaurant.id)}
                      className="rounded-lg border border-[#E6E2DC] bg-white px-4 py-2 text-xs font-semibold text-[#B45309] cursor-pointer"
                    >
                      Suspend (Hide from app)
                    </button>
                  )}
                  <button
                    onClick={() =>
                      setConfirmDelete({
                        title: `Delete "${inspectedRestaurant.name}"?`,
                        message: 'Permanently delete this restaurant and every food item it uploaded.',
                        onConfirm: () => {
                          deleteRestaurant(inspectedRestaurant.id);
                          setInspectRestaurantId(null);
                        },
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D92B3A]/30 px-4 py-2 text-xs font-semibold text-[#D92B3A] hover:bg-[#D92B3A]/10 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Restaurant
                  </button>
                </div>
              </div>
            </div>

            {/* Inspector Sub-Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto border-b border-[#E6E2DC] pb-2">
              {([
                { id: 'menu', label: `Menu & Food Items (${inspectedMenu.length})` },
                { id: 'bank', label: 'Bank & Legal Details' },
                { id: 'orders', label: `Orders (${inspectedOrders.length})` },
                { id: 'reviews', label: `Reviews (${inspectedReviews.length})` },
                { id: 'complaints', label: `Complaints (${inspectedComplaints.length})` },
              ] as const).map((sub) => (
                <button
                  key={sub.id}
                  onClick={() => setInspectTab(sub.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    inspectTab === sub.id
                      ? 'bg-[#141210] text-white'
                      : 'bg-white border border-[#E6E2DC] text-[#6B655E] hover:text-[#141210]'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            {/* INSPECTOR: BANK & LEGAL DETAILS */}
            {inspectTab === 'bank' && (
              <div className="grid gap-5 md:grid-cols-2">
                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-6 space-y-3">
                  <h3 className="flex items-center gap-2 font-display text-base font-bold">
                    <Building2 className="h-4 w-4 text-[#D92B3A]" /> Bank Settlement Details
                  </h3>
                  <div className="divide-y divide-[#F0ECE6] text-xs">
                    {[
                      { label: 'Account Holder', val: inspectedRestaurant.bankAccountHolder, copy: false },
                      { label: 'Bank Name', val: inspectedRestaurant.bankName, copy: false },
                      { label: 'Branch', val: inspectedRestaurant.bankBranch, copy: false },
                      { label: 'Account Number', val: inspectedRestaurant.bankAccountNumber, copy: true, mono: true },
                      { label: 'IFSC Code', val: inspectedRestaurant.bankIfsc, copy: true, mono: true },
                      { label: 'UPI ID', val: inspectedRestaurant.upiId, copy: true, mono: true },
                      { label: 'Platform Commission', val: `${inspectedRestaurant.commissionRate}%`, copy: false, mono: true },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between gap-3 py-2.5">
                        <span className="text-[#6B655E]">{row.label}</span>
                        <div className="flex items-center gap-2">
                          <span className={`font-semibold text-[#141210] ${row.mono ? 'font-mono' : ''}`}>
                            {row.val || 'Not provided'}
                          </span>
                          {row.copy && row.val && (
                            <button
                              onClick={() => copyText(row.label, row.val)}
                              className="text-[#D92B3A] hover:opacity-70 cursor-pointer"
                              aria-label={`Copy ${row.label}`}
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-6 space-y-3">
                  <h3 className="font-display text-base font-bold">KYC, Legal &amp; Contact Details</h3>
                  <div className="divide-y divide-[#F0ECE6] text-xs">
                    {[
                      { label: 'Name as per PAN', val: inspectedRestaurant.ownerName },
                      {
                        label: 'Bank Name Match',
                        val: inspectedRestaurant.bankNameVerified
                          ? 'Auto-Verified with PAN'
                          : inspectedRestaurant.bankAccountHolder &&
                            inspectedRestaurant.bankAccountHolder.trim().toLowerCase() ===
                              inspectedRestaurant.ownerName.trim().toLowerCase()
                          ? 'Matched'
                          : 'Pending Check',
                      },
                      { label: 'Phone', val: inspectedRestaurant.ownerPhone, mono: true },
                      { label: 'Email', val: inspectedRestaurant.ownerEmail },
                      { label: 'Full Address', val: `${inspectedRestaurant.address}, ${inspectedRestaurant.city}` },
                      { label: 'FSSAI License', val: inspectedRestaurant.fssaiLicense, mono: true },
                      { label: 'GSTIN', val: inspectedRestaurant.gstNumber || 'Not provided', mono: true },
                      { label: 'PAN Number', val: inspectedRestaurant.panNumber || 'Not provided', mono: true },
                      { label: 'Aadhaar Number', val: inspectedRestaurant.aadhaarNumber || 'Not provided', mono: true },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between gap-3 py-2.5">
                        <span className="text-[#6B655E] shrink-0">{row.label}</span>
                        <span
                          className={`text-right font-semibold ${
                            row.val === 'Auto-Verified with PAN' || row.val === 'Matched'
                              ? 'text-[#15803D]'
                              : 'text-[#141210]'
                          } ${row.mono ? 'font-mono' : ''}`}
                        >
                          {row.val}
                        </span>
                      </div>
                    ))}
                  </div>
                  {(inspectedRestaurant.fssaiDocUrl || inspectedRestaurant.panDocUrl || inspectedRestaurant.aadhaarDocUrl) && (
                    <div className="space-y-2 border-t border-[#F0ECE6] pt-3">
                      <p className="text-xs font-bold text-[#141210]">Uploaded KYC Documents</p>
                      <div className="grid gap-3 sm:grid-cols-3">
                        {[
                          { label: 'FSSAI Certificate', url: inspectedRestaurant.fssaiDocUrl, name: inspectedRestaurant.fssaiDocName },
                          { label: 'PAN Card', url: inspectedRestaurant.panDocUrl, name: inspectedRestaurant.panDocName },
                          { label: 'Aadhaar Card', url: inspectedRestaurant.aadhaarDocUrl, name: inspectedRestaurant.aadhaarDocName },
                        ].map((doc) =>
                          doc.url ? (
                            <div key={doc.label} className="rounded-xl border border-[#E6E2DC] bg-[#FAF9F7] p-2.5 space-y-2">
                              <p className="text-[11px] font-semibold text-[#141210]">{doc.label}</p>
                              {doc.url.startsWith('data:image/') ? (
                                <img src={doc.url} alt={doc.label} className="h-24 w-full rounded-lg object-cover border border-[#E6E2DC]" />
                              ) : (
                                <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-[#E6E2DC] bg-white text-[11px] font-mono text-[#6B655E]">
                                  PDF Document
                                </div>
                              )}
                              <a
                                href={doc.url}
                                download={doc.name || `${doc.label.toLowerCase().replace(/\s+/g, '-')}`}
                                className="inline-flex w-full items-center justify-center rounded-lg bg-[#141210] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#2A2622]"
                              >
                                Download {doc.label}
                              </a>
                            </div>
                          ) : null
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Partner Login Credentials (ID / Password + Reset) */}
                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-6 space-y-4 lg:col-span-2">
                  <div>
                    <h3 className="flex items-center gap-2 font-display text-base font-bold">
                      <KeyRound className="h-4 w-4 text-[#D92B3A]" />
                      Partner Login Credentials (Support &amp; Reset)
                    </h3>
                    <p className="text-xs text-[#6B655E]">
                      If this restaurant forgets its login ID or password, verify the owner and view or reset credentials here.
                    </p>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-[#E6E2DC] bg-[#FAF9F7] p-3.5 space-y-1">
                      <p className="text-[11px] font-semibold text-[#6B655E]">Login ID (Email)</p>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-semibold text-[#141210] truncate">
                          {inspectedRestaurant.ownerEmail}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyText('Login ID', inspectedRestaurant.ownerEmail)}
                          className="text-[#D92B3A] hover:opacity-75 cursor-pointer shrink-0"
                          aria-label="Copy login email"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#E6E2DC] bg-[#FAF9F7] p-3.5 space-y-1">
                      <p className="text-[11px] font-semibold text-[#6B655E]">Current Password</p>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-semibold text-[#141210]">
                          {showInspectorPass
                            ? inspectedRestaurant.password || 'partner123'
                            : '••••••••'}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setShowInspectorPass((v) => !v)}
                            className="inline-flex items-center gap-1 rounded border border-[#E6E2DC] bg-white px-2 py-1 text-[11px] font-semibold text-[#141210] cursor-pointer"
                          >
                            {showInspectorPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            {showInspectorPass ? 'Hide' : 'Show'}
                          </button>
                          <button
                            type="button"
                            onClick={() => copyText('Partner Password', inspectedRestaurant.password || 'partner123')}
                            className="text-[#D92B3A] hover:opacity-75 cursor-pointer"
                            aria-label="Copy password"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={resetPassDraft}
                      onChange={(e) => setResetPassDraft(e.target.value)}
                      placeholder="Set new password (min 6 characters)..."
                      className="flex-1 min-w-[220px] rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = resetPassDraft.trim();
                        if (clean.length < 6) {
                          pushToast('Too short', 'New password must be at least 6 characters.', 'alert');
                          return;
                        }
                        updateRestaurantProfile(inspectedRestaurant.id, { password: clean });
                        setResetPassDraft('');
                        setShowInspectorPass(true);
                        pushToast('Password reset', `New password saved for ${inspectedRestaurant.name}.`, 'success');
                      }}
                      className="rounded-lg bg-[#141210] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2A2622] cursor-pointer"
                    >
                      Reset Partner Password
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* INSPECTOR: MENU & FOOD ITEMS */}
            {inspectTab === 'menu' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold">
                      Menu Audit &amp; Editor ({inspectedMenu.length})
                    </h3>
                    <p className="text-xs text-[#6B655E]">
                      Add, edit image/price/details/add-ons, hide, or delete any dish on behalf of this restaurant.
                    </p>
                  </div>
                  <button
                    onClick={() => openAddDish(inspectedRestaurant.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D92B3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91E2C] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Food Item
                  </button>
                </div>

                {inspectedMenu.length === 0 ? (
                  <div className="rounded-2xl border border-[#E6E2DC] bg-white p-12 text-center text-sm text-[#6B655E]">
                    This restaurant hasn&apos;t uploaded any food items yet. Click &quot;Add Food Item&quot; above to add one for them.
                  </div>
                ) : (
                  <>
                    {/* Category Filter Pills */}
                    {inspectedCategories.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => setInspectCategory('ALL')}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            inspectCategory === 'ALL'
                              ? 'bg-[#D92B3A] text-white'
                              : 'border border-[#E6E2DC] bg-white text-[#6B655E]'
                          }`}
                        >
                          All ({inspectedMenu.length})
                        </button>
                        {inspectedCategories.map((cat) => {
                          const cCount = inspectedMenu.filter((m) => m.category.toLowerCase() === cat.toLowerCase()).length;
                          return (
                            <button
                              key={cat}
                              onClick={() => setInspectCategory(cat)}
                              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                                inspectCategory.toLowerCase() === cat.toLowerCase()
                                  ? 'bg-[#D92B3A] text-white'
                                  : 'border border-[#E6E2DC] bg-white text-[#6B655E]'
                              }`}
                            >
                              {cat} ({cCount})
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="grid gap-5 md:grid-cols-2">
                      {filteredInspectedMenu.map((dish) => (
                        <div key={dish.id} className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
                          <div className="flex gap-4 p-4">
                            <FoodImage
                              src={dish.imageUrl}
                              alt={dish.name}
                              className="h-28 w-28 shrink-0 rounded-xl object-cover"
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 text-[11px] text-[#6B655E]">
                                  <VegMark isVeg={dish.isVeg} showLabel />
                                  <span>·</span>
                                  <span>{dish.category}</span>
                                </span>
                                <span className={`text-[11px] font-semibold ${dish.isAvailable ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                                  {dish.isAvailable ? 'Visible' : 'Hidden'}
                                </span>
                              </div>
                              <h3 className="font-display text-base font-bold text-[#141210]">{dish.name}</h3>
                              <p className="text-xs leading-relaxed text-[#6B655E]">{dish.description}</p>
                              <p className="font-mono text-sm font-bold tabular-nums">₹{dish.price}</p>
                            </div>
                          </div>

                          {/* Full Includes + Add-ons Audit Details */}
                          {(dish.includes?.length > 0 || dish.addons?.length > 0) && (
                            <div className="grid gap-3 border-t border-[#F0ECE6] bg-[#FAF9F7] px-4 py-3 text-xs sm:grid-cols-2">
                              {dish.includes?.length > 0 && (
                                <div>
                                  <p className="font-semibold text-[#141210]">What&apos;s included:</p>
                                  <ul className="mt-1 space-y-0.5 text-[#6B655E]">
                                    {dish.includes.map((inc, idx) => (
                                      <li key={idx} className="flex items-start gap-1.5">
                                        <Check className="mt-0.5 h-3 w-3 shrink-0 text-[#15803D]" />
                                        <span>{inc}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              {dish.addons?.length > 0 && (
                                <div>
                                  <p className="font-semibold text-[#141210]">Add-ons ({dish.addons.length}):</p>
                                  <ul className="mt-1 space-y-0.5 text-[#6B655E]">
                                    {dish.addons.map((ad) => (
                                      <li key={ad.id} className="flex justify-between gap-2">
                                        <span className="truncate">{ad.name}</span>
                                        <span className="font-mono shrink-0">₹{ad.price}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#F0ECE6] px-4 py-3">
                            <button
                              onClick={() => openEditDish(dish)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#141210] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2B2723] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit item
                            </button>
                            <button
                              onClick={() => toggleMenuItemAvailability(dish.id)}
                              className="rounded-lg border border-[#E6E2DC] px-3 py-1.5 text-xs font-medium cursor-pointer"
                            >
                              {dish.isAvailable ? 'Hide item' : 'Make visible'}
                            </button>
                            <button
                              onClick={() =>
                                setConfirmDelete({
                                  title: `Delete "${dish.name}"?`,
                                  message: `Permanently remove this item from ${inspectedRestaurant.name}.`,
                                  onConfirm: () => deleteMenuItem(dish.id),
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#D92B3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B91E2C] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* INSPECTOR: ORDERS */}
            {inspectTab === 'orders' && (
              inspectedOrders.length === 0 ? (
                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-10 text-center text-sm text-[#6B655E]">
                  No orders for this restaurant yet.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-[#E6E2DC] bg-white">
                  <table className="w-full min-w-[640px] text-left text-xs tabular-nums">
                    <thead className="border-b border-[#E6E2DC] bg-[#FAF9F7] text-[#6B655E]">
                      <tr>
                        <th className="px-5 py-3">Order</th>
                        <th className="px-5 py-3">Customer</th>
                        <th className="px-5 py-3 text-right">Total</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0ECE6]">
                      {inspectedOrders.map((o) => (
                        <tr key={o.id}>
                          <td className="px-5 py-3 font-mono font-semibold">{o.orderNumber}</td>
                          <td className="px-5 py-3">{o.customerName}</td>
                          <td className="px-5 py-3 text-right font-mono font-semibold">₹{o.totalAmount}</td>
                          <td className="px-5 py-3 capitalize font-semibold">{o.status.replace(/_/g, ' ')}</td>
                          <td className="px-5 py-3 text-right">
                            <button
                              onClick={() =>
                                setConfirmDelete({
                                  title: `Delete Order ${o.orderNumber}?`,
                                  message: 'Permanently delete this order record.',
                                  onConfirm: () => deleteOrder(o.id),
                                })
                              }
                              className="text-xs font-semibold text-[#D92B3A] cursor-pointer"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}

            {/* INSPECTOR: REVIEWS */}
            {inspectTab === 'reviews' && (
              inspectedReviews.length === 0 ? (
                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-10 text-center text-sm text-[#6B655E]">
                  No reviews yet.
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {inspectedReviews.map((rev) => (
                    <div key={rev.id} className="rounded-2xl border border-[#E6E2DC] bg-white p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold">{rev.customerName}</p>
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#15803D]">
                            <Star className="h-3.5 w-3.5 fill-[#15803D]" /> {rev.rating}.0
                          </span>
                          <button
                            onClick={() =>
                              setConfirmDelete({
                                title: 'Delete review?',
                                message: `Remove ${rev.customerName}'s review permanently.`,
                                onConfirm: () => deleteReview(rev.id),
                              })
                            }
                            className="text-[#D92B3A] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-[#6B655E]">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )
            )}

            {/* INSPECTOR: COMPLAINTS */}
            {inspectTab === 'complaints' && (
              inspectedComplaints.length === 0 ? (
                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-10 text-center text-sm text-[#6B655E]">
                  Zero complaints against this restaurant.
                </div>
              ) : (
                <div className="space-y-3">
                  {inspectedComplaints.map((c) => (
                    <div key={c.id} className="rounded-2xl border border-[#E6E2DC] bg-white p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-semibold text-[#D92B3A]">{c.category}</p>
                          <p className="text-sm font-semibold">{c.customerName} ({c.customerPhone})</p>
                        </div>
                        <button
                          onClick={() =>
                            setConfirmDelete({
                              title: 'Delete complaint?',
                              message: 'Remove this complaint permanently.',
                              onConfirm: () => deleteComplaint(c.id),
                            })
                          }
                          className="text-xs font-semibold text-[#D92B3A] cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                      <p className="text-xs">{c.description}</p>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        )}

        {/* APPROVALS TAB */}
        {!inspectedRestaurant && tab === 'approvals' && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold">Pending restaurant approvals</h2>
            <p className="text-xs text-[#6B655E]">
              Click any restaurant or &quot;Inspect Store &amp; Menu&quot; to check every uploaded dish before approving it to go live.
            </p>
            {pendingRestaurants.length === 0 ? (
              <div className="rounded-2xl border border-[#E6E2DC] bg-white p-12 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-[#15803D]" />
                <p className="mt-3 text-base font-semibold">No pending registrations</p>
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                {pendingRestaurants.map((r) => {
                  const dishCount = menuItems.filter((m) => m.restaurantId === r.id).length;
                  return (
                    <div key={r.id} className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
                      <button
                        onClick={() => {
                          setInspectTab('menu');
                          setInspectRestaurantId(r.id);
                        }}
                        className="flex w-full gap-4 p-5 text-left transition-colors hover:bg-[#FAF9F7] cursor-pointer"
                      >
                        <FoodImage src={r.coverImage} alt={r.name} className="h-24 w-28 shrink-0 rounded-xl object-cover" />
                        <div className="min-w-0 flex-1 space-y-1">
                          <h3 className="font-display text-lg font-bold">{r.name}</h3>
                          <p className="text-xs text-[#6B655E]">{r.cuisine.join(', ')}</p>
                          <p className="text-xs text-[#6B655E]">{r.address}, {r.city}</p>
                          <p className="font-mono text-[11px]">
                            FSSAI: {r.fssaiLicense} · {dishCount} uploaded {dishCount === 1 ? 'dish' : 'dishes'}
                          </p>
                          <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] font-semibold">
                            {r.fssaiDocUrl && (
                              <span className="rounded bg-[#15803D]/10 px-1.5 py-0.5 text-[#15803D]">FSSAI Doc ✓</span>
                            )}
                            {r.panDocUrl && (
                              <span className="rounded bg-[#15803D]/10 px-1.5 py-0.5 text-[#15803D]">PAN Doc ✓</span>
                            )}
                            {r.aadhaarDocUrl && (
                              <span className="rounded bg-[#15803D]/10 px-1.5 py-0.5 text-[#15803D]">Aadhaar Doc ✓</span>
                            )}
                            {r.bankNameVerified && (
                              <span className="rounded bg-[#15803D]/10 px-1.5 py-0.5 text-[#15803D]">PAN–Bank Matched ✓</span>
                            )}
                          </div>
                        </div>
                      </button>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F0ECE6] bg-[#FAF9F7] px-5 py-3 text-xs">
                        <button
                          onClick={() => {
                            setInspectTab('menu');
                            setInspectRestaurantId(r.id);
                          }}
                          className="inline-flex items-center gap-1.5 font-semibold text-[#141210] hover:text-[#D92B3A] cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Inspect Store &amp; Menu ({dishCount})
                        </button>
                        <div className="flex gap-2">
                          <button onClick={() => setRejectModalId(r.id)} className="inline-flex items-center gap-1 rounded-lg border border-[#E6E2DC] bg-white px-3 py-1.5 font-semibold text-[#D92B3A] cursor-pointer">
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                          <button onClick={() => approveRestaurant(r.id)} className="inline-flex items-center gap-1 rounded-lg bg-[#15803D] px-3.5 py-1.5 font-semibold text-white cursor-pointer">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* RESTAURANTS TAB (Click any restaurant to inspect its menu & items!) */}
        {!inspectedRestaurant && tab === 'restaurants' && (
          <div className="overflow-x-auto rounded-2xl border border-[#E6E2DC] bg-white">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-[#E6E2DC] bg-[#FAF9F7] font-semibold text-[#6B655E]">
                <tr>
                  <th className="px-5 py-3">Restaurant (click to inspect)</th>
                  <th className="px-5 py-3">Owner & Phone</th>
                  <th className="px-5 py-3 text-right">Dishes</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE6]">
                {restaurants.map((r) => {
                  const dishCount = menuItems.filter((m) => m.restaurantId === r.id).length;
                  return (
                    <tr key={r.id} className="hover:bg-[#FAF9F7]">
                      <td className="px-5 py-3.5">
                        <button
                          onClick={() => {
                            setInspectTab('menu');
                            setInspectRestaurantId(r.id);
                          }}
                          className="text-left cursor-pointer group"
                        >
                          <p className="font-semibold text-[#141210] group-hover:text-[#D92B3A] underline-offset-2 group-hover:underline">
                            {r.name}
                          </p>
                          <p className="text-[#6B655E]">{r.address}, {r.city}</p>
                        </button>
                      </td>
                      <td className="px-5 py-3.5">
                        <p>{r.ownerName}</p>
                        <p className="font-mono text-[#6B655E]">{r.ownerPhone}</p>
                        <p className="font-mono text-[11px] text-[#847D73]">{r.ownerEmail}</p>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums">{dishCount}</td>
                      <td className="px-5 py-3.5 font-semibold capitalize">{r.status}</td>
                      <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => openEditRestaurant(r)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#E6E2DC] bg-white px-2.5 py-1 font-semibold text-[#141210] cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                        <button
                          onClick={() => {
                            setInspectTab('menu');
                            setInspectRestaurantId(r.id);
                          }}
                          className="inline-flex items-center gap-1 rounded-md bg-[#141210] px-2.5 py-1 font-semibold text-white cursor-pointer"
                        >
                          <Eye className="h-3 w-3" /> Open Store
                        </button>
                        {r.status === 'approved' ? (
                          <button onClick={() => suspendRestaurant(r.id)} className="rounded-md border border-[#E6E2DC] px-2.5 py-1 font-medium cursor-pointer">
                            Suspend
                          </button>
                        ) : (
                          <button onClick={() => reactivateRestaurant(r.id)} className="rounded-md bg-[#15803D] px-2.5 py-1 font-semibold text-white cursor-pointer">
                            Approve
                          </button>
                        )}
                        <button
                          onClick={() =>
                            setConfirmDelete({
                              title: `Delete "${r.name}"?`,
                              message: 'This will permanently delete this restaurant and all of its food items.',
                              onConfirm: () => deleteRestaurant(r.id),
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-[#D92B3A]/30 px-2.5 py-1 font-semibold text-[#D92B3A] hover:bg-[#D92B3A]/10 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ALL FOOD ITEMS TAB (Filter by Restaurant + Delete) */}
        {!inspectedRestaurant && tab === 'food' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-semibold">
                Food items ({filteredFoodItems.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={foodRestFilter}
                  onChange={(e) => setFoodRestFilter(e.target.value)}
                  className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-xs font-medium"
                >
                  <option value="all">All restaurants</option>
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.status})
                    </option>
                  ))}
                </select>
                {restaurants.length > 0 && (
                  <button
                    onClick={() => openAddDish(foodRestFilter !== 'all' ? foodRestFilter : restaurants[0].id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D92B3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B91E2C] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Dish
                  </button>
                )}
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredFoodItems.map((dish) => {
                const rest = restaurants.find((r) => r.id === dish.restaurantId);
                return (
                  <div key={dish.id} className="flex gap-3 rounded-2xl border border-[#E6E2DC] bg-white p-4">
                    <FoodImage src={dish.imageUrl} alt={dish.name} className="h-20 w-20 shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <button
                        onClick={() => {
                          if (rest) {
                            setInspectTab('menu');
                            setInspectRestaurantId(rest.id);
                          }
                        }}
                        className="flex items-center gap-1.5 text-[11px] text-[#6B655E] hover:text-[#D92B3A] cursor-pointer max-w-full"
                      >
                        <VegMark isVeg={dish.isVeg} />
                        <span className="truncate">{rest?.name || 'Unknown'}</span>
                      </button>
                      <h3 className="truncate font-semibold text-sm">{dish.name}</h3>
                      <p className="font-mono text-xs font-bold tabular-nums">₹{dish.price}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => openEditDish(dish)}
                          className="inline-flex items-center gap-1 rounded bg-[#141210] px-2 py-0.5 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          <Pencil className="h-2.5 w-2.5" /> Edit
                        </button>
                        <button
                          onClick={() => toggleMenuItemAvailability(dish.id)}
                          className="rounded border border-[#E6E2DC] px-2 py-0.5 text-[11px] cursor-pointer"
                        >
                          {dish.isAvailable ? 'In stock' : 'Hidden'}
                        </button>
                        <button
                          onClick={() =>
                            setConfirmDelete({
                              title: `Delete "${dish.name}"?`,
                              message: `Permanently remove this dish from ${rest?.name || 'restaurant'}.`,
                              onConfirm: () => deleteMenuItem(dish.id),
                            })
                          }
                          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold text-[#D92B3A] hover:bg-[#D92B3A]/10 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ORDERS TAB (Full Admin Control + Rapido Rider Assign + Delete) */}
        {!inspectedRestaurant && tab === 'orders' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-semibold">Orders &amp; Rider Dispatch ({orders.length})</h2>
              <p className="text-xs text-[#6B655E]">
                Restaurants only see Accept Order &amp; Order Ready. Assign Rapido rider &amp; update delivery steps here.
              </p>
            </div>
            <div className="overflow-x-auto rounded-2xl border border-[#E6E2DC] bg-white">
              <table className="w-full min-w-[960px] text-left text-xs tabular-nums">
                <thead className="border-b border-[#E6E2DC] bg-[#FAF9F7] font-semibold text-[#6B655E]">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Restaurant</th>
                    <th className="px-4 py-3">Prep Timer</th>
                    <th className="px-4 py-3">Rider (Rapido)</th>
                    <th className="px-4 py-3">Delivery Status</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE6]">
                  {orders.map((o) => {
                    const isDelayed =
                      (o.status === 'confirmed' || o.status === 'preparing') &&
                      o.prepDeadlineAt &&
                      Date.now() > new Date(o.prepDeadlineAt).getTime();
                    return (
                      <tr key={o.id} className={isDelayed ? 'bg-[#FEF2F2]/60' : ''}>
                        <td className="px-4 py-3">
                          <p className="font-mono font-semibold">{o.orderNumber}</p>
                          <p className="text-[11px] text-[#6B655E]">{o.dateKey}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#141210]">{o.customerName}</p>
                          <a href={`tel:${o.customerPhone.replace(/\s+/g, '')}`} className="font-mono text-[11px] text-[#D92B3A] hover:underline">
                            {o.customerPhone}
                          </a>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#141210]">{o.restaurantName}</p>
                          <p className="text-[11px] text-[#6B655E]">{o.items.length} item(s)</p>
                        </td>
                        <td className="px-4 py-3">
                          {isDelayed ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#D92B3A]">
                              <Clock className="h-3.5 w-3.5" /> DELAYED
                            </span>
                          ) : o.status === 'ready' ? (
                            <span className="font-semibold text-[#15803D]">Ready</span>
                          ) : (
                            <span className="text-[#6B655E]">{o.prepTimeMins || 15} min</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {o.rider ? (
                            <div>
                              <p className="font-semibold text-[#141210]">{o.rider.name}</p>
                              <a href={`tel:${o.rider.phone.replace(/\s+/g, '')}`} className="font-mono text-[11px] text-[#15803D] hover:underline">
                                {o.rider.phone}
                              </a>
                              <p className="text-[10px] text-[#6B655E]">{o.rider.vehicle}</p>
                            </div>
                          ) : (
                            <span className="font-semibold text-[#B45309]">Assigning soon</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={o.status}
                            onChange={(e) => updateOrderStatus(o.id, e.target.value as OrderStatus)}
                            className="rounded-lg border border-[#E6E2DC] bg-white px-2.5 py-1.5 text-xs font-semibold capitalize text-[#141210] focus:border-[#D92B3A] focus:outline-none"
                          >
                            <option value="placed">Placed</option>
                            <option value="confirmed">Accepted (Preparing)</option>
                            <option value="preparing">Preparing</option>
                            <option value="ready">Order Ready</option>
                            <option value="picked_up">Picked Up by Rider</option>
                            <option value="out_for_delivery">Out for Delivery</option>
                            <option value="delivered">Delivered</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold">₹{o.totalAmount}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openRiderModal(o)}
                              className="inline-flex items-center gap-1 rounded-md bg-[#141210] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#2B2723] whitespace-nowrap cursor-pointer"
                            >
                              <Bike className="h-3 w-3" />
                              {o.rider ? 'Edit Rider' : 'Assign Rider'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  title: `Delete Order ${o.orderNumber}?`,
                                  message: 'This will permanently delete this order record.',
                                  onConfirm: () => deleteOrder(o.id),
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-[#D92B3A]/30 px-2 py-1.5 font-semibold text-[#D92B3A] cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* COMPLAINTS TAB (Update status + Delete) */}
        {!inspectedRestaurant && tab === 'complaints' && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold">Customer complaints ({complaints.length})</h2>
            {complaints.length === 0 ? (
              <div className="rounded-2xl border border-[#E6E2DC] bg-white p-12 text-center text-sm text-[#6B655E]">
                No complaints on file.
              </div>
            ) : (
              complaints.map((c) => (
                <div key={c.id} className="rounded-2xl border border-[#E6E2DC] bg-white p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#D92B3A]">
                        {c.category} {c.orderNumber ? `· Order ${c.orderNumber}` : ''}
                      </p>
                      <h3 className="font-display text-base font-bold">
                        {c.customerName} ({c.customerPhone})
                      </h3>
                      {c.restaurantName && <p className="text-xs text-[#6B655E]">Restaurant: {c.restaurantName}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={c.status}
                        onChange={(e) => updateComplaintStatus(c.id, e.target.value as ComplaintStatus, cmpDrafts[c.id])}
                        className="rounded-lg border border-[#E6E2DC] bg-white px-2.5 py-1 text-xs font-semibold capitalize"
                      >
                        <option value="open">Open</option>
                        <option value="in_review">In Review</option>
                        <option value="resolved">Resolved</option>
                      </select>
                      <button
                        onClick={() =>
                          setConfirmDelete({
                            title: 'Delete complaint?',
                            message: `Remove complaint by ${c.customerName} permanently.`,
                            onConfirm: () => deleteComplaint(c.id),
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D92B3A]/30 px-2.5 py-1 text-xs font-semibold text-[#D92B3A] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                  <p className="text-sm">{c.description}</p>
                  {c.evidenceImage && (
                    <FoodImage src={c.evidenceImage} alt="Complaint proof" className="h-28 w-40 rounded-lg border border-[#E6E2DC] object-cover" />
                  )}
                  {c.refundDeducted && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D92B3A]/25 bg-[#FEF2F2] px-4 py-2.5 text-xs">
                      <span className="font-bold text-[#D92B3A]">
                        Refunded ₹{(c.refundAmount || 0).toLocaleString('en-IN')} · Auto-deducted from {c.restaurantName || 'restaurant'}&apos;s payout
                      </span>
                      <span className="text-[#6B655E]">
                        Reason: <strong className="text-[#141210]">{c.refundReason || c.category}</strong>
                      </span>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={cmpDrafts[c.id] ?? c.resolutionNote ?? ''}
                      onChange={(e) => setCmpDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                      placeholder="Write admin resolution / refund note..."
                      className="flex-1 min-w-[200px] rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs"
                    />
                    {c.restaurantId && !c.refundDeducted && (
                      <button
                        type="button"
                        onClick={() => {
                          setRefundModalComplaint(c);
                          setRefundForm({
                            amount: '',
                            reason: `${c.category}${c.description ? ` — ${c.description.slice(0, 60)}` : ''}`,
                          });
                          setRefundError('');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#D92B3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91E2C] cursor-pointer"
                      >
                        <Wallet className="h-3.5 w-3.5" /> Refund &amp; Deduct
                      </button>
                    )}
                    <button
                      onClick={() => updateComplaintStatus(c.id, 'resolved', cmpDrafts[c.id] || 'Resolved by Admin')}
                      className="rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      Save &amp; Resolve
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* REVIEWS TAB (with Delete) */}
        {!inspectedRestaurant && tab === 'reviews' && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold">All customer reviews ({reviews.length})</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {reviews.map((rev) => (
                <div key={rev.id} className="rounded-2xl border border-[#E6E2DC] bg-white p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{rev.customerName}</p>
                      <p className="text-xs text-[#6B655E]">
                        {rev.restaurantName} · {rev.orderNumber}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#15803D]">
                        <Star className="h-3.5 w-3.5 fill-[#15803D]" /> {rev.rating}.0
                      </span>
                      <button
                        onClick={() =>
                          setConfirmDelete({
                            title: 'Delete review?',
                            message: `Permanently delete ${rev.customerName}'s review.`,
                            onConfirm: () => deleteReview(rev.id),
                          })
                        }
                        className="text-[#D92B3A] cursor-pointer"
                        aria-label="Delete review"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#141210]">{rev.comment}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* WALLET TAB — Date-Wise Sales Ledger & Zhingat Earnings */}
        {!inspectedRestaurant && tab === 'wallet' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6E2DC] bg-white p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D92B3A]/10 text-[#D92B3A]">
                  <Wallet className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-[#141210]">Zhingat Wallet &amp; Daily Sales</h2>
                  <p className="text-xs text-[#6B655E]">
                    Filter by any date or range to track daily sales, commission earned, refund deductions, and payouts.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const t = formatDateKey(0);
                    setWalletFromDate(t);
                    setWalletToDate(t);
                  }}
                  className="rounded-lg border border-[#E6E2DC] bg-[#FAF9F7] px-3 py-1.5 text-xs font-semibold hover:bg-[#F0ECE6] cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const y = formatDateKey(1);
                    setWalletFromDate(y);
                    setWalletToDate(y);
                  }}
                  className="rounded-lg border border-[#E6E2DC] bg-[#FAF9F7] px-3 py-1.5 text-xs font-semibold hover:bg-[#F0ECE6] cursor-pointer"
                >
                  Yesterday
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWalletFromDate(formatDateKey(6));
                    setWalletToDate(formatDateKey(0));
                  }}
                  className="rounded-lg border border-[#E6E2DC] bg-[#FAF9F7] px-3 py-1.5 text-xs font-semibold hover:bg-[#F0ECE6] cursor-pointer"
                >
                  Last 7 days
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWalletFromDate('');
                    setWalletToDate('');
                  }}
                  className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-1.5 text-xs font-semibold text-[#6B655E] hover:text-[#141210] cursor-pointer"
                >
                  All
                </button>
                <input
                  type="date"
                  value={walletFromDate}
                  onChange={(e) => setWalletFromDate(e.target.value)}
                  className="rounded-lg border border-[#E6E2DC] bg-white px-2.5 py-1.5 text-xs font-mono"
                />
                <span className="text-xs text-[#6B655E]">to</span>
                <input
                  type="date"
                  value={walletToDate}
                  onChange={(e) => setWalletToDate(e.target.value)}
                  className="rounded-lg border border-[#E6E2DC] bg-white px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-2xl border border-[#E6E2DC] bg-white p-5">
                <p className="text-xs text-[#6B655E]">Total Sales (Gross)</p>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#141210]">
                  ₹{walletTotals.grossSales.toLocaleString('en-IN')}
                </p>
                <p className="mt-1 text-[11px] text-[#6B655E] tabular-nums">{walletTotals.orderCount} orders</p>
              </div>
              <div className="rounded-2xl border border-[#E6E2DC] bg-white p-5">
                <p className="text-xs text-[#6B655E]">Zhingat Commission</p>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#15803D]">
                  ₹{walletTotals.commission.toLocaleString('en-IN')}
                </p>
                <p className="mt-1 text-[11px] text-[#6B655E]">Platform earnings</p>
              </div>
              <div className="rounded-2xl border border-[#E6E2DC] bg-white p-5">
                <p className="text-xs text-[#6B655E]">Refunds / Deductions</p>
                <p
                  className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                    walletTotals.adjustments < 0
                      ? 'text-[#D92B3A]'
                      : walletTotals.adjustments > 0
                      ? 'text-[#15803D]'
                      : 'text-[#6B655E]'
                  }`}
                >
                  {walletTotals.adjustments < 0
                    ? `−₹${Math.abs(walletTotals.adjustments).toLocaleString('en-IN')}`
                    : walletTotals.adjustments > 0
                    ? `+₹${walletTotals.adjustments.toLocaleString('en-IN')}`
                    : '₹0'}
                </p>
                <p className="mt-1 text-[11px] text-[#6B655E]">Adjusted on payouts</p>
              </div>
              <div className="rounded-2xl border border-[#E6E2DC] bg-white p-5">
                <p className="text-xs text-[#6B655E]">Net Restaurant Payout</p>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#141210]">
                  ₹{walletTotals.netRestaurantPayout.toLocaleString('en-IN')}
                </p>
                <p className="mt-1 text-[11px] text-[#6B655E]">After commission &amp; adjustments</p>
              </div>
              <div className="rounded-2xl border border-[#E6E2DC] bg-[#141210] p-5 text-white">
                <p className="text-xs text-white/70">Pending to Settle</p>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#FBBF24]">
                  ₹{walletTotals.pendingPayout.toLocaleString('en-IN')}
                </p>
                <p className="mt-1 text-[11px] text-white/60">Payable to restaurants</p>
              </div>
            </div>

            {walletChartData.length > 0 && (
              <div className="rounded-2xl border border-[#E6E2DC] bg-white p-6">
                <h3 className="font-display text-base font-semibold">Date-wise sales vs commission &amp; payout</h3>
                <div className="mt-4 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={walletChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EDE9E2" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6B655E' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#6B655E' }} />
                      <Tooltip />
                      <Bar dataKey="Sales" fill="#141210" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Commission" fill="#15803D" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Payout" fill="#D92B3A" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            <div className="overflow-x-auto rounded-2xl border border-[#E6E2DC] bg-white">
              <table className="w-full min-w-[780px] text-left text-xs tabular-nums">
                <thead className="border-b border-[#E6E2DC] bg-[#FAF9F7] text-[#6B655E]">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3 text-right">Orders</th>
                    <th className="px-5 py-3 text-right">Gross Sales</th>
                    <th className="px-5 py-3 text-right">Commission</th>
                    <th className="px-5 py-3 text-right">Adjustments</th>
                    <th className="px-5 py-3 text-right">Net Payout</th>
                    <th className="px-5 py-3 text-right">Pending</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE6]">
                  {walletDailyRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-5 py-10 text-center text-xs text-[#6B655E]">
                        No sales found for the selected date range.
                      </td>
                    </tr>
                  ) : (
                    walletDailyRows.map((r) => (
                      <tr key={r.dateKey} className="hover:bg-[#FAF9F7]">
                        <td className="px-5 py-3 font-mono font-semibold">{r.dateKey}</td>
                        <td className="px-5 py-3 text-right font-mono">{r.orderCount}</td>
                        <td className="px-5 py-3 text-right font-mono font-semibold">₹{r.grossSales.toLocaleString('en-IN')}</td>
                        <td className="px-5 py-3 text-right font-mono text-[#15803D]">₹{r.commission.toLocaleString('en-IN')}</td>
                        <td
                          className={`px-5 py-3 text-right font-mono font-semibold ${
                            r.adjustments < 0 ? 'text-[#D92B3A]' : r.adjustments > 0 ? 'text-[#15803D]' : 'text-[#847D73]'
                          }`}
                        >
                          {r.adjustments < 0
                            ? `−₹${Math.abs(r.adjustments).toLocaleString('en-IN')}`
                            : r.adjustments > 0
                            ? `+₹${r.adjustments.toLocaleString('en-IN')}`
                            : '—'}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-semibold">₹{r.netRestaurantPayout.toLocaleString('en-IN')}</td>
                        <td className="px-5 py-3 text-right font-mono text-[#B45309]">₹{r.pendingPayout.toLocaleString('en-IN')}</td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setPayoutFilterDate(r.dateKey);
                              setTab('payouts');
                            }}
                            className="rounded-md border border-[#E6E2DC] px-2.5 py-1 text-[11px] font-semibold hover:bg-[#F0ECE6] cursor-pointer"
                          >
                            View payouts
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PAYOUTS TAB (Full Restaurant Bank Details + Adjustment/Deduction Remark + Delete Payout) */}
        {!inspectedRestaurant && tab === 'payouts' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold">Restaurant payout settlements ({filteredPayouts.length})</h2>
                <p className="text-xs text-[#6B655E]">
                  Deduct refunds/missing items with remarks, inspect bank details, settle, or remove records.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input type="date" value={payoutFilterDate} onChange={(e) => setPayoutFilterDate(e.target.value)} className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-1.5 text-xs font-mono" />
                {payoutFilterDate && (
                  <button
                    type="button"
                    onClick={() => setPayoutFilterDate('')}
                    className="rounded-lg border border-[#E6E2DC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#6B655E] hover:text-[#141210] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            <div className="overflow-x-auto rounded-2xl border border-[#E6E2DC] bg-white">
              <table className="w-full min-w-[1060px] text-left text-xs tabular-nums">
                <thead className="border-b border-[#E6E2DC] bg-[#FAF9F7] text-[#6B655E]">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Restaurant &amp; Bank</th>
                    <th className="px-4 py-3 text-right">Gross</th>
                    <th className="px-4 py-3 text-right">Commission</th>
                    <th className="px-4 py-3 text-right">Adjustment</th>
                    <th className="px-4 py-3">Remark</th>
                    <th className="px-4 py-3 text-right">Net Payout</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE6]">
                  {filteredPayouts.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-5 py-10 text-center text-xs text-[#6B655E]">
                        No payout records found for the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredPayouts.map((p) => {
                      const rest = restaurants.find((r) => r.id === p.restaurantId);
                      const last4 = rest?.bankAccountNumber ? `••••${rest.bankAccountNumber.slice(-4)}` : 'No A/C';
                      const adj = p.adjustmentAmount || 0;
                      return (
                        <tr key={p.id} className="hover:bg-[#FAF9F7]">
                          <td className="px-4 py-3 font-mono">{p.dateKey}</td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#141210]">{p.restaurantName}</p>
                            <p className="font-mono text-[11px] text-[#6B655E]">
                              {rest?.bankName || 'Bank missing'} · {last4}
                              {rest?.bankIfsc ? ` · ${rest.bankIfsc}` : ''}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right font-mono">₹{p.grossSales.toLocaleString('en-IN')}</td>
                          <td className="px-4 py-3 text-right font-mono">₹{p.commissionDeducted.toLocaleString('en-IN')}</td>
                          <td
                            className={`px-4 py-3 text-right font-mono font-semibold ${
                              adj < 0 ? 'text-[#D92B3A]' : adj > 0 ? 'text-[#15803D]' : 'text-[#847D73]'
                            }`}
                          >
                            {adj < 0
                              ? `−₹${Math.abs(adj).toLocaleString('en-IN')}`
                              : adj > 0
                              ? `+₹${adj.toLocaleString('en-IN')}`
                              : '—'}
                          </td>
                          <td className="px-4 py-3 max-w-[180px] text-[11px] text-[#6B655E]">
                            {p.adjustmentRemark || '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-[#15803D]">₹{p.netPayout.toLocaleString('en-IN')}</td>
                          <td className="px-4 py-3">
                            <span className="capitalize font-semibold">{p.status}</span>
                            {p.utrReference && <p className="font-mono text-[10px] text-[#6B655E]">{p.utrReference}</p>}
                          </td>
                          <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openAdjustModal(p)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#B45309]/40 bg-[#FFFBEB] px-2.5 py-1 font-semibold text-[#B45309] hover:bg-[#FEF3C7] cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                              Adjust
                            </button>
                            <button
                              onClick={() => setPayoutBankModalId(p.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#E6E2DC] bg-white px-2.5 py-1 font-semibold text-[#141210] hover:bg-[#F8F7F4] cursor-pointer"
                            >
                              <Building2 className="h-3 w-3 text-[#D92B3A]" />
                              Bank
                            </button>
                            {p.status !== 'settled' && (
                              <button onClick={() => settlePayout(p.id)} className="rounded-md bg-[#141210] px-2.5 py-1 font-semibold text-white cursor-pointer">
                                Settle
                              </button>
                            )}
                            <button
                              onClick={() =>
                                setConfirmDelete({
                                  title: `Delete payout for ${p.restaurantName}?`,
                                  message: `Permanently delete the ${p.dateKey} payout record (₹${p.netPayout.toLocaleString('en-IN')}).`,
                                  onConfirm: () => deletePayout(p.id),
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-[#D92B3A]/30 px-2 py-1 font-semibold text-[#D92B3A] hover:bg-[#D92B3A]/10 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CUSTOMERS DIRECTORY TAB */}
        {!inspectedRestaurant && tab === 'customers' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
                  <Users className="h-5 w-5 text-[#D92B3A]" />
                  Customers ({allCustomerRows.length})
                </h2>
                <p className="text-xs text-[#6B655E]">
                  Full details of every customer who signed in or placed an order — name, mobile number, email, delivery addresses, spend, and device lock ID.
                </p>
              </div>
              <input
                type="search"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search name, phone, email, address..."
                className="w-full max-w-xs rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-xs"
              />
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#E6E2DC] bg-white">
              <table className="w-full min-w-[960px] text-left text-xs tabular-nums">
                <thead className="border-b border-[#E6E2DC] bg-[#FAF9F7] text-[#6B655E]">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Phone &amp; Email</th>
                    <th className="px-4 py-3">Delivery Address(es)</th>
                    <th className="px-4 py-3 text-right">Orders</th>
                    <th className="px-4 py-3 text-right">Total Spent</th>
                    <th className="px-4 py-3">Device ID</th>
                    <th className="px-4 py-3">Last Active</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE6]">
                  {allCustomerRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-5 py-10 text-center text-xs text-[#6B655E]">
                        No customers found yet. Customers appear here once they login or place an order.
                      </td>
                    </tr>
                  ) : (
                    allCustomerRows.map((cu) => (
                      <tr key={cu.id} className="hover:bg-[#FAF9F7] align-top">
                        <td className="px-4 py-3 font-semibold text-[#141210]">{cu.name}</td>
                        <td className="px-4 py-3 space-y-1">
                          {cu.phone ? (
                            <a
                              href={`tel:${cu.phone.replace(/\s+/g, '')}`}
                              className="inline-flex items-center gap-1 font-mono font-semibold text-[#D92B3A] hover:underline"
                            >
                              <Phone className="h-3 w-3" />
                              <span>{cu.phone}</span>
                            </a>
                          ) : (
                            <span className="text-[#847D73]">No phone</span>
                          )}
                          <p className="text-[11px] text-[#6B655E]">{cu.email || '—'}</p>
                        </td>
                        <td className="px-4 py-3 max-w-[260px] space-y-1 text-[11px] text-[#6B655E]">
                          {cu.addresses.length === 0
                            ? '—'
                            : cu.addresses.slice(0, 3).map((a, idx) => (
                                <p key={idx} className="leading-snug">
                                  {a}
                                </p>
                              ))}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold">{cu.totalOrders}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-[#15803D]">
                          ₹{cu.totalSpent.toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3">
                          {cu.deviceId && cu.deviceId !== '—' ? (
                            <button
                              type="button"
                              onClick={() => copyText('Device ID', cu.deviceId)}
                              className="inline-flex items-center gap-1 rounded bg-[#F0ECE6] px-2 py-0.5 font-mono text-[10px] text-[#141210] hover:bg-[#E6E2DC] cursor-pointer"
                            >
                              <span>{cu.deviceId.slice(0, 12)}…</span>
                              <Copy className="h-2.5 w-2.5" />
                            </button>
                          ) : (
                            <span className="text-[#847D73]">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#6B655E]">
                          {cu.lastSeenAt ? cu.lastSeenAt.slice(0, 10) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {cu.canDelete ? (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  title: `Delete customer ${cu.name}?`,
                                  message: 'Removes this customer from the directory. Past order records remain intact.',
                                  onConfirm: () => deleteCustomer(cu.id),
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-[#D92B3A]/30 px-2.5 py-1 text-[11px] font-semibold text-[#D92B3A] cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" /> Delete
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#847D73]">From order</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* COUPONS TAB */}
        {!inspectedRestaurant && tab === 'coupons' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleSaveCoupon}
              className="space-y-4 rounded-2xl border border-[#E6E2DC] bg-white p-6 lg:col-span-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                  <Tag className="h-4 w-4 text-[#D92B3A]" />
                  {editingCouponId ? 'Edit Coupon Code' : 'Create Coupon Code'}
                </h2>
                {editingCouponId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCouponId(null);
                      setCouponForm({
                        code: '',
                        label: '',
                        minOrder: 199,
                        discountType: 'flat',
                        value: 50,
                        maxDiscount: 100,
                        isActive: true,
                        singleUsePerUser: true,
                        firstOrderOnly: false,
                      });
                    }}
                    className="text-xs font-medium text-[#6B655E] hover:text-[#141210] cursor-pointer"
                  >
                    Cancel edit
                  </button>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold">Coupon Code *</label>
                <input
                  type="text"
                  required
                  value={couponForm.code}
                  onChange={(e) => setCouponForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                  placeholder="ZHINGAT100"
                  className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 font-mono text-sm uppercase"
                />
              </div>

              <div>
                <label className="text-xs font-semibold">Offer Description</label>
                <input
                  type="text"
                  value={couponForm.label}
                  onChange={(e) => setCouponForm((p) => ({ ...p, label: e.target.value }))}
                  placeholder="Flat ₹100 off on orders above ₹299"
                  className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold">Discount Type</label>
                  <select
                    value={couponForm.discountType}
                    onChange={(e) =>
                      setCouponForm((p) => ({ ...p, discountType: e.target.value as 'flat' | 'percent' }))
                    }
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-xs"
                  >
                    <option value="flat">Flat (₹)</option>
                    <option value="percent">Percent (%)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold">
                    {couponForm.discountType === 'flat' ? 'Discount (₹)' : 'Discount (%)'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={couponForm.value}
                    onChange={(e) => setCouponForm((p) => ({ ...p, value: Number(e.target.value) || 0 }))}
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Min Order (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={couponForm.minOrder}
                    onChange={(e) => setCouponForm((p) => ({ ...p, minOrder: Number(e.target.value) || 0 }))}
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Max Discount (₹)</label>
                  <input
                    type="number"
                    min={1}
                    value={couponForm.maxDiscount}
                    onChange={(e) => setCouponForm((p) => ({ ...p, maxDiscount: Number(e.target.value) || 0 }))}
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-[#F0ECE6] bg-[#FAF9F7] p-3.5">
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={couponForm.isActive}
                    onChange={(e) => setCouponForm((p) => ({ ...p, isActive: e.target.checked }))}
                    className="accent-[#15803D]"
                  />
                  Active (usable by customers at checkout)
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={couponForm.singleUsePerUser}
                    onChange={(e) => setCouponForm((p) => ({ ...p, singleUsePerUser: e.target.checked }))}
                    className="accent-[#D92B3A]"
                  />
                  One-time use per customer / mobile / device
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={couponForm.firstOrderOnly}
                    onChange={(e) => setCouponForm((p) => ({ ...p, firstOrderOnly: e.target.checked }))}
                    className="accent-[#D92B3A]"
                  />
                  First order only
                </label>
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-[#D92B3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#B91E2C] cursor-pointer"
              >
                {editingCouponId ? 'Update Coupon' : 'Create Coupon'}
              </button>
            </form>

            <div className="space-y-3 lg:col-span-7">
              <h2 className="font-display text-lg font-bold">All Coupons ({coupons.length})</h2>
              {coupons.length === 0 ? (
                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-10 text-center text-sm text-[#6B655E]">
                  No coupons created yet.
                </div>
              ) : (
                coupons.map((c) => (
                  <div
                    key={c.id}
                    className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-white p-5 ${
                      c.isActive ? 'border-[#E6E2DC]' : 'border-[#E6E2DC] opacity-65'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5">
                        <span className="rounded-md bg-[#141210] px-2.5 py-1 font-mono text-xs font-bold text-white">
                          {c.code}
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            c.isActive ? 'text-[#15803D]' : 'text-[#6B655E]'
                          }`}
                        >
                          {c.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                      <p className="text-xs text-[#141210]">{c.label}</p>
                      <p className="text-[11px] text-[#6B655E] tabular-nums">
                        {c.discountType === 'flat' ? `Flat ₹${c.value}` : `${c.value}%`} · Min order ₹
                        {c.minOrder} · Max discount ₹{c.maxDiscount}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[10px] font-semibold">
                        {(c.singleUsePerUser ?? true) && (
                          <span className="rounded bg-[#FEF2F2] px-2 py-0.5 text-[#D92B3A]">
                            1-time lock (mobile/device)
                          </span>
                        )}
                        {c.firstOrderOnly && (
                          <span className="rounded bg-[#FFFBEB] px-2 py-0.5 text-[#B45309]">
                            First order only
                          </span>
                        )}
                        <span className="text-[#6B655E] font-mono">
                          Locks recorded: {c.usedByKeys?.length || 0}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(c.usedByKeys?.length || 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => resetCouponUsage(c.id)}
                          className="rounded-lg border border-[#E6E2DC] px-3 py-1.5 text-xs font-medium text-[#6B655E] hover:text-[#141210] cursor-pointer"
                        >
                          Reset usage
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => updateCoupon(c.id, { isActive: !c.isActive })}
                        className="rounded-lg border border-[#E6E2DC] px-3 py-1.5 text-xs font-medium cursor-pointer"
                      >
                        {c.isActive ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditCoupon(c)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#141210] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            title: `Delete coupon ${c.code}?`,
                            message: 'Customers will no longer be able to apply this coupon code.',
                            onConfirm: () => deleteCoupon(c.id),
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D92B3A]/30 px-3 py-1.5 text-xs font-semibold text-[#D92B3A] cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* A-TO-Z STORE EDITOR (CMS) */}
        {!inspectedRestaurant && tab === 'cms' && (
          <form onSubmit={handleSaveCms} className="space-y-6 rounded-2xl border border-[#E6E2DC] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F0ECE6] pb-4">
              <div>
                <h2 className="font-display text-xl font-bold">A-to-Z Store Editor</h2>
                <p className="text-xs text-[#6B655E]">
                  Edit announcement banner, offer/coupon banners, hero photo, fees, taxes, support contact, and policies live across the app.
                </p>
              </div>
              <button type="submit" className="rounded-lg bg-[#D92B3A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#B91E2C] cursor-pointer">
                Save & Publish Live
              </button>
            </div>

            {/* Brand & Top Announcement Banner */}
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="text-xs font-semibold">Brand Name</label>
                <input
                  type="text"
                  value={cms.brandName}
                  onChange={(e) => setCms((p) => ({ ...p, brandName: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Footer Tagline</label>
                <input
                  type="text"
                  value={cms.tagline}
                  onChange={(e) => setCms((p) => ({ ...p, tagline: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-xs font-semibold">Footer Copyright Text</label>
                <input
                  type="text"
                  value={cms.footerCopyright ?? `© 2026 ${cms.brandName} Foods`}
                  onChange={(e) => setCms((p) => ({ ...p, footerCopyright: e.target.value }))}
                  placeholder="© 2026 Zhingat Foods"
                  className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                />
              </div>
              <div className="md:col-span-2 rounded-xl bg-[#F8F7F4] p-4 space-y-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={cms.announcementEnabled}
                    onChange={(e) => setCms((p) => ({ ...p, announcementEnabled: e.target.checked }))}
                  />
                  Show top announcement banner on storefront
                </label>
                <div className="grid gap-3 md:grid-cols-12">
                  <input
                    type="text"
                    value={cms.announcementText}
                    onChange={(e) => setCms((p) => ({ ...p, announcementText: e.target.value }))}
                    placeholder="Free delivery above ₹500..."
                    className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-sm md:col-span-8"
                  />
                  <input
                    type="text"
                    value={cms.announcementCouponCode || ''}
                    onChange={(e) =>
                      setCms((p) => ({ ...p, announcementCouponCode: e.target.value.toUpperCase() }))
                    }
                    placeholder="Coupon badge (e.g. ZHINGAT50)"
                    className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 font-mono text-xs uppercase md:col-span-4"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-[#6B655E]">Banner Color:</span>
                  {BANNER_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => setCms((p) => ({ ...p, announcementBg: sw.hex }))}
                      title={sw.label}
                      aria-label={sw.label}
                      className={`h-6 w-6 rounded-full ${sw.bgClass} cursor-pointer ${
                        (cms.announcementBg || '#141210').toLowerCase() === sw.hex.toLowerCase()
                          ? 'ring-2 ring-offset-2 ring-[#D92B3A]'
                          : 'border border-white/60'
                      }`}
                    />
                  ))}
                </div>
                {/* Live Preview */}
                {cms.announcementEnabled && cms.announcementText && (
                  <div
                    className={`flex flex-wrap items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-white ${getSwatchBgClass(cms.announcementBg)}`}
                  >
                    <span>{cms.announcementText}</span>
                    {cms.announcementCouponCode && (
                      <span className="rounded bg-white/15 px-2 py-0.5 font-mono text-[11px] font-bold">
                        {cms.announcementCouponCode}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Offer / Coupon Banners Manager */}
            <div className="space-y-4 border-t border-[#F0ECE6] pt-5">
              <div>
                <h3 className="font-display text-base font-bold">Offer / Coupon Banners (Explore Page)</h3>
                <p className="text-xs text-[#6B655E]">
                  Show promo cards with clickable coupon codes directly under the hero section.
                </p>
              </div>

              <div className="space-y-3">
                {(cms.offerBanners || []).map((bnr) => (
                  <div
                    key={bnr.id}
                    className="space-y-3 rounded-xl border border-[#E6E2DC] bg-[#FAF9F7] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={bnr.isActive}
                          onChange={(e) => updateCmsBanner(bnr.id, { isActive: e.target.checked })}
                        />
                        Active Banner
                      </label>
                      <button
                        type="button"
                        onClick={() => deleteCmsBanner(bnr.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#D92B3A] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    </div>
                    <div className="grid gap-3 md:grid-cols-12">
                      <input
                        type="text"
                        value={bnr.title}
                        onChange={(e) => updateCmsBanner(bnr.id, { title: e.target.value })}
                        placeholder="Offer title"
                        className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-sm md:col-span-5"
                      />
                      <input
                        type="text"
                        value={bnr.subtitle}
                        onChange={(e) => updateCmsBanner(bnr.id, { subtitle: e.target.value })}
                        placeholder="Subtitle / condition"
                        className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-sm md:col-span-4"
                      />
                      <input
                        type="text"
                        value={bnr.couponCode || ''}
                        onChange={(e) =>
                          updateCmsBanner(bnr.id, { couponCode: e.target.value.toUpperCase() })
                        }
                        placeholder="COUPON"
                        className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 font-mono text-xs uppercase md:col-span-3"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-medium text-[#6B655E]">Color:</span>
                        {BANNER_SWATCHES.map((sw) => (
                          <button
                            key={sw.hex}
                            type="button"
                            onClick={() => updateCmsBanner(bnr.id, { bgColor: sw.hex })}
                            className={`h-5 w-5 rounded-full ${sw.bgClass} cursor-pointer ${
                              bnr.bgColor.toLowerCase() === sw.hex.toLowerCase()
                                ? 'ring-2 ring-offset-1 ring-[#D92B3A]'
                                : ''
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        {bnr.imageUrl && (
                          <FoodImage
                            src={bnr.imageUrl}
                            alt={bnr.title}
                            className="h-9 w-9 rounded-lg object-cover border border-[#E6E2DC]"
                          />
                        )}
                        <label className="inline-flex items-center gap-1 rounded-lg bg-[#141210] px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer">
                          <ImagePlus className="h-3 w-3" /> Upload Photo
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) readImageFile(file, (url) => updateCmsBanner(bnr.id, { imageUrl: url }));
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add New Offer Banner */}
              <div className="space-y-3 rounded-xl border border-dashed border-[#C8C1B7] bg-white p-4">
                <p className="text-xs font-semibold text-[#141210]">+ Add New Offer Banner</p>
                <div className="grid gap-3 md:grid-cols-12">
                  <input
                    type="text"
                    value={newBanner.title}
                    onChange={(e) => setNewBanner((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Weekend Feast — 30% OFF"
                    className="rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs md:col-span-5"
                  />
                  <input
                    type="text"
                    value={newBanner.subtitle}
                    onChange={(e) => setNewBanner((p) => ({ ...p, subtitle: e.target.value }))}
                    placeholder="e.g. Orders above ₹299"
                    className="rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs md:col-span-4"
                  />
                  <input
                    type="text"
                    value={newBanner.couponCode}
                    onChange={(e) => setNewBanner((p) => ({ ...p, couponCode: e.target.value.toUpperCase() }))}
                    placeholder="CODE"
                    className="rounded-lg border border-[#E6E2DC] px-3 py-2 font-mono text-xs uppercase md:col-span-3"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {BANNER_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => setNewBanner((p) => ({ ...p, bgColor: sw.hex }))}
                        className={`h-5 w-5 rounded-full ${sw.bgClass} cursor-pointer ${
                          newBanner.bgColor.toLowerCase() === sw.hex.toLowerCase()
                            ? 'ring-2 ring-offset-1 ring-[#D92B3A]'
                            : ''
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleAddOfferBanner}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#141210] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Banner
                  </button>
                </div>
              </div>
            </div>

            {/* Hero Banner Section */}
            <div className="space-y-3 border-t border-[#F0ECE6] pt-5">
              <h3 className="font-display text-base font-bold">Hero Banner & Featured Kitchen</h3>
              <div className="grid gap-4 md:grid-cols-2">
                <input
                  type="text"
                  value={cms.heroEyebrow}
                  onChange={(e) => setCms((p) => ({ ...p, heroEyebrow: e.target.value }))}
                  placeholder="Eyebrow kicker"
                  className="rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                />
                <select
                  value={cms.featuredRestaurantId}
                  onChange={(e) => setCms((p) => ({ ...p, featuredRestaurantId: e.target.value }))}
                  className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-sm"
                >
                  {approvedRestaurants.map((r) => (
                    <option key={r.id} value={r.id}>Featured: {r.name}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={cms.heroHeadline}
                  onChange={(e) => setCms((p) => ({ ...p, heroHeadline: e.target.value }))}
                  placeholder="Hero Headline"
                  className="rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm md:col-span-2"
                />
                <textarea
                  rows={2}
                  value={cms.heroSubtitle}
                  onChange={(e) => setCms((p) => ({ ...p, heroSubtitle: e.target.value }))}
                  placeholder="Hero Subtitle"
                  className="rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm md:col-span-2"
                />
              </div>
              <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E6E2DC] bg-[#F8F7F4] p-4">
                <FoodImage src={cms.heroImage} alt="Hero banner preview" className="h-24 w-40 rounded-lg object-cover" />
                <div className="flex-1 space-y-2">
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#141210] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>Upload new hero banner</span>
                    <input type="file" accept="image/*" className="hidden" onChange={handleHeroUpload} />
                  </label>
                  <input
                    type="text"
                    value={cms.heroImage.startsWith('data:') ? '' : cms.heroImage}
                    onChange={(e) => e.target.value && setCms((p) => ({ ...p, heroImage: e.target.value }))}
                    placeholder="Or paste banner image URL..."
                    className="block w-full rounded-lg border border-[#E6E2DC] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Order Charges, GST, Free Delivery & Support */}
            <div className="space-y-4 border-t border-[#F0ECE6] pt-5">
              <div>
                <h3 className="font-display text-base font-bold">Order Charges, GST &amp; Free Delivery</h3>
                <p className="text-xs text-[#6B655E]">
                  Control exactly what customers pay at checkout. Set any fee or GST to <span className="font-mono font-semibold">0</span> to disable it.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label className="text-xs font-semibold">Delivery Fee (₹)</label>
                  <input type="number" min={0} value={cms.deliveryFee} onChange={(e) => setCms((p) => ({ ...p, deliveryFee: Math.max(0, Number(e.target.value) || 0) }))} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="text-xs font-semibold">Free Delivery Above (₹)</label>
                  <input type="number" min={0} value={cms.freeDeliveryThreshold} onChange={(e) => setCms((p) => ({ ...p, freeDeliveryThreshold: Math.max(0, Number(e.target.value) || 0) }))} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="text-xs font-semibold">Packaging Charge (₹)</label>
                  <input type="number" min={0} value={cms.packagingFee ?? 0} onChange={(e) => setCms((p) => ({ ...p, packagingFee: Math.max(0, Number(e.target.value) || 0) }))} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="text-xs font-semibold">GST / Tax (%)</label>
                  <input type="number" min={0} max={28} step={0.5} value={cms.taxPercent} onChange={(e) => setCms((p) => ({ ...p, taxPercent: Math.max(0, Number(e.target.value) || 0) }))} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="text-xs font-semibold">Default Commission (%)</label>
                  <input type="number" min={0} max={60} value={cms.defaultCommissionRate} onChange={(e) => setCms((p) => ({ ...p, defaultCommissionRate: Math.max(0, Number(e.target.value) || 0) }))} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono" />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold">Support Phone</label>
                  <input type="text" value={cms.supportPhone} onChange={(e) => setCms((p) => ({ ...p, supportPhone: e.target.value }))} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="text-xs font-semibold">Support Email</label>
                  <input type="email" value={cms.supportEmail} onChange={(e) => setCms((p) => ({ ...p, supportEmail: e.target.value }))} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm" />
                </div>
              </div>
            </div>

            {/* Policy Copy */}
            <div className="space-y-4 border-t border-[#F0ECE6] pt-5">
              <h3 className="font-display text-base font-bold">Store Policies (shown in customer footer)</h3>
              <div>
                <label className="text-xs font-semibold">Privacy Policy</label>
                <textarea rows={2} value={cms.privacyPolicy} onChange={(e) => setCms((p) => ({ ...p, privacyPolicy: e.target.value }))} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="text-xs font-semibold">Terms of Service</label>
                <textarea rows={2} value={cms.termsPolicy} onChange={(e) => setCms((p) => ({ ...p, termsPolicy: e.target.value }))} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="text-xs font-semibold">Refund & Cancellation Policy</label>
                <textarea rows={2} value={cms.refundPolicy} onChange={(e) => setCms((p) => ({ ...p, refundPolicy: e.target.value }))} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs" />
              </div>
            </div>
          </form>
        )}

        {/* SETTINGS TAB (Password Change + Cuisines Pills + Inspiration Circles) */}
        {!inspectedRestaurant && tab === 'settings' && (
          <div className="space-y-6">
            {/* 1. Master Admin Email & Password Change */}
            <form
              onSubmit={handleChangeAdminPassword}
              className="space-y-4 rounded-2xl border border-[#E6E2DC] bg-white p-6"
            >
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                  <KeyRound className="h-4 w-4 text-[#D92B3A]" />
                  Master Admin Password &amp; Email
                </h2>
                <p className="mt-0.5 text-xs text-[#6B655E]">
                  Update your login credentials anytime. Changes apply immediately.
                </p>
              </div>
              {pwError && (
                <p className="rounded-lg bg-[#D92B3A]/10 px-3 py-2 text-xs font-semibold text-[#D92B3A]">
                  {pwError}
                </p>
              )}
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold">Admin Email</label>
                  <input
                    type="email"
                    required
                    value={pwNewEmail}
                    onChange={(e) => setPwNewEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Current Password *</label>
                  <input
                    type="password"
                    required
                    value={pwCurrent}
                    onChange={(e) => setPwCurrent(e.target.value)}
                    placeholder="Enter current password"
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">New Password (min 6 chars) *</label>
                  <input
                    type="password"
                    required
                    value={pwNew}
                    onChange={(e) => setPwNew(e.target.value)}
                    placeholder="New strong password"
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Confirm New Password *</label>
                  <input
                    type="password"
                    required
                    value={pwConfirm}
                    onChange={(e) => setPwConfirm(e.target.value)}
                    placeholder="Re-enter new password"
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="rounded-lg bg-[#141210] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#2B2723] cursor-pointer"
              >
                Update Admin Credentials
              </button>
            </form>

            {/* 2. Cuisine Filter Pills Manager (Biryani, Hyderabadi, Mughlai, Chinese, Momos, Asian...) */}
            <div className="space-y-4 rounded-2xl border border-[#E6E2DC] bg-white p-6">
              <div>
                <h2 className="font-display text-lg font-bold">Cuisine Filter Pills</h2>
                <p className="mt-0.5 text-xs text-[#6B655E]">
                  Add, rename, or remove the cuisine filter options shown on the customer Explore page.
                </p>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCuisineName}
                  onChange={(e) => setNewCuisineName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCuisine();
                    }
                  }}
                  placeholder="Add new cuisine (e.g. South Indian, Rolls, Desserts)..."
                  className="flex-1 rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={handleAddCuisine}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#D92B3A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                {(storeConfig.cuisines || []).map((c, idx) => (
                  <div
                    key={`${c}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E6E2DC] bg-[#FAF9F7] px-3 py-2 text-xs"
                  >
                    {editingCuisineIdx === idx ? (
                      <div className="flex flex-1 items-center gap-1.5">
                        <input
                          type="text"
                          value={editingCuisineVal}
                          onChange={(e) => setEditingCuisineVal(e.target.value)}
                          className="w-full rounded border border-[#E6E2DC] bg-white px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveCuisineEdit(idx)}
                          className="rounded bg-[#15803D] px-2 py-1 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="font-semibold text-[#141210] truncate">{c}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCuisineIdx(idx);
                              setEditingCuisineVal(c);
                            }}
                            aria-label={`Edit ${c}`}
                            className="p-1 text-[#6B655E] hover:text-[#141210] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCuisine(idx)}
                            aria-label={`Delete ${c}`}
                            className="p-1 text-[#D92B3A] hover:opacity-75 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* 3. Section Visibility & Titles */}
            <div className="space-y-4 rounded-2xl border border-[#E6E2DC] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold">Storefront Carousel Titles</h2>
                  <p className="text-xs text-[#6B655E]">
                    Control visibility and headings for the circular category and brand rows.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateStoreConfig({
                      showInspiration: cms.showInspiration,
                      inspirationTitle: cms.inspirationTitle,
                      showTopBrands: cms.showTopBrands,
                      topBrandsTitle: cms.topBrandsTitle,
                    })
                  }
                  className="rounded-lg bg-[#D92B3A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Save Headings
                </button>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2 rounded-xl bg-[#F8F7F4] p-4">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={cms.showInspiration}
                      onChange={(e) => setCms((p) => ({ ...p, showInspiration: e.target.checked }))}
                    />
                    Show circular dish category row
                  </label>
                  <input
                    type="text"
                    value={cms.inspirationTitle}
                    onChange={(e) => setCms((p) => ({ ...p, inspirationTitle: e.target.value }))}
                    className="w-full rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-2 rounded-xl bg-[#F8F7F4] p-4">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={cms.showTopBrands}
                      onChange={(e) => setCms((p) => ({ ...p, showTopBrands: e.target.checked }))}
                    />
                    Show Top Brands circular row
                  </label>
                  <input
                    type="text"
                    value={cms.topBrandsTitle}
                    onChange={(e) => setCms((p) => ({ ...p, topBrandsTitle: e.target.value }))}
                    className="w-full rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* 4. Inspiration Circular Category Tiles Manager */}
            <div className="grid gap-6 rounded-2xl border border-[#E6E2DC] bg-white p-6 lg:grid-cols-12">
              <form onSubmit={handleSaveInspiration} className="space-y-3 lg:col-span-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold">
                    {editingInspId ? 'Edit Category Circle' : 'Add Category Circle'}
                  </h2>
                  {editingInspId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingInspId(null);
                        setInspForm({ name: '', keyword: '', imageUrl: IMAGES.biryani });
                      }}
                      className="text-xs text-[#6B655E] cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
                <p className="text-xs text-[#6B655E]">
                  When customers click a circle, all dishes matching its keyword appear right below.
                </p>
                <input
                  type="text"
                  required
                  value={inspForm.name}
                  onChange={(e) => setInspForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Label (e.g. Fried Rice, Biryani)"
                  className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={inspForm.keyword}
                  onChange={(e) => setInspForm((p) => ({ ...p, keyword: e.target.value }))}
                  placeholder="Search keyword (e.g. biryani, paneer, momo)"
                  className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                />
                <div className="flex items-center gap-3 rounded-xl border border-[#E6E2DC] bg-[#F8F7F4] p-3">
                  <FoodImage
                    src={inspForm.imageUrl}
                    alt="Preview"
                    className="h-14 w-14 shrink-0 rounded-full object-cover border border-[#E6E2DC]"
                  />
                  <div className="flex-1 space-y-1.5">
                    <label className="inline-flex items-center gap-1 rounded-lg bg-[#141210] px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer">
                      <ImagePlus className="h-3 w-3" /> Upload photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) readImageFile(file, (url) => setInspForm((p) => ({ ...p, imageUrl: url })));
                        }}
                      />
                    </label>
                    <input
                      type="text"
                      value={inspForm.imageUrl.startsWith('data:') ? '' : inspForm.imageUrl}
                      onChange={(e) =>
                        e.target.value && setInspForm((p) => ({ ...p, imageUrl: e.target.value }))
                      }
                      placeholder="Or paste image URL..."
                      className="block w-full rounded border border-[#E6E2DC] bg-white px-2 py-1 text-[11px]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#D92B3A] px-4 py-2.5 text-xs font-semibold text-white cursor-pointer"
                >
                  {editingInspId ? 'Save Circle Changes' : 'Add Circle to Storefront'}
                </button>
              </form>

              <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
                {inspirationItems.map((it) => (
                  <div
                    key={it.id}
                    className="flex items-center gap-3 rounded-xl border border-[#E6E2DC] bg-[#FAF9F7] p-3"
                  >
                    <FoodImage
                      src={it.imageUrl}
                      alt={it.name}
                      className="h-14 w-14 shrink-0 rounded-full object-cover border border-[#E6E2DC]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{it.name}</p>
                      <p className="truncate text-[11px] text-[#6B655E]">
                        Keyword: <span className="font-mono">{it.keyword}</span>
                      </p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEditInspiration(it)}
                          className="text-[11px] font-semibold text-[#141210] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteInspirationItem(it.id)}
                          className="text-[11px] font-semibold text-[#D92B3A] hover:underline cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ANALYTICS TAB */}
        {!inspectedRestaurant && tab === 'overview' && (
          <div className="rounded-2xl border border-[#E6E2DC] bg-white p-6">
            <h2 className="font-display text-xl font-semibold">Platform GMV & commission by date</h2>
            <p className="mt-1 text-xs text-[#6B655E]">
              Total commission earned: ₹{totals.commission.toLocaleString('en-IN')}
            </p>
            <div className="mt-5 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EDE9E2" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6B655E' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#6B655E' }} />
                  <Tooltip />
                  <Bar dataKey="GMV" fill="#141210" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Commission" fill="#D92B3A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </main>

      {/* Reject Reason Modal */}
      {rejectModalId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleConfirmReject} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="font-display text-lg font-bold">Reject registration</h3>
            <textarea required rows={3} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectModalId(null)} className="rounded-lg border border-[#E6E2DC] px-4 py-2 text-xs cursor-pointer">Cancel</button>
              <button type="submit" className="rounded-lg bg-[#D92B3A] px-4 py-2 text-xs font-semibold text-white cursor-pointer">Send rejection</button>
            </div>
          </form>
        </div>
      )}

      {/* Full Restaurant Bank & Payout Details Modal */}
      {payoutModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#F0ECE6] pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#D92B3A]">
                  Payout Settlement Profile
                </p>
                <h3 className="font-display text-xl font-bold">{payoutModalData.rest.name}</h3>
                <p className="text-xs text-[#6B655E]">
                  Date: {payoutModalData.payout.dateKey} · Net Payout:{' '}
                  <strong className="font-mono text-[#15803D]">
                    ₹{payoutModalData.payout.netPayout.toLocaleString('en-IN')}
                  </strong>
                </p>
              </div>
              <button onClick={() => setPayoutBankModalId(null)} className="rounded-lg p-1 hover:bg-[#F8F7F4] cursor-pointer">
                <X className="h-5 w-5 text-[#6B655E]" />
              </button>
            </div>

            <div className="space-y-1 rounded-xl bg-[#F8F7F4] p-4 text-xs">
              <p className="mb-2 flex items-center gap-1.5 font-display text-sm font-bold">
                <Building2 className="h-4 w-4 text-[#D92B3A]" /> Bank &amp; UPI Details
              </p>
              {[
                { label: 'Account Holder', val: payoutModalData.rest.bankAccountHolder, copy: false },
                { label: 'Bank Name', val: payoutModalData.rest.bankName, copy: false },
                { label: 'Branch', val: payoutModalData.rest.bankBranch, copy: false },
                { label: 'Account Number', val: payoutModalData.rest.bankAccountNumber, copy: true, mono: true },
                { label: 'IFSC Code', val: payoutModalData.rest.bankIfsc, copy: true, mono: true },
                { label: 'UPI ID', val: payoutModalData.rest.upiId, copy: true, mono: true },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between border-b border-[#E6E2DC]/60 py-1.5 last:border-0">
                  <span className="text-[#6B655E]">{row.label}</span>
                  <div className="flex items-center gap-2">
                    <span className={`font-semibold text-[#141210] ${row.mono ? 'font-mono' : ''}`}>
                      {row.val || 'Not provided'}
                    </span>
                    {row.copy && row.val && (
                      <button
                        onClick={() => copyText(row.label, row.val)}
                        className="text-[#D92B3A] hover:opacity-70 cursor-pointer"
                        aria-label={`Copy ${row.label}`}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1 rounded-xl border border-[#E6E2DC] p-4 text-xs">
              <p className="mb-2 font-display text-sm font-bold">Restaurant Contact &amp; Legal Info</p>
              {[
                { label: 'Owner Name', val: payoutModalData.rest.ownerName },
                { label: 'Phone', val: payoutModalData.rest.ownerPhone, mono: true },
                { label: 'Email', val: payoutModalData.rest.ownerEmail },
                { label: 'Address', val: `${payoutModalData.rest.address}, ${payoutModalData.rest.city}` },
                { label: 'FSSAI License', val: payoutModalData.rest.fssaiLicense, mono: true },
                { label: 'GSTIN', val: payoutModalData.rest.gstNumber || 'Not provided', mono: true },
                { label: 'PAN Number', val: payoutModalData.rest.panNumber || 'Not provided', mono: true },
                { label: 'Commission Rate', val: `${payoutModalData.rest.commissionRate}%`, mono: true },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-4 border-b border-[#F0ECE6] py-1.5 last:border-0">
                  <span className="text-[#6B655E] shrink-0">{row.label}</span>
                  <span className={`text-right font-medium text-[#141210] ${row.mono ? 'font-mono' : ''}`}>
                    {row.val}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                onClick={() => {
                  const id = payoutModalData.payout.id;
                  const name = payoutModalData.rest.name;
                  const amt = payoutModalData.payout.netPayout;
                  setPayoutBankModalId(null);
                  setConfirmDelete({
                    title: `Delete payout for ${name}?`,
                    message: `Permanently delete this payout record (₹${amt.toLocaleString('en-IN')}).`,
                    onConfirm: () => deletePayout(id),
                  });
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D92B3A]/30 px-3 py-2 text-xs font-semibold text-[#D92B3A] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete payout
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => setPayoutBankModalId(null)}
                  className="rounded-lg border border-[#E6E2DC] px-4 py-2 text-xs font-medium cursor-pointer"
                >
                  Close
                </button>
                {payoutModalData.payout.status !== 'settled' && (
                  <button
                    onClick={() => {
                      settlePayout(payoutModalData.payout.id);
                      setPayoutBankModalId(null);
                    }}
                    className="rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Mark as Settled
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admin Full Dish Add/Edit Modal */}
      {dishEditor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSaveDish}
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#F0ECE6] px-6 py-4">
              <div>
                <h3 className="font-display text-lg font-bold">
                  {dishEditor.mode === 'add' ? 'Add Food Item (Admin Override)' : 'Edit Food Item (Admin Override)'}
                </h3>
                <p className="text-xs text-[#6B655E]">
                  {restaurants.find((r) => r.id === dishEditor.restaurantId)?.name}
                </p>
              </div>
              <button type="button" onClick={() => setDishEditor(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#6B655E]" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              {/* Veg / Non-Veg Toggle */}
              <div className="inline-flex rounded-lg border border-[#E6E2DC] bg-[#F8F7F4] p-1">
                <button
                  type="button"
                  onClick={() => setDishForm((p) => ({ ...p, isVeg: true }))}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    dishForm.isVeg ? 'bg-[#15803D] text-white' : 'text-[#6B655E]'
                  }`}
                >
                  <VegMark isVeg={true} /> Veg
                </button>
                <button
                  type="button"
                  onClick={() => setDishForm((p) => ({ ...p, isVeg: false }))}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    !dishForm.isVeg ? 'bg-[#B91C1C] text-white' : 'text-[#6B655E]'
                  }`}
                >
                  <VegMark isVeg={false} /> Non-Veg
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold">Dish Name *</label>
                  <input
                    type="text"
                    required
                    value={dishForm.name}
                    onChange={(e) => setDishForm((p) => ({ ...p, name: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Category *</label>
                  <input
                    type="text"
                    required
                    value={dishForm.category}
                    onChange={(e) => setDishForm((p) => ({ ...p, category: e.target.value }))}
                    placeholder="e.g. Signature Biryani"
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Price (₹) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={dishForm.price}
                    onChange={(e) => setDishForm((p) => ({ ...p, price: Number(e.target.value) || 0 }))}
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Prep Time (mins)</label>
                  <input
                    type="number"
                    min={5}
                    value={dishForm.prepTimeMins}
                    onChange={(e) =>
                      setDishForm((p) => ({ ...p, prepTimeMins: Number(e.target.value) || 20 }))
                    }
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold">Description</label>
                <textarea
                  rows={2}
                  value={dishForm.description}
                  onChange={(e) => setDishForm((p) => ({ ...p, description: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                />
              </div>

              {/* Photo Upload or URL */}
              <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E6E2DC] bg-[#F8F7F4] p-3">
                <FoodImage
                  src={dishForm.imageUrl}
                  alt="Dish preview"
                  className="h-20 w-24 shrink-0 rounded-lg object-cover border border-[#E6E2DC]"
                />
                <div className="flex-1 space-y-2">
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#141210] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>Upload new food image</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) readImageFile(file, (url) => setDishForm((p) => ({ ...p, imageUrl: url })));
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    value={dishForm.imageUrl.startsWith('data:') ? '' : dishForm.imageUrl}
                    onChange={(e) =>
                      e.target.value && setDishForm((p) => ({ ...p, imageUrl: e.target.value }))
                    }
                    placeholder="Or paste food image URL..."
                    className="block w-full rounded-lg border border-[#E6E2DC] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold">What&apos;s included in this food (one item per line)</label>
                <textarea
                  rows={3}
                  value={dishForm.includesText}
                  onChange={(e) => setDishForm((p) => ({ ...p, includesText: e.target.value }))}
                  placeholder={'1 Handi Biryani (500g)\nMint Raita (100ml)\nMirchi Salan'}
                  className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs"
                />
              </div>

              {/* Add-ons Builder */}
              <div className="space-y-2 rounded-xl border border-[#E6E2DC] bg-[#FAF9F7] p-4">
                <p className="text-xs font-semibold">Add-ons ({dishForm.addons.length})</p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newAddonName}
                    onChange={(e) => setNewAddonName(e.target.value)}
                    placeholder="Add-on name (e.g. Extra Cheese)"
                    className="flex-1 min-w-[160px] rounded-lg border border-[#E6E2DC] bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    value={newAddonPrice}
                    onChange={(e) => setNewAddonPrice(e.target.value)}
                    placeholder="₹"
                    className="w-20 rounded-lg border border-[#E6E2DC] bg-white px-2.5 py-1.5 font-mono text-xs"
                  />
                  <label className="inline-flex items-center gap-1 text-xs">
                    <input
                      type="checkbox"
                      checked={newAddonVeg}
                      onChange={(e) => setNewAddonVeg(e.target.checked)}
                    />
                    Veg
                  </label>
                  <button
                    type="button"
                    onClick={handleAddAddonToForm}
                    className="rounded-lg bg-[#141210] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    + Add
                  </button>
                </div>
                {dishForm.addons.length > 0 && (
                  <div className="space-y-1.5 pt-2">
                    {dishForm.addons.map((ad) => (
                      <div
                        key={ad.id}
                        className="flex items-center justify-between rounded-lg bg-white px-3 py-1.5 text-xs border border-[#E6E2DC]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <VegMark isVeg={ad.isVeg} />
                          {ad.name}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono">₹{ad.price}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDishForm((p) => ({
                                ...p,
                                addons: p.addons.filter((x) => x.id !== ad.id),
                              }))
                            }
                            className="text-[#D92B3A] cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-6 text-xs font-semibold">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={dishForm.isAvailable}
                    onChange={(e) => setDishForm((p) => ({ ...p, isAvailable: e.target.checked }))}
                  />
                  Available / Visible on customer app
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={dishForm.isBestseller}
                    onChange={(e) => setDishForm((p) => ({ ...p, isBestseller: e.target.checked }))}
                  />
                  Mark as Bestseller
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#F0ECE6] px-6 py-4">
              <button
                type="button"
                onClick={() => setDishEditor(null)}
                className="rounded-lg border border-[#E6E2DC] px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#D92B3A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#B91E2C] cursor-pointer"
              >
                Save Food Item
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Admin Full Restaurant Profile & Bank Editor Modal */}
      {editingRestId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSaveRestaurant}
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#F0ECE6] px-6 py-4">
              <h3 className="font-display text-lg font-bold">Edit Restaurant Profile &amp; Bank Details</h3>
              <button type="button" onClick={() => setEditingRestId(null)} className="cursor-pointer">
                <X className="h-5 w-5 text-[#6B655E]" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E6E2DC] bg-[#F8F7F4] p-3">
                <FoodImage
                  src={restForm.coverImage}
                  alt="Cover preview"
                  className="h-20 w-28 shrink-0 rounded-lg object-cover border border-[#E6E2DC]"
                />
                <div className="flex-1 space-y-2">
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#141210] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">
                    <ImagePlus className="h-3.5 w-3.5" /> Upload new cover photo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) readImageFile(file, (url) => setRestForm((p) => ({ ...p, coverImage: url })));
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    value={restForm.coverImage.startsWith('data:') ? '' : restForm.coverImage}
                    onChange={(e) =>
                      e.target.value && setRestForm((p) => ({ ...p, coverImage: e.target.value }))
                    }
                    placeholder="Or paste cover image URL..."
                    className="block w-full rounded-lg border border-[#E6E2DC] bg-white px-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="inline-flex rounded-lg border border-[#E6E2DC] bg-[#F8F7F4] p-1">
                <button
                  type="button"
                  onClick={() => setRestForm((p) => ({ ...p, isPureVeg: true }))}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    restForm.isPureVeg ? 'bg-[#15803D] text-white' : 'text-[#6B655E]'
                  }`}
                >
                  <VegMark isVeg={true} /> Pure Veg
                </button>
                <button
                  type="button"
                  onClick={() => setRestForm((p) => ({ ...p, isPureVeg: false }))}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    !restForm.isPureVeg ? 'bg-[#B91C1C] text-white' : 'text-[#6B655E]'
                  }`}
                >
                  <VegMark isVeg={false} /> Veg &amp; Non-Veg
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold">Restaurant Name *</label>
                  <input
                    type="text"
                    required
                    value={restForm.name}
                    onChange={(e) => setRestForm((p) => ({ ...p, name: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Owner Name</label>
                  <input
                    type="text"
                    value={restForm.ownerName}
                    onChange={(e) => setRestForm((p) => ({ ...p, ownerName: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Phone</label>
                  <input
                    type="text"
                    value={restForm.ownerPhone}
                    onChange={(e) => setRestForm((p) => ({ ...p, ownerPhone: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Login ID (Email)</label>
                  <input
                    type="email"
                    value={restForm.ownerEmail}
                    onChange={(e) => setRestForm((p) => ({ ...p, ownerEmail: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Partner Login Password</label>
                  <input
                    type="text"
                    value={restForm.password}
                    onChange={(e) => setRestForm((p) => ({ ...p, password: e.target.value }))}
                    placeholder="Set or view password"
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold">Cuisines (comma separated)</label>
                  <input
                    type="text"
                    value={restForm.cuisineText}
                    onChange={(e) => setRestForm((p) => ({ ...p, cuisineText: e.target.value }))}
                    placeholder="Biryani, Hyderabadi, Mughlai"
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Address</label>
                  <input
                    type="text"
                    value={restForm.address}
                    onChange={(e) => setRestForm((p) => ({ ...p, address: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">City</label>
                  <input
                    type="text"
                    value={restForm.city}
                    onChange={(e) => setRestForm((p) => ({ ...p, city: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Opening Hours</label>
                  <input
                    type="text"
                    value={restForm.openingHours}
                    onChange={(e) => setRestForm((p) => ({ ...p, openingHours: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold">Mins</label>
                    <input
                      type="number"
                      value={restForm.deliveryTimeMins}
                      onChange={(e) =>
                        setRestForm((p) => ({ ...p, deliveryTimeMins: Number(e.target.value) || 25 }))
                      }
                      className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-2 py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold">₹ for 2</label>
                    <input
                      type="number"
                      value={restForm.costForTwo}
                      onChange={(e) =>
                        setRestForm((p) => ({ ...p, costForTwo: Number(e.target.value) || 400 }))
                      }
                      className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-2 py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold">Comm %</label>
                    <input
                      type="number"
                      value={restForm.commissionRate}
                      onChange={(e) =>
                        setRestForm((p) => ({ ...p, commissionRate: Number(e.target.value) || 18 }))
                      }
                      className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-2 py-2 font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-3 border-t border-[#F0ECE6] pt-4 sm:grid-cols-2">
                <p className="text-xs font-bold sm:col-span-2">KYC &amp; Bank Details</p>
                <input
                  type="text"
                  value={restForm.fssaiLicense}
                  onChange={(e) => setRestForm((p) => ({ ...p, fssaiLicense: e.target.value }))}
                  placeholder="FSSAI License"
                  className="rounded-lg border border-[#E6E2DC] px-3 py-2 font-mono text-xs"
                />
                <input
                  type="text"
                  value={restForm.gstNumber}
                  onChange={(e) => setRestForm((p) => ({ ...p, gstNumber: e.target.value }))}
                  placeholder="GSTIN"
                  className="rounded-lg border border-[#E6E2DC] px-3 py-2 font-mono text-xs"
                />
                <input
                  type="text"
                  value={restForm.panNumber}
                  onChange={(e) => setRestForm((p) => ({ ...p, panNumber: e.target.value.toUpperCase() }))}
                  placeholder="PAN Number"
                  className="rounded-lg border border-[#E6E2DC] px-3 py-2 font-mono text-xs"
                />
                <input
                  type="text"
                  value={restForm.bankAccountHolder}
                  onChange={(e) => setRestForm((p) => ({ ...p, bankAccountHolder: e.target.value }))}
                  placeholder="Account Holder Name"
                  className="rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={restForm.bankName}
                  onChange={(e) => setRestForm((p) => ({ ...p, bankName: e.target.value }))}
                  placeholder="Bank Name"
                  className="rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={restForm.bankBranch}
                  onChange={(e) => setRestForm((p) => ({ ...p, bankBranch: e.target.value }))}
                  placeholder="Branch"
                  className="rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={restForm.bankAccountNumber}
                  onChange={(e) => setRestForm((p) => ({ ...p, bankAccountNumber: e.target.value }))}
                  placeholder="Account Number"
                  className="rounded-lg border border-[#E6E2DC] px-3 py-2 font-mono text-xs"
                />
                <input
                  type="text"
                  value={restForm.bankIfsc}
                  onChange={(e) => setRestForm((p) => ({ ...p, bankIfsc: e.target.value.toUpperCase() }))}
                  placeholder="IFSC Code"
                  className="rounded-lg border border-[#E6E2DC] px-3 py-2 font-mono text-xs"
                />
                <input
                  type="text"
                  value={restForm.upiId}
                  onChange={(e) => setRestForm((p) => ({ ...p, upiId: e.target.value }))}
                  placeholder="UPI ID"
                  className="rounded-lg border border-[#E6E2DC] px-3 py-2 font-mono text-xs sm:col-span-2"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#F0ECE6] px-6 py-4">
              <button
                type="button"
                onClick={() => setEditingRestId(null)}
                className="rounded-lg border border-[#E6E2DC] px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#D92B3A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#B91E2C] cursor-pointer"
              >
                Save Restaurant Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assign / Edit Rider Modal (Rapido / Delivery Partner) */}
      {riderModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleSaveRider}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2 border-b border-[#F0ECE6] pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#141210]">
                  Assign Rider · {riderModalOrder.orderNumber}
                </h3>
                <p className="text-xs text-[#6B655E]">
                  {riderModalOrder.restaurantName} → {riderModalOrder.customerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRiderModalOrder(null)}
                className="rounded-lg p-1 text-[#6B655E] hover:bg-[#F4F1EC] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[#141210]">Rider Name *</span>
                <input
                  type="text"
                  required
                  value={riderForm.name}
                  onChange={(e) => setRiderForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Rajesh Kumar"
                  className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm focus:border-[#D92B3A] focus:outline-none"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[#141210]">Rider Phone Number *</span>
                <input
                  type="tel"
                  required
                  value={riderForm.phone}
                  onChange={(e) => setRiderForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="e.g. +91 98201 55443"
                  className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono focus:border-[#D92B3A] focus:outline-none"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[#141210]">Partner / Vehicle Details</span>
                <input
                  type="text"
                  value={riderForm.vehicle}
                  onChange={(e) => setRiderForm((p) => ({ ...p, vehicle: e.target.value }))}
                  placeholder="e.g. Rapido · MH 02 AB 1234"
                  className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm focus:border-[#D92B3A] focus:outline-none"
                />
              </label>
            </div>

            <p className="rounded-lg bg-[#F0FDF4] px-3 py-2 text-[11px] text-[#166534]">
              Once saved, both the <strong>restaurant</strong> and the <strong>customer</strong> will immediately see this rider&apos;s name &amp; call number.
            </p>

            <div className="flex items-center justify-between gap-2 border-t border-[#F0ECE6] pt-3">
              {riderModalOrder.rider ? (
                <button
                  type="button"
                  onClick={() => {
                    assignOrderRider(riderModalOrder.id, null);
                    setRiderModalOrder(null);
                  }}
                  className="rounded-lg border border-[#D92B3A]/30 px-3 py-2 text-xs font-semibold text-[#D92B3A] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  Clear Rider
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRiderModalOrder(null)}
                  className="rounded-lg border border-[#E6E2DC] px-4 py-2 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer"
                >
                  Assign &amp; Notify
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Issue Customer Refund & Auto-Deduct from Restaurant Payout Modal */}
      {refundModalComplaint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setRefundError('');
              const res = issueComplaintRefund(
                refundModalComplaint.id,
                Number(refundForm.amount) || 0,
                refundForm.reason
              );
              if (!res.ok) {
                setRefundError(res.error || 'Could not process refund.');
                return;
              }
              setRefundModalComplaint(null);
            }}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold">Issue Refund &amp; Auto-Deduct</h3>
                <p className="text-xs text-[#6B655E]">
                  {refundModalComplaint.restaurantName} · {refundModalComplaint.customerName}
                  {refundModalComplaint.orderNumber ? ` (${refundModalComplaint.orderNumber})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRefundModalComplaint(null)}
                className="rounded-lg p-1 text-[#6B655E] hover:bg-[#F4F1EC] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-xl border border-[#F0ECE6] bg-[#FAF9F7] p-3 text-xs space-y-1">
              <p className="font-semibold text-[#D92B3A]">{refundModalComplaint.category}</p>
              <p className="text-[#141210]">{refundModalComplaint.description}</p>
            </div>

            <div>
              <label className="text-xs font-semibold">Refund Amount (₹) *</label>
              <input
                type="number"
                required
                min={1}
                value={refundForm.amount}
                onChange={(e) => {
                  setRefundForm((p) => ({ ...p, amount: e.target.value }));
                  setRefundError('');
                }}
                placeholder="e.g. 120"
                className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="text-xs font-semibold">Reason / Remark (shown to restaurant) *</label>
              <textarea
                rows={2}
                required
                value={refundForm.reason}
                onChange={(e) => setRefundForm((p) => ({ ...p, reason: e.target.value }))}
                placeholder="e.g. Missing item in order, refunded to customer"
                className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs"
              />
            </div>

            {Number(refundForm.amount) > 0 && (
              <p className="rounded-lg border border-[#D92B3A]/20 bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#D92B3A]">
                −₹{Math.round(Number(refundForm.amount))} will be automatically deducted from {refundModalComplaint.restaurantName}&apos;s pending payout and shown on both dashboards.
              </p>
            )}

            {refundError && (
              <p className="rounded-lg bg-[#D92B3A]/10 px-3 py-2 text-xs font-semibold text-[#D92B3A]">
                {refundError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRefundModalComplaint(null)}
                className="rounded-lg border border-[#E6E2DC] px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#D92B3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91E2C] cursor-pointer"
              >
                Confirm Refund &amp; Deduct
                {Number(refundForm.amount) > 0 ? ` ₹${Math.round(Number(refundForm.amount))}` : ''}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Payout Adjustment / Refund Deduction Modal */}
      {adjustModalPayout && (() => {
        const rawAmt = Math.max(0, Math.round(Number(adjustForm.amount) || 0));
        const signedAdj = adjustForm.type === 'deduct' ? -rawAmt : rawAmt;
        const previewNet = Math.max(
          0,
          adjustModalPayout.grossSales - adjustModalPayout.commissionDeducted + signedAdj
        );
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
            <form
              onSubmit={handleSaveAdjustment}
              className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-2 border-b border-[#F0ECE6] pb-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#141210]">
                    Adjust Payout · {adjustModalPayout.restaurantName}
                  </h3>
                  <p className="text-xs text-[#6B655E] font-mono">{adjustModalPayout.dateKey}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setAdjustModalPayout(null)}
                  className="rounded-lg p-1 text-[#6B655E] hover:bg-[#F4F1EC] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex gap-1 rounded-lg bg-[#F4F1EC] p-1">
                <button
                  type="button"
                  onClick={() => setAdjustForm((f) => ({ ...f, type: 'deduct' }))}
                  className={`flex-1 rounded-md py-2 text-xs font-semibold cursor-pointer ${
                    adjustForm.type === 'deduct'
                      ? 'bg-[#D92B3A] text-white shadow-sm'
                      : 'text-[#6B655E]'
                  }`}
                >
                  Deduct (Refund / Missing Item)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustForm((f) => ({ ...f, type: 'credit' }))}
                  className={`flex-1 rounded-md py-2 text-xs font-semibold cursor-pointer ${
                    adjustForm.type === 'credit'
                      ? 'bg-[#15803D] text-white shadow-sm'
                      : 'text-[#6B655E]'
                  }`}
                >
                  Add Credit (+ Bonus)
                </button>
              </div>

              <div className="space-y-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-[#141210]">Adjustment Amount (₹)</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={adjustForm.amount}
                    onChange={(e) => setAdjustForm((f) => ({ ...f, amount: e.target.value }))}
                    placeholder="e.g. 150"
                    className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono focus:border-[#D92B3A] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-[#141210]">Remark / Reason *</span>
                  <textarea
                    rows={3}
                    required={rawAmt > 0}
                    value={adjustForm.remark}
                    onChange={(e) => setAdjustForm((f) => ({ ...f, remark: e.target.value }))}
                    placeholder="e.g. Refund given to customer for missing item on Order ZHG-7716"
                    className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm focus:border-[#D92B3A] focus:outline-none"
                  />
                </label>
              </div>

              <div className="space-y-1.5 rounded-xl bg-[#F8F7F4] p-3.5 text-xs tabular-nums">
                <div className="flex justify-between text-[#6B655E]">
                  <span>Gross Sales</span>
                  <span className="font-mono">₹{adjustModalPayout.grossSales.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-[#6B655E]">
                  <span>Commission</span>
                  <span className="font-mono">−₹{adjustModalPayout.commissionDeducted.toLocaleString('en-IN')}</span>
                </div>
                <div
                  className={`flex justify-between font-semibold ${
                    signedAdj < 0 ? 'text-[#D92B3A]' : signedAdj > 0 ? 'text-[#15803D]' : 'text-[#6B655E]'
                  }`}
                >
                  <span>Adjustment</span>
                  <span className="font-mono">
                    {signedAdj < 0 ? `−₹${Math.abs(signedAdj)}` : signedAdj > 0 ? `+₹${signedAdj}` : '₹0'}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#E6E2DC] pt-1.5 text-sm font-bold text-[#141210]">
                  <span>New Net Payout</span>
                  <span className="font-mono text-[#15803D]">₹{previewNet.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#F0ECE6] pt-3">
                <button
                  type="button"
                  onClick={() => setAdjustModalPayout(null)}
                  className="rounded-lg border border-[#E6E2DC] px-4 py-2 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#141210] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2B2723] cursor-pointer"
                >
                  Apply Adjustment
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* Delete Confirmation Modal (no window.confirm) */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-[#141210]">{confirmDelete.title}</h3>
            <p className="text-xs leading-relaxed text-[#6B655E]">{confirmDelete.message}</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmDelete(null)} className="rounded-lg border border-[#E6E2DC] px-4 py-2 text-xs font-medium cursor-pointer">Cancel</button>
              <button
                onClick={() => {
                  confirmDelete.onConfirm();
                  setConfirmDelete(null);
                }}
                className="rounded-lg bg-[#D92B3A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Delete permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
