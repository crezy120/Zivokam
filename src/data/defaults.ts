import {
  Category,
  CouponCode,
  LifecycleConfig,
  MarketplaceConfig,
  Product,
  StoreSettings,
  StructuredAddress,
} from '../types/store';

export const INITIAL_CATEGORIES: Category[] = [
  { id: 'mc-1', name: "Men's Fashion", emoji: '👔', subcategories: ['T-Shirt', 'Shirt', 'Jeans', 'Trouser'] },
  { id: 'mc-2', name: "Women's Fashion", emoji: '👗', subcategories: ['Suit', 'Sarees', 'Lehenga', 'Short Kurti'] },
  { id: 'mc-3', name: 'Beauty Care', emoji: '💄', subcategories: ['Skincare', 'Makeup', 'Hair Care'] },
  { id: 'mc-4', name: '₹9 Store', emoji: '🔥', subcategories: ['Kitchen Loot', 'Utility Gadgets', 'Daily Mini'] },
  { id: 'mc-5', name: '₹29 Store', emoji: '⚡', subcategories: ['Serveware', 'Stationery', 'Cleaning'] },
  { id: 'mc-6', name: 'Home & Kitchen', emoji: '🍳', subcategories: ['Cookware', 'Storage Containers', 'Tableware'] },
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'zv-prod-1',
    title: '6 Pcs Leaf Shape Chutney & Snack Plate Set',
    main_category: '₹29 Store',
    sub_category: 'Serveware',
    mrp: 99,
    price: 29,
    stock: 220,
    sizes: ['Pack of 6'],
    images: ['/src/assets/images/prod_leaf_plates_1796568536687.jpg'],
    material: 'Food-Grade Wheat Straw Fiber',
    dimensions: '13cm x 9cm each',
    care: 'Hand wash or top-rack dishwasher safe',
    description:
      'Stylish leaf-shaped serving plates ideal for chutneys, dips, sauces, dry fruits, and tea-time snacks. Lightweight, unbreakable wholesale value pack for home and resellers.',
    return_policy: '',
    reviews: [{ user: 'Pooja Verma', rating: 5, comment: '₹29 mein 6 plates zabardast deal hai!' }],
  },
  {
    id: 'zv-prod-2',
    title: 'Silicone Dish & Fruit Cleaning Scrubber (2 Pcs)',
    main_category: '₹9 Store',
    sub_category: 'Kitchen Loot',
    mrp: 59,
    price: 9,
    stock: 450,
    sizes: ['2 Pcs Set'],
    images: ['/src/assets/images/prod_silicone_scrubber_1796568536513.jpg'],
    material: 'Flexible Food-Grade Silicone',
    dimensions: '11.5cm Diameter',
    care: 'Rinse with warm water & air dry',
    description:
      'Non-scratch silicone scrubber that cleans utensils, non-stick pans, and fresh fruits hygienically without retaining odor.',
    return_policy: '',
    reviews: [],
  },
  {
    id: 'zv-prod-3',
    title: 'Classic Heavyweight Cotton Crew T-Shirt',
    main_category: "Men's Fashion",
    sub_category: 'T-Shirt',
    mrp: 699,
    price: 199,
    stock: 140,
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    images: ['/src/assets/images/prod_cotton_tshirt_1796568537103.jpg'],
    material: '100% Combed Cotton (180 GSM)',
    dimensions: 'Regular Relaxed Fit',
    care: 'Machine wash cold inside out, do not bleach',
    description:
      'Breathable everyday cotton crew neck T-shirt crafted for comfort, durability, and wholesale resale margins.',
    return_policy: '',
    reviews: [],
  },
  {
    id: 'zv-prod-4',
    title: 'Floral Printed Everyday Cotton Short Kurti',
    main_category: "Women's Fashion",
    sub_category: 'Short Kurti',
    mrp: 799,
    price: 249,
    stock: 115,
    sizes: ['S', 'M', 'L', 'XL'],
    images: ['/src/assets/images/prod_short_kurti_1796568537533.jpg'],
    material: 'Soft Rayon Cotton Blend',
    dimensions: 'Hip Length (28 in)',
    care: 'Gentle hand wash recommended',
    description:
      'Comfortable daily-wear short kurti designed to pair effortlessly with jeans, palazzos, or leggings.',
    return_policy: '',
    reviews: [],
  },
  {
    id: 'zv-prod-5',
    title: 'Hydrating Aloe & Rose Facial Mist (100ml)',
    main_category: 'Beauty Care',
    sub_category: 'Skincare',
    mrp: 249,
    price: 79,
    stock: 185,
    sizes: ['100ml Bottle'],
    images: ['/src/assets/images/prod_facial_mist_1796568538523.jpg'],
    material: 'Aloe Vera & Rose Water Infusion',
    dimensions: '100ml Spray Bottle',
    care: 'Store in cool dry place away from direct sun',
    description:
      'Refreshing daily face mist for instant hydration and soothing skin prep before makeup or outdoor travel.',
    return_policy: '',
    reviews: [],
  },
  {
    id: 'zv-prod-6',
    title: '250ml Clear Measuring Cup with Spout',
    main_category: 'Home & Kitchen',
    sub_category: 'Storage Containers',
    mrp: 99,
    price: 29,
    stock: 210,
    sizes: ['250ml'],
    images: ['/src/assets/images/prod_measuring_cup_1796568538507.jpg'],
    material: 'BPA-Free Clear Polypropylene',
    dimensions: '250ml / 8oz Capacity',
    care: 'Wash with mild dish soap',
    description:
      'Accurate embossed ml and oz markings with an easy-pour spout for baking, cooking, and beverage prep.',
    return_policy: '',
    reviews: [],
  },
];

