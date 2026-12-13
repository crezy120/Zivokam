export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Return Requested'
  | 'Return Approved';

export type CancelCutoffStage = 'None' | 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered';

export interface Category {
  id: string;
  name: string;
  emoji: string;
  subcategories: string[];
}

export interface ProductReview {
  id?: string;
  user: string;
  rating: number;
  comment: string;
  photos?: string[];
  verifiedPurchase?: boolean;
  orderId?: string;
  createdAt?: string;
}

export interface ProductColorVariant {
  id: string;
  name: string;
  hex: string;
  images: string[];
}

export type ProductVariantsMap = Record<string, ProductColorVariant[]>;

export interface Product {
  id: string;
  title: string;
  main_category: string;
  sub_category: string;
  mrp: number;
  price: number;
  stock: number;
  sizes: string[];
  images: string[];
  color_variants?: ProductColorVariant[];
  material: string;
  dimensions: string;
  care: string;
  description: string;
  return_policy: string;
  reviews: ProductReview[];
  created_at?: string;
}

export interface CartItem {
  id: string;
  title: string;
  price: number;
  image: string;
  qty: number;
  selectedSize?: string;
  selectedColor?: string;
  selectedColorHex?: string;
}

export interface CustomerUser {
  name: string;
  phone: string;
}

export interface StructuredAddress {
  contactName: string;
  contactPhone: string;
  house: string;
  street: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
}

export interface SavedCustomerAddress extends StructuredAddress {
  id: string;
  label?: string;
  isDefault?: boolean;
  updatedAt: string;
}

export type CustomerAddressBook = Record<string, SavedCustomerAddress[]>;

export interface ReturnPhotoPreview {
  label: string;
  name: string;
  sizeKB: number;
  dataUrl: string;
}

export interface ReturnRequest {
  id: string;
  orderId: string;
  customerName: string;
  customerPhone: string;
  reason: string;
  note: string;
  photosCount: number;
  photoPreviews: ReturnPhotoPreview[];
  videoName: string;
  videoSizeMB: string;
  videoDataUrl: string;
  status: 'Return Requested' | 'Return Approved' | 'Return Rejected';
  rejectReason: string;
  approveNote?: string;
  approveCompany?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface OrderRecord {
  id: string;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  items: CartItem[];
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  payment_mode: 'RAZORPAY' | 'UPI' | 'COD';
  utr_ref: string;
  status: OrderStatus;
  cancelled_by?: 'Customer' | 'Admin' | '';
  cancel_reason: string;
  cancelled_at?: string;
  return_reason: string;
  return_status?: string;
  return_reject_reason?: string;
  return_approve_note?: string;
  return_approve_company?: string;
  return_requested_at?: string;
  returned_at?: string;
  return_request?: ReturnRequest;
  delivered_at?: string;
  shipped_at?: string;
  courier_name?: string;
  tracking_id?: string;
  tracking_url?: string;
  created_at: string;
  updated_at?: string;
}

export interface OrderTrackingInfo {
  courier_name?: string;
  tracking_id?: string;
  tracking_url?: string;
  shipped_at?: string;
}

export type OrderTrackingMap = Record<string, OrderTrackingInfo>;

export interface SupportTicket {
  id: string;
  orderId: string;
  customerName: string;
  customerPhone: string;
  topic: string;
  message: string;
  status: 'Open' | 'Replied';
  adminReply?: string;
  repliedAt?: string;
  createdAt: string;
}

export interface CouponCode {
  code: string;
  discount: number;
  minOrder: number;
  active: boolean;
  paymentScope?: 'ALL' | 'UPI';
}

export interface StoreSettings {
  storeName: string;
  storeTagline: string;
  logoUrl: string;
  brandColor: string;
  announcement: string;
  announcementBgColor?: string;
  announcementTextColor?: string;
  promoBannerText?: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCta: string;
  heroImg: string;
  heroBgImg?: string;
  heroBgColor?: string;
  catalogHeading?: string;
  trust1: string;
  trust2: string;
  trust3: string;
  trust4?: string;
  trust5?: string;
  upiId: string;
  upiName: string;
  codMinAmount: number;
  shippingCharge: number;
  freeDeliveryAbove: number;
  priceZoneUnder1: number;
  priceZoneUnder2: number;
  priceZoneUnder3: number;
  priceZoneUnder4: number;
  priceZoneWholesaleMin: number;
  adminPassword: string;
  returnPolicy: string;
  shippingPolicy: string;
  privacyPolicy?: string;
  termsPolicy?: string;
  phone: string;
  whatsappNumber?: string;
  email: string;
  address: string;
  copyright: string;
  footerAbout: string;
  footerCategories: string;
  metaPixelId?: string;
}

export interface LifecycleConfig {
  allowCancelUpToStage: CancelCutoffStage;
  returnWindowDays: number;
  returnPolicyText: string;
}

export interface VisitedCustomer {
  visitorId: string;
  name: string;
  phone: string;
  visitCount: number;
  firstVisitAt: string;
  visitedAt: string;
  device: string;
}

export interface StockNotifyEntry {
  id: string;
  productId: string;
  customerName: string;
  customerPhone: string;
  createdAt: string;
}

export type StockNotifyMap = Record<string, StockNotifyEntry[]>;

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}
