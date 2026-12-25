import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Bell,
  BellRing,
  Bike,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  FileText,
  FolderPlus,
  ImagePlus,
  LogOut,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Play,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Store,
  Trash2,
  Upload,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import partnerHeroTable from '../assets/images/partner_hero_table_1798124562851.jpg';
import partnerOnboardingThumb from '../assets/images/partner_onboarding_thumb_1798124563522.jpg';
import { formatDateKey, IMAGES } from '../lib/seed';
import { playOrderChime, unlockAudio } from '../lib/sound';
import { calculatePrepTimeMins, useZhingat } from '../lib/store';
import type { MenuAddon, MenuItem, Order, OrderItem, OrderStatus } from '../types/zhingat';
import { FoodImage } from './FoodImage';
import { VegMark } from './VegMark';

type PartnerTab = 'orders' | 'menu' | 'reporting' | 'payouts' | 'reviews' | 'complaints' | 'profile';

interface PartnerDashboardProps {
  onBackToStorefront: () => void;
}

const CUISINE_OPTIONS = [
  'North Indian',
  'Biryani',
  'South Indian',
  'Pizza',
  'Burgers',
  'Chinese',
  'Momos',
  'Desserts',
  'Fast Food',
];

// Kitchen gets ONLY 2 buttons: Accept Order -> Order Ready (delivery/rider handled in Master Admin)
const NEXT_PARTNER_ACTION: Partial<Record<OrderStatus, { label: string; next: OrderStatus }>> = {
  placed: { label: 'Accept Order', next: 'confirmed' },
  confirmed: { label: 'Order Ready', next: 'ready' },
  preparing: { label: 'Order Ready', next: 'ready' },
};

function formatCountdown(remainingMs: number): string {
  const absSec = Math.max(0, Math.floor(Math.abs(remainingMs) / 1000));
  const m = Math.floor(absSec / 60);
  const s = absSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}