export const DEFAULT_PRIVACY_POLICY = `1. Information We Collect
We collect only the essential details needed to process and deliver your order: your full name, mobile number, shipping & billing address, email (if provided), order history, and basic device/browser session data.

2. How We Use Your Data
Your details are used strictly to confirm orders, verify Cash-on-Delivery (COD) requests, coordinate courier delivery and live tracking, process refunds/replacements, and assist you with customer support.

3. Payment Security
All online payments (UPI, Cards, NetBanking) are processed over encrypted HTTPS connections via authorized payment gateways. We never store your UPI PIN, ATM PIN, CVV, or full card credentials on our servers.

4. Cookies & Local Browser Storage
We use essential local storage solely to remember your cart items, preferred language (English/Hindi), and active customer session for faster checkout.

5. Data Sharing & Third Parties
We never sell, rent, or trade your phone number or personal information to marketing agencies. Necessary delivery info (name, phone, address) is shared strictly with verified logistics/courier and payment partners to fulfill your order.

6. Data Retention, Deletion & Grievance Redressal
You may request correction or deletion of your personal data at any time by contacting our Customer Support / Grievance Desk using the email or phone number listed in the Contact Us section.`;

export const DEFAULT_TERMS_POLICY = `1. Acceptance of Terms & Eligibility
By browsing this website or placing an order, you agree to be bound by these Terms & Conditions. Customers must provide an accurate Indian delivery address and an active mobile number for order verification.

2. Pricing, Wholesale Rates & Stock Availability
All product prices are listed in Indian Rupees (INR) and are subject to stock availability. In the rare event of a technical pricing or inventory error, the store reserves the right to cancel the affected order and issue a full refund for any prepaid amount.

3. Order Acceptance, COD & Anti-Fraud Verification
Orders may undergo automated or manual phone/WhatsApp verification before dispatch. We reserve the right to cancel or hold orders with incomplete addresses, unreachable numbers, suspicious bulk COD behavior, or unverified payment/UTR references.

4. Shipping & Delivery Timelines
Confirmed orders are normally dispatched within 24–48 working hours and delivered within 3–6 working days across India. Courier delays caused by weather, regional restrictions, festivals, or remote pincodes are outside direct store control, though our support team actively assists with tracking.

5. Cancellations, 7-Day Returns & 360° Unboxing Video Rule
Orders can be cancelled directly from "My Orders" prior to dispatch. Damaged, defective, or wrong items are eligible for replacement/return within 7 days of delivery only with an unedited 360° continuous parcel-opening video clearly showing the shipping label and defect. Approved refunds on prepaid orders are processed within 5–7 working days to the original payment method.

6. Product Accuracy & Display Variance
Minor variations in color shade, packaging design, or finish may occur due to studio lighting and mobile screen settings.

7. Intellectual Property & Fair Usage
All brand assets, logos, product catalogs, and store content are proprietary. Unauthorized scraping, impersonation, or abusive order behavior may lead to account restriction.

8. Limitation of Liability & Governing Law
In any claim, store liability is strictly limited to the net invoice value of the purchased product. All disputes are governed by the laws of India.`;

