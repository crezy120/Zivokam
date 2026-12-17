import { DEFAULT_PRIVACY_POLICY, DEFAULT_TERMS_POLICY } from '../data/defaults';
import { LifecycleConfig, OrderStatus, StoreSettings } from '../types/store';

export type AppLang = 'en' | 'hi';

export const LANG_STORAGE_KEY = 'zivora_lang_v1';

export function loadSavedLang(): AppLang {
  try {
    const val = localStorage.getItem(LANG_STORAGE_KEY);
    return val === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

export function saveLang(lang: AppLang): void {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage error
  }
}

const CATEGORY_HI_MAP: Record<string, string> = {
  '₹9 Store': '₹9 स्टोर',
  'Mens Wear': 'मेंस वियर',
  'Women & Kurtis': 'वुमन और कुर्ती',
  'Home & Kitchen': 'होम और किचन',
  'Beauty Care': 'ब्यूटी केयर',
  'Electronics & Gadgets': 'इलेक्ट्रॉनिक्स और गैजेट्स',
};

export function localizeCategoryName(name: string, lang: AppLang): string {
  if (lang === 'en') return name;
  return CATEGORY_HI_MAP[name] || name;
}

const ORDER_STATUS_HI_MAP: Record<OrderStatus, string> = {
  Pending: 'पेंडिंग',
  Confirmed: 'कन्फर्म',
  Shipped: 'डिस्पैच / शिप्ड',
  Delivered: 'डिलीवर हो गया',
  Cancelled: 'कैंसिल',
  'Return Requested': 'रिटर्न रिक्वेस्टेड',
  'Return Approved': 'रिटर्न अप्रूव्ड',
};

export function localizeOrderStatus(status: OrderStatus, lang: AppLang): string {
  if (lang === 'en') return status;
  return ORDER_STATUS_HI_MAP[status] || status;
}

const DEFAULT_PRIVACY_POLICY_HI = `1. हम कौन-सी जानकारी एकत्र करते हैं
हम केवल ऑर्डर पूरा करने और डिलीवरी के लिए आवश्यक जानकारी लेते हैं: आपका नाम, मोबाइल नंबर, डिलीवरी पता, ईमेल (यदि दिया गया हो), ऑर्डर इतिहास और सामान्य ब्राउज़र सेशन डेटा।

2. जानकारी का उपयोग कैसे होता है
आपकी जानकारी का उपयोग केवल ऑर्डर कन्फर्म करने, COD वेरिफिकेशन, कूरियर डिलीवरी व लाइव ट्रैकिंग, रिफंड/रिप्लेसमेंट और ग्राहक सहायता के लिए किया जाता है।

3. पेमेंट सुरक्षा
सभी ऑनलाइन भुगतान (UPI, कार्ड, नेटबैंकिंग) सुरक्षित और एन्क्रिप्टेड HTTPS चैनलों के माध्यम से प्रोसेस होते हैं। हम आपका UPI PIN, CVV या कार्ड पासवर्ड कभी सेव नहीं करते।

4. कुकीज़ और लोकल स्टोरेज
कार्ट आइटम, भाषा पसंद (English/हिन्दी) और लॉगिन सेशन बनाए रखने के लिए आवश्यक ब्राउज़र स्टोरेज का उपयोग किया जाता है।

5. डेटा सुरक्षा व थर्ड-पार्टी शेयरिंग
हम आपका मोबाइल नंबर या निजी जानकारी किसी भी मार्केटिंग एजेंसी को बेचते या किराए पर नहीं देते। केवल डिलीवरी के लिए आवश्यक पता व फोन नंबर कूरियर पार्टनर के साथ साझा किया जाता है।

6. डेटा हटाने व शिकायत निवारण का अधिकार
डेटा सुधार या डिलीट करवाने के लिए आप Contact Us में दिए गए सपोर्ट ईमेल या नंबर पर कभी भी संपर्क कर सकते हैं।`;

const DEFAULT_TERMS_POLICY_HI = `1. नियम स्वीकृति और पात्रता
इस वेबसाइट का उपयोग करके और ऑर्डर देकर आप इन नियमों व शर्तों से सहमत होते हैं। ऑर्डर के लिए सही भारतीय पता और सक्रिय मोबाइल नंबर देना आवश्यक है।

2. कीमतें और स्टॉक उपलब्धता
सभी कीमतें भारतीय रुपये (INR ₹) में हैं और स्टॉक उपलब्धता पर निर्भर हैं। तकनीकी त्रुटि से गलत कीमत दिखने पर स्टोर ऑर्डर रद्द कर प्रीपेड राशि वापस करने का अधिकार रखता है।

3. ऑर्डर वेरिफिकेशन व COD नियम
डिस्पैच से पहले ऑर्डर कॉल/व्हाट्सएप द्वारा वेरिफाई किए जा सकते हैं। अधूरे पते, संदिग्ध/फर्जी COD ऑर्डर या अपुष्ट पेमेंट (UTR) वाले ऑर्डर रद्द करने का अधिकार स्टोर के पास सुरक्षित है।

4. शिपिंग व डिलीवरी समय
कन्फर्म ऑर्डर 24–48 कार्य घंटों में डिस्पैच होकर पूरे भारत में 3–6 कार्य दिनों में डिलीवर होते हैं। मौसम, हड़ताल या दूरस्थ पिनकोड के कारण कूरियर देरी पर हमारी टीम ट्रैकिंग सहायता प्रदान करती है।

5. कैंसलेशन, 7-दिन रिटर्न और 360° अनबॉक्सिंग वीडियो
शिप होने से पहले "My Orders" से ऑर्डर रद्द किया जा सकता है। क्षतिग्रस्त, खराब या गलत सामान मिलने पर डिलीवरी के 7 दिनों के भीतर बिना कट वाला 360° अनबॉक्सिंग वीडियो (शिपिंग लेबल सहित) दिखाने पर ही रिप्लेसमेंट/रिटर्न मान्य होगा। प्रीपेड रिफंड 5–7 कार्यदिवसों में मूल खाते में भेज दिया जाता है।

6. प्रोडक्ट रंग व विवरण
स्क्रीन लाइटिंग और डिस्प्ले सेटिंग्स के कारण प्रोडक्ट के रंग में हल्का अंतर हो सकता है।

7. बौद्धिक संपदा और उचित उपयोग
वेबसाइट की ब्रांडिंग, फोटो और कंटेंट स्टोर की संपत्ति है; दुरुपयोग या फर्जी ऑर्डर गतिविधि पर खाता प्रतिबंधित किया जा सकता है।

8. दायित्व सीमा व भारतीय कानून
किसी भी दावे में अधिकतम दायित्व ऑर्डर भुगतान राशि तक सीमित होगा। सभी विवाद भारतीय कानून के अधीन होंगे।`;

export function localizeStoreSettings(settings: StoreSettings, lang: AppLang): StoreSettings {
  const isLegacyOrDefaultAnnouncement =
    settings.announcement.includes('Sab Kuch Wholesale Rate Par') ||
    settings.announcement ===
      'Everything at Wholesale Rates — ₹9, ₹29, ₹49 Deals Live! COD Available on ₹299+' ||
    settings.announcement.includes('Use Code [c=#4ade80]**ZIVOKAM10**[/c]');

  const isLegacyOrDefaultHeroTitle =
    settings.heroTitle.includes('Sab Kuch Wholesale Rate Par') ||
    settings.heroTitle === 'Everything at Wholesale Rates — Starting at ₹9!';

  const isLegacyOrDefaultHeroSubtitle =
    settings.heroSubtitle.includes('Single piece ya bulk order') ||
    settings.heroSubtitle ===
      'Direct factory prices on Home & Kitchen utilities, Fashion, Beauty Care & Organizers. Single piece or bulk orders — both at wholesale rates!';

  const rawCodMin = Number(settings.codMinAmount ?? 0);
  const codMin =
    settings.codUnlockAll !== false
      ? 0
      : Number.isFinite(rawCodMin)
      ? Math.max(0, rawCodMin)
      : 0;

  if (lang === 'en') {
    return {
      ...settings,
      announcement: isLegacyOrDefaultAnnouncement
        ? 'Everything at Wholesale Rates — ₹9, ₹29, ₹49 Deals Live! Use Code [c=#4ade80]**ZIVOKAM10**[/c] for Instant Discount!'
        : settings.announcement,
      heroTitle: isLegacyOrDefaultHeroTitle
        ? 'Everything at Wholesale Rates — Starting at ₹9!'
        : settings.heroTitle,
      heroSubtitle: isLegacyOrDefaultHeroSubtitle
        ? 'Direct factory prices on Home & Kitchen utilities, Fashion, Beauty Care & Organizers. Single piece or bulk orders — both at wholesale rates!'
        : settings.heroSubtitle,
      trust3:
        settings.trust3 === 'COD Above ₹299' || settings.trust3 === 'COD on All Orders'
          ? codMin <= 0
            ? 'COD on All Orders'
            : `COD Above ₹${codMin}`
          : settings.trust3,
      trust4: settings.trust4 ?? 'Lowest Price',
      trust5: settings.trust5 ?? '7 Days Easy Return',
      catalogHeading:
        !settings.catalogHeading || settings.catalogHeading === 'All Wholesale & ₹9 Deals'
          ? 'All Wholesale & ₹9 Deals'
          : settings.catalogHeading,
      privacyPolicy: settings.privacyPolicy?.trim()
        ? settings.privacyPolicy
        : DEFAULT_PRIVACY_POLICY,
      termsPolicy: settings.termsPolicy?.trim()
        ? settings.termsPolicy
        : DEFAULT_TERMS_POLICY,
    };
  }

  // Hindi translation for built-in default values
  return {
    ...settings,
    storeTagline:
      settings.storeTagline === "India's ₹9 Wholesale & Retail Mart"
        ? 'भारत का ₹9 होलसेल और रिटेल मार्ट'
        : settings.storeTagline,
    announcement: isLegacyOrDefaultAnnouncement
      ? 'सब कुछ होलसेल रेट पर — ₹9, ₹29, ₹49 डील्स लाइव! तुरंत छूट के लिए कोड [c=#4ade80]**ZIVOKAM10**[/c] लगाएं!'
      : settings.announcement,
    promoBannerText:
      !settings.promoBannerText ||
      settings.promoBannerText.includes('Apply Promo Code [c=#fde047]**ZIVOKAM10**[/c]')
        ? settings.promoBannerText === ''
          ? ''
          : '🔥 नया ऑफर: चेकआउट पर प्रोमो कोड [c=#fde047]**ZIVOKAM10**[/c] (₹10 छूट) या [c=#4ade80]**BULK50**[/c] (₹399+ पर ₹50 छूट) लगाएं!'
        : settings.promoBannerText,
    heroBadge:
      settings.heroBadge === "India's #1 Budget Wholesale Store"
        ? 'भारत का #1 बजट होलसेल स्टोर'
        : settings.heroBadge,
    heroTitle: isLegacyOrDefaultHeroTitle
      ? 'सब कुछ होलसेल रेट पर — ₹9 से शुरू!'
      : settings.heroTitle,
    heroSubtitle: isLegacyOrDefaultHeroSubtitle
      ? 'होम और किचन यूटिलिटीज, फैशन, ब्यूटी केयर और ऑर्गनाइजर्स पर सीधा फैक्ट्री रेट। सिंगल पीस हो या बल्क ऑर्डर — दोनों होलसेल कीमत पर!'
      : settings.heroSubtitle,
    heroCta:
      settings.heroCta === 'Explore Under ₹49'
        ? '₹49 के अंदर देखें'
        : settings.heroCta,
    trust1:
      settings.trust1 === 'Starts at ₹9 Only' ? 'सिर्फ ₹9 से शुरू' : settings.trust1,
    trust2:
      settings.trust2 === 'Pan-India Fast Delivery'
        ? 'पूरे भारत में तेज़ डिलीवरी'
        : settings.trust2,
    trust3:
      settings.trust3 === 'COD Above ₹299' || settings.trust3 === 'COD on All Orders'
        ? codMin <= 0
          ? 'सभी ऑर्डर पर COD उपलब्ध'
          : `₹${codMin} से ऊपर COD उपलब्ध`
        : settings.trust3,
    trust4:
      !settings.trust4 || settings.trust4 === 'Lowest Price'
        ? settings.trust4 === ''
          ? ''
          : 'सबसे कम कीमत'
        : settings.trust4,
    trust5:
      !settings.trust5 || settings.trust5 === '7 Days Easy Return'
        ? settings.trust5 === ''
          ? ''
          : '7 दिन की आसान वापसी'
        : settings.trust5,
    catalogHeading:
      !settings.catalogHeading || settings.catalogHeading === 'All Wholesale & ₹9 Deals'
        ? 'सभी होलसेल और ₹9 डील्स'
        : settings.catalogHeading,
    footerAbout:
      settings.footerAbout === "India's trusted budget utility, fashion & lifestyle wholesale platform."
        ? 'भारत का भरोसेमंद बजट यूटिलिटी, फैशन और लाइफस्टाइल होलसेल प्लेटफॉर्म।'
        : settings.footerAbout,
    returnPolicy:
      settings.returnPolicy.startsWith('7-Day Easy Replacement')
        ? 'क्षतिग्रस्त, खराब या गलत प्रोडक्ट डिलीवर होने पर 7-दिन की आसान रिप्लेसमेंट सुविधा। रिप्लेसमेंट क्लेम के लिए 360° पार्सल ओपनिंग वीडियो अनिवार्य है।'
        : settings.returnPolicy,
    shippingPolicy:
      settings.shippingPolicy.startsWith('Orders are dispatched within 24')
        ? 'ऑर्डर 24–48 कार्य घंटों के भीतर डिस्पैच किए जाते हैं और पूरे भारत में आमतौर पर 3–6 कार्य दिनों में डिलीवर हो जाते हैं।'
        : settings.shippingPolicy,
    privacyPolicy:
      !settings.privacyPolicy?.trim() || settings.privacyPolicy.trim() === DEFAULT_PRIVACY_POLICY.trim()
        ? DEFAULT_PRIVACY_POLICY_HI
        : settings.privacyPolicy,
    termsPolicy:
      !settings.termsPolicy?.trim() || settings.termsPolicy.trim() === DEFAULT_TERMS_POLICY.trim()
        ? DEFAULT_TERMS_POLICY_HI
        : settings.termsPolicy,
  };
}

export function localizeLifecycleConfig(cfg: LifecycleConfig, lang: AppLang): LifecycleConfig {
  const isLegacyOrDefaultText =
    cfg.returnPolicyText.includes('Return request delivery date se set kiye gaye din') ||
    cfg.returnPolicyText.includes('Return requests are accepted only within the configured return window');

  if (lang === 'en') {
    return {
      ...cfg,
      returnPolicyText: isLegacyOrDefaultText
        ? 'Return requests are accepted only within the configured return window from the delivery date. Once this period expires, the return option closes automatically. 4 clear photos and 1 product video are mandatory when submitting a return.'
        : cfg.returnPolicyText,
    };
  }

  return {
    ...cfg,
    returnPolicyText: isLegacyOrDefaultText
      ? 'रिटर्न रिक्वेस्ट डिलीवरी की तारीख से तय दिनों के भीतर ही स्वीकार की जाएगी। समय सीमा समाप्त होने के बाद रिटर्न विकल्प अपने आप बंद हो जाएगा। रिटर्न सबमिट करते समय 4 स्पष्ट फोटो और 1 प्रोडक्ट वीडियो अनिवार्य है।'
      : cfg.returnPolicyText,
  };
}

export const UI_DICT = {
  en: {
    langName: 'English',
    switchToLabel: 'हिन्दी',
    cloudLive: 'Cloud Live',
    login: 'Login',
    myOrders: 'My Orders',
    cart: 'Cart',
    searchPlaceholderDesktop: 'Search T-shirt, Sarees, ₹9 Deals, Kitchen...',
    searchPlaceholderMobile: 'Search products, ₹9 deals, fashion...',
    allCatalogs: 'All Catalogs',
    subcategories: 'Subcategories:',
    all: 'All',
    returnShippingPolicyBtn: 'Return & Shipping Policy',
    shopByCatalog: 'Shop by Wholesale Catalog',
    tapCategoryHint: 'Tap any category to explore subcategories',
    resetView: 'Reset View',
    wholesaleDeals: 'Wholesale Deals',
    budgetPriceZones: 'Budget Price Zones:',
    allDeals: 'All Deals',
    lootSuffix: 'Loot',
    underPrefix: 'Under',
    wholesaleSuffix: 'Wholesale',
    showingProducts: (n: number) => `Showing ${n} product(s)`,
    sortFeatured: 'Sort: Featured Deals',
    sortLowHigh: 'Price: Low to High (₹9 First)',
    sortHighLow: 'Price: High to Low',
    noProductsTitle: 'No products match this filter',
    noProductsHint: 'Try resetting category, search, or budget price filters.',
    catalogUpdatingTitle: 'Catalog is being updated',
    catalogUpdatingHint: 'New wholesale products are being added shortly. Please check back soon!',
    showAllProducts: 'Show All Products',
    share: 'Share',
    outOfStock: 'Out of Stock',
    leftSuffix: 'left',
    addBtn: '+ Add',
    buyNow: 'Buy Now',
    allDealsTitle: 'All Wholesale & ₹9 Deals',
    resultsFor: (q: string) => `Results for "${q}"`,
    lootDealsTitle: (amt: number) => `₹${amt} Loot Deals`,
    underStoreTitle: (amt: number) => `Under ₹${amt} Store`,
    underBestTitle: (amt: number) => `Under ₹${amt} Best Buys`,
    underPicksTitle: (amt: number) => `Under ₹${amt} Picks`,
    wholesaleTitle: (amt: number) => `₹${amt}+ Wholesale & Fashion`,
    warehouse: 'Warehouse:',
    popularCategories: 'Popular Categories',
    customerCareOrders: 'Customer Care & Orders',
    phone: 'Phone:',
    email: 'Email:',
    whatsappChatBtn: 'WhatsApp',
    callNowBtn: 'Call Now',
    chooseHelpTopicBtn: 'Choose Help Topic (Chat / Call)',
    supportModalTitle: 'Customer Care & Live Support',
    supportModalSubtitle: 'Select what you need help with, then tap WhatsApp or Call.',
    supportTopicLabel: 'What do you need help with?',
    supportTopicOrder: 'Order Status & Tracking',
    supportTopicPayment: 'Payment, UPI QR or COD Query',
    supportTopicReturn: 'Return / Replacement Help',
    supportTopicBulk: 'Wholesale / Bulk Order Inquiry',
    supportTopicOther: 'Product Question / Other Help',
    supportMessageLabel: 'Short Message / Order ID (Optional)',
    supportMessagePlaceholder: 'e.g. Order #ZIV-123456 or product question...',
    startWhatsappWithTopic: 'Chat on WhatsApp',
    callSupportNow: 'Call Support',
    trackOrdersInvoice: 'Track Orders & Download Invoice',
    policiesSupport: 'Policies & Legal',
    viewFullPolicy: 'View All Store Policies & Legal Info',
    refundCancellationLink: 'Refund & Cancellation Policy',
    shippingPolicyLink: 'Shipping & Delivery Policy',
    privacyPolicyLink: 'Privacy Policy',
    termsConditionsLink: 'Terms & Conditions',
    contactUsLink: 'Contact Us',
    // Product Modal
    catalogFallback: 'Catalog',
    generalFallback: 'General',
    offLabel: 'OFF',
    zoomHint: 'Hover on desktop or tap image on mobile to zoom',
    savePrefix: 'Save',
    inStockPrefix: 'In Stock',
    availableOptions: 'Available Sizes / Options:',
    colorLabel: 'Color',
    selectColor: 'Select Color:',
    colorsAvailable: 'Colors',
    sizeLabel: 'Size',
    productDescription: 'Product Description',
    viewDescription: 'View Product Description',
    hideDescription: 'Hide Description',
    defaultProdDesc: 'Quality wholesale product from ZIVOKAM.',
    material: 'Material',
    standardMaterial: 'Standard Material',
    fitSize: 'Fit / Size',
    standardPack: 'Standard Pack',
    care: 'Care',
    gentleCare: 'Gentle Care',
    policyCardTitle: 'Return, Replacement & Shipping Policy',
    codAvailableOn: (amt: number) =>
      amt <= 0 ? 'COD available on all orders' : `COD available on orders ₹${amt}+`,
    addToCart: 'Add to Cart',
    reviewsTitle: 'Customer Ratings & Reviews',
    verifiedBuyer: 'Verified Buyer',
    customerPhotos: 'Customer Photos',
    allReviewsFilter: 'All Reviews',
    withPhotosFilter: 'With Photos',
    addPhotosOptional: 'Add Product Photos (Max 3)',
    uploadingPhotos: 'Preparing photos...',
    photoLimitMsg: 'You can attach up to 3 photos per review',
    star5: '5 Stars — Excellent',
    star4: '4 Stars — Good',
    star3: '3 Stars — Average',
    star2: '2 Stars — Below Avg',
    star1: '1 Star — Poor',
    writeReviewPlaceholder: 'Write your product review...',
    postReview: 'Post Review',
    noReviewsYet: 'No reviews yet. Be the first to review this product.',
    noPhotoReviewsYet: 'No reviews with photos yet.',
    // Cart Drawer
    cartTitle: 'Your Cart & Checkout',
    cartEmpty: 'Your cart is empty',
    cartEmptyHint: 'Add ₹9, ₹29, or ₹49 wholesale items to start',
    loggedInCustomer: 'Logged in Customer',
    switchUser: 'Switch',
    nameMobileRequired: 'Name & Mobile Required',
    quickLoginToOrder: 'Quick login to place your order',
    deliveryContactAddress: 'Delivery Contact & Address *',
    receiverName: 'Receiver Name *',
    mobile10Digit: '10-Digit Mobile *',
    flatHouse: 'Flat / House No. / Building *',
    streetArea: 'Street / Area / Colony / Sector *',
    landmarkOptional: 'Landmark (Optional)',
    cityTown: 'City / Town *',
    state: 'State *',
    pincode6Digit: '6-Digit Pincode *',
    savedAddressesTitle: 'Saved Addresses',
    addNewAddressBtn: '+ Add New Address',
    saveAddressBtn: 'Save & Use Address',
    addressSavedMsg: 'Address saved to your mobile number!',
    addressDeletedMsg: 'Saved address removed',
    deliverHereTag: 'Selected',
    homeLabel: 'Home',
    workLabel: 'Work',
    otherLabel: 'Other',
    noSavedAddressesHint: 'No saved addresses yet. Add one below — it will stay saved with your mobile number.',
    cancelBtn: 'Cancel',
    notifyMeBtn: 'Notify Me',
    notifyMeLongBtn: 'Notify Me When Back in Stock',
    notifyMeSavedBtn: 'Notified ✓ Alert Set',
    notifyMeModalTitle: 'Get Back-in-Stock Alert',
    notifyMeModalHint: 'Enter your Name & 10-digit Mobile — we will alert you as soon as this item is back in stock!',
    notifyMeSubmitBtn: 'Save & Notify Me',
    notifyMeSuccessMsg: 'Alert set! We noted your interest and will notify you when restocked.',
    applyCouponCode: 'Apply Coupon Code',
    applyBtn: 'Apply',
    invalidCoupon: 'Invalid or inactive coupon code.',
    minOrderCoupon: (min: number, code: string) => `Minimum order ₹${min} required for ${code}.`,
    appliedCouponMsg: (code: string, disc: number) => `Applied ${code}: ₹${disc} off!`,
    upiOnlyCouponErr: (code: string) =>
      `${code} is valid only on Online Payment (UPI / Cards / NetBanking). Select Online Payment to apply it.`,
    upiOnlyCouponTag: 'Online Payment Only',
    upiCouponHint: (code: string, disc: number) =>
      `Pay online via Razorpay & save ₹${disc} extra using ${code}`,
    codPausedUpiCoupon: (code: string, disc: number) =>
      `${code} (₹${disc} OFF) works on Online Payment only — not valid on COD.`,
    oncePerCustomerTag: '1x Per Number',
    firstOrderOnlyTag: '1st Order Only',
    couponUsedBadge: 'Used',
    couponAlreadyUsedErr: (code: string) =>
      `${code} has already been used on this mobile number. Limited to 1 use per customer.`,
    couponFirstOrderOnlyErr: (code: string) =>
      `${code} is valid only on a customer's first order — an earlier order already exists for this mobile number.`,
    itemsSubtotal: 'Items Subtotal',
    shippingCharge: 'Shipping Charge',
    free: 'FREE',
    addMoreForFreeDelivery: (amt: number) => `Add ₹${amt} more for free delivery`,
    couponDiscount: 'Coupon Discount',
    codHandlingFee: 'COD Handling Fee',
    codExtraFeeBadge: (amt: number) => `+₹${amt} COD Fee`,
    saveOnOnlineBadge: (amt: number) => `Save ₹${amt} COD Fee`,
    joinWhatsappGroupBtn: 'Join WhatsApp Deals Group',
    payableAmount: 'Payable Amount',
    selectPaymentMode: 'Select Payment Mode',
    upiQrPayment: 'Online Payment (Razorpay)',
    upiQrHint: 'Pay securely with UPI, GPay, PhonePe, Paytm, Cards or NetBanking — instant order confirmation',
    enterUtrLabel: 'Enter UPI UTR / Transaction Reference ID *',
    codLabel: 'Cash on Delivery (COD)',
    unlocked: 'Unlocked',
    minPrefix: 'Min',
    codEligibleText: (sub: number, min: number, codFee = 0) =>
      min <= 0
        ? codFee > 0
          ? `Open for all orders (+₹${codFee} COD fee added automatically)`
          : `Available on all orders (Subtotal ₹${sub})`
        : codFee > 0
        ? `Eligible (Subtotal ₹${sub} ≥ ₹${min}) · +₹${codFee} COD fee`
        : `Eligible (Subtotal ₹${sub} ≥ ₹${min})`,
    codIneligibleText: (amt: number) => `Add ₹${amt} more to enable COD`,
    placingOrder: 'Placing Order...',
    placeOrder: 'Place Order',
    payOnlineBtn: 'Pay & Place Order',
    // UPI QR
    payExact: 'Pay Exact:',
    scanAndPay: 'Scan & Pay',
    generatingQr: 'Generating QR...',
    upiIdLabel: 'UPI ID:',
    copy: 'Copy',
    copied: 'Copied',
    upiAppsHint: 'Works with Google Pay, PhonePe, Paytm & BHIM',
    // Policy Modal
    returnReplacementPolicy: 'Return & Replacement Policy',
    shippingDeliveryPolicy: 'Shipping & Delivery Policy',
    // Customer Modal
    myAccountOrders: 'My Account & Orders',
    quickLoginTitle: 'Quick Login (Name & Mobile)',
    quickLoginInfo:
      'Enter your Full Name and 10-digit Mobile Number. Delivery address is collected during checkout.',
    fullName: 'Full Name *',
    enterFullName: 'Enter your full name',
    mobileNumberLabel: '10-Digit Mobile Number *',
    continueBtn: 'Continue',
    loggedInLabel: 'Logged In',
    logout: 'Logout',
    myOrdersReturnsInvoices: 'My Orders, Returns & Invoices',
    noOrdersFound: 'No orders found for this mobile number.',
    cancelledByAdmin: 'Cancelled by Admin',
    orderCancelled: 'Order Cancelled',
    qtyLabel: 'Qty:',
    deliveryAddress: 'Delivery Address',
    notProvided: 'Not provided',
    liveOrderTracking: 'Live Order Tracking',
    dispatched: 'Dispatched:',
    stepOrdered: 'Ordered',
    stepConfirmed: 'Confirmed',
    stepShipped: 'Shipped',
    stepOutForDelivery: 'Out for Delivery',
    stepDelivered: 'Delivery',
    orderPlacedHead: 'Order Placed',
    orderConfirmedHead: 'Order Confirmed',
    orderShippedHead: 'Order Shipped',
    orderDeliveredHead: 'Delivered',
    deliveryByPrefix: 'Delivery by',
    deliveredOnPrefix: 'Delivered on',
    bubblePending: 'Order Received!',
    bubbleConfirmed: 'Shipping Soon!',
    bubbleShipped: 'On the Way!',
    bubbleDelivered: 'Delivered!',
    viewProductReviewsHint: 'Tap item to view product & reviews',
    similarProductsTitle: 'Similar Products',
    relatedProductsTitle: 'People Also Viewed · More Variety',
    relatedProductsHint: 'Explore similar designs, variants & matching deals',
    deliveryAppCourier: 'Delivery App / Courier:',
    trackingAwbId: 'Tracking / AWB ID:',
    trackingCopied: 'Tracking ID copied!',
    copyFailedManual: 'Copy failed — select ID manually',
    trackLive: 'Track Live',
    parcelDispatchedShortly: 'Parcel dispatched — courier tracking ID will appear shortly.',
    trackingAfterDispatch: 'Tracking details will appear here as soon as your order is dispatched.',
    reasonLabel: 'Reason:',
    cancelledByAdminDesc: 'Cancelled by admin.',
    cancelledByCustomerDesc: 'Cancelled by customer.',
    returnRejected: 'Return Rejected',
    returnInstructions: 'Return Instructions',
    deliveredLabel: 'Delivered',
    helpReturn: 'Help & Return',
    supportTicketLabel: 'Support Ticket:',
    adminReplied: 'Admin Replied',
    openStatus: 'Open',
    yourQuery: 'Your Query:',
    adminReply: 'Admin Reply:',
    waitingAdminReply: 'Waiting for admin reply...',
    reasonToCancel: (id: string) => `Reason to cancel ${id}:`,
    cancelReasonPlaceholder: 'e.g. Ordered by mistake',
    confirmCancel: 'Confirm Cancel',
    close: 'Close',
    ratePrefix: 'Review Product',
    selectItemToReview: 'Select Item to Review:',
    deliveredReviewPromptTitle: 'Order Delivered! Share a Photo Review',
    deliveredReviewPromptDesc:
      'Upload product photos & feedback to help other shoppers.',
    writePhotoReviewBtn: 'Write Photo Review',
    alreadyReviewedTag: 'Reviewed',
    feedbackPlaceholder: 'Share product quality, look & value...',
    submitRating: 'Submit Review',
    totalLabel: 'Total:',
    invoice: 'Invoice',
    cancel: 'Cancel',
    rate: 'Review',
    helpSupportTitle: (id: string) => `Help & Support · ${id}`,
    raiseTicketTitle: (id: string) => `Raise Ticket · ${id}`,
    orderReturnProofTitle: (id: string) => `Order Return & Proof Upload · ${id}`,
    deliveredOn: 'Delivered on:',
    orderDelivered: 'Order Delivered',
    raiseSupportOrReturnHint: 'Raise a support ticket or check return eligibility below.',
    returnPolicyDays: (days: number) => `Return Policy (${days} Days)`,
    raiseTicket: 'Raise Ticket',
    orderReturn: 'Order Return',
    returnPolicyStatus: 'Return Policy / Status',
    issueType: 'Issue Type',
    issueDelivery: 'Delivery / Package Issue',
    issueWrong: 'Wrong / Missing Item',
    issueDamaged: 'Damaged / Quality Issue',
    issueInvoice: 'Invoice / Payment Query',
    detailsMessage: 'Details / Message',
    describeIssue: 'Describe your issue in detail...',
    submitTicket: 'Submit Ticket',
    returnWindowClosed: 'Return Window Closed',
    storeReturnPolicyDays: (days: number) => `Store Return Policy (${days} Days)`,
    returnWindowLeft: (days: number, left: number) =>
      `Return Policy (${days} Days Window · ${left} days left)`,
    returnReasonLabel: 'Return Reason',
    selectReturnReason: '-- Select Return Reason --',
    reasonDamaged: 'Damaged / Defective Product',
    reasonWrong: 'Wrong Product / Size / Color',
    reasonMissing: 'Missing Parts / Accessories',
    reasonQuality: 'Quality Not As Expected',
    photo1Label: '1. Photo 1 (Front View) *',
    photo2Label: '2. Photo 2 (Back / Side View) *',
    photo3Label: '3. Photo 3 (Defect / Tag / Detail) *',
    photo4Label: '4. Photo 4 (Outer Box / Packaging) *',
    videoLabel: '5. Product Video (1 Video Required) *',
    additionalNote: 'Additional Note',
    optionalNote: 'Optional note...',
    uploadingProof: 'Uploading Proof...',
    submitReturnRequest: 'Submit Return Request (4 Photos + 1 Video)',
    selectReturnReasonErr: 'Please select a return reason.',
    proofRequiredErr: 'All 4 photos and 1 product video are compulsory to submit a return.',
    // Invoice Modal
    invoiceModalTitle: 'Tax / Wholesale Invoice',
    pdfDownloaded: 'PDF Downloaded!',
    downloadPdf: 'Download PDF',
    printInvoice: 'Print / Save PDF',
    // Refer & Earn + Wallet
    walletBalanceLabel: 'Shopping Wallet',
    useWalletBalanceLabel: (avail: number) => `Use Wallet Balance (₹${avail} available)`,
    walletDiscountLabel: 'Shopping Wallet Used',
    referBannerTitle: (amt: number) => `Refer Friends & Earn ₹${amt} Shopping Wallet!`,
    referBannerSub: (amt: number) =>
      `Friend opens your link / installs app & gets up to ₹100 OFF (WELCOME20 + ZIVO50 + ONLINE30). When their 1st order is Delivered, ₹${amt} is added to your Wallet!`,
    referNowBtn: 'Refer Now',
    howItWorksBtn: 'How It Works?',
    referModalTitle: (amt: number) => `Refer & Earn ₹${amt} Wallet`,
    // Toast messages
    langSwitchedToast: 'Language changed to English',
  },
  hi: {
    langName: 'हिन्दी',
    switchToLabel: 'English',
    cloudLive: 'क्लाउड लाइव',
    login: 'लॉगिन',
    myOrders: 'मेरे ऑर्डर',
    cart: 'कार्ट',
    searchPlaceholderDesktop: 'टी-शर्ट, साड़ी, ₹9 डील्स, किचन खोजें...',
    searchPlaceholderMobile: 'प्रोडक्ट, ₹9 डील्स, फैशन खोजें...',
    allCatalogs: 'सभी कैटलॉग',
    subcategories: 'उप-श्रेणियां:',
    all: 'सभी',
    returnShippingPolicyBtn: 'रिटर्न और शिपिंग नीति',
    shopByCatalog: 'होलसेल कैटलॉग के अनुसार खरीदें',
    tapCategoryHint: 'उप-श्रेणियां देखने के लिए किसी भी कैटेगरी पर टैप करें',
    resetView: 'रीसेट करें',
    wholesaleDeals: 'होलसेल डील्स',
    budgetPriceZones: 'बजट प्राइस ज़ोन:',
    allDeals: 'सभी डील्स',
    lootSuffix: 'लूट डील',
    underPrefix: 'सिर्फ ₹',
    wholesaleSuffix: 'होलसेल',
    showingProducts: (n: number) => `${n} प्रोडक्ट दिखाए जा रहे हैं`,
    sortFeatured: 'क्रम: चुनिंदा डील्स',
    sortLowHigh: 'कीमत: कम से ज़्यादा (₹9 पहले)',
    sortHighLow: 'कीमत: ज़्यादा से कम',
    noProductsTitle: 'इस फ़िल्टर में कोई प्रोडक्ट नहीं मिला',
    noProductsHint: 'कैटेगरी, सर्च या प्राइस फ़िल्टर रीसेट करके देखें।',
    catalogUpdatingTitle: 'कैटलॉग अपडेट हो रहा है',
    catalogUpdatingHint: 'नए होलसेल प्रोडक्ट जल्द ही जोड़े जा रहे हैं। कृपया थोड़ी देर बाद फिर देखें!',
    showAllProducts: 'सभी प्रोडक्ट दिखाएं',
    share: 'शेयर',
    outOfStock: 'स्टॉक समाप्त',
    leftSuffix: 'बचे हैं',
    addBtn: '+ जोड़ें',
    buyNow: 'अभी खरीदें',
    allDealsTitle: 'सभी होलसेल और ₹9 डील्स',
    resultsFor: (q: string) => `"${q}" के परिणाम`,
    lootDealsTitle: (amt: number) => `₹${amt} लूट डील्स`,
    underStoreTitle: (amt: number) => `₹${amt} के अंदर स्टोर`,
    underBestTitle: (amt: number) => `₹${amt} के अंदर बेस्ट डील्स`,
    underPicksTitle: (amt: number) => `₹${amt} के अंदर शानदार विकल्प`,
    wholesaleTitle: (amt: number) => `₹${amt}+ होलसेल और फैशन`,
    warehouse: 'वेयरहाउस:',
    popularCategories: 'लोकप्रिय कैटेगरी',
    customerCareOrders: 'कस्टमर केयर और ऑर्डर',
    phone: 'फ़ोन:',
    email: 'ईमेल:',
    whatsappChatBtn: 'व्हाट्सएप',
    callNowBtn: 'कॉल करें',
    chooseHelpTopicBtn: 'मदद का विषय चुनें (चैट / कॉल)',
    supportModalTitle: 'कस्टमर केयर और सहायता',
    supportModalSubtitle: 'आपको किस विषय में मदद चाहिए वह चुनें, फिर WhatsApp या Call दबाएं।',
    supportTopicLabel: 'आपको किस बारे में मदद चाहिए?',
    supportTopicOrder: 'ऑर्डर स्टेटस और ट्रैकिंग',
    supportTopicPayment: 'पेमेंट, UPI QR या COD की जानकारी',
    supportTopicReturn: 'रिटर्न / रिप्लेसमेंट सहायता',
    supportTopicBulk: 'होलसेल / बल्क ऑर्डर पूछताछ',
    supportTopicOther: 'प्रोडक्ट या अन्य जानकारी',
    supportMessageLabel: 'संदेश / ऑर्डर आईडी (वैकल्पिक)',
    supportMessagePlaceholder: 'जैसे: ऑर्डर #ZIV-123456 या प्रोडक्ट से जुड़ा सवाल...',
    startWhatsappWithTopic: 'WhatsApp पर चैट करें',
    callSupportNow: 'कॉल पर बात करें',
    trackOrdersInvoice: 'ऑर्डर ट्रैक करें और इनवॉइस डाउनलोड करें',
    policiesSupport: 'नीतियां और कानूनी जानकारी',
    viewFullPolicy: 'सभी स्टोर नीतियां और कानूनी जानकारी देखें',
    refundCancellationLink: 'रिफंड और कैंसलेशन नीति',
    shippingPolicyLink: 'शिपिंग और डिलीवरी नीति',
    privacyPolicyLink: 'प्राइवेसी पॉलिसी (Privacy Policy)',
    termsConditionsLink: 'नियम और शर्तें (Terms & Conditions)',
    contactUsLink: 'संपर्क करें (Contact Us)',
    // Product Modal
    catalogFallback: 'कैटलॉग',
    generalFallback: 'सामान्य',
    offLabel: 'छूट',
    zoomHint: 'ज़ूम करने के लिए कंप्यूटर पर माउस ले जाएं या मोबाइल पर फोटो पर टैप करें',
    savePrefix: 'बचत',
    inStockPrefix: 'स्टॉक में उपलब्ध',
    availableOptions: 'उपलब्ध विकल्प:',
    productDescription: 'प्रोडक्ट विवरण',
    viewDescription: 'प्रोडक्ट विवरण देखें',
    hideDescription: 'विवरण छुपाएं',
    defaultProdDesc: 'ZIVOKAM का भरोसेमंद होलसेल प्रोडक्ट।',
    material: 'मटेरियल',
    standardMaterial: 'स्टैंडर्ड मटेरियल',
    fitSize: 'फ़िट / साइज़',
    standardPack: 'स्टैंडर्ड पैक',
    care: 'देखभाल',
    colorLabel: 'रंग',
    selectColor: 'रंग चुनें:',
    colorsAvailable: 'रंग',
    sizeLabel: 'साइज़',
    gentleCare: 'सामान्य देखभाल',
    policyCardTitle: 'रिटर्न, रिप्लेसमेंट और शिपिंग नीति',
    codAvailableOn: (amt: number) =>
      amt <= 0 ? 'सभी ऑर्डर पर COD उपलब्ध' : `₹${amt}+ के ऑर्डर पर COD उपलब्ध`,
    addToCart: 'कार्ट में जोड़ें',
    reviewsTitle: 'ग्राहक रेटिंग और रिव्यू',
    verifiedBuyer: 'सत्यापित खरीदार',
    customerPhotos: 'ग्राहकों की असली फोटो',
    allReviewsFilter: 'सभी रिव्यू',
    withPhotosFilter: 'फोटो के साथ',
    addPhotosOptional: 'प्रोडक्ट फोटो जोड़ें (अधिकतम 3)',
    uploadingPhotos: 'फोटो तैयार हो रही हैं...',
    photoLimitMsg: 'एक रिव्यू में अधिकतम 3 फोटो जोड़ सकते हैं',
    star5: '5 स्टार — बेहतरीन',
    star4: '4 स्टार — अच्छा',
    star3: '3 स्टार — ठीक-ठाक',
    star2: '2 स्टार — औसत से कम',
    star1: '1 स्टार — खराब',
    writeReviewPlaceholder: 'प्रोडक्ट के बारे में अपना अनुभव लिखें...',
    postReview: 'रिव्यू भेजें',
    noReviewsYet: 'अभी कोई रिव्यू नहीं है। सबसे पहले रिव्यू दें।',
    noPhotoReviewsYet: 'अभी फोटो वाला कोई रिव्यू नहीं है।',
    // Cart Drawer
    cartTitle: 'आपका कार्ट और चेकआउट',
    cartEmpty: 'आपका कार्ट खाली है',
    cartEmptyHint: 'शुरुआत करने के लिए ₹9, ₹29 या ₹49 के होलसेल प्रोडक्ट जोड़ें',
    loggedInCustomer: 'लॉगिन ग्राहक',
    switchUser: 'बदलें',
    nameMobileRequired: 'नाम और मोबाइल ज़रूरी है',
    quickLoginToOrder: 'ऑर्डर करने के लिए जल्दी लॉगिन करें',
    deliveryContactAddress: 'डिलीवरी संपर्क और पता *',
    receiverName: 'प्राप्तकर्ता का नाम *',
    mobile10Digit: '10-अंकों का मोबाइल नंबर *',
    flatHouse: 'फ्लैट / मकान नंबर / बिल्डिंग *',
    streetArea: 'गली / मोहल्ला / कॉलोनी / सेक्टर *',
    landmarkOptional: 'आस-पास की पहचान (वैकल्पिक)',
    cityTown: 'शहर / कस्बा *',
    state: 'राज्य *',
    pincode6Digit: '6-अंकों का पिनकोड *',
    savedAddressesTitle: 'सहेजे गए पते (Saved Addresses)',
    addNewAddressBtn: '+ नया पता जोड़ें',
    saveAddressBtn: 'पता सेव करें और चुनें',
    addressSavedMsg: 'पता आपके मोबाइल नंबर पर सेव हो गया!',
    addressDeletedMsg: 'सहेजा गया पता हटाया गया',
    deliverHereTag: 'चुना गया',
    homeLabel: 'घर (Home)',
    workLabel: 'ऑफिस (Work)',
    otherLabel: 'अन्य (Other)',
    noSavedAddressesHint: 'अभी कोई पता सेव नहीं है। नीचे नया पता भरें — यह आपके मोबाइल नंबर पर सेव रहेगा।',
    cancelBtn: 'रद्द करें',
    notifyMeBtn: 'स्टॉक आने पर बताएं',
    notifyMeLongBtn: 'स्टॉक आने पर नोटिफाई करें (Notify Me)',
    notifyMeSavedBtn: 'अलर्ट सेट हो गया ✓',
    notifyMeModalTitle: 'स्टॉक आने का अलर्ट पाएं',
    notifyMeModalHint: 'अपना नाम और 10-अंकों का मोबाइल नंबर डालें — यह प्रोडक्ट स्टॉक में आते ही आपको सूचना मिल जाएगी!',
    notifyMeSubmitBtn: 'सेव करें और अलर्ट पाएं',
    notifyMeSuccessMsg: 'आपकी रुचि दर्ज हो गई है! स्टॉक आते ही आपको अलर्ट मिलेगा।',
    applyCouponCode: 'कूपन कोड लागू करें',
    applyBtn: 'लागू करें',
    invalidCoupon: 'अमान्य या निष्क्रिय कूपन कोड।',
    minOrderCoupon: (min: number, code: string) =>
      `${code} के लिए न्यूनतम ऑर्डर ₹${min} होना चाहिए।`,
    appliedCouponMsg: (code: string, disc: number) => `${code} लागू हुआ: ₹${disc} की छूट!`,
    upiOnlyCouponErr: (code: string) =>
      `${code} कूपन केवल ऑनलाइन पेमेंट (UPI / कार्ड / नेटबैंकिंग) पर लागू होता है। छूट पाने के लिए ऑनलाइन पेमेंट चुनें।`,
    upiOnlyCouponTag: 'केवल ऑनलाइन पेमेंट',
    upiCouponHint: (code: string, disc: number) =>
      `Razorpay से ऑनलाइन पेमेंट करें और ${code} से ₹${disc} अतिरिक्त बचाएं`,
    codPausedUpiCoupon: (code: string, disc: number) =>
      `${code} (₹${disc} छूट) केवल ऑनलाइन पेमेंट पर वैध है — COD पर लागू नहीं होगा।`,
    oncePerCustomerTag: '1 बार प्रति नंबर',
    firstOrderOnlyTag: 'सिर्फ पहले ऑर्डर पर',
    couponUsedBadge: 'इस्तेमाल हो चुका',
    couponAlreadyUsedErr: (code: string) =>
      `आप इस मोबाइल नंबर से ${code} कूपन पहले ही इस्तेमाल कर चुके हैं — एक कस्टमर इसे सिर्फ 1 बार ही उपयोग कर सकता है।`,
    couponFirstOrderOnlyErr: (code: string) =>
      `${code} कूपन केवल नए कस्टमर के पहले ऑर्डर के लिए मान्य है — इस मोबाइल नंबर पर पहले से ऑर्डर मौजूद है।`,
    itemsSubtotal: 'प्रोडक्ट कुल मूल्य',
    shippingCharge: 'शिपिंग शुल्क',
    free: 'मुफ़्त',
    addMoreForFreeDelivery: (amt: number) => `मुफ़्त डिलीवरी के लिए ₹${amt} का और सामान जोड़ें`,
    couponDiscount: 'कूपन छूट',
    codHandlingFee: 'COD हैंडलिंग शुल्क',
    codExtraFeeBadge: (amt: number) => `+₹${amt} COD शुल्क`,
    saveOnOnlineBadge: (amt: number) => `₹${amt} COD शुल्क बचाएं`,
    joinWhatsappGroupBtn: 'WhatsApp डील्स ग्रुप से जुड़ें',
    payableAmount: 'कुल देय राशि',
    selectPaymentMode: 'भुगतान का माध्यम चुनें',
    upiQrPayment: 'ऑनलाइन पेमेंट (Razorpay)',
    upiQrHint: 'UPI, GPay, PhonePe, Paytm, कार्ड या नेटबैंकिंग से सुरक्षित भुगतान — तुरंत ऑर्डर कन्फर्म',
    enterUtrLabel: 'UPI UTR / ट्रांजेक्शन रेफरेंस नंबर दर्ज करें *',
    codLabel: 'कैश ऑन डिलीवरी (COD)',
    unlocked: 'उपलब्ध',
    minPrefix: 'न्यूनतम',
    codEligibleText: (sub: number, min: number, codFee = 0) =>
      min <= 0
        ? codFee > 0
          ? `सभी ऑर्डर पर उपलब्ध (+₹${codFee} COD शुल्क अपने आप जुड़ेगा)`
          : `सभी ऑर्डर पर उपलब्ध (कुल राशि ₹${sub})`
        : codFee > 0
        ? `योग्य (कुल राशि ₹${sub} ≥ ₹${min}) · +₹${codFee} COD शुल्क`
        : `योग्य (कुल राशि ₹${sub} ≥ ₹${min})`,
    codIneligibleText: (amt: number) => `COD चालू करने के लिए ₹${amt} का और सामान जोड़ें`,
    placingOrder: 'ऑर्डर बुक हो रहा है...',
    placeOrder: 'ऑर्डर कन्फर्म करें',
    payOnlineBtn: 'पेमेंट करें और ऑर्डर कन्फर्म करें',
    // UPI QR
    payExact: 'सटीक भुगतान:',
    scanAndPay: 'स्कैन और पे',
    generatingQr: 'QR बन रहा है...',
    upiIdLabel: 'UPI आईडी:',
    copy: 'कॉपी',
    copied: 'कॉपी हो गया',
    upiAppsHint: 'Google Pay, PhonePe, Paytm और BHIM पर काम करता है',
    // Policy Modal
    returnReplacementPolicy: 'रिटर्न और रिप्लेसमेंट नीति',
    shippingDeliveryPolicy: 'शिपिंग और डिलीवरी नीति',
    // Customer Modal
    myAccountOrders: 'मेरा अकाउंट और ऑर्डर',
    quickLoginTitle: 'त्वरित लॉगिन (नाम और मोबाइल)',
    quickLoginInfo:
      'अपना पूरा नाम और 10-अंकों का मोबाइल नंबर दर्ज करें। डिलीवरी का पता चेकआउट के समय लिया जाएगा।',
    fullName: 'पूरा नाम *',
    enterFullName: 'अपना पूरा नाम लिखें',
    mobileNumberLabel: '10-अंकों का मोबाइल नंबर *',
    continueBtn: 'आगे बढ़ें',
    loggedInLabel: 'लॉगिन है',
    logout: 'लॉगआउट',
    myOrdersReturnsInvoices: 'मेरे ऑर्डर, रिटर्न और इनवॉइस',
    noOrdersFound: 'इस मोबाइल नंबर पर कोई ऑर्डर नहीं मिला।',
    cancelledByAdmin: 'एडमिन द्वारा रद्द',
    orderCancelled: 'ऑर्डर रद्द',
    qtyLabel: 'मात्रा:',
    deliveryAddress: 'डिलीवरी का पता',
    notProvided: 'उपलब्ध नहीं',
    liveOrderTracking: 'लाइव ऑर्डर ट्रैकिंग',
    dispatched: 'डिस्पैच समय:',
    stepOrdered: 'ऑर्डर हुआ',
    stepConfirmed: 'कन्फर्म',
    stepShipped: 'शिप्ड',
    stepOutForDelivery: 'डिलीवरी के लिए निकला',
    stepDelivered: 'डिलीवरी',
    orderPlacedHead: 'ऑर्डर प्राप्त हुआ',
    orderConfirmedHead: 'ऑर्डर कन्फर्म हो गया',
    orderShippedHead: 'ऑर्डर शिप हो गया',
    orderDeliveredHead: 'डिलीवर हो गया',
    deliveryByPrefix: 'अनुमानित डिलीवरी:',
    deliveredOnPrefix: 'डिलीवरी दिनांक:',
    bubblePending: 'ऑर्डर मिला!',
    bubbleConfirmed: 'जल्द शिप होगा!',
    bubbleShipped: 'रास्ते में है!',
    bubbleDelivered: 'डिलीवर हुआ!',
    viewProductReviewsHint: 'प्रोडक्ट और अपना रिव्यू देखने के लिए टैप करें',
    similarProductsTitle: 'मिलते-जुलते प्रोडक्ट (Similar Products)',
    relatedProductsTitle: 'इसी से जुड़े और वैरायटी प्रोडक्ट',
    relatedProductsHint: 'बेहतर विकल्प और मिलते-जुलते प्रोडक्ट्स देखें',
    deliveryAppCourier: 'डिलीवरी ऐप / कूरियर:',
    trackingAwbId: 'ट्रैकिंग / AWB आईडी:',
    trackingCopied: 'ट्रैकिंग आईडी कॉपी हो गई!',
    copyFailedManual: 'कॉपी नहीं हो सकी — आईडी को हाथ से चुनें',
    trackLive: 'लाइव ट्रैक करें',
    parcelDispatchedShortly: 'पार्सल डिस्पैच हो गया है — कूरियर ट्रैकिंग आईडी जल्द ही दिखेगी।',
    trackingAfterDispatch: 'जैसे ही आपका ऑर्डर डिस्पैच होगा, ट्रैकिंग विवरण यहाँ दिखाई देगा।',
    reasonLabel: 'कारण:',
    cancelledByAdminDesc: 'एडमिन द्वारा रद्द किया गया।',
    cancelledByCustomerDesc: 'ग्राहक द्वारा रद्द किया गया।',
    returnRejected: 'रिटर्न अस्वीकृत',
    returnInstructions: 'रिटर्न निर्देश',
    deliveredLabel: 'डिलीवर हो गया',
    helpReturn: 'सहायता और रिटर्न',
    supportTicketLabel: 'सपोर्ट टिकट:',
    adminReplied: 'एडमिन ने उत्तर दिया',
    openStatus: 'सक्रिय',
    yourQuery: 'आपका सवाल:',
    adminReply: 'एडमिन का जवाब:',
    waitingAdminReply: 'एडमिन के जवाब की प्रतीक्षा है...',
    reasonToCancel: (id: string) => `${id} को रद्द करने का कारण:`,
    cancelReasonPlaceholder: 'जैसे: गलती से ऑर्डर हो गया',
    confirmCancel: 'रद्द करना कन्फर्म करें',
    close: 'बंद करें',
    ratePrefix: 'प्रोडक्ट रिव्यू दें:',
    selectItemToReview: 'रिव्यू के लिए प्रोडक्ट चुनें:',
    deliveredReviewPromptTitle: 'ऑर्डर डिलीवर हो गया! फोटो के साथ रिव्यू दें',
    deliveredReviewPromptDesc:
      'प्रोडक्ट की असली फोटो और अनुभव साझा करें ताकि दूसरे ग्राहक भी देख सकें।',
    writePhotoReviewBtn: 'फोटो रिव्यू लिखें',
    alreadyReviewedTag: 'रिव्यू हो गया',
    feedbackPlaceholder: 'प्रोडक्ट की क्वालिटी, लुक और कीमत के बारे में लिखें...',
    submitRating: 'रिव्यू भेजें',
    totalLabel: 'कुल:',
    invoice: 'इनवॉइस',
    cancel: 'रद्द करें',
    rate: 'रिव्यू दें',
    helpSupportTitle: (id: string) => `सहायता और सपोर्ट · ${id}`,
    raiseTicketTitle: (id: string) => `टिकट दर्ज करें · ${id}`,
    orderReturnProofTitle: (id: string) => `ऑर्डर रिटर्न और प्रूफ अपलोड · ${id}`,
    deliveredOn: 'डिलीवरी की तारीख:',
    orderDelivered: 'ऑर्डर डिलीवर हुआ',
    raiseSupportOrReturnHint: 'नीचे सपोर्ट टिकट दर्ज करें या रिटर्न की पात्रता जांचें।',
    returnPolicyDays: (days: number) => `रिटर्न नीति (${days} दिन)`,
    raiseTicket: 'सपोर्ट टिकट दर्ज करें',
    orderReturn: 'ऑर्डर रिटर्न करें',
    returnPolicyStatus: 'रिटर्न नीति / स्थिति',
    issueType: 'समस्या का प्रकार',
    issueDelivery: 'डिलीवरी / पैकेज की समस्या',
    issueWrong: 'गलत / कम सामान',
    issueDamaged: 'क्षतिग्रस्त / खराब क्वालिटी',
    issueInvoice: 'इनवॉइस / पेमेंट पूछताछ',
    detailsMessage: 'विवरण / संदेश',
    describeIssue: 'अपनी समस्या विस्तार से लिखें...',
    submitTicket: 'टिकट सबमिट करें',
    returnWindowClosed: 'रिटर्न की समय सीमा समाप्त',
    storeReturnPolicyDays: (days: number) => `स्टोर रिटर्न नीति (${days} दिन)`,
    returnWindowLeft: (days: number, left: number) =>
      `रिटर्न नीति (${days} दिन की सीमा · ${left} दिन शेष)`,
    returnReasonLabel: 'रिटर्न का कारण',
    selectReturnReason: '-- रिटर्न का कारण चुनें --',
    reasonDamaged: 'क्षतिग्रस्त / खराब प्रोडक्ट',
    reasonWrong: 'गलत प्रोडक्ट / साइज़ / रंग',
    reasonMissing: 'सामान / एक्सेसरीज़ गायब हैं',
    reasonQuality: 'क्वालिटी उम्मीद के अनुसार नहीं',
    photo1Label: '1. फोटो 1 (सामने से) *',
    photo2Label: '2. फोटो 2 (पीछे / साइड से) *',
    photo3Label: '3. फोटो 3 (खराबी / टैग / विवरण) *',
    photo4Label: '4. फोटो 4 (बाहरी बॉक्स / पैकिंग) *',
    videoLabel: '5. प्रोडक्ट वीडियो (1 वीडियो अनिवार्य) *',
    additionalNote: 'अतिरिक्त नोट',
    optionalNote: 'वैकल्पिक नोट...',
    uploadingProof: 'प्रूफ अपलोड हो रहा है...',
    submitReturnRequest: 'रिटर्न रिक्वेस्ट भेजें (4 फोटो + 1 वीडियो)',
    selectReturnReasonErr: 'कृपया रिटर्न का कारण चुनें।',
    proofRequiredErr: 'रिटर्न सबमिट करने के लिए सभी 4 फोटो और 1 प्रोडक्ट वीडियो अनिवार्य हैं।',
    // Invoice Modal
    invoiceModalTitle: 'टैक्स / होलसेल इनवॉइस',
    pdfDownloaded: 'PDF डाउनलोड हो गया!',
    downloadPdf: 'PDF डाउनलोड करें',
    printInvoice: 'प्रिंट / PDF सेव करें',
    // Refer & Earn + Wallet
    walletBalanceLabel: 'शॉपिंग वॉलेट',
    useWalletBalanceLabel: (avail: number) => `वॉलेट बैलेंस इस्तेमाल करें (उपलब्ध: ₹${avail})`,
    walletDiscountLabel: 'शॉपिंग वॉलेट उपयोग',
    referBannerTitle: (amt: number) => `दोस्त को रेफर करें और ₹${amt} शॉपिंग वॉलेट पाएं!`,
    referBannerSub: (amt: number) =>
      `दोस्त को लिंक भेजें — उन्हें पहले ऑर्डर पर WELCOME20 + ZIVO50 + ONLINE30 से ₹100 तक छूट मिलेगी, और उनका ऑर्डर डिलीवर होते ही आपके वॉलेट में ₹${amt} जुड़ जाएंगे!`,
    referNowBtn: 'रेफर करें',
    howItWorksBtn: 'कैसे काम करता है?',
    referModalTitle: (amt: number) => `रेफर करें और ₹${amt} वॉलेट पाएं`,
    // Toast messages
    langSwitchedToast: 'भाषा हिन्दी में बदल दी गई है',
  },
} as const;