export function PartnerDashboard({ onBackToStorefront }: PartnerDashboardProps) {
  const {
    restaurants,
    menuItems,
    orders,
    payouts,
    reviews,
    complaints,
    notifications,
    storeConfig,
    session,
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
    triggerPrepDelayAlert,
    replyToReview,
    updateComplaintStatus,
    markRoleNotificationsRead,
    loginPartner,
    logout,
    pushToast,
  } = useZhingat();

  // Auth mode
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'applications'>('login');
  const [loginEmail, setLoginEmail] = useState('partner@zhingat.in');
  const [loginPassword, setLoginPassword] = useState('partner123');
  const [loginError, setLoginError] = useState('');
  const [appLookupQuery, setAppLookupQuery] = useState('');
  const [showOnboardingGuide, setShowOnboardingGuide] = useState(false);
  const authPanelRef = useRef<HTMLDivElement>(null);

  const openAuthPanel = (mode: 'login' | 'register' | 'applications') => {
    setAuthMode(mode);
    window.setTimeout(() => {
      authPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  // Registration
  const [regName, setRegName] = useState('');
  const [regOwner, setRegOwner] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPass, setRegPass] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regCity, setRegCity] = useState('Mumbai');
  const [regFssai, setRegFssai] = useState('');
  const [regFssaiDoc, setRegFssaiDoc] = useState('');
  const [regFssaiDocName, setRegFssaiDocName] = useState('');
  const [regGst, setRegGst] = useState('');
  const [regPan, setRegPan] = useState('');
  const [regPanDoc, setRegPanDoc] = useState('');
  const [regPanDocName, setRegPanDocName] = useState('');
  const [regAadhaar, setRegAadhaar] = useState('');
  const [regAadhaarDoc, setRegAadhaarDoc] = useState('');
  const [regAadhaarDocName, setRegAadhaarDocName] = useState('');
  const [regBankHolder, setRegBankHolder] = useState('');
  const [regBankName, setRegBankName] = useState('');
  const [regBankAcc, setRegBankAcc] = useState('');
  const [regBankIfsc, setRegBankIfsc] = useState('');
  const [regUpi, setRegUpi] = useState('');
  const [regCostForTwo, setRegCostForTwo] = useState('400');
  const [regDeliveryMins, setRegDeliveryMins] = useState('28');
  const [regPureVeg, setRegPureVeg] = useState(false);
  const [regCuisines, setRegCuisines] = useState<string[]>(['North Indian']);
  const [regCover, setRegCover] = useState(IMAGES.tandoor);
  const [regError, setRegError] = useState('');

  const normalizeName = (val: string) => val.trim().replace(/\s+/g, ' ').toLowerCase();
  const isBankNameVerified =
    regOwner.trim().length > 0 &&
    regBankHolder.trim().length > 0 &&
    normalizeName(regOwner) === normalizeName(regBankHolder);
  const isBankNameMismatch =
    regOwner.trim().length > 0 &&
    regBankHolder.trim().length > 0 &&
    !isBankNameVerified;

  const handleDocUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    onUrl: (url: string) => void,
    onName: (name: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      pushToast('File too large', 'Please upload an image or PDF smaller than 3 MB.', 'alert');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      onUrl(String(reader.result));
      onName(file.name);
      setRegError('');
    };
    reader.readAsDataURL(file);
  };

  // Dashboard
  const [tab, setTab] = useState<PartnerTab>('orders');
  const [notifOpen, setNotifOpen] = useState(false);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>([]);
  const [rejectOrderTarget, setRejectOrderTarget] = useState<Order | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Reporting Tab State
  const [reportSubTab, setReportSubTab] = useState<'daily' | 'business'>('daily');
  const [reportDate, setReportDate] = useState<string>(() => formatDateKey(0));
  const [reportFromDate, setReportFromDate] = useState<string>(() => formatDateKey(6));
  const [reportToDate, setReportToDate] = useState<string>(() => formatDateKey(0));

  // Category-Based Menu Editor State
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [menuSearch, setMenuSearch] = useState('');
  const [showAddCat, setShowAddCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [renamingCat, setRenamingCat] = useState<string | null>(null);
  const [renameCatDraft, setRenameCatDraft] = useState('');
  const [confirmDeleteCat, setConfirmDeleteCat] = useState<string | null>(null);

  // Rich Dish Editor (with Includes & Add-ons)
  const [showDishForm, setShowDishForm] = useState(false);
  const [editingDish, setEditingDish] = useState<MenuItem | null>(null);
  const [dishName, setDishName] = useState('');
  const [dishDesc, setDishDesc] = useState('');
  const [dishCategory, setDishCategory] = useState('Main Course');
  const [dishPrice, setDishPrice] = useState('');
  const [dishPrep, setDishPrep] = useState('15');
  const [dishVeg, setDishVeg] = useState(true);
  const [dishBest, setDishBest] = useState(false);
  const [dishImage, setDishImage] = useState(IMAGES.tandoor);
  const [dishIncludesText, setDishIncludesText] = useState('');
  const [dishAddons, setDishAddons] = useState<MenuAddon[]>([]);
  const [newAddonName, setNewAddonName] = useState('');
  const [newAddonPrice, setNewAddonPrice] = useState('');
  const [newAddonVeg, setNewAddonVeg] = useState(true);

  // Review reply draft map
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [cmpNoteDrafts, setCmpNoteDrafts] = useState<Record<string, string>>({});

  const partnerRestaurant = useMemo(
    () =>
      session?.role === 'restaurant'
        ? restaurants.find((r) => r.id === session.restaurantId)
        : undefined,
    [restaurants, session]
  );

  // Shop profile + Bank/KYC edit fields
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileAddr, setProfileAddr] = useState('');
  const [profileHours, setProfileHours] = useState('');
  const [profileTime, setProfileTime] = useState('');
  const [profileCost, setProfileCost] = useState('');
  const [profileCover, setProfileCover] = useState('');
  const [profileFssai, setProfileFssai] = useState('');
  const [profileGst, setProfileGst] = useState('');
  const [profilePan, setProfilePan] = useState('');
  const [profileBankHolder, setProfileBankHolder] = useState('');
  const [profileBankName, setProfileBankName] = useState('');
  const [profileBankAcc, setProfileBankAcc] = useState('');
  const [profileBankIfsc, setProfileBankIfsc] = useState('');
  const [profileBankBranch, setProfileBankBranch] = useState('');
  const [profileUpi, setProfileUpi] = useState('');
  const [profilePureVeg, setProfilePureVeg] = useState(false);

  useEffect(() => {
    if (partnerRestaurant) {
      setProfileName(partnerRestaurant.name);
      setProfilePhone(partnerRestaurant.ownerPhone);
      setProfileAddr(partnerRestaurant.address);
      setProfileHours(partnerRestaurant.openingHours || '10:00 AM – 11:00 PM');
      setProfileTime(String(partnerRestaurant.deliveryTimeMins));
      setProfileCost(String(partnerRestaurant.costForTwo));
      setProfileCover(partnerRestaurant.coverImage);
      setProfileFssai(partnerRestaurant.fssaiLicense || '');
      setProfileGst(partnerRestaurant.gstNumber || '');
      setProfilePan(partnerRestaurant.panNumber || '');
      setProfileBankHolder(partnerRestaurant.bankAccountHolder || '');
      setProfileBankName(partnerRestaurant.bankName || '');
      setProfileBankAcc(partnerRestaurant.bankAccountNumber || '');
      setProfileBankIfsc(partnerRestaurant.bankIfsc || '');
      setProfileBankBranch(partnerRestaurant.bankBranch || '');
      setProfileUpi(partnerRestaurant.upiId || '');
      setProfilePureVeg(Boolean(partnerRestaurant.isPureVeg));
    }
  }, [partnerRestaurant]);

  const restOrders = useMemo(
    () => (partnerRestaurant ? orders.filter((o) => o.restaurantId === partnerRestaurant.id) : []),
    [orders, partnerRestaurant]
  );

  const restMenu = useMemo(
    () => (partnerRestaurant ? menuItems.filter((m) => m.restaurantId === partnerRestaurant.id) : []),
    [menuItems, partnerRestaurant]
  );

  // Merge restaurant saved categories + any categories used by its dishes
  const menuCategories = useMemo(() => {
    const saved = partnerRestaurant?.menuCategories || [];
    const fromDishes = restMenu.map((m) => m.category);
    const seen = new Set<string>();
    const list: string[] = [];
    [...saved, ...fromDishes].forEach((cat) => {
      const clean = cat.trim();
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        list.push(clean);
      }
    });
    return list;
  }, [partnerRestaurant?.menuCategories, restMenu]);

  const visibleMenuItems = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return restMenu.filter((m) => {
      if (selectedCategory !== 'ALL' && m.category.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (q) {
        return (
          m.name.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [menuSearch, restMenu, selectedCategory]);

  const restReviews = useMemo(
    () => (partnerRestaurant ? reviews.filter((r) => r.restaurantId === partnerRestaurant.id) : []),
    [reviews, partnerRestaurant]
  );

  const restComplaints = useMemo(
    () => (partnerRestaurant ? complaints.filter((c) => c.restaurantId === partnerRestaurant.id) : []),
    [complaints, partnerRestaurant]
  );

  const restNotifications = useMemo(
    () =>
      partnerRestaurant
        ? notifications.filter(
            (n) => n.recipientRole === 'restaurant' && n.restaurantId === partnerRestaurant.id
          )
        : [],
    [notifications, partnerRestaurant]
  );

  const unreadCount = restNotifications.filter((n) => !n.isRead).length;
  const activeOrdersCount = restOrders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled').length;
  const openComplaintsCount = restComplaints.filter((c) => c.status !== 'resolved').length;
  const incomingPlacedOrders = useMemo(
    () => restOrders.filter((o) => o.status === 'placed'),
    [restOrders]
  );
  const activeAlertOrder = useMemo(
    () => incomingPlacedOrders.find((o) => !dismissedAlertIds.includes(o.id)) || null,
    [dismissedAlertIds, incomingPlacedOrders]
  );

  const getOrderItemImage = (item: OrderItem) => {
    if (item.imageUrl) return item.imageUrl;
    const found = menuItems.find((m) => m.id === item.menuItemId);
    if (found?.imageUrl) return found.imageUrl;
    return partnerRestaurant?.coverImage || IMAGES.biryani;
  };

  // Unlock browser Web Audio on first click/tap inside Partner Dashboard
  useEffect(() => {
    const handleUnlock = () => unlockAudio();
    window.addEventListener('pointerdown', handleUnlock, { once: true });
    window.addEventListener('keydown', handleUnlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  // LOUD repeating kitchen alarm whenever there is ANY unaccepted ("placed") order
  const prevPlacedIdsRef = useRef<string>('');
  useEffect(() => {
    if (!partnerRestaurant) return;
    const idsKey = incomingPlacedOrders.map((o) => o.id).join(',');
    if (incomingPlacedOrders.length > 0 && idsKey !== prevPlacedIdsRef.current) {
      // Un-dismiss any newly arrived order IDs so the popup re-appears
      const currentSet = new Set(incomingPlacedOrders.map((o) => o.id));
      setDismissedAlertIds((prev) => prev.filter((id) => currentSet.has(id)));
    }
    prevPlacedIdsRef.current = idsKey;

    if (incomingPlacedOrders.length === 0 || !soundEnabled) return;

    playOrderChime();
    const intervalId = window.setInterval(() => {
      playOrderChime();
    }, 3200);
    return () => window.clearInterval(intervalId);
  }, [incomingPlacedOrders, partnerRestaurant, soundEnabled]);

  // Live 1-second timer tick for active accepted orders + auto delay notification
  useEffect(() => {
    if (!partnerRestaurant) return;
    const hasActiveTimer = restOrders.some(
      (o) => (o.status === 'confirmed' || o.status === 'preparing') && o.prepDeadlineAt
    );
    if (!hasActiveTimer) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [partnerRestaurant, restOrders]);

  useEffect(() => {
    if (!partnerRestaurant) return;
    restOrders.forEach((o) => {
      if (
        (o.status === 'confirmed' || o.status === 'preparing') &&
        o.prepDeadlineAt &&
        !o.delayAlertSent &&
        nowMs >= new Date(o.prepDeadlineAt).getTime()
      ) {
        triggerPrepDelayAlert(o.id);
        if (soundEnabled) playOrderChime();
      }
    });
  }, [nowMs, partnerRestaurant, restOrders, soundEnabled, triggerPrepDelayAlert]);

  const filteredPayouts = useMemo(() => {
    if (!partnerRestaurant) return [];
    return payouts
      .filter((p) => p.restaurantId === partnerRestaurant.id)
      .filter((p) => {
        if (fromDate && p.dateKey < fromDate) return false;
        if (toDate && p.dateKey > toDate) return false;
        return true;
      })
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [fromDate, partnerRestaurant, payouts, toDate]);

  const payoutTotals = useMemo(
    () =>
      filteredPayouts.reduce(
        (acc, p) => ({
          orders: acc.orders + p.orderCount,
          gross: acc.gross + p.grossSales,
          commission: acc.commission + p.commissionDeducted,
          adjustments: acc.adjustments + (p.adjustmentAmount || 0),
          net: acc.net + p.netPayout,
        }),
        { orders: 0, gross: 0, commission: 0, adjustments: 0, net: 0 }
      ),
    [filteredPayouts]
  );

  const chartData = useMemo(
    () =>
      [...filteredPayouts]
        .reverse()
        .map((p) => ({ date: p.dateKey.slice(5), Gross: p.grossSales, Payout: p.netPayout })),
    [filteredPayouts]
  );

  // Daily Reporting Analytics (Selected Date + 7-day Trend)
  const reportDayOrders = useMemo(
    () => restOrders.filter((o) => o.dateKey === reportDate),
    [reportDate, restOrders]
  );

  const reportDayStats = useMemo(() => {
    const valid = reportDayOrders.filter((o) => o.status !== 'cancelled');
    const delivered = reportDayOrders.filter((o) => o.status === 'delivered');
    const cancelled = reportDayOrders.filter((o) => o.status === 'cancelled');
    const sales = valid.reduce((s, o) => s + o.subtotal, 0);
    const netPayout = valid.reduce((s, o) => s + o.restaurantPayout, 0);
    const aov = valid.length ? Math.round(sales / valid.length) : 0;
    const dayComplaints = restComplaints.filter((c) => c.createdAt.slice(0, 10) === reportDate);
    const poorReviews = restReviews.filter((r) => r.rating <= 3);
    const rejectedPct = reportDayOrders.length
      ? ((cancelled.length / reportDayOrders.length) * 100).toFixed(1)
      : '0.0';
    const avgRating = restReviews.length
      ? (restReviews.reduce((s, r) => s + r.rating, 0) / restReviews.length).toFixed(1)
      : (partnerRestaurant?.rating || 4.5).toFixed(1);
    return {
      totalOrders: reportDayOrders.length,
      deliveredCount: delivered.length,
      cancelledCount: cancelled.length,
      sales,
      netPayout,
      aov,
      complaintsCount: dayComplaints.length,
      poorReviewsCount: poorReviews.length,
      rejectedPct,
      avgRating,
    };
  }, [partnerRestaurant?.rating, reportDate, reportDayOrders, restComplaints, restReviews]);

  const reportingTrend = useMemo(() => {
    const days: { date: string; fullDate: string; sales: number; orders: number; aov: number; net: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const key = formatDateKey(i);
      const dayOrds = restOrders.filter((o) => o.dateKey === key && o.status !== 'cancelled');
      const dayPayout = partnerRestaurant
        ? payouts.find((p) => p.restaurantId === partnerRestaurant.id && p.dateKey === key)
        : undefined;
      const ordSales = dayOrds.reduce((s, o) => s + o.subtotal, 0);
      const sales = Math.max(ordSales, dayPayout?.grossSales || 0);
      const orderCount = Math.max(dayOrds.length, dayPayout?.orderCount || 0);
      const net = Math.max(
        dayOrds.reduce((s, o) => s + o.restaurantPayout, 0),
        dayPayout?.netPayout || 0
      );
      days.push({
        date: key.slice(5),
        fullDate: key,
        sales,
        orders: orderCount,
        aov: orderCount ? Math.round(sales / orderCount) : 0,
        net,
      });
    }
    return days;
  }, [partnerRestaurant, payouts, restOrders]);

  const businessReportRows = useMemo(() => {
    const dateSet = new Set<string>();
    restOrders.forEach((o) => dateSet.add(o.dateKey));
    if (partnerRestaurant) {
      payouts.filter((p) => p.restaurantId === partnerRestaurant.id).forEach((p) => dateSet.add(p.dateKey));
    }
    return Array.from(dateSet)
      .filter((d) => (!reportFromDate || d >= reportFromDate) && (!reportToDate || d <= reportToDate))
      .sort((a, b) => b.localeCompare(a))
      .map((dateKey) => {
        const dayOrds = restOrders.filter((o) => o.dateKey === dateKey);
        const validOrds = dayOrds.filter((o) => o.status !== 'cancelled');
        const delivered = dayOrds.filter((o) => o.status === 'delivered').length;
        const cancelled = dayOrds.filter((o) => o.status === 'cancelled').length;
        const pay = partnerRestaurant
          ? payouts.find((p) => p.restaurantId === partnerRestaurant.id && p.dateKey === dateKey)
          : undefined;
        const ordersCount = Math.max(validOrds.length, pay?.orderCount || 0);
        const gross = Math.max(validOrds.reduce((s, o) => s + o.subtotal, 0), pay?.grossSales || 0);
        const commission = Math.max(
          validOrds.reduce((s, o) => s + o.commissionAmount, 0),
          pay?.commissionDeducted || 0
        );
        const net = Math.max(validOrds.reduce((s, o) => s + o.restaurantPayout, 0), pay?.netPayout || 0);
        return {
          dateKey,
          ordersCount,
          delivered,
          cancelled,
          gross,
          commission,
          net,
          aov: ordersCount ? Math.round(gross / ordersCount) : 0,
        };
      });
  }, [partnerRestaurant, payouts, reportFromDate, reportToDate, restOrders]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const res = loginPartner(loginEmail, loginPassword);
    if (!res.ok) setLoginError(res.error || 'Sign in failed.');
    else setLoginError('');
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    const fail = (msg: string) => {
      setRegError(msg);
      pushToast('Complete required details', msg, 'alert');
    };

    if (!regName.trim() || !regOwner.trim() || !regEmail.trim() || !regPhone.trim() || !regAddress.trim()) {
      fail('Please fill restaurant name, Name as per PAN Card, email, phone, and address.');
      return;
    }
    if (!regFssai.trim()) {
      fail('Please enter your FSSAI License number.');
      return;
    }
    if (!regFssaiDoc) {
      fail('Please upload your FSSAI License certificate to continue.');
      return;
    }
    const cleanPan = regPan.trim().toUpperCase();
    if (cleanPan.length < 10) {
      fail('Please enter a valid 10-character PAN Card number (e.g. ABCDE1234F).');
      return;
    }
    if (!regPanDoc) {
      fail('Please upload your PAN Card photo/PDF to continue.');
      return;
    }
    const aadhaarDigits = regAadhaar.replace(/\D/g, '');
    if (aadhaarDigits.length !== 12) {
      fail('Please enter a valid 12-digit Aadhaar Card number.');
      return;
    }
    if (!regAadhaarDoc) {
      fail('Please upload your Aadhaar Card photo/PDF to continue.');
      return;
    }
    if (!regBankHolder.trim()) {
      fail('Please enter the bank account holder name.');
      return;
    }
    if (!isBankNameVerified) {
      fail('Account holder name must exactly match your Name as per PAN Card.');
      return;
    }
    if (!regBankName.trim() || !regBankAcc.trim() || !regBankIfsc.trim()) {
      fail('Please fill bank name, account number, and IFSC code.');
      return;
    }

    registerRestaurant({
      name: regName,
      ownerName: regOwner,
      ownerEmail: regEmail,
      ownerPhone: regPhone,
      password: regPass || 'partner123',
      cuisine: regCuisines,
      address: regAddress,
      city: regCity,
      fssaiLicense: regFssai,
      fssaiDocUrl: regFssaiDoc,
      fssaiDocName: regFssaiDocName,
      gstNumber: regGst,
      panNumber: cleanPan,
      panDocUrl: regPanDoc,
      panDocName: regPanDocName,
      aadhaarNumber: aadhaarDigits,
      aadhaarDocUrl: regAadhaarDoc,
      aadhaarDocName: regAadhaarDocName,
      bankAccountHolder: regBankHolder,
      bankNameVerified: isBankNameVerified,
      bankName: regBankName,
      bankAccountNumber: regBankAcc,
      bankIfsc: regBankIfsc,
      upiId: regUpi,
      costForTwo: Number(regCostForTwo) || 400,
      deliveryTimeMins: Number(regDeliveryMins) || 28,
      isPureVeg: regPureVeg,
      coverImage: regCover,
    });
  };

  const openAddDish = (prefillCategory?: string) => {
    setEditingDish(null);
    setDishName('');
    setDishDesc('');
    setDishCategory(
      prefillCategory || (selectedCategory !== 'ALL' ? selectedCategory : menuCategories[0] || 'Main Course')
    );
    setDishPrice('');
    setDishPrep('15');
    setDishVeg(true);
    setDishBest(false);
    setDishImage(partnerRestaurant?.coverImage || IMAGES.tandoor);
    setDishIncludesText('');
    setDishAddons([]);
    setNewAddonName('');
    setNewAddonPrice('');
    setShowDishForm(true);
  };

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerRestaurant || !newCatName.trim()) return;
    const clean = newCatName.trim();
    addMenuCategory(partnerRestaurant.id, clean);
    setSelectedCategory(clean);
    setNewCatName('');
    setShowAddCat(false);
  };

  const handleExportReportCsv = () => {
    const header = 'Date,Orders,Delivered,Cancelled,Gross Sales (INR),Commission (INR),Net Payout (INR),AOV (INR)\n';
    const rows = businessReportRows
      .map((r) => `${r.dateKey},${r.ordersCount},${r.delivered},${r.cancelled},${r.gross},${r.commission},${r.net},${r.aov}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zhingat-sales-report-${reportFromDate || 'all'}-to-${reportToDate || 'now'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Report exported', 'Sales report CSV downloaded.', 'success');
  };

  const openEditDish = (dish: MenuItem) => {
    setEditingDish(dish);
    setDishName(dish.name);
    setDishDesc(dish.description);
    setDishCategory(dish.category);
    setDishPrice(String(dish.price));
    setDishPrep(String(dish.prepTimeMins));
    setDishVeg(dish.isVeg);
    setDishBest(Boolean(dish.isBestseller));
    setDishImage(dish.imageUrl);
    setDishIncludesText((dish.includes || []).join('\n'));
    setDishAddons(dish.addons || []);
    setShowDishForm(true);
  };

  const handleAddAddonRow = () => {
    if (!newAddonName.trim()) return;
    setDishAddons((prev) => [
      ...prev,
      {
        id: `ad-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: newAddonName.trim(),
        price: Math.max(0, Number(newAddonPrice) || 0),
        isVeg: newAddonVeg,
      },
    ]);
    setNewAddonName('');
    setNewAddonPrice('');
  };

  const handleSaveDish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerRestaurant || !dishName.trim() || !dishPrice) return;
    const includesList = dishIncludesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      restaurantId: partnerRestaurant.id,
      name: dishName.trim(),
      description: dishDesc.trim() || 'Freshly prepared to order.',
      category: dishCategory.trim() || 'Specials',
      price: Math.max(1, Number(dishPrice)),
      imageUrl: dishImage,
      isVeg: dishVeg,
      isAvailable: editingDish ? editingDish.isAvailable : true,
      isBestseller: dishBest,
      prepTimeMins: Math.max(5, Number(dishPrep) || 15),
      includes: includesList,
      addons: dishAddons,
    };

    if (editingDish) updateMenuItem(editingDish.id, payload);
    else addMenuItem(payload);
    setShowDishForm(false);
  };

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2.5 * 1024 * 1024) {
      pushToast('Image too large', 'Upload an image smaller than 2.5 MB.', 'default');
      return;
    }
    setter(await readFileAsDataUrl(file));
  };

  const handleExportCsv = () => {
    const header = 'Date,Orders,Gross Sales (INR),Commission (INR),Net Payout (INR),Status,UTR\n';
    const rows = filteredPayouts
      .map((p) => `${p.dateKey},${p.orderCount},${p.grossSales},${p.commissionDeducted},${p.netPayout},${p.status},${p.utrReference || ''}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zhingat-payouts-${partnerRestaurant?.name.toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('CSV exported', 'Date-wise payout report downloaded.', 'success');
  };

  // Unauthenticated Partner Landing / Login / Registration / Application Tracker
  if (!partnerRestaurant) {
    const q = appLookupQuery.trim().toLowerCase();
    const matchedApplications = restaurants.filter((r) => {
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.ownerEmail.toLowerCase().includes(q) ||
        r.ownerPhone.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q)
      );
    });

    return (
      <div className="min-h-screen bg-[#F5F4F1] text-[#141210]">
        {/* Full-bleed Dark Slate Food Hero */}
        <section className="relative overflow-hidden bg-[#16181A] pb-28 text-white sm:pb-32">
          <img
            src={partnerHeroTable}
            alt="Restaurant kitchen ingredients and dishes"
            className="absolute inset-0 h-full w-full object-cover object-center"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/45 to-black/70" />

          {/* Clean Top Bar over Hero */}
          <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-5">
            <span className="font-display text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              {storeConfig.brandName}
            </span>
            <button
              type="button"
              onClick={onBackToStorefront}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-black/25 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/15 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Customer app</span>
            </button>
          </header>

          {/* Centered Hero Proposition */}
          <div className="relative z-10 mx-auto max-w-3xl px-6 pb-8 pt-10 text-center sm:pt-16">
            <h1 className="text-balance font-display text-[clamp(2rem,4.5vw,3.4rem)] font-bold leading-[1.1] tracking-tight text-white">
              Partner with {storeConfig.brandName} and grow your business
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
              Receive live orders with loud kitchen alerts, manage dishes &amp; add-ons, and track daily bank payouts from one dashboard.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={() => openAuthPanel('register')}
                className="rounded-lg bg-[#D92B3A] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#B91E2C] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Register your restaurant
              </button>
              <button
                type="button"
                onClick={() => openAuthPanel('applications')}
                className="rounded-lg border border-white/75 bg-black/30 px-6 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/15 whitespace-nowrap shrink-0 cursor-pointer"
              >
                View existing applications
              </button>
            </div>
            <p className="mt-4 text-xs text-white/75">
              Already live on {storeConfig.brandName}?{' '}
              <button
                type="button"
                onClick={() => openAuthPanel('login')}
                className="font-semibold text-white underline underline-offset-4 hover:text-white/90 cursor-pointer"
              >
                Sign in to dashboard
              </button>
            </p>
          </div>
        </section>

        {/* Floating White 10-Minute Onboarding Checklist Card */}
        <section className="relative z-20 mx-auto -mt-24 max-w-4xl px-4 sm:px-6">
          <div className="grid items-center gap-6 rounded-2xl border border-[#E6E2DC] bg-white p-6 shadow-xl sm:p-8 md:grid-cols-12">
            <div className="md:col-span-7">
              <h2 className="font-display text-xl font-bold text-[#141210] sm:text-2xl">
                Get started: It only takes 10 minutes
              </h2>
              <p className="mt-1 text-xs text-[#6B655E] sm:text-sm">
                Please keep these documents and details ready for a smooth sign-up
              </p>

              <ul className="mt-5 grid gap-x-5 gap-y-3.5 text-sm sm:grid-cols-2">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                  <span className="font-medium text-[#141210]">PAN card</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                  <span className="font-medium text-[#141210]">GST number, if applicable</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                  <div>
                    <p className="font-medium text-[#141210]">FSSAI license</p>
                    <p className="text-[11px] text-[#6B655E]">Required for live food orders</p>
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                  <div>
                    <p className="font-medium text-[#141210]">Menu &amp; profile food image</p>
                    <p className="text-[11px] text-[#6B655E]">Photos, prices &amp; add-ons</p>
                  </div>
                </li>
                <li className="flex items-start gap-2.5 sm:col-span-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                  <div>
                    <p className="font-medium text-[#141210]">Bank account details</p>
                    <p className="text-[11px] text-[#6B655E]">Account number, IFSC or UPI for date-wise payout settlements</p>
                  </div>
                </li>
              </ul>
            </div>

            {/* Interactive Onboarding Guide Preview Thumbnail */}
            <div className="md:col-span-5">
              <button
                type="button"
                onClick={() => setShowOnboardingGuide(true)}
                className="group relative block w-full overflow-hidden rounded-xl border border-[#E6E2DC] bg-[#141210] text-left cursor-pointer"
              >
                <img
                  src={partnerOnboardingThumb}
                  alt="How to onboard your restaurant on Zhingat"
                  className="aspect-video w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="flex h-12 w-16 items-center justify-center rounded-xl bg-[#D92B3A] text-white shadow-lg transition-transform duration-200 group-hover:scale-110">
                    <Play className="h-5 w-5 fill-white" />
                  </span>
                </div>
                <div className="absolute bottom-3 left-3.5 right-3.5">
                  <p className="text-xs font-semibold text-white">How to onboard your restaurant</p>
                  <p className="text-[11px] text-white/80">3 quick steps to go live</p>
                </div>
              </button>
            </div>
          </div>
        </section>

        {/* Quiet 3-Step Onboarding Strip */}
        <section className="mx-auto max-w-4xl px-6 pb-4 pt-10">
          <div className="grid gap-6 border-b border-[#E6E2DC] pb-8 sm:grid-cols-3">
            <div>
              <p className="font-mono text-xs font-semibold text-[#D92B3A]">01</p>
              <h3 className="mt-1 font-display text-sm font-bold text-[#141210]">Submit shop &amp; KYC</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#6B655E]">
                Add restaurant details, FSSAI license, GST, and bank info for payout settlements.
              </p>
            </div>
            <div>
              <p className="font-mono text-xs font-semibold text-[#D92B3A]">02</p>
              <h3 className="mt-1 font-display text-sm font-bold text-[#141210]">Upload menu &amp; photos</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#6B655E]">
                Create categories, add real food images, Veg/Non-Veg marks, included items, and add-ons.
              </p>
            </div>
            <div>
              <p className="font-mono text-xs font-semibold text-[#D92B3A]">03</p>
              <h3 className="mt-1 font-display text-sm font-bold text-[#141210]">Admin check &amp; go live</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#6B655E]">
                After verification, your shop goes live and you receive loud real-time order alerts.
              </p>
            </div>
          </div>
        </section>

        {/* Partner Sign In / Register / Application Status Panel */}
        <main ref={authPanelRef} className="mx-auto max-w-3xl scroll-mt-6 px-4 pb-16 pt-6 sm:px-6">
          <div className="rounded-2xl border border-[#E6E2DC] bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F4F1EC] p-1">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  authMode === 'login' ? 'bg-white text-[#141210] shadow-sm' : 'text-[#6B655E] hover:text-[#141210]'
                }`}
              >
                Partner Sign In
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('register')}
                className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  authMode === 'register' ? 'bg-white text-[#141210] shadow-sm' : 'text-[#6B655E] hover:text-[#141210]'
                }`}
              >
                Register New Restaurant
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('applications')}
                className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  authMode === 'applications' ? 'bg-white text-[#141210] shadow-sm' : 'text-[#6B655E] hover:text-[#141210]'
                }`}
              >
                Existing Applications
              </button>
            </div>

            {authMode === 'login' && (
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <h2 className="font-display text-2xl font-bold">Restaurant Partner Console</h2>
                  <p className="mt-1 text-sm text-[#6B655E]">
                    Manage live orders, upload menu dishes with add-ons, respond to reviews, and track payouts.
                  </p>
                </div>
                {loginError && (
                  <p className="rounded-lg bg-[#D92B3A]/10 px-3 py-2 text-xs font-medium text-[#D92B3A]">
                    {loginError}
                  </p>
                )}
                <div className="space-y-3">
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="Owner email"
                    className="w-full rounded-lg border border-[#E6E2DC] px-3.5 py-2.5 text-sm focus:border-[#D92B3A] focus:outline-none"
                  />
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full rounded-lg border border-[#E6E2DC] px-3.5 py-2.5 text-sm focus:border-[#D92B3A] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#D92B3A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#B91E2C] cursor-pointer"
                >
                  Open Partner Dashboard
                </button>
                <p className="border-t border-[#F0ECE6] pt-4 text-xs text-[#6B655E]">
                  Demo: <span className="font-mono">partner@zhingat.in</span> / <span className="font-mono">partner123</span>
                  {' · '}Pending demo: <span className="font-mono">kesardosa@zhingat.in</span>
                </p>
              </form>
            )}

            {authMode === 'register' && (
              <form onSubmit={handleRegister} className="mt-6 space-y-4">
                <div>
                  <h2 className="font-display text-2xl font-bold">Register your restaurant</h2>
                  <p className="mt-1 text-xs text-[#6B655E]">
                    Once submitted, Admin verifies your shop details and menu before going live.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-semibold text-[#6B655E]">Restaurant name *</label>
                    <input type="text" required value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="e.g. Royal Kitchen" className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm focus:border-[#D92B3A] focus:outline-none" />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#141210]">Name as per PAN Card *</label>
                    <input type="text" required value={regOwner} onChange={(e) => { setRegOwner(e.target.value); setRegError(''); }} placeholder="Exact name on PAN card" className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm focus:border-[#D92B3A] focus:outline-none" />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#6B655E]">Business email *</label>
                    <input type="email" required value={regEmail} onChange={(e) => setRegEmail(e.target.value)} placeholder="owner@restaurant.in" className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm focus:border-[#D92B3A] focus:outline-none" />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#6B655E]">Public contact phone (+91) *</label>
                    <input type="tel" required value={regPhone} onChange={(e) => setRegPhone(e.target.value)} placeholder="+91 98200 12345" className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm focus:border-[#D92B3A] focus:outline-none" />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#6B655E]">Create password *</label>
                    <input type="password" required value={regPass} onChange={(e) => setRegPass(e.target.value)} placeholder="Minimum 6 characters" className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm focus:border-[#D92B3A] focus:outline-none" />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#6B655E]">City *</label>
                    <input type="text" required value={regCity} onChange={(e) => setRegCity(e.target.value)} placeholder="Mumbai" className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm focus:border-[#D92B3A] focus:outline-none" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-semibold text-[#6B655E]">Full address *</label>
                    <input type="text" required value={regAddress} onChange={(e) => setRegAddress(e.target.value)} placeholder="Shop no., street, landmark, area" className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm focus:border-[#D92B3A] focus:outline-none" />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#6B655E]">GSTIN (optional)</label>
                    <input type="text" value={regGst} onChange={(e) => setRegGst(e.target.value.toUpperCase())} placeholder="27ABCDE1234F1Z5" className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm font-mono uppercase focus:border-[#D92B3A] focus:outline-none" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-[#6B655E]">Cost for two (₹)</label>
                      <input type="number" value={regCostForTwo} onChange={(e) => setRegCostForTwo(e.target.value)} placeholder="400" className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm focus:border-[#D92B3A] focus:outline-none" />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-[#6B655E]">Delivery mins</label>
                      <input type="number" value={regDeliveryMins} onChange={(e) => setRegDeliveryMins(e.target.value)} placeholder="28" className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm focus:border-[#D92B3A] focus:outline-none" />
                    </div>
                  </div>
                </div>

                {/* Mandatory KYC Documents (FSSAI + PAN + Aadhaar + Uploads) */}
                <div className="space-y-3 rounded-xl border border-[#D92B3A]/25 bg-[#FEF2F2]/40 p-4">
                  <div className="flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-[#141210]">
                      <FileText className="h-4 w-4 text-[#D92B3A]" />
                      KYC Documents (Mandatory Uploads)
                    </p>
                    <span className="text-[10px] font-semibold text-[#D92B3A]">All 3 required</span>
                  </div>

                  {/* 1. FSSAI License + Upload */}
                  <div className="grid gap-2.5 rounded-lg border border-[#E6E2DC] bg-white p-3 sm:grid-cols-2 sm:items-end">
                    <div>
                      <label className="text-[11px] font-semibold text-[#141210]">FSSAI License No. *</label>
                      <input
                        type="text"
                        required
                        value={regFssai}
                        onChange={(e) => { setRegFssai(e.target.value); setRegError(''); }}
                        placeholder="14-digit FSSAI number"
                        className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs font-mono focus:border-[#D92B3A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className={`flex w-full items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-2 text-xs font-semibold cursor-pointer transition-colors ${regFssaiDoc ? 'border-[#15803D] bg-[#15803D]/5 text-[#15803D]' : 'border-[#D92B3A]/50 bg-[#FEF2F2] text-[#D92B3A] hover:bg-[#FEE2E2]'}`}>
                        <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                          {regFssaiDoc ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <Upload className="h-3.5 w-3.5 shrink-0" />}
                          <span className="truncate">{regFssaiDoc ? regFssaiDocName : 'Upload FSSAI Certificate *'}</span>
                        </span>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          onChange={(e) => handleDocUpload(e, setRegFssaiDoc, setRegFssaiDocName)}
                        />
                      </label>
                    </div>
                  </div>

                  {/* 2. PAN Card Number + Upload */}
                  <div className="grid gap-2.5 rounded-lg border border-[#E6E2DC] bg-white p-3 sm:grid-cols-2 sm:items-end">
                    <div>
                      <label className="text-[11px] font-semibold text-[#141210]">PAN Card Number *</label>
                      <input
                        type="text"
                        required
                        maxLength={10}
                        value={regPan}
                        onChange={(e) => { setRegPan(e.target.value.toUpperCase()); setRegError(''); }}
                        placeholder="ABCDE1234F"
                        className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs font-mono uppercase focus:border-[#D92B3A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className={`flex w-full items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-2 text-xs font-semibold cursor-pointer transition-colors ${regPanDoc ? 'border-[#15803D] bg-[#15803D]/5 text-[#15803D]' : 'border-[#D92B3A]/50 bg-[#FEF2F2] text-[#D92B3A] hover:bg-[#FEE2E2]'}`}>
                        <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                          {regPanDoc ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <Upload className="h-3.5 w-3.5 shrink-0" />}
                          <span className="truncate">{regPanDoc ? regPanDocName : 'Upload PAN Card *'}</span>
                        </span>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          onChange={(e) => handleDocUpload(e, setRegPanDoc, setRegPanDocName)}
                        />
                      </label>
                    </div>
                  </div>

                  {/* 3. Aadhaar Card Number + Upload */}
                  <div className="grid gap-2.5 rounded-lg border border-[#E6E2DC] bg-white p-3 sm:grid-cols-2 sm:items-end">
                    <div>
                      <label className="text-[11px] font-semibold text-[#141210]">Aadhaar Card Number *</label>
                      <input
                        type="text"
                        required
                        maxLength={14}
                        value={regAadhaar}
                        onChange={(e) => { setRegAadhaar(e.target.value.replace(/[^\d\s]/g, '')); setRegError(''); }}
                        placeholder="12-digit Aadhaar number"
                        className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs font-mono focus:border-[#D92B3A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className={`flex w-full items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-2 text-xs font-semibold cursor-pointer transition-colors ${regAadhaarDoc ? 'border-[#15803D] bg-[#15803D]/5 text-[#15803D]' : 'border-[#D92B3A]/50 bg-[#FEF2F2] text-[#D92B3A] hover:bg-[#FEE2E2]'}`}>
                        <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                          {regAadhaarDoc ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <Upload className="h-3.5 w-3.5 shrink-0" />}
                          <span className="truncate">{regAadhaarDoc ? regAadhaarDocName : 'Upload Aadhaar Card *'}</span>
                        </span>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          onChange={(e) => handleDocUpload(e, setRegAadhaarDoc, setRegAadhaarDocName)}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Bank & Payout Details with PAN Name Auto-Verify */}
                <div className="space-y-3 rounded-xl border border-[#E6E2DC] bg-[#F8F7F4] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#141210]">Bank &amp; Payout Details (Auto-Verified with PAN Name)</p>
                    {isBankNameVerified && (
                      <span className="inline-flex items-center gap-1 rounded bg-[#15803D]/10 px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                        <ShieldCheck className="h-3 w-3" /> Name Verified
                      </span>
                    )}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-semibold text-[#141210]">Account holder name *</label>
                        {regOwner.trim() && !isBankNameVerified && (
                          <button
                            type="button"
                            onClick={() => { setRegBankHolder(regOwner.trim()); setRegError(''); }}
                            className="text-[11px] font-semibold text-[#D92B3A] hover:underline cursor-pointer"
                          >
                            Use PAN name
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        required
                        value={regBankHolder}
                        onChange={(e) => { setRegBankHolder(e.target.value); setRegError(''); }}
                        placeholder="Must match Name as per PAN Card"
                        className={`mt-1 w-full rounded-lg border bg-white px-3 py-2 text-xs focus:outline-none ${
                          isBankNameVerified
                            ? 'border-[#15803D]'
                            : isBankNameMismatch
                            ? 'border-[#D92B3A]'
                            : 'border-[#E6E2DC]'
                        }`}
                      />
                      {isBankNameVerified && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Auto-verified: matches Name as per PAN Card ({regOwner.trim()})
                        </p>
                      )}
                      {isBankNameMismatch && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#D92B3A]">
                          <XCircle className="h-3.5 w-3.5" /> Mismatch: must match &quot;{regOwner.trim()}&quot; from Name as per PAN Card
                        </p>
                      )}
                      {!isBankNameVerified && !isBankNameMismatch && (
                        <p className="mt-1 text-[11px] text-[#6B655E]">
                          Automatically checked against your &quot;Name as per PAN Card&quot; above.
                        </p>
                      )}
                    </div>
                    <input type="text" required value={regBankName} onChange={(e) => setRegBankName(e.target.value)} placeholder="Bank name (e.g. HDFC Bank) *" className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-xs" />
                    <input type="text" required value={regBankAcc} onChange={(e) => setRegBankAcc(e.target.value)} placeholder="Bank account number *" className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-xs font-mono" />
                    <input type="text" required value={regBankIfsc} onChange={(e) => setRegBankIfsc(e.target.value.toUpperCase())} placeholder="IFSC code *" className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-xs font-mono uppercase" />
                    <input type="text" value={regUpi} onChange={(e) => setRegUpi(e.target.value)} placeholder="UPI ID (optional)" className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-xs font-mono" />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {CUISINE_OPTIONS.map((c) => {
                    const active = regCuisines.includes(c);
                    return (
                      <button
                        type="button"
                        key={c}
                        onClick={() => setRegCuisines((prev) => (active ? prev.filter((x) => x !== c) : [...prev, c]))}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                          active ? 'border-[#141210] bg-[#141210] text-white' : 'border-[#E6E2DC] text-[#6B655E]'
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#141210]">Kitchen Food Type *</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setRegPureVeg(true)}
                      className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer ${
                        regPureVeg
                          ? 'border-[#15803D] bg-[#15803D]/10 text-[#15803D]'
                          : 'border-[#E6E2DC] bg-white text-[#6B655E]'
                      }`}
                    >
                      <VegMark isVeg={true} /> Pure Veg Restaurant
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegPureVeg(false)}
                      className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer ${
                        !regPureVeg
                          ? 'border-[#B91C1C] bg-[#B91C1C]/10 text-[#B91C1C]'
                          : 'border-[#E6E2DC] bg-white text-[#6B655E]'
                      }`}
                    >
                      <VegMark isVeg={false} /> Veg &amp; Non-Veg Kitchen
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-4 rounded-xl border border-[#E6E2DC] bg-[#F8F7F4] p-3">
                  <FoodImage src={regCover} alt="Cover" className="h-16 w-24 rounded-lg object-cover" />
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D92B3A] cursor-pointer">
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>Upload cover photo</span>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, setRegCover)} />
                  </label>
                </div>
                {regError && (
                  <div className="flex items-start gap-2 rounded-lg border border-[#D92B3A]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-semibold text-[#D92B3A]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{regError}</span>
                  </div>
                )}
                <button type="submit" className="w-full rounded-lg bg-[#D92B3A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#B91E2C] cursor-pointer">
                  Submit for Admin Approval
                </button>
              </form>
            )}

            {authMode === 'applications' && (
              <div className="mt-6 space-y-4">
                <div>
                  <h2 className="font-display text-2xl font-bold">Existing restaurant applications</h2>
                  <p className="mt-1 text-sm text-[#6B655E]">
                    Check whether your submitted restaurant is pending approval, live, or needs updates.
                  </p>
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#847D73]" />
                  <input
                    type="text"
                    value={appLookupQuery}
                    onChange={(e) => setAppLookupQuery(e.target.value)}
                    placeholder="Search by restaurant name, email, phone, or city..."
                    className="w-full rounded-lg border border-[#E6E2DC] bg-[#F8F7F4] py-2.5 pl-10 pr-4 text-sm focus:border-[#D92B3A] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="divide-y divide-[#F0ECE6] rounded-xl border border-[#E6E2DC]">
                  {matchedApplications.length === 0 ? (
                    <p className="px-4 py-8 text-center text-xs text-[#6B655E]">
                      No matching restaurant applications found.
                    </p>
                  ) : (
                    matchedApplications.map((r) => (
                      <div key={r.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <FoodImage src={r.coverImage} alt={r.name} className="h-12 w-16 shrink-0 rounded-lg object-cover" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#141210]">{r.name}</p>
                            <p className="truncate text-xs text-[#6B655E]">
                              {r.ownerName} · {r.city} · {r.ownerEmail}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={`text-xs font-semibold ${
                              r.status === 'approved'
                                ? 'text-[#15803D]'
                                : r.status === 'pending'
                                ? 'text-[#B45309]'
                                : 'text-[#D92B3A]'
                            }`}
                          >
                            {r.status === 'approved'
                              ? 'Approved & Live'
                              : r.status === 'pending'
                              ? 'Pending Review'
                              : 'Rejected'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setLoginEmail(r.ownerEmail);
                              setAuthMode('login');
                            }}
                            className="rounded-lg border border-[#E6E2DC] px-3 py-1.5 text-xs font-semibold text-[#141210] hover:bg-[#F8F7F4] whitespace-nowrap cursor-pointer"
                          >
                            Sign in
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </main>

        {/* Interactive Onboarding Guide Modal */}
        {showOnboardingGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white shadow-2xl">
              <div className="relative">
                <img
                  src={partnerOnboardingThumb}
                  alt="Partner onboarding overview"
                  className="h-44 w-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                <button
                  type="button"
                  onClick={() => setShowOnboardingGuide(false)}
                  aria-label="Close guide"
                  className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/80 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="absolute bottom-3 left-5 right-5 text-white">
                  <p className="font-display text-lg font-bold">How to onboard on {storeConfig.brandName}</p>
                  <p className="text-xs text-white/80">Everything you need to start accepting orders</p>
                </div>
              </div>
              <div className="space-y-4 p-6 text-sm">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#D92B3A]/10 font-mono text-xs font-bold text-[#D92B3A]">1</span>
                  <div>
                    <p className="font-semibold text-[#141210]">Fill shop, FSSAI &amp; bank details</p>
                    <p className="text-xs text-[#6B655E]">Keep your PAN, FSSAI license, GST (if applicable), and bank account/IFSC ready.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#D92B3A]/10 font-mono text-xs font-bold text-[#D92B3A]">2</span>
                  <div>
                    <p className="font-semibold text-[#141210]">Add categories, food photos &amp; add-ons</p>
                    <p className="text-xs text-[#6B655E]">Upload dish photos, mark Veg/Non-Veg, list included items, and add optional extras.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#D92B3A]/10 font-mono text-xs font-bold text-[#D92B3A]">3</span>
                  <div>
                    <p className="font-semibold text-[#141210]">Get approved &amp; receive loud order alerts</p>
                    <p className="text-xs text-[#6B655E]">Once approved, your restaurant appears live on the app with date-wise payouts &amp; reports.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowOnboardingGuide(false);
                    openAuthPanel('register');
                  }}
                  className="mt-2 w-full rounded-lg bg-[#D92B3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#B91E2C] cursor-pointer"
                >
                  Start registration now
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Zomato Partner-style Left Sidebar Navigation (Strictly NO Offers / Hyperpure / Ads!)
  const navItems: { id: PartnerTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'orders', label: 'Orders', icon: ClipboardList, badge: activeOrdersCount },
    { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
    { id: 'reporting', label: 'Reporting', icon: BarChart3 },
    { id: 'payouts', label: 'Sales & Payouts', icon: Wallet },
    { id: 'reviews', label: 'Reviews', icon: MessageSquare, badge: restReviews.length },
    { id: 'complaints', label: 'Complaints', icon: AlertTriangle, badge: openComplaintsCount },
    { id: 'profile', label: 'Shop Profile', icon: Store },
  ];

  return (
    <div className="flex min-h-screen bg-[#F5F4F1] text-[#141210]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-[#E6E2DC] bg-white lg:flex">
        <div className="border-b border-[#E6E2DC] px-5 py-4">
          <p className="font-display text-lg font-bold text-[#D92B3A]">{storeConfig.brandName} Partner</p>
          <p className="mt-1 truncate text-xs font-semibold text-[#141210]">{partnerRestaurant.name}</p>
          <p className="truncate text-[11px] text-[#6B655E]">{partnerRestaurant.city}</p>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map(({ id, label, icon: Icon, badge }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D92B3A]/10 text-[#D92B3A]'
                    : 'text-[#6B655E] hover:bg-[#F8F7F4] hover:text-[#141210]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </span>
                {typeof badge === 'number' && badge > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                      active ? 'bg-[#D92B3A] text-white' : 'bg-[#F0ECE6] text-[#141210]'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#E6E2DC] p-3 space-y-2">
          <button
            onClick={logout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#6B655E] hover:bg-[#F8F7F4] hover:text-[#141210] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#E6E2DC] bg-white px-6 py-3.5">
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-bold capitalize">
              {tab === 'payouts'
                ? 'Sales & Payouts'
                : tab === 'profile'
                ? 'Shop Profile & Bank Details'
                : tab === 'reporting'
                ? 'Reporting'
                : tab}
            </h1>
            <p className="truncate text-xs text-[#6B655E] lg:hidden">{partnerRestaurant.name}</p>
          </div>

          <div className="relative flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                unlockAudio();
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) {
                  playOrderChime();
                  pushToast('Order ringtone ON', 'Loud kitchen bell enabled for new orders.', 'success');
                } else {
                  pushToast('Order ringtone muted', 'Unmute anytime so you never miss an order.', 'default');
                }
              }}
              title={soundEnabled ? 'Mute order ringtone' : 'Unmute order ringtone'}
              aria-label={soundEnabled ? 'Mute order ringtone' : 'Unmute order ringtone'}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                soundEnabled
                  ? 'border-[#15803D]/40 bg-[#F0FDF4] text-[#15803D]'
                  : 'border-[#E6E2DC] bg-[#F8F7F4] text-[#6B655E]'
              }`}
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{soundEnabled ? 'Ring ON' : 'Muted'}</span>
            </button>

            {partnerRestaurant.status === 'approved' ? (
              <button
                onClick={() => toggleRestaurantOpen(partnerRestaurant.id)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  partnerRestaurant.isOpen
                    ? 'bg-[#15803D] text-white'
                    : 'border border-[#E6E2DC] bg-[#F8F7F4] text-[#6B655E]'
                }`}
              >
                {partnerRestaurant.isOpen ? 'Online' : 'Offline'}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B45309]">
                <Clock className="h-3.5 w-3.5" />
                {partnerRestaurant.status.toUpperCase()}
              </span>
            )}

            <button
              onClick={() => {
                setNotifOpen((v) => !v);
                markRoleNotificationsRead('restaurant', partnerRestaurant.id);
              }}
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E6E2DC] hover:bg-[#F8F7F4] cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#D92B3A] px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              onClick={logout}
              className="rounded-lg border border-[#E6E2DC] p-2 text-[#6B655E] lg:hidden cursor-pointer"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 z-50 w-80 rounded-xl border border-[#E6E2DC] bg-white p-3 shadow-xl">
                <div className="flex items-center justify-between border-b border-[#F0ECE6] pb-2">
                  <span className="text-xs font-semibold">Alerts</span>
                  <button onClick={() => setNotifOpen(false)} className="cursor-pointer">
                    <X className="h-3.5 w-3.5 text-[#6B655E]" />
                  </button>
                </div>
                <div className="mt-2 max-h-60 space-y-2 overflow-y-auto">
                  {restNotifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#6B655E]">No notifications yet.</p>
                  ) : (
                    restNotifications.slice(0, 8).map((n) => (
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
        </header>

        {/* Mobile Tab Strip */}
        <div className="flex gap-4 overflow-x-auto border-b border-[#E6E2DC] bg-white px-4 py-2 text-xs font-medium text-[#6B655E] lg:hidden">
          {navItems.map((n) => (
            <button
              key={n.id}
              onClick={() => setTab(n.id)}
              className={`whitespace-nowrap pb-1 cursor-pointer ${
                tab === n.id ? 'border-b-2 border-[#D92B3A] text-[#141210]' : ''
              }`}
            >
              {n.label}
            </button>
          ))}
        </div>

        <main className="mx-auto w-full max-w-6xl space-y-6 p-6">
          {partnerRestaurant.status !== 'approved' && (
            <div className="rounded-2xl border border-[#D97706]/30 bg-[#FFFBEB] p-5">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
                <div>
                  <h2 className="font-display text-base font-semibold">
                    {partnerRestaurant.status === 'pending'
                      ? 'Waiting for Admin approval'
                      : 'Account status: ' + partnerRestaurant.status}
                  </h2>
                  <p className="mt-1 text-xs text-[#6B655E]">
                    {partnerRestaurant.rejectionReason ||
                      'Your restaurant is hidden from customers until Master Admin approves your registration.'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Persistent Pulsing New Order Alert Banner (when unaccepted orders exist) */}
          {incomingPlacedOrders.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#D92B3A] bg-[#FEF2F2] px-5 py-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D92B3A] text-white animate-pulse">
                  <BellRing className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-base font-bold text-[#991B1B]">
                    {incomingPlacedOrders.length} New Incoming{' '}
                    {incomingPlacedOrders.length === 1 ? 'Order' : 'Orders'} Waiting!
                  </p>
                  <p className="text-xs text-[#7F1D1D]">
                    {soundEnabled
                      ? 'Loud alert ringtone is playing until accepted or rejected.'
                      : 'Ringtone is muted — tap Ring ON in header to hear alerts.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTab('orders');
                    setDismissedAlertIds([]);
                    if (soundEnabled) playOrderChime();
                  }}
                  className="rounded-lg bg-[#D92B3A] px-4 py-2 text-xs font-bold text-white hover:bg-[#B91E2C] cursor-pointer"
                >
                  View &amp; Accept Order
                </button>
              </div>
            </div>
          )}

          {/* ORDERS TAB */}
          {tab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[#6B655E] tabular-nums">{restOrders.length} total orders</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      unlockAudio();
                      setSoundEnabled(true);
                      playOrderChime();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E2DC] bg-white px-3 py-1.5 text-xs font-semibold text-[#141210] hover:bg-[#FAF9F7] cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-[#D92B3A]" />
                    Test loud ringtone
                  </button>
                </div>
              </div>
              {restOrders.length === 0 ? (
                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-12 text-center text-sm text-[#6B655E]">
                  No orders yet. Incoming orders will pop up with a loud ringtone and food photos.
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {restOrders.map((ord) => {
                    const nextAction = NEXT_PARTNER_ACTION[ord.status];
                    const isNew = ord.status === 'placed';
                    const isKitchenActive = ord.status === 'confirmed' || ord.status === 'preparing';
                    const prepMins = ord.prepTimeMins || calculatePrepTimeMins(ord.items, ord.subtotal);
                    const deadlineMs = ord.prepDeadlineAt ? new Date(ord.prepDeadlineAt).getTime() : null;
                    const remainingMs = deadlineMs !== null ? deadlineMs - nowMs : null;
                    const isDelayed = isKitchenActive && remainingMs !== null && remainingMs <= 0;
                    const totalPrepMs = prepMins * 60 * 1000;
                    const elapsedPct =
                      remainingMs !== null
                        ? Math.min(100, Math.max(0, ((totalPrepMs - remainingMs) / totalPrepMs) * 100))
                        : 0;
                    return (
                      <div
                        key={ord.id}
                        className={`overflow-hidden rounded-2xl border bg-white ${
                          isNew || isDelayed ? 'border-2 border-[#D92B3A] shadow-md' : 'border-[#E6E2DC]'
                        }`}
                      >
                        {isNew && (
                          <div className="flex items-center justify-between bg-[#D92B3A] px-5 py-2 text-xs font-bold text-white">
                            <span className="inline-flex items-center gap-1.5">
                              <BellRing className="h-3.5 w-3.5 animate-pulse" />
                              NEW ORDER — PREP TIME {prepMins} MIN
                            </span>
                            <span className="font-mono">{ord.orderNumber}</span>
                          </div>
                        )}

                        {isDelayed && (
                          <div className="flex items-center justify-between bg-[#B91C1C] px-5 py-2 text-xs font-bold text-white">
                            <span className="inline-flex items-center gap-1.5">
                              <AlertTriangle className="h-3.5 w-3.5 animate-pulse" />
                              DELIVERY DELAYED — MARK ORDER READY NOW
                            </span>
                            <span className="font-mono">+{formatCountdown(remainingMs || 0)}</span>
                          </div>
                        )}

                        <div className="p-5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs text-[#6B655E] tabular-nums">
                                {ord.orderNumber} · {ord.dateKey} ·{' '}
                                <span className="font-semibold text-[#141210]">{ord.paymentMethod}</span>
                              </p>
                              <h3 className="mt-0.5 font-display text-lg font-bold text-[#141210]">
                                {ord.customerName}
                              </h3>
                              <a
                                href={`tel:${ord.customerPhone.replace(/\s+/g, '')}`}
                                className="inline-flex items-center gap-1 text-xs font-mono text-[#D92B3A] hover:underline"
                              >
                                <Phone className="h-3 w-3" />
                                {ord.customerPhone}
                              </a>
                            </div>
                            <span
                              className={`text-xs font-semibold capitalize ${
                                ord.status === 'delivered' || ord.status === 'ready'
                                  ? 'text-[#15803D]'
                                  : ord.status === 'cancelled'
                                  ? 'text-[#6B655E]'
                                  : 'text-[#D92B3A]'
                              }`}
                            >
                              {ord.status === 'ready'
                                ? 'Order Ready'
                                : ord.status.replace(/_/g, ' ')}
                            </span>
                          </div>

                          {/* Live Preparation Countdown Timer */}
                          {isKitchenActive && remainingMs !== null && !isDelayed && (
                            <div className="mt-3 rounded-xl border border-[#E6E2DC] bg-[#FAF9F7] p-3">
                              <div className="flex items-center justify-between text-xs">
                                <span className="inline-flex items-center gap-1.5 font-semibold text-[#141210]">
                                  <Clock className={`h-3.5 w-3.5 ${remainingMs < 180000 ? 'text-[#D92B3A]' : 'text-[#15803D]'}`} />
                                  Preparation timer ({prepMins} min)
                                </span>
                                <span
                                  className={`font-mono text-sm font-bold tabular-nums ${
                                    remainingMs < 180000
                                      ? 'text-[#D92B3A]'
                                      : remainingMs < 300000
                                      ? 'text-[#B45309]'
                                      : 'text-[#15803D]'
                                  }`}
                                >
                                  {formatCountdown(remainingMs)} left
                                </span>
                              </div>
                              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E6E2DC]">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    remainingMs < 180000
                                      ? 'bg-[#D92B3A]'
                                      : remainingMs < 300000
                                      ? 'bg-[#F59E0B]'
                                      : 'bg-[#15803D]'
                                  }`}
                                  style={{ width: `${elapsedPct}%` }}
                                />
                              </div>
                            </div>
                          )}

                          {/* Rider Status Strip (Assigned by Master Admin / Rapido) */}
                          {ord.status !== 'cancelled' && ord.status !== 'delivered' && (
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F8F7F4] px-3 py-2 text-xs">
                              {ord.rider ? (
                                <>
                                  <span className="inline-flex items-center gap-1.5 text-[#141210]">
                                    <Bike className="h-3.5 w-3.5 text-[#15803D]" />
                                    <span>
                                      <strong>{ord.rider.name}</strong> · {ord.rider.vehicle}
                                    </span>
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
                                <span className="inline-flex items-center gap-1.5 font-semibold text-[#B45309]">
                                  <Bike className="h-3.5 w-3.5" />
                                  Assigning rider soon
                                </span>
                              )}
                            </div>
                          )}

                          <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-[#F8F7F4] px-3 py-2 text-[11px] text-[#6B655E]">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D92B3A]" />
                            <span>{ord.deliveryAddress}</span>
                          </p>

                          {/* Ordered Food Items WITH Food Images */}
                          <div className="mt-3 space-y-2.5 border-t border-[#F0ECE6] pt-3">
                            {ord.items.map((item, idx) => (
                              <div key={`${item.menuItemId}-${idx}`} className="flex items-start gap-3">
                                <FoodImage
                                  src={getOrderItemImage(item)}
                                  alt={item.name}
                                  className="h-14 w-14 shrink-0 rounded-xl border border-[#E6E2DC] object-cover"
                                />
                                <div className="min-w-0 flex-1 text-xs">
                                  <div className="flex items-start justify-between gap-2">
                                    <span className="flex items-center gap-1.5 font-semibold text-[#141210]">
                                      <VegMark isVeg={item.isVeg} />
                                      <span className="tabular-nums">{item.quantity}x</span>
                                      <span className="truncate">{item.name}</span>
                                    </span>
                                    <span className="font-mono font-bold tabular-nums shrink-0">
                                      ₹{item.price * item.quantity}
                                    </span>
                                  </div>
                                  {item.selectedAddons && item.selectedAddons.length > 0 && (
                                    <p className="mt-0.5 text-[11px] text-[#6B655E]">
                                      Add-ons: {item.selectedAddons.map((a) => `${a.name} (+₹${a.price})`).join(', ')}
                                    </p>
                                  )}
                                  {item.addonNote && (
                                    <p className="mt-0.5 text-[11px] font-medium text-[#B45309]">
                                      Note: {item.addonNote}
                                    </p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>

                          {ord.notes && (
                            <p className="mt-3 rounded-lg bg-[#FFFBEB] px-3 py-2 text-[11px] text-[#92400E]">
                              Customer instruction: <strong>{ord.notes}</strong>
                            </p>
                          )}

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0ECE6] pt-3">
                            <span className="text-xs tabular-nums">
                              Bill <strong className="font-mono">₹{ord.totalAmount}</strong> · Net{' '}
                              <strong className="font-mono text-[#15803D]">₹{ord.restaurantPayout}</strong>
                            </span>
                            <div className="flex items-center gap-2">
                              {isNew && (
                                <button
                                  type="button"
                                  onClick={() => setRejectOrderTarget(ord)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#D92B3A]/40 bg-white px-3.5 py-2 text-xs font-bold text-[#D92B3A] hover:bg-[#FEF2F2] cursor-pointer"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Reject
                                </button>
                              )}
                              {nextAction ? (
                                <button
                                  type="button"
                                  onClick={() => updateOrderStatus(ord.id, nextAction.next)}
                                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-white cursor-pointer ${
                                    isNew
                                      ? 'bg-[#15803D] hover:bg-[#166534]'
                                      : 'bg-[#15803D] hover:bg-[#166534]'
                                  }`}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  {nextAction.label}
                                </button>
                              ) : ord.status === 'ready' ? (
                                <span className="text-xs font-semibold text-[#15803D]">
                                  Ready for pickup
                                </span>
                              ) : ord.status === 'picked_up' || ord.status === 'out_for_delivery' ? (
                                <span className="text-xs font-semibold text-[#2563EB]">
                                  With rider
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* MENU TAB — Zomato-style Two-Pane Category + Item Editor */}
          {tab === 'menu' && (
            <div className="space-y-5">
              {/* Top Bar: Search + Add Category + Add Item */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6E2DC] bg-white p-4">
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B655E]" />
                  <input
                    type="text"
                    value={menuSearch}
                    onChange={(e) => setMenuSearch(e.target.value)}
                    placeholder="Search dishes or categories..."
                    className="w-full rounded-lg border border-[#E6E2DC] bg-[#F8F7F4] py-2 pl-9 pr-3 text-sm focus:border-[#D92B3A] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setShowAddCat(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E2DC] bg-white px-3.5 py-2 text-xs font-semibold text-[#141210] hover:bg-[#F8F7F4] cursor-pointer"
                  >
                    <FolderPlus className="h-4 w-4 text-[#D92B3A]" />
                    <span>+ Add Category</span>
                  </button>
                  <button
                    onClick={() => openAddDish()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D92B3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91E2C] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add New Item</span>
                  </button>
                </div>
              </div>

              {/* Dish Form Modal/Card (with clear labels above EVERY input) */}
              {showDishForm && (
                <form onSubmit={handleSaveDish} className="space-y-5 rounded-2xl border-2 border-[#D92B3A]/20 bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between border-b border-[#F0ECE6] pb-3">
                    <div>
                      <h2 className="font-display text-lg font-bold">
                        {editingDish ? 'Edit food item' : 'Add new food item'}
                      </h2>
                      <p className="text-xs text-[#6B655E]">
                        Choose a category, add photo, list what&apos;s included, and set optional add-ons.
                      </p>
                    </div>
                    <button type="button" onClick={() => setShowDishForm(false)} className="rounded-lg p-1 hover:bg-[#F8F7F4] cursor-pointer">
                      <X className="h-5 w-5 text-[#6B655E]" />
                    </button>
                  </div>

                  {/* Prominent Veg / Non-Veg Food Type Selector */}
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-[#141210]">Food Type (Veg / Non-Veg) *</label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setDishVeg(true)}
                        className={`flex items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-sm font-semibold transition-colors cursor-pointer ${
                          dishVeg
                            ? 'border-[#15803D] bg-[#F0FDF4] text-[#15803D]'
                            : 'border-[#E6E2DC] bg-white text-[#6B655E] hover:bg-[#FAF9F7]'
                        }`}
                      >
                        <VegMark isVeg={true} />
                        <span>Veg (Vegetarian)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDishVeg(false)}
                        className={`flex items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-sm font-semibold transition-colors cursor-pointer ${
                          !dishVeg
                            ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
                            : 'border-[#E6E2DC] bg-white text-[#6B655E] hover:bg-[#FAF9F7]'
                        }`}
                      >
                        <VegMark isVeg={false} />
                        <span>Non-Veg (Non-Vegetarian)</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#141210]">Dish Name *</label>
                      <input
                        type="text"
                        required
                        value={dishName}
                        onChange={(e) => setDishName(e.target.value)}
                        placeholder="e.g. Hyderabadi Dum Biryani"
                        className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#141210]">Category *</label>
                      <input
                        type="text"
                        required
                        list="partner-category-options"
                        value={dishCategory}
                        onChange={(e) => setDishCategory(e.target.value)}
                        placeholder="Select or type category"
                        className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm"
                      />
                      <datalist id="partner-category-options">
                        {menuCategories.map((c) => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#141210]">Base Price (₹) *</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={dishPrice}
                        onChange={(e) => setDishPrice(e.target.value)}
                        placeholder="e.g. 269"
                        className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#141210]">Prep Time (mins)</label>
                      <input
                        type="number"
                        min={5}
                        value={dishPrep}
                        onChange={(e) => setDishPrep(e.target.value)}
                        placeholder="e.g. 16"
                        className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2.5 text-sm font-mono tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-[#141210]">Description (shown to customers)</label>
                      <textarea
                        value={dishDesc}
                        onChange={(e) => setDishDesc(e.target.value)}
                        placeholder="Describe taste, portion size, spices..."
                        rows={2}
                        className="w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  {/* What's Included in This Meal */}
                  <div className="space-y-2 rounded-xl bg-[#F8F7F4] p-4">
                    <label className="block text-xs font-semibold text-[#141210]">
                      What&apos;s included in this food (one item per line)
                    </label>
                    <textarea
                      rows={3}
                      value={dishIncludesText}
                      onChange={(e) => setDishIncludesText(e.target.value)}
                      placeholder={'1 Handi (550g) Chicken Biryani\nBurhani Raita (100ml)\nMirchi ka Salan\nSpoon & Tissue'}
                      className="w-full rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-xs"
                    />
                  </div>

                  {/* Add-ons Builder */}
                  <div className="space-y-3 rounded-xl bg-[#F8F7F4] p-4">
                    <p className="text-xs font-semibold text-[#141210]">Add-ons (optional extras customers can select)</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={newAddonName}
                        onChange={(e) => setNewAddonName(e.target.value)}
                        placeholder="Add-on name (e.g. Extra Cheese)"
                        className="flex-1 min-w-[160px] rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        value={newAddonPrice}
                        onChange={(e) => setNewAddonPrice(e.target.value)}
                        placeholder="Price ₹"
                        className="w-24 rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-xs font-mono"
                      />
                      <div className="inline-flex overflow-hidden rounded-lg border border-[#E6E2DC] bg-white p-0.5">
                        <button
                          type="button"
                          onClick={() => setNewAddonVeg(true)}
                          className={`inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                            newAddonVeg ? 'bg-[#15803D]/15 text-[#15803D]' : 'text-[#6B655E]'
                          }`}
                        >
                          <VegMark isVeg={true} /> Veg
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewAddonVeg(false)}
                          className={`inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                            !newAddonVeg ? 'bg-[#B91C1C]/15 text-[#B91C1C]' : 'text-[#6B655E]'
                          }`}
                        >
                          <VegMark isVeg={false} /> Non-Veg
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddAddonRow}
                        className="rounded-lg bg-[#141210] px-3 py-2 text-xs font-semibold text-white cursor-pointer"
                      >
                        + Add
                      </button>
                    </div>
                    {dishAddons.length > 0 && (
                      <div className="space-y-1.5">
                        {dishAddons.map((ad) => (
                          <div key={ad.id} className="flex items-center justify-between rounded-lg border border-[#E6E2DC] bg-white px-3 py-2 text-xs">
                            <span className="flex items-center gap-2">
                              <VegMark isVeg={ad.isVeg} />
                              <span>{ad.name}</span>
                            </span>
                            <div className="flex items-center gap-3">
                              <span className="font-mono font-semibold">₹{ad.price}</span>
                              <button
                                type="button"
                                onClick={() => setDishAddons((prev) => prev.filter((x) => x.id !== ad.id))}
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

                  <div className="flex flex-wrap items-center gap-6">
                    <label className="inline-flex items-center gap-2 text-xs font-medium">
                      <input type="checkbox" checked={dishBest} onChange={(e) => setDishBest(e.target.checked)} />
                      Mark as Bestseller
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E6E2DC] bg-[#F8F7F4] p-4">
                    <FoodImage src={dishImage} alt="Preview" className="h-20 w-24 rounded-lg object-cover" />
                    <div className="flex-1 space-y-2">
                      <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#141210] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>Upload food photo</span>
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, setDishImage)} />
                      </label>
                      <input
                        type="text"
                        value={dishImage.startsWith('data:') ? '' : dishImage}
                        onChange={(e) => e.target.value && setDishImage(e.target.value)}
                        placeholder="Or paste image URL..."
                        className="block w-full rounded-lg border border-[#E6E2DC] bg-white px-3 py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setShowDishForm(false)} className="rounded-lg border border-[#E6E2DC] px-4 py-2 text-xs cursor-pointer">
                      Cancel
                    </button>
                    <button type="submit" className="rounded-lg bg-[#D92B3A] px-5 py-2 text-xs font-semibold text-white cursor-pointer">
                      {editingDish ? 'Save changes' : 'Save dish'}
                    </button>
                  </div>
                </form>
              )}

              {/* Two-Pane Zomato-Style Category Editor */}
              <div className="grid gap-5 lg:grid-cols-12">
                {/* LEFT PANE: Categories */}
                <div className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white lg:col-span-4">
                  <div className="flex items-center justify-between border-b border-[#E6E2DC] bg-[#FAF9F7] px-4 py-3">
                    <span className="font-display text-sm font-bold">
                      Categories ({menuCategories.length})
                    </span>
                    <button
                      onClick={() => setShowAddCat((v) => !v)}
                      className="text-xs font-semibold text-[#D92B3A] hover:underline cursor-pointer"
                    >
                      + Add Category
                    </button>
                  </div>

                  {showAddCat && (
                    <form onSubmit={handleCreateCategory} className="border-b border-[#E6E2DC] bg-[#FFF8F8] p-3 space-y-2">
                      <label className="block text-[11px] font-semibold text-[#141210]">New category name</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          autoFocus
                          required
                          value={newCatName}
                          onChange={(e) => setNewCatName(e.target.value)}
                          placeholder="e.g. Breakfast, Thali, Starters"
                          className="flex-1 rounded-lg border border-[#E6E2DC] bg-white px-2.5 py-1.5 text-xs"
                        />
                        <button type="submit" className="rounded-lg bg-[#D92B3A] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">
                          Add
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="divide-y divide-[#F0ECE6]">
                    <button
                      onClick={() => setSelectedCategory('ALL')}
                      className={`flex w-full items-center justify-between px-4 py-3 text-left text-xs transition-colors cursor-pointer ${
                        selectedCategory === 'ALL'
                          ? 'border-l-4 border-[#D92B3A] bg-[#D92B3A]/5 font-bold text-[#141210]'
                          : 'text-[#6B655E] hover:bg-[#FAF9F7]'
                      }`}
                    >
                      <span>All Menu Items</span>
                      <span className="font-mono tabular-nums">({restMenu.length})</span>
                    </button>

                    {menuCategories.map((cat) => {
                      const count = restMenu.filter((m) => m.category.toLowerCase() === cat.toLowerCase()).length;
                      const active = selectedCategory.toLowerCase() === cat.toLowerCase();
                      const isRenaming = renamingCat === cat;

                      return (
                        <div
                          key={cat}
                          className={`group flex items-center justify-between gap-2 px-4 py-3 text-xs transition-colors ${
                            active
                              ? 'border-l-4 border-[#D92B3A] bg-[#D92B3A]/5 font-bold text-[#141210]'
                              : 'text-[#141210] hover:bg-[#FAF9F7]'
                          }`}
                        >
                          {isRenaming ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (renameCatDraft.trim()) {
                                  renameMenuCategory(partnerRestaurant.id, cat, renameCatDraft);
                                  if (active) setSelectedCategory(renameCatDraft.trim());
                                }
                                setRenamingCat(null);
                              }}
                              className="flex flex-1 items-center gap-1.5"
                            >
                              <input
                                type="text"
                                autoFocus
                                value={renameCatDraft}
                                onChange={(e) => setRenameCatDraft(e.target.value)}
                                className="flex-1 rounded border border-[#E6E2DC] bg-white px-2 py-1 text-xs font-normal"
                              />
                              <button type="submit" className="text-[#15803D] cursor-pointer" aria-label="Save">
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button type="button" onClick={() => setRenamingCat(null)} className="text-[#6B655E] cursor-pointer" aria-label="Cancel">
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </form>
                          ) : (
                            <>
                              <button
                                onClick={() => setSelectedCategory(cat)}
                                className="min-w-0 flex-1 truncate text-left cursor-pointer"
                              >
                                {cat} <span className="font-mono font-normal text-[#6B655E]">({count})</span>
                              </button>
                              <div className="flex shrink-0 items-center gap-1.5 opacity-80 group-hover:opacity-100">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRenamingCat(cat);
                                    setRenameCatDraft(cat);
                                  }}
                                  className="rounded p-1 text-[#6B655E] hover:bg-white hover:text-[#141210] cursor-pointer"
                                  aria-label={`Rename ${cat}`}
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCat(cat)}
                                  className="rounded p-1 text-[#6B655E] hover:bg-white hover:text-[#D92B3A] cursor-pointer"
                                  aria-label={`Delete ${cat}`}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* RIGHT PANE: Items inside Selected Category */}
                <div className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white lg:col-span-8">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E2DC] bg-[#FAF9F7] px-5 py-3">
                    <div className="text-sm font-bold">
                      {selectedCategory === 'ALL' ? 'All Menu Items' : selectedCategory}{' '}
                      <span className="font-mono font-normal text-[#6B655E]">({visibleMenuItems.length})</span>
                    </div>
                    <button
                      onClick={() => openAddDish(selectedCategory === 'ALL' ? undefined : selectedCategory)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#D92B3A] hover:underline cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>
                        Add New Item {selectedCategory !== 'ALL' ? `in ${selectedCategory}` : ''}
                      </span>
                    </button>
                  </div>

                  {visibleMenuItems.length === 0 ? (
                    <div className="p-12 text-center space-y-3">
                      <p className="text-sm font-semibold text-[#141210]">
                        No items in {selectedCategory === 'ALL' ? 'your menu' : `"${selectedCategory}"`} yet
                      </p>
                      <p className="text-xs text-[#6B655E]">
                        Add your first food item with photo, ingredients, and add-ons.
                      </p>
                      <button
                        onClick={() => openAddDish(selectedCategory === 'ALL' ? undefined : selectedCategory)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#D92B3A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add New Item
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#F0ECE6]">
                      {visibleMenuItems.map((dish) => (
                        <div key={dish.id} className="flex flex-wrap items-start gap-4 p-4 hover:bg-[#FAF9F7]/60">
                          <FoodImage src={dish.imageUrl} alt={dish.name} className="h-20 w-20 shrink-0 rounded-xl object-cover" />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B655E]">
                              <VegMark isVeg={dish.isVeg} showLabel />
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-[#141210]">{dish.name}</span>
                              {dish.isBestseller && (
                                <span className="text-[11px] font-semibold text-[#D92B3A]">Bestseller</span>
                              )}
                            </div>
                            <p className="font-mono text-xs font-bold tabular-nums text-[#141210]">
                              ₹{dish.price}
                              {dish.addons?.length > 0 && (
                                <span className="ml-1 font-sans font-normal text-[#6B655E]">
                                  + | customisable ({dish.addons.length} add-ons)
                                </span>
                              )}
                            </p>
                            <p className="line-clamp-1 text-xs text-[#6B655E]">{dish.description}</p>
                            <p className="text-[11px] text-[#6B655E]">
                              Category: <strong className="text-[#141210]">{dish.category}</strong> ·{' '}
                              {dish.includes?.length || 0} included items · {dish.prepTimeMins} min prep
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <button
                              onClick={() => toggleMenuItemAvailability(dish.id)}
                              className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                                dish.isAvailable ? 'bg-[#15803D]/10 text-[#15803D]' : 'bg-[#F4F1EC] text-[#6B655E]'
                              }`}
                            >
                              {dish.isAvailable ? 'In stock' : 'Sold out'}
                            </button>
                            <button
                              onClick={() => openEditDish(dish)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#E6E2DC] bg-white px-2.5 py-1.5 text-[11px] font-medium cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" /> Edit
                            </button>
                            <button
                              onClick={() => deleteMenuItem(dish.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#E6E2DC] bg-white px-2.5 py-1.5 text-[11px] text-[#D92B3A] cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" /> Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* REPORTING TAB — Daily Sales Tracking & Business Reports */}
          {tab === 'reporting' && (
            <div className="space-y-6">
              {/* Sub-Tabs & Date Controls */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E2DC] pb-3">
                <div className="flex items-center gap-5">
                  <button
                    onClick={() => setReportSubTab('daily')}
                    className={`pb-2 text-sm font-semibold transition-colors cursor-pointer ${
                      reportSubTab === 'daily'
                        ? 'border-b-2 border-[#D92B3A] text-[#141210]'
                        : 'text-[#6B655E] hover:text-[#141210]'
                    }`}
                  >
                    Live tracking (Daily sales)
                  </button>
                  <button
                    onClick={() => setReportSubTab('business')}
                    className={`pb-2 text-sm font-semibold transition-colors cursor-pointer ${
                      reportSubTab === 'business'
                        ? 'border-b-2 border-[#D92B3A] text-[#141210]'
                        : 'text-[#6B655E] hover:text-[#141210]'
                    }`}
                  >
                    Business reports
                  </button>
                </div>

                {reportSubTab === 'daily' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => setReportDate(formatDateKey(0))}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        reportDate === formatDateKey(0)
                          ? 'bg-[#141210] text-white'
                          : 'border border-[#E6E2DC] bg-white text-[#6B655E]'
                      }`}
                    >
                      Today
                    </button>
                    <button
                      onClick={() => setReportDate(formatDateKey(1))}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        reportDate === formatDateKey(1)
                          ? 'bg-[#141210] text-white'
                          : 'border border-[#E6E2DC] bg-white text-[#6B655E]'
                      }`}
                    >
                      Yesterday
                    </button>
                    <div className="flex items-center gap-1.5 rounded-lg border border-[#E6E2DC] bg-white px-2.5 py-1">
                      <Calendar className="h-3.5 w-3.5 text-[#6B655E]" />
                      <input
                        type="date"
                        value={reportDate}
                        onChange={(e) => setReportDate(e.target.value)}
                        className="text-xs font-mono focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      value={reportFromDate}
                      onChange={(e) => setReportFromDate(e.target.value)}
                      className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-1.5 text-xs font-mono"
                    />
                    <span className="text-xs text-[#6B655E]">to</span>
                    <input
                      type="date"
                      value={reportToDate}
                      onChange={(e) => setReportToDate(e.target.value)}
                      className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-1.5 text-xs font-mono"
                    />
                    <button
                      onClick={handleExportReportCsv}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#141210] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" /> Export CSV
                    </button>
                  </div>
                )}
              </div>

              {reportSubTab === 'daily' ? (
                <div className="space-y-6">
                  <p className="text-xs text-[#6B655E]">
                    Showing daily report for <strong className="font-mono text-[#141210]">{reportDate}</strong> alongside your 7-day trendline.
                  </p>

                  {/* Sales Overview Card (Zomato-inspired rows with sparklines) */}
                  <div className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
                    <div className="flex items-center justify-between border-b border-[#E6E2DC] px-6 py-4">
                      <h2 className="font-display text-base font-bold">Sales overview</h2>
                      <button
                        onClick={() => setReportSubTab('business')}
                        className="text-xs font-semibold text-[#D92B3A] hover:underline cursor-pointer"
                      >
                        See full breakdown →
                      </button>
                    </div>
                    <div className="divide-y divide-[#F0ECE6]">
                      {[
                        {
                          label: 'Sales',
                          value: `₹${reportDayStats.sales.toLocaleString('en-IN')}`,
                          key: 'sales' as const,
                          stroke: '#141210',
                          sub: `Net payout ₹${reportDayStats.netPayout.toLocaleString('en-IN')}`,
                        },
                        {
                          label: 'Delivered orders',
                          value: String(reportDayStats.deliveredCount),
                          key: 'orders' as const,
                          stroke: '#D92B3A',
                          sub: `${reportDayStats.totalOrders} total on ${reportDate}`,
                        },
                        {
                          label: 'AOV (Avg Order Value)',
                          value: `₹${reportDayStats.aov.toLocaleString('en-IN')}`,
                          key: 'aov' as const,
                          stroke: '#15803D',
                          sub: 'Average per valid order',
                        },
                      ].map((metric) => (
                        <div key={metric.label} className="grid grid-cols-12 items-center gap-4 px-6 py-4">
                          <div className="col-span-5 sm:col-span-4">
                            <p className="text-sm font-medium text-[#141210]">{metric.label}</p>
                            <p className="text-[11px] text-[#6B655E]">{metric.sub}</p>
                          </div>
                          <div className="hidden h-10 sm:col-span-5 sm:block">
                            <ResponsiveContainer width="100%" height="100%">
                              <LineChart data={reportingTrend}>
                                <Line
                                  type="monotone"
                                  dataKey={metric.key}
                                  stroke={metric.stroke}
                                  strokeWidth={2}
                                  dot={{ r: 2 }}
                                />
                              </LineChart>
                            </ResponsiveContainer>
                          </div>
                          <div className="col-span-7 text-right sm:col-span-3">
                            <p className="font-mono text-xl font-bold tabular-nums text-[#141210]">{metric.value}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Customer Experience Card */}
                  <div className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
                    <div className="border-b border-[#E6E2DC] px-6 py-4">
                      <h2 className="font-display text-base font-bold">Customer Experience</h2>
                    </div>
                    <div className="divide-y divide-[#F0ECE6] text-sm">
                      <div className="flex items-center justify-between px-6 py-4">
                        <span className="font-medium">Ratings</span>
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-[#15803D] tabular-nums">
                          <Star className="h-4 w-4 fill-[#15803D]" /> {reportDayStats.avgRating} / 5.0
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-6 py-3.5 pl-10 text-xs">
                        <span className="text-[#6B655E]">Rejected / cancelled orders</span>
                        <span className="font-mono font-semibold tabular-nums">
                          {reportDayStats.rejectedPct}% ({reportDayStats.cancelledCount})
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-6 py-3.5 pl-10 text-xs">
                        <span className="text-[#6B655E]">Complaints on {reportDate}</span>
                        <span className={`font-mono font-semibold tabular-nums ${reportDayStats.complaintsCount > 0 ? 'text-[#D92B3A]' : 'text-[#15803D]'}`}>
                          {reportDayStats.complaintsCount}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-6 py-3.5 pl-10 text-xs">
                        <span className="text-[#6B655E]">Poor rated orders (≤ 3 stars)</span>
                        <span className="font-mono font-semibold tabular-nums">
                          {reportDayStats.poorReviewsCount}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Exact Orders List for Selected Date */}
                  <div className="overflow-hidden rounded-2xl border border-[#E6E2DC] bg-white">
                    <div className="border-b border-[#E6E2DC] bg-[#FAF9F7] px-6 py-3">
                      <h3 className="font-display text-sm font-bold">
                        Orders on {reportDate} ({reportDayOrders.length})
                      </h3>
                    </div>
                    {reportDayOrders.length === 0 ? (
                      <div className="p-10 text-center text-xs text-[#6B655E]">
                        No orders recorded on {reportDate}. Pick another date or click Yesterday to inspect previous sales.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[660px] text-left text-xs tabular-nums">
                          <thead className="border-b border-[#E6E2DC] text-[#6B655E]">
                            <tr>
                              <th className="px-5 py-3">Order</th>
                              <th className="px-5 py-3">Customer</th>
                              <th className="px-5 py-3">Items</th>
                              <th className="px-5 py-3 text-right">Subtotal</th>
                              <th className="px-5 py-3 text-right">Net Payout</th>
                              <th className="px-5 py-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F0ECE6]">
                            {reportDayOrders.map((o) => (
                              <tr key={o.id}>
                                <td className="px-5 py-3 font-mono font-semibold">{o.orderNumber}</td>
                                <td className="px-5 py-3">{o.customerName}</td>
                                <td className="px-5 py-3 text-[#6B655E]">
                                  {o.items.map((it) => `${it.quantity}x ${it.name}`).join(', ')}
                                </td>
                                <td className="px-5 py-3 text-right font-mono">₹{o.subtotal}</td>
                                <td className="px-5 py-3 text-right font-mono font-semibold text-[#15803D]">₹{o.restaurantPayout}</td>
                                <td className="px-5 py-3 capitalize font-semibold">{o.status.replace(/_/g, ' ')}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-[#E6E2DC] bg-white p-6">
                    <h3 className="font-display text-base font-semibold">Date-wise sales trend</h3>
                    <div className="mt-4 h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={[...businessReportRows].reverse()}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#EDE9E2" />
                          <XAxis dataKey="dateKey" tick={{ fontSize: 11, fill: '#6B655E' }} />
                          <YAxis tick={{ fontSize: 11, fill: '#6B655E' }} />
                          <Tooltip />
                          <Bar dataKey="gross" name="Gross Sales (₹)" fill="#141210" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="net" name="Net Payout (₹)" fill="#D92B3A" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-[#E6E2DC] bg-white">
                    <table className="w-full min-w-[700px] text-left text-xs tabular-nums">
                      <thead className="border-b border-[#E6E2DC] bg-[#FAF9F7] text-[#6B655E]">
                        <tr>
                          <th className="px-5 py-3">Date</th>
                          <th className="px-5 py-3 text-right">Orders</th>
                          <th className="px-5 py-3 text-right">Delivered</th>
                          <th className="px-5 py-3 text-right">Cancelled</th>
                          <th className="px-5 py-3 text-right">Gross Sales</th>
                          <th className="px-5 py-3 text-right">Commission</th>
                          <th className="px-5 py-3 text-right">Net Payout</th>
                          <th className="px-5 py-3 text-right">AOV</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0ECE6]">
                        {businessReportRows.map((row) => (
                          <tr key={row.dateKey} className="hover:bg-[#FAF9F7]">
                            <td className="px-5 py-3 font-mono font-semibold">{row.dateKey}</td>
                            <td className="px-5 py-3 text-right font-mono">{row.ordersCount}</td>
                            <td className="px-5 py-3 text-right font-mono text-[#15803D]">{row.delivered}</td>
                            <td className="px-5 py-3 text-right font-mono text-[#D92B3A]">{row.cancelled}</td>
                            <td className="px-5 py-3 text-right font-mono">₹{row.gross.toLocaleString('en-IN')}</td>
                            <td className="px-5 py-3 text-right font-mono text-[#6B655E]">₹{row.commission.toLocaleString('en-IN')}</td>
                            <td className="px-5 py-3 text-right font-mono font-semibold text-[#15803D]">₹{row.net.toLocaleString('en-IN')}</td>
                            <td className="px-5 py-3 text-right font-mono">₹{row.aov.toLocaleString('en-IN')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PAYOUTS TAB */}
          {tab === 'payouts' && (
            <div className="space-y-6">
              {/* Linked Bank Account Banner */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6E2DC] bg-white p-5">
                <div className="flex items-start gap-3">
                  <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-[#D92B3A]" />
                  <div className="text-xs space-y-0.5">
                    <p className="font-display text-sm font-bold text-[#141210]">
                      Payout Bank Account: {partnerRestaurant.bankName || 'Not added yet'}
                    </p>
                    <p className="font-mono text-[#6B655E]">
                      A/C: {partnerRestaurant.bankAccountNumber || '—'} · IFSC: {partnerRestaurant.bankIfsc || '—'}
                      {partnerRestaurant.upiId ? ` · UPI: ${partnerRestaurant.upiId}` : ''}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setTab('profile')}
                  className="rounded-lg border border-[#E6E2DC] px-3 py-1.5 text-xs font-semibold hover:bg-[#F8F7F4] cursor-pointer"
                >
                  Edit bank details
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#6B655E]">Platform commission: {partnerRestaurant.commissionRate}%</p>
                <div className="flex flex-wrap items-center gap-2">
                  <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-1.5 text-xs" />
                  <span className="text-xs text-[#6B655E]">to</span>
                  <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-lg border border-[#E6E2DC] bg-white px-3 py-1.5 text-xs" />
                  <button onClick={handleExportCsv} className="inline-flex items-center gap-1.5 rounded-lg bg-[#141210] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer">
                    <Download className="h-3.5 w-3.5" /> CSV
                  </button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-5">
                  <p className="text-xs text-[#6B655E]">Orders</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums">{payoutTotals.orders}</p>
                </div>
                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-5">
                  <p className="text-xs text-[#6B655E]">Gross Sales</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums">₹{payoutTotals.gross.toLocaleString('en-IN')}</p>
                </div>
                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-5">
                  <p className="text-xs text-[#6B655E]">Commission</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-[#6B655E] tabular-nums">₹{payoutTotals.commission.toLocaleString('en-IN')}</p>
                </div>
                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-5">
                  <p className="text-xs text-[#6B655E]">Adjustments / Refunds</p>
                  <p
                    className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                      payoutTotals.adjustments < 0
                        ? 'text-[#D92B3A]'
                        : payoutTotals.adjustments > 0
                        ? 'text-[#15803D]'
                        : 'text-[#6B655E]'
                    }`}
                  >
                    {payoutTotals.adjustments < 0
                      ? `−₹${Math.abs(payoutTotals.adjustments).toLocaleString('en-IN')}`
                      : payoutTotals.adjustments > 0
                      ? `+₹${payoutTotals.adjustments.toLocaleString('en-IN')}`
                      : '₹0'}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-5">
                  <p className="text-xs text-[#6B655E]">Net Payout</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-[#15803D] tabular-nums">₹{payoutTotals.net.toLocaleString('en-IN')}</p>
                </div>
              </div>

              {chartData.length > 0 && (
                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-6">
                  <h3 className="font-display text-base font-semibold">Date-wise sales vs payout</h3>
                  <div className="mt-4 h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EDE9E2" />
                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6B655E' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#6B655E' }} />
                        <Tooltip />
                        <Bar dataKey="Gross" fill="#141210" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Payout" fill="#D92B3A" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto rounded-2xl border border-[#E6E2DC] bg-white">
                <table className="w-full min-w-[820px] text-left text-xs tabular-nums">
                  <thead className="border-b border-[#E6E2DC] bg-[#FAF9F7] text-[#6B655E]">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3 text-right">Orders</th>
                      <th className="px-4 py-3 text-right">Gross</th>
                      <th className="px-4 py-3 text-right">Commission</th>
                      <th className="px-4 py-3 text-right">Adjustment</th>
                      <th className="px-4 py-3">Remark</th>
                      <th className="px-4 py-3 text-right">Net Payout</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">UTR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0ECE6]">
                    {filteredPayouts.map((p) => {
                      const adj = p.adjustmentAmount || 0;
                      return (
                        <tr key={p.id}>
                          <td className="px-4 py-3 font-mono">{p.dateKey}</td>
                          <td className="px-4 py-3 text-right font-mono">{p.orderCount}</td>
                          <td className="px-4 py-3 text-right font-mono">₹{p.grossSales.toLocaleString('en-IN')}</td>
                          <td className="px-4 py-3 text-right font-mono text-[#6B655E]">₹{p.commissionDeducted.toLocaleString('en-IN')}</td>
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
                          <td className="px-4 py-3 max-w-[200px] text-[11px] text-[#6B655E]">
                            {p.adjustmentRemark || '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-[#15803D]">₹{p.netPayout.toLocaleString('en-IN')}</td>
                          <td className="px-4 py-3 capitalize font-semibold">{p.status}</td>
                          <td className="px-4 py-3 font-mono text-[#6B655E]">{p.utrReference || '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* REVIEWS TAB */}
          {tab === 'reviews' && (
            <div className="space-y-4">
              {restReviews.length === 0 ? (
                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-12 text-center text-sm text-[#6B655E]">
                  No customer reviews yet.
                </div>
              ) : (
                restReviews.map((rev) => (
                  <div key={rev.id} className="rounded-2xl border border-[#E6E2DC] bg-white p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold">{rev.customerName}</p>
                        <p className="text-xs text-[#6B655E]">Order {rev.orderNumber}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#15803D]">
                        <Star className="h-3.5 w-3.5 fill-[#15803D]" /> {rev.rating}.0
                      </span>
                    </div>
                    <p className="text-sm text-[#141210]">{rev.comment}</p>
                    {rev.restaurantReply ? (
                      <div className="rounded-lg bg-[#F8F7F4] p-3 text-xs">
                        <strong>Your reply:</strong> {rev.restaurantReply}
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={replyDrafts[rev.id] || ''}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                          placeholder="Write a polite reply..."
                          className="flex-1 rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs"
                        />
                        <button
                          onClick={() => {
                            if (!replyDrafts[rev.id]?.trim()) return;
                            replyToReview(rev.id, replyDrafts[rev.id]);
                            setReplyDrafts((prev) => ({ ...prev, [rev.id]: '' }));
                          }}
                          className="rounded-lg bg-[#141210] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                        >
                          Reply
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* COMPLAINTS TAB */}
          {tab === 'complaints' && (
            <div className="space-y-4">
              {restComplaints.length === 0 ? (
                <div className="rounded-2xl border border-[#E6E2DC] bg-white p-12 text-center text-sm text-[#6B655E]">
                  Zero complaints against your restaurant.
                </div>
              ) : (
                restComplaints.map((c) => (
                  <div key={c.id} className="rounded-2xl border border-[#E6E2DC] bg-white p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#D92B3A]">{c.category}</p>
                        <h3 className="font-display text-base font-semibold">
                          {c.customerName} {c.orderNumber ? `· ${c.orderNumber}` : ''}
                        </h3>
                        <p className="text-xs text-[#6B655E]">{c.customerPhone}</p>
                      </div>
                      <span className={`text-xs font-semibold capitalize ${c.status === 'resolved' ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                        {c.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-sm text-[#141210]">{c.description}</p>
                    {c.evidenceImage && (
                      <FoodImage src={c.evidenceImage} alt="Customer complaint proof" className="h-28 w-40 rounded-lg object-cover border border-[#E6E2DC]" />
                    )}
                    {c.refundDeducted && (
                      <div className="rounded-xl border border-[#D92B3A]/25 bg-[#FEF2F2] px-4 py-2.5 text-xs space-y-0.5">
                        <p className="font-bold text-[#D92B3A]">
                          Auto-deducted from payout: −₹{(c.refundAmount || 0).toLocaleString('en-IN')}
                        </p>
                        <p className="text-[#6B655E]">
                          Refunded to <strong className="text-[#141210]">{c.customerName}</strong>
                          {c.orderNumber ? ` (${c.orderNumber})` : ''} — Reason:{' '}
                          <strong className="text-[#141210]">{c.refundReason || c.category}</strong>
                        </p>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={cmpNoteDrafts[c.id] ?? c.resolutionNote ?? ''}
                        onChange={(e) => setCmpNoteDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                        placeholder="Add resolution note..."
                        className="flex-1 min-w-[200px] rounded-lg border border-[#E6E2DC] px-3 py-2 text-xs"
                      />
                      <button
                        onClick={() => updateComplaintStatus(c.id, 'resolved', cmpNoteDrafts[c.id] || 'Resolved by restaurant')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#15803D] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark Resolved
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* SHOP PROFILE & BANK DETAILS TAB */}
          {tab === 'profile' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateRestaurantProfile(partnerRestaurant.id, {
                  name: profileName,
                  ownerPhone: profilePhone,
                  address: profileAddr,
                  openingHours: profileHours,
                  deliveryTimeMins: Number(profileTime) || partnerRestaurant.deliveryTimeMins,
                  costForTwo: Number(profileCost) || partnerRestaurant.costForTwo,
                  coverImage: profileCover,
                  fssaiLicense: profileFssai,
                  gstNumber: profileGst,
                  panNumber: profilePan.toUpperCase(),
                  bankAccountHolder: profileBankHolder,
                  bankName: profileBankName,
                  bankAccountNumber: profileBankAcc,
                  bankIfsc: profileBankIfsc.toUpperCase(),
                  bankBranch: profileBankBranch,
                  upiId: profileUpi,
                  isPureVeg: profilePureVeg,
                });
              }}
              className="max-w-3xl space-y-6 rounded-2xl border border-[#E6E2DC] bg-white p-6"
            >
              <div>
                <h2 className="font-display text-lg font-bold">Public shop details (visible to customers)</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="text-xs font-medium text-[#6B655E]">Restaurant Name</label>
                    <input type="text" value={profileName} onChange={(e) => setProfileName(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#6B655E]">Contact Phone (customers can call)</label>
                    <input type="tel" value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#6B655E]">Opening Hours</label>
                    <input type="text" value={profileHours} onChange={(e) => setProfileHours(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-medium text-[#6B655E]">Address</label>
                    <input type="text" value={profileAddr} onChange={(e) => setProfileAddr(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#6B655E]">Delivery Time (mins)</label>
                    <input type="number" value={profileTime} onChange={(e) => setProfileTime(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#6B655E]">Cost for two (₹)</label>
                    <input type="number" value={profileCost} onChange={(e) => setProfileCost(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono" />
                  </div>
                  <div className="sm:col-span-2 space-y-1.5 pt-1">
                    <label className="block text-xs font-medium text-[#6B655E]">Restaurant Food Type (shown on customer app)</label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setProfilePureVeg(true)}
                        className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer ${
                          profilePureVeg
                            ? 'border-[#15803D] bg-[#F0FDF4] text-[#15803D]'
                            : 'border-[#E6E2DC] bg-white text-[#6B655E]'
                        }`}
                      >
                        <VegMark isVeg={true} /> Pure Veg Restaurant
                      </button>
                      <button
                        type="button"
                        onClick={() => setProfilePureVeg(false)}
                        className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer ${
                          !profilePureVeg
                            ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
                            : 'border-[#E6E2DC] bg-white text-[#6B655E]'
                        }`}
                      >
                        <VegMark isVeg={false} /> Veg &amp; Non-Veg Kitchen
                      </button>
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-4 rounded-xl border border-[#E6E2DC] bg-[#F8F7F4] p-3">
                  <FoodImage src={profileCover} alt="Cover" className="h-16 w-24 rounded-lg object-cover" />
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D92B3A] cursor-pointer">
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>Change cover photo</span>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, setProfileCover)} />
                  </label>
                </div>
              </div>

              {/* Bank & Legal Details for Payout Settlement */}
              <div className="border-t border-[#F0ECE6] pt-5 space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">Bank, KYC &amp; Payout Details</h2>
                  <p className="text-xs text-[#6B655E]">
                    Shared securely with Master Admin to settle your payouts. Not visible to customers.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-medium text-[#6B655E]">Account Holder Name</label>
                    <input type="text" value={profileBankHolder} onChange={(e) => setProfileBankHolder(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#6B655E]">Bank Name</label>
                    <input type="text" value={profileBankName} onChange={(e) => setProfileBankName(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#6B655E]">Account Number</label>
                    <input type="text" value={profileBankAcc} onChange={(e) => setProfileBankAcc(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#6B655E]">IFSC Code</label>
                    <input type="text" value={profileBankIfsc} onChange={(e) => setProfileBankIfsc(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono uppercase" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#6B655E]">Branch Name</label>
                    <input type="text" value={profileBankBranch} onChange={(e) => setProfileBankBranch(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#6B655E]">UPI ID (optional)</label>
                    <input type="text" value={profileUpi} onChange={(e) => setProfileUpi(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#6B655E]">FSSAI License No.</label>
                    <input type="text" value={profileFssai} onChange={(e) => setProfileFssai(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#6B655E]">GSTIN</label>
                    <input type="text" value={profileGst} onChange={(e) => setProfileGst(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono uppercase" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#6B655E]">PAN Number</label>
                    <input type="text" value={profilePan} onChange={(e) => setProfilePan(e.target.value)} className="mt-1 w-full rounded-lg border border-[#E6E2DC] px-3 py-2 text-sm font-mono uppercase" />
                  </div>
                </div>
              </div>

              <button type="submit" className="rounded-lg bg-[#D92B3A] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer">
                Save shop &amp; bank details
              </button>
            </form>
          )}
        </main>
      </div>

      {/* LOUD INCOMING ORDER POPUP ALERT MODAL (with Full Food Images + Accept/Reject) */}
      {activeAlertOrder && !rejectOrderTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border-2 border-[#D92B3A] bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#D92B3A] px-5 py-4 text-white">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 animate-pulse">
                  <BellRing className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-lg font-bold leading-tight">New Order Received!</p>
                  <p className="font-mono text-xs text-white/90">
                    {activeAlertOrder.orderNumber} · {activeAlertOrder.paymentMethod}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDismissedAlertIds((prev) => [...prev, activeAlertOrder.id])}
                title="Minimize alert"
                aria-label="Minimize alert"
                className="rounded-lg bg-white/15 p-1.5 hover:bg-white/25 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* Customer Info */}
              <div className="rounded-xl bg-[#F8F7F4] p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-base font-bold text-[#141210]">
                    {activeAlertOrder.customerName}
                  </p>
                  <a
                    href={`tel:${activeAlertOrder.customerPhone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-mono font-semibold text-[#D92B3A] border border-[#E6E2DC]"
                  >
                    <Phone className="h-3 w-3" /> {activeAlertOrder.customerPhone}
                  </a>
                </div>
                <p className="flex items-start gap-1.5 text-[#6B655E]">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D92B3A]" />
                  <span>{activeAlertOrder.deliveryAddress}</span>
                </p>
              </div>

              {/* Ordered Items with Crisp Large Photos */}
              <div className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-wide text-[#6B655E]">
                  Order Items ({activeAlertOrder.items.length})
                </p>
                {activeAlertOrder.items.map((item, idx) => (
                  <div
                    key={`${item.menuItemId}-${idx}`}
                    className="flex gap-3 rounded-xl border border-[#E6E2DC] bg-white p-3"
                  >
                    <FoodImage
                      src={getOrderItemImage(item)}
                      alt={item.name}
                      className="h-20 w-20 shrink-0 rounded-xl object-cover border border-[#E6E2DC]"
                    />
                    <div className="min-w-0 flex-1 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-bold text-sm text-[#141210]">
                          <VegMark isVeg={item.isVeg} />
                          <span>
                            {item.quantity}x {item.name}
                          </span>
                        </span>
                        <span className="font-mono text-sm font-bold shrink-0">
                          ₹{item.price * item.quantity}
                        </span>
                      </div>
                      {item.selectedAddons && item.selectedAddons.length > 0 && (
                        <p className="mt-1 text-[11px] text-[#6B655E]">
                          <strong>Add-ons:</strong>{' '}
                          {item.selectedAddons.map((a) => `${a.name} (+₹${a.price})`).join(', ')}
                        </p>
                      )}
                      {item.addonNote && (
                        <p className="mt-1 rounded bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-medium text-[#92400E]">
                          Note: {item.addonNote}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {activeAlertOrder.notes && (
                <div className="rounded-xl bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E]">
                  <strong>Customer note:</strong> {activeAlertOrder.notes}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F0FDF4] px-4 py-3 text-sm tabular-nums">
                <span className="text-[#166534]">
                  Total Bill: <strong className="font-mono">₹{activeAlertOrder.totalAmount}</strong>
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B45309]">
                  <Clock className="h-3.5 w-3.5" />
                  Prep Time: {activeAlertOrder.prepTimeMins || calculatePrepTimeMins(activeAlertOrder.items, activeAlertOrder.subtotal)} min
                </span>
                <span className="font-bold text-[#15803D]">
                  Your Payout: <span className="font-mono">₹{activeAlertOrder.restaurantPayout}</span>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-[#F0ECE6] bg-[#FAF9F7] p-4">
              <button
                type="button"
                onClick={() => setRejectOrderTarget(activeAlertOrder)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#D92B3A] bg-white px-4 py-3 text-sm font-bold text-[#D92B3A] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <XCircle className="h-4 w-4" />
                Reject Order
              </button>
              <button
                type="button"
                onClick={() => {
                  updateOrderStatus(activeAlertOrder.id, 'confirmed');
                  setTab('orders');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-3 text-sm font-bold text-white hover:bg-[#166534] cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                Accept Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Order Confirmation Modal (no window.confirm) */}
      {rejectOrderTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-[#141210]">
              Reject order {rejectOrderTarget.orderNumber}?
            </h3>
            <p className="text-xs leading-relaxed text-[#6B655E]">
              This will cancel {rejectOrderTarget.customerName}&apos;s order (₹{rejectOrderTarget.totalAmount}) and stop the alert ringtone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectOrderTarget(null)}
                className="rounded-lg border border-[#E6E2DC] px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Keep Order
              </button>
              <button
                type="button"
                onClick={() => {
                  updateOrderStatus(rejectOrderTarget.id, 'cancelled');
                  setRejectOrderTarget(null);
                }}
                className="rounded-lg bg-[#D92B3A] px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Yes, Reject Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Category Modal (no window.confirm) */}
      {confirmDeleteCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="font-display text-lg font-bold">Delete &quot;{confirmDeleteCat}&quot;?</h3>
            <p className="text-xs leading-relaxed text-[#6B655E]">
              This will delete the category and all items inside it permanently.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmDeleteCat(null)}
                className="rounded-lg border border-[#E6E2DC] px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  deleteMenuCategory(partnerRestaurant.id, confirmDeleteCat);
                  if (selectedCategory === confirmDeleteCat) setSelectedCategory('ALL');
                  setConfirmDeleteCat(null);
                }}
                className="rounded-lg bg-[#D92B3A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Delete category
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