export const INITIAL_SETTINGS: StoreSettings = {
  storeName: 'ZIVOKAM',
  storeTagline: "India's ₹9 Wholesale & Retail Mart",
  logoUrl: '',
  brandColor: '#ea580c',
  announcement:
    'Everything at Wholesale Rates — ₹9, ₹29, ₹49 Deals Live! Use Code [c=#4ade80]**ZIVOKAM10**[/c] for Instant Discount!',
  announcementBgColor: '#0f172a',
  announcementTextColor: '#fcd34d',
  promoBannerText:
    '🔥 NEW OFFER: Apply Promo Code [c=#fde047]**ZIVOKAM10**[/c] (₹10 OFF) or [c=#4ade80]**BULK50**[/c] (₹50 OFF on ₹399+) at Checkout!',
  heroBadge: "India's #1 Budget Wholesale Store",
  heroTitle: 'Everything at Wholesale Rates — Starting at ₹9!',
  heroSubtitle:
    'Direct factory prices on Home & Kitchen utilities, Fashion, Beauty Care & Organizers. Single piece or bulk orders — both at wholesale rates!',
  heroCta: 'Explore Under ₹49',
  heroImg: '',
  heroBgImg: '',
  heroBgColor: '#0f172a',
  catalogHeading: 'All Wholesale & ₹9 Deals',
  trust1: 'Starts at ₹9 Only',
  trust2: 'Pan-India Fast Delivery',
  trust3: 'COD on All Orders',
  trust4: 'Lowest Price',
  trust5: '7 Days Easy Return',
  upiId: 'zivokam.wholesale@upi',
  upiName: 'ZIVOKAM',
  codMinAmount: 0,
  codExtraFee: 29,
  codUnlockAll: true,
  shippingCharge: 40,
  freeDeliveryAbove: 249,
  priceZoneUnder1: 9,
  priceZoneUnder2: 29,
  priceZoneUnder3: 49,
  priceZoneUnder4: 99,
  priceZoneWholesaleMin: 100,
  adminPassword: 'admin123',
  returnPolicy:
    '7-Day Easy Replacement for damaged, defective, or wrong products delivered. A 360° parcel opening video is required for replacement claims.',
  shippingPolicy:
    'Orders are dispatched within 24–48 working hours and typically delivered in 3–6 working days across India.',
  privacyPolicy: DEFAULT_PRIVACY_POLICY,
  termsPolicy: DEFAULT_TERMS_POLICY,
  phone: '+91 98765 43210',
  whatsappNumber: '',
  whatsappGroupUrl: '',
  email: 'support@zivokam.in',
  address: 'Gala No. 14, Industrial Estate, Vasai East, Palghar, Maharashtra - 401208',
  copyright: '© 2026 Zivokam Retail & Wholesale Pvt. Ltd. All Rights Reserved.',
  footerAbout: "India's trusted budget utility, fashion & lifestyle wholesale platform.",
  footerCategories: '',
  metaPixelId: '',
  referralEnabled: true,
  referralRewardAmount: 100,
};

export const INITIAL_COUPONS: CouponCode[] = [
  {
    code: 'WELCOME20',
    discount: 20,
    minOrder: 199,
    active: true,
    paymentScope: 'ALL',
    oncePerCustomer: true,
    firstOrderOnly: true,
    stackable: true,
    compatibleCodes: ['ZIVO50'],
    usedByPhones: [],
  },
  {
    code: 'ZIVO50',
    discount: 50,
    minOrder: 499,
    active: true,
    paymentScope: 'ALL',
    oncePerCustomer: false,
    firstOrderOnly: false,
    stackable: true,
    compatibleCodes: ['WELCOME20'],
    usedByPhones: [],
  },
  { code: 'ZIVOKAM10', discount: 10, minOrder: 99, active: true },
  { code: 'BULK50', discount: 50, minOrder: 399, active: true },
];

export const DEFAULT_LIFECYCLE_CONFIG: LifecycleConfig = {
  allowCancelUpToStage: 'Shipped',
  returnWindowDays: 7,
  returnPolicyText:
    'Return requests are accepted only within the configured return window from the delivery date. Once this period expires, the return option closes automatically. 4 clear photos and 1 product video are mandatory when submitting a return.',
};

export const DEFAULT_MARKETPLACE_CONFIG: MarketplaceConfig = {
  enabled: true,
  defaultCommissionPct: 15,
  minCommissionRs: 40,
  defaultShippingDeduction: 65,
  defaultRtoCharge: 85,
  maxUnpaidRtos: 2,
  returnWindowDays: 5,
  requireProductApproval: true,
  sellerRulesText: `1. ₹0 Paid Ads — Free App Marketing Included: Sellers never have to spend ₹1 on product ads or catalog boosting. ZIVOKAM runs marketing & ads directly for the whole app so every visiting customer can search, browse, and buy your listed products organically.
2. Pay Only When You Earn (Zero Listing Fee): Uploading products is 100% free with zero monthly rent. Low platform commission applies only on successfully delivered orders—no order means zero cost to you.
3. Payment Settled After Delivery (5–6 Days): Customer payments for both Online and COD orders are collected safely by ZIVOKAM and settled automatically to your UPI within 5–6 days after delivery—transparent, fast, and never stuck.
4. Transparent Net Payout & Doorstep Pickup: Exact Net Payout (Selling Price minus platform commission & courier pickup) is shown upfront while listing. ZIVOKAM arranges Shiprocket/courier pickup from your shop—just pack and print the Customer Invoice.
5. Honest RTO & 2-RTO Protection: If an order (COD or Prepaid) returns undelivered (RTO), only the courier RTO charge (₹85 default) debits from your Seller Wallet and auto-adjusts from your next delivery payout (listings pause at 2 unpaid RTOs until cleared).`,
};

export const EMPTY_STRUCTURED_ADDRESS: StructuredAddress = {
  contactName: '',
  contactPhone: '',
  house: '',
  street: '',
  landmark: '',
  city: '',
  state: '',
  pincode: '',
};

export const SUPABASE_SQL_SCHEMA = `CREATE TABLE IF NOT EXISTS zivora_products (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  main_category TEXT NOT NULL,
  sub_category TEXT DEFAULT '',
  mrp NUMERIC NOT NULL,
  price NUMERIC NOT NULL,
  stock INTEGER DEFAULT 100,
  sizes JSONB DEFAULT '[]'::jsonb,
  images JSONB DEFAULT '[]'::jsonb,
  material TEXT DEFAULT '',
  dimensions TEXT DEFAULT '',
  care TEXT DEFAULT '',
  description TEXT DEFAULT '',
  return_policy TEXT DEFAULT '',
  reviews JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS zivora_orders (
  id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  items JSONB NOT NULL,
  subtotal NUMERIC NOT NULL,
  shipping NUMERIC NOT NULL,
  discount NUMERIC DEFAULT 0,
  total NUMERIC NOT NULL,
  payment_mode TEXT NOT NULL,
  utr_ref TEXT DEFAULT '',
  status TEXT DEFAULT 'Pending',
  cancelled_by TEXT DEFAULT '',
  cancel_reason TEXT DEFAULT '',
  cancelled_at TIMESTAMPTZ,
  return_reason TEXT DEFAULT '',
  return_status TEXT DEFAULT '',
  return_reject_reason TEXT DEFAULT '',
  return_approve_note TEXT DEFAULT '',
  return_approve_company TEXT DEFAULT '',
  return_requested_at TIMESTAMPTZ,
  returned_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  shipped_at TIMESTAMPTZ,
  courier_name TEXT DEFAULT '',
  tracking_id TEXT DEFAULT '',
  tracking_url TEXT DEFAULT '',
  updated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE zivora_orders ADD COLUMN IF NOT EXISTS cancelled_by TEXT DEFAULT '';
ALTER TABLE zivora_orders ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
ALTER TABLE zivora_orders ADD COLUMN IF NOT EXISTS return_status TEXT DEFAULT '';
ALTER TABLE zivora_orders ADD COLUMN IF NOT EXISTS return_reject_reason TEXT DEFAULT '';
ALTER TABLE zivora_orders ADD COLUMN IF NOT EXISTS return_approve_note TEXT DEFAULT '';
ALTER TABLE zivora_orders ADD COLUMN IF NOT EXISTS return_approve_company TEXT DEFAULT '';
ALTER TABLE zivora_orders ADD COLUMN IF NOT EXISTS return_requested_at TIMESTAMPTZ;
ALTER TABLE zivora_orders ADD COLUMN IF NOT EXISTS returned_at TIMESTAMPTZ;
ALTER TABLE zivora_orders ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;
ALTER TABLE zivora_orders ADD COLUMN IF NOT EXISTS shipped_at TIMESTAMPTZ;
ALTER TABLE zivora_orders ADD COLUMN IF NOT EXISTS courier_name TEXT DEFAULT '';
ALTER TABLE zivora_orders ADD COLUMN IF NOT EXISTS tracking_id TEXT DEFAULT '';
ALTER TABLE zivora_orders ADD COLUMN IF NOT EXISTS tracking_url TEXT DEFAULT '';
ALTER TABLE zivora_orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS zivora_store_state (
  id INTEGER PRIMARY KEY DEFAULT 1,
  payload JSONB NOT NULL
);

ALTER TABLE zivora_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE zivora_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE zivora_store_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow All Products" ON zivora_products;
CREATE POLICY "Allow All Products" ON zivora_products FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow All Orders" ON zivora_orders;
CREATE POLICY "Allow All Orders" ON zivora_orders FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow All Store State" ON zivora_store_state;
CREATE POLICY "Allow All Store State" ON zivora_store_state FOR ALL USING (true) WITH CHECK (true);

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE public.zivora_products TO anon, authenticated;
GRANT ALL ON TABLE public.zivora_orders TO anon, authenticated;
GRANT ALL ON TABLE public.zivora_store_state TO anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'zivora_products'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.zivora_products;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'zivora_orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.zivora_orders;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'zivora_store_state'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.zivora_store_state;
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

CREATE TABLE IF NOT EXISTS zivora_link_clicks (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL CHECK (char_length(device_id) <= 80),
  event_type TEXT NOT NULL CHECK (event_type IN ('store_visit','product_view','seller_link_visit','seller_cta_click','seller_register_submit')),
  source TEXT NOT NULL DEFAULT 'direct' CHECK (char_length(source) <= 40),
  path TEXT NOT NULL DEFAULT '/' CHECK (char_length(path) <= 180),
  target_id TEXT NOT NULL DEFAULT '' CHECK (char_length(target_id) <= 120),
  target_label TEXT NOT NULL DEFAULT '' CHECK (char_length(target_label) <= 180),
  device_type TEXT NOT NULL DEFAULT 'mobile' CHECK (device_type IN ('mobile','desktop','tablet')),
  is_new_device BOOLEAN NOT NULL DEFAULT false,
  referrer TEXT NOT NULL DEFAULT '' CHECK (char_length(referrer) <= 160),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_zivora_link_clicks_created_at ON zivora_link_clicks (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_zivora_link_clicks_device_id ON zivora_link_clicks (device_id);

ALTER TABLE zivora_link_clicks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow Public Insert Link Clicks" ON zivora_link_clicks;
CREATE POLICY "Allow Public Insert Link Clicks" ON zivora_link_clicks FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow Read Link Clicks" ON zivora_link_clicks;
CREATE POLICY "Allow Read Link Clicks" ON zivora_link_clicks FOR SELECT USING (true);

GRANT SELECT, INSERT ON TABLE public.zivora_link_clicks TO anon, authenticated;

NOTIFY pgrst, 'reload schema';`;

export const STORAGE_BUCKET_SQL = `INSERT INTO storage.buckets (id, name, public)
VALUES ('zivokam-media', 'zivokam-media', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public Read Zivokam Media" ON storage.objects;
CREATE POLICY "Public Read Zivokam Media" ON storage.objects
FOR SELECT USING (bucket_id = 'zivokam-media');

DROP POLICY IF EXISTS "Allow Upload Zivokam Media" ON storage.objects;
CREATE POLICY "Allow Upload Zivokam Media" ON storage.objects
FOR INSERT WITH CHECK (bucket_id = 'zivokam-media');

DROP POLICY IF EXISTS "Allow Update Zivokam Media" ON storage.objects;
CREATE POLICY "Allow Update Zivokam Media" ON storage.objects
FOR UPDATE USING (bucket_id = 'zivokam-media');

DROP POLICY IF EXISTS "Allow Delete Zivokam Media" ON storage.objects;
CREATE POLICY "Allow Delete Zivokam Media" ON storage.objects
FOR DELETE USING (bucket_id = 'zivokam-media');`;

export const SUPABASE_FULL_WITH_STORAGE_SQL = `${SUPABASE_SQL_SCHEMA.replace(
  "\n\nNOTIFY pgrst, 'reload schema';",
  ''
)}\n\n${STORAGE_BUCKET_SQL}\n\nNOTIFY pgrst, 'reload schema';`;
