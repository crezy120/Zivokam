import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Layers,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { Product, StoreSettings } from '../types/store';
import {
  buildProductShareUrl,
  compressReviewPhotoToDataUrl,
  decodeProductSpec,
  formatDateIN,
  getRelatedProducts,
  shareWithFriend,
} from '../utils/vault';
import { AppLang, localizeCategoryName, UI_DICT } from '../utils/i18n';
import { SafeImage } from './SafeImage';
import { TintedProductImage } from './common/TintedProductImage';
import { LiveTrialRoomModal } from './LiveTrialRoomModal';
import { isFashionTryOnEligible } from '../utils/tryOnCutout';

interface ProductDetailModalProps {
  product: Product | null;
  allProducts?: Product[];
  initialColorId?: string;
  settings: StoreSettings;
  lang?: AppLang;
  isNotified?: boolean;
  notifyCount?: number;
  onRequestNotify?: (product: Product) => void;
  onSelectProduct?: (product: Product) => void;
  onFilterBySeller?: (sellerId: string) => void;
  onClose: () => void;
  onAddToCart: (
    productId: string,
    qty: number,
    goToCart: boolean,
    options?: { size?: string; color?: string; colorHex?: string; image?: string }
  ) => void;
  onSubmitReview: (
    productId: string,
    rating: number,
    comment: string,
    photos?: string[],
    orderId?: string
  ) => void;
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  allProducts = [],
  initialColorId,
  settings,
  lang = 'en',
  isNotified = false,
  notifyCount = 0,
  onRequestNotify,
  onSelectProduct,
  onFilterBySeller,
  onClose,
  onAddToCart,
  onSubmitReview,
  onToast,
}) => {
  const t = UI_DICT[lang];
  const modalBodyRef = useRef<HTMLDivElement | null>(null);
  const [selectedImage, setSelectedImage] = useState('');
  const [qty, setQty] = useState(1);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColorId, setSelectedColorId] = useState('');
  const [zoomOrigin, setZoomOrigin] = useState('center center');
  const [zoomScale, setZoomScale] = useState(1);
  const [mobileZoomed, setMobileZoomed] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewPhotos, setReviewPhotos] = useState<string[]>([]);
  const [compressingPhotos, setCompressingPhotos] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'photos'>('all');
  const [descExpanded, setDescExpanded] = useState(false);
  const [photoLightbox, setPhotoLightbox] = useState<{
    items: Array<{ src: string; user: string; rating: number; comment: string }>;
    index: number;
  } | null>(null);
  const [trialRoomOpen, setTrialRoomOpen] = useState(false);

  useEffect(() => {
    if (!product) return;
    const variants = product.color_variants || [];
    const matchedVariant =
      (initialColorId && variants.find((v) => v.id === initialColorId)) || variants[0] || null;
    setSelectedColorId(matchedVariant?.id || '');
    setSelectedImage(matchedVariant?.images?.[0] || product.images?.[0] || '');
    setQty(1);
    setSelectedSize(product.sizes?.[0] || '');
    setZoomOrigin('center center');
    setZoomScale(1);
    setMobileZoomed(false);
    setReviewRating(5);
    setReviewComment('');
    setReviewPhotos([]);
    setReviewFilter('all');
    setDescExpanded(false);
    setPhotoLightbox(null);
    setTrialRoomOpen(false);
    modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [product, initialColorId]);

  if (!product) return null;

  const { similarStrict, relatedAll } = getRelatedProducts(product, allProducts, 10);

  const colorVariants = product.color_variants || [];
  const activeColorVariant =
    colorVariants.find((v) => v.id === selectedColorId) || colorVariants[0] || null;
  const firstRealVariantImage =
    colorVariants.find((v) => v.images && v.images.length > 0)?.images || [];
  const baseProductImages =
    product.images?.length ? product.images : firstRealVariantImage;
  const activeUsesAutoTint = Boolean(
    activeColorVariant &&
      activeColorVariant.autoTint &&
      (!activeColorVariant.images || activeColorVariant.images.length === 0)
  );
  const activeTintHex = activeUsesAutoTint ? activeColorVariant?.hex || null : null;
  const images =
    activeColorVariant && activeColorVariant.images.length > 0
      ? activeColorVariant.images
      : baseProductImages.length
      ? baseProductImages
      : [''];
  const displayedImage =
    selectedImage && images.includes(selectedImage) ? selectedImage : images[0] || '';
  const discountPct =
    product.mrp > product.price
      ? Math.max(0, Math.round(((product.mrp - product.price) / product.mrp) * 100))
      : 0;
  const savings = Math.max(0, product.mrp - product.price);
  const soldOut = Number(product.stock) <= 0;
  const policyText =
    product.return_policy && product.return_policy.trim()
      ? product.return_policy
      : settings.returnPolicy;
  const canTryOnLive = isFashionTryOnEligible(product);

  const handleDesktopZoomMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (window.innerWidth < 768) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin(`${x}% ${y}%`);
    setZoomScale(1.85);
  };

  const resetZoom = () => {
    setMobileZoomed(false);
    setZoomOrigin('center center');
    setZoomScale(1);
  };

  const handleMobileZoomToggle = (e: React.MouseEvent<HTMLDivElement>) => {
    if (window.innerWidth >= 768) return;
    if (!mobileZoomed) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      setZoomOrigin(`${x}% ${y}%`);
      setZoomScale(1.75);
      setMobileZoomed(true);
    } else {
      resetZoom();
    }
  };

  const handleReviewPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const remaining = Math.max(0, 3 - reviewPhotos.length);
    if (remaining <= 0) {
      onToast?.(t.photoLimitMsg, 'info');
      return;
    }
    setCompressingPhotos(true);
    const chosen = files.slice(0, remaining);
    const compressed = await Promise.all(chosen.map((f) => compressReviewPhotoToDataUrl(f, 640)));
    setReviewPhotos((prev) => [...prev, ...compressed.filter(Boolean)].slice(0, 3));
    setCompressingPhotos(false);
    if (files.length > remaining) {
      onToast?.(t.photoLimitMsg, 'info');
    }
  };

  const handleReviewFormSubmit = () => {
    if (!reviewComment.trim() && reviewPhotos.length === 0) return;
    const fallbackText =
      lang === 'hi' ? 'बढ़िया प्रोडक्ट!' : 'Great product!';
    onSubmitReview(
      product.id,
      reviewRating,
      reviewComment.trim() || fallbackText,
      reviewPhotos
    );
    setReviewComment('');
    setReviewPhotos([]);
  };

  const allReviews = product.reviews || [];
  const totalReviews = allReviews.length;
  const avgRating =
    totalReviews > 0
      ? (
          allReviews.reduce((sum, r) => sum + (Number(r.rating) || 5), 0) / totalReviews
        ).toFixed(1)
      : null;

  const allCustomerPhotos = allReviews.flatMap((r) =>
    (r.photos || []).filter(Boolean).map((src) => ({
      src,
      user: r.user,
      rating: Number(r.rating) || 5,
      comment: r.comment,
    }))
  );

  const visibleReviews =
    reviewFilter === 'photos'
      ? allReviews.filter((r) => Array.isArray(r.photos) && r.photos.length > 0)
      : allReviews;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl max-w-4xl w-full overflow-hidden shadow-2xl animate-modal my-auto max-h-[94vh] flex flex-col border border-slate-200">
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-100 bg-slate-50">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <span className="text-brand font-bold">
              {product.main_category
                ? localizeCategoryName(product.main_category, lang)
                : t.catalogFallback}
            </span>
            <span aria-hidden="true">/</span>
            <span>{product.sub_category || t.generalFallback}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={async () => {
                const url = buildProductShareUrl(product.id);
                const res = await shareWithFriend({
                  title: `${product.title} — ${settings.storeName}`,
                  text:
                    lang === 'hi'
                      ? `${settings.storeName} पर "${product.title}" सिर्फ ₹${product.price}${product.mrp > product.price ? ` (MRP ₹${product.mrp})` : ''} में देखें!`
                      : `Check out "${product.title}" at ₹${product.price}${product.mrp > product.price ? ` (MRP ₹${product.mrp})` : ''} on ${settings.storeName}!`,
                  url,
                });
                if (res === 'copied') {
                  onToast?.(
                    lang === 'hi'
                      ? 'प्रोडक्ट लिंक कॉपी हो गया! अपने दोस्त के साथ शेयर करें।'
                      : 'Product link copied! Share it with your friend.',
                    'success'
                  );
                } else if (res === 'shared') {
                  onToast?.(lang === 'hi' ? 'प्रोडक्ट शेयर किया गया!' : 'Product shared!', 'success');
                } else if (res === 'failed') {
                  onToast?.(
                    lang === 'hi'
                      ? 'शेयर करने के लिए एड्रेस बार से लिंक कॉपी करें'
                      : 'Copy link from browser address bar to share',
                    'error'
                  );
                }
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{t.share}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="p-2 rounded-xl hover:bg-slate-200 text-slate-600 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div ref={modalBodyRef} className="overflow-y-auto p-4 sm:p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            {/* Left Gallery & Zoom */}
            <div className="space-y-3 md:sticky md:top-0">
              <div
                onMouseMove={handleDesktopZoomMove}
                onMouseLeave={resetZoom}
                onClick={handleMobileZoomToggle}
                className="zoom-viewport relative aspect-square rounded-2xl bg-white border border-slate-200 flex items-center justify-center cursor-zoom-in overflow-hidden"
              >
                <div
                  className="w-full h-full flex items-center justify-center transition-transform duration-200 ease-out"
                  style={{
                    transformOrigin: zoomOrigin,
                    transform: `scale(${zoomScale})`,
                  }}
                >
                  <TintedProductImage
                    key={`${displayedImage || 'main-img'}-${activeTintHex || 'orig'}`}
                    src={displayedImage}
                    tintHex={activeTintHex}
                    alt={product.title}
                    fallbackLabel={product.title}
                    className="w-full h-full object-contain p-1.5"
                  />
                </div>
                {discountPct > 0 && (
                  <span className="absolute top-3 left-3 bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-lg">
                    {discountPct}% {t.offLabel}
                  </span>
                )}
              </div>

              {images.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {images.map((url, idx) => (
                    <button
                      type="button"
                      key={`${url}-${idx}`}
                      onClick={() => {
                        setSelectedImage(url);
                        resetZoom();
                      }}
                      className={`w-14 h-14 rounded-xl border-2 bg-white overflow-hidden shrink-0 transition ${
                        displayedImage === url ? 'border-brand' : 'border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <TintedProductImage
                        src={url}
                        tintHex={activeTintHex}
                        alt={`${product.title} ${idx + 1}`}
                        className="w-full h-full object-contain p-0.5"
                      />
                    </button>
                  ))}
                </div>
              )}
              <p className="text-[11px] text-slate-400 text-center">{t.zoomHint}</p>

              {canTryOnLive && (
                <button
                  type="button"
                  onClick={() => setTrialRoomOpen(true)}
                  className="group w-full text-left p-3.5 rounded-2xl bg-slate-950 hover:bg-slate-900 border border-slate-800 text-white flex items-center justify-between gap-3 shadow-md transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0 group-hover:scale-105 transition-transform">
                      <Camera className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">
                          {lang === 'hi'
                            ? 'Apna Kapda Trial Karein!'
                            : 'Try This Look Live!'}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                        {lang === 'hi'
                          ? 'Sochna kya? Circle mein khade ho jao aur live mirror mein color try karo.'
                          : 'Why guess? Stand in the circle & check colors in your front mirror.'}
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1.5 rounded-xl bg-white text-slate-950 text-[11px] font-extrabold shrink-0 whitespace-nowrap group-hover:bg-emerald-300 transition">
                    {lang === 'hi' ? 'Trial Kholo' : 'Try On'}
                  </span>
                </button>
              )}

              {similarStrict.length > 0 && onSelectProduct && (
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-brand" />
                    <span>
                      {similarStrict.length} {t.similarProductsTitle}
                    </span>
                  </p>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {similarStrict.map((sim, idx) => (
                      <button
                        type="button"
                        key={`${sim.id}-${idx}`}
                        onClick={() => onSelectProduct(sim)}
                        title={`${sim.title} — ₹${sim.price}`}
                        className="group w-14 shrink-0 text-left space-y-1"
                      >
                        <div className="w-14 h-14 rounded-xl border border-slate-200 group-hover:border-brand bg-white overflow-hidden transition p-0.5">
                          <SafeImage
                            src={sim.color_variants?.[0]?.images?.[0] || sim.images?.[0] || ''}
                            alt={sim.title}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <p className="text-[10px] font-bold text-slate-800 group-hover:text-brand text-center tabular-nums truncate">
                          ₹{sim.price}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right Purchase & Specs */}
            <div className="flex flex-col justify-between space-y-4">
              <div className="space-y-3.5">
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
                  {product.title}
                </h2>
                {product.sellerId && product.sellerShopName && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                    <span>{lang === 'hi' ? 'विक्रेता:' : 'Sold by:'}</span>
                    {onFilterBySeller ? (
                      <button
                        type="button"
                        onClick={() => {
                          onFilterBySeller(product.sellerId!);
                          onClose();
                        }}
                        className="font-bold text-brand hover:underline"
                      >
                        {product.sellerShopName}
                      </button>
                    ) : (
                      <strong className="text-slate-900">{product.sellerShopName}</strong>
                    )}
                    <span className="text-slate-300">·</span>
                    <span className="text-emerald-700 font-semibold">
                      {lang === 'hi' ? 'ZIVOKAM सत्यापित डिलीवरी' : 'ZIVOKAM Fulfilled Delivery'}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-baseline gap-2.5 pb-3 border-b border-slate-100 tabular-nums">
                  <span className="text-2xl sm:text-3xl font-extrabold text-brand">
                    ₹{product.price}
                  </span>
                  {product.mrp > product.price && (
                    <span className="text-sm text-slate-400 line-through">₹{product.mrp}</span>
                  )}
                  {savings > 0 && (
                    <span className="text-xs font-semibold text-emerald-700">
                      {t.savePrefix} ₹{savings}
                    </span>
                  )}
                  <span
                    className={`ml-auto text-xs font-bold ${
                      soldOut
                        ? 'text-rose-700'
                        : Number(product.stock) <= 5
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {soldOut
                      ? t.outOfStock
                      : Number(product.stock) <= 5
                      ? `${lang === 'hi' ? 'सिर्फ' : 'Only'} ${product.stock} ${t.leftSuffix}`
                      : `${t.inStockPrefix} · ${product.stock} ${t.leftSuffix}`}
                  </span>
                </div>

                {colorVariants.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800">
                        {t.colorLabel}:{' '}
                        <strong className="text-slate-950">
                          {activeColorVariant?.name || ''}
                        </strong>
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                        {colorVariants.length} {t.colorsAvailable}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {colorVariants.map((cv) => {
                        const isSelected = activeColorVariant?.id === cv.id;
                        return (
                          <button
                            key={cv.id}
                            type="button"
                            onClick={() => {
                              setSelectedColorId(cv.id);
                              if (cv.images.length > 0) {
                                setSelectedImage(cv.images[0]);
                              } else if (product.images?.[0]) {
                                setSelectedImage(product.images[0]);
                              }
                              resetZoom();
                            }}
                            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${
                              isSelected
                                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                                : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-slate-400'
                            }`}
                          >
                            <span
                              className={`w-3.5 h-3.5 rounded-full shrink-0 border ${
                                isSelected ? 'border-white/70' : 'border-slate-300'
                              }`}
                              style={{ backgroundColor: cv.hex }}
                            />
                            <span>{cv.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {product.sizes && product.sizes.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-slate-800 block">
                      {t.availableOptions}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {product.sizes.map((sz, idx) => (
                        <button
                          type="button"
                          key={`${sz}-${idx}`}
                          onClick={() => setSelectedSize(sz)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
                            selectedSize === sz
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-slate-400'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setDescExpanded((prev) => !prev)}
                    aria-expanded={descExpanded}
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-100/80 transition"
                  >
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-brand shrink-0" />
                      <span>{t.productDescription}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-brand shrink-0">
                      <span>{descExpanded ? t.hideDescription : t.viewDescription}</span>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          descExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </span>
                  </button>
                  {descExpanded && (
                    <div className="px-3.5 pb-3 pt-2 border-t border-slate-200 bg-white">
                      <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                        {product.description || t.defaultProdDesc}
                      </p>
                    </div>
                  )}
                </div>

                {(() => {
                  const s1 = decodeProductSpec(product.material, t.material);
                  const s2 = decodeProductSpec(product.dimensions, t.fitSize);
                  const s3 = decodeProductSpec(product.care, t.care);
                  const specs = [s1, s2, s3].filter((item) => item.value.trim().length > 0);
                  if (specs.length === 0) return null;
                  return (
                    <div
                      className={`grid grid-cols-1 ${
                        specs.length === 2
                          ? 'sm:grid-cols-2'
                          : specs.length >= 3
                          ? 'sm:grid-cols-3'
                          : ''
                      } gap-2 text-xs pt-1`}
                    >
                      {specs.map((spec, idx) => (
                        <div
                          key={`${spec.label}-${idx}`}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 min-w-0"
                        >
                          <span className="text-[11px] font-medium text-slate-500 block break-words">
                            {spec.label}
                          </span>
                          <span className="font-semibold text-slate-800 mt-0.5 block break-words leading-snug">
                            {spec.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                })()}

                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                  <h3 className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                    <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                    <span>{t.policyCardTitle}</span>
                  </h3>
                  <p className="text-xs text-amber-900 leading-relaxed">{policyText}</p>
                  <p className="text-[11px] font-medium text-amber-950 pt-1 border-t border-amber-200/80">
                    {settings.shippingPolicy} ·{' '}
                    {t.codAvailableOn(settings.codUnlockAll !== false ? 0 : settings.codMinAmount)}
                  </p>
                </div>
              </div>

              {/* Quantity & Actions */}
              {soldOut && onRequestNotify ? (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <button
                    type="button"
                    onClick={() => onRequestNotify(product)}
                    className={`w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition ${
                      isNotified
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    {isNotified ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>{t.notifyMeSavedBtn}</span>
                      </>
                    ) : (
                      <>
                        <BellRing className="w-4 h-4 text-amber-400" />
                        <span>{t.notifyMeLongBtn}</span>
                      </>
                    )}
                  </button>
                  {notifyCount > 0 && (
                    <p className="text-[11px] font-semibold text-slate-500 text-center flex items-center justify-center gap-1">
                      <Bell className="w-3 h-3 text-brand" />
                      <span>
                        {lang === 'hi'
                          ? `${notifyCount} ग्राहक स्टॉक आने का इंतज़ार कर रहे हैं`
                          : `${notifyCount} shopper${notifyCount > 1 ? 's' : ''} waiting for restock`}
                      </span>
                    </p>
                  )}
                </div>
              ) : (
                <div className="pt-3 border-t border-slate-100 flex items-center gap-2.5">
                  <div className="flex items-center border border-slate-300 rounded-xl bg-slate-50">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="px-3.5 py-2.5 font-bold text-slate-700 hover:text-brand"
                    >
                      −
                    </button>
                    <span className="px-3 font-bold text-sm tabular-nums">{qty}</span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                      className="px-3.5 py-2.5 font-bold text-slate-700 hover:text-brand"
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={soldOut}
                    onClick={() => {
                      onAddToCart(product.id, qty, false, {
                        size: selectedSize || product.sizes?.[0] || '',
                        color: activeColorVariant?.name || '',
                        colorHex: activeColorVariant?.hex || '',
                        image:
                          activeColorVariant?.images?.[0] ||
                          displayedImage ||
                          product.images?.[0] ||
                          '',
                      });
                      onClose();
                    }}
                    className="flex-1 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs sm:text-sm transition whitespace-nowrap"
                  >
                    {t.addToCart}
                  </button>
                  <button
                    type="button"
                    disabled={soldOut}
                    onClick={() => {
                      onAddToCart(product.id, qty, true, {
                        size: selectedSize || product.sizes?.[0] || '',
                        color: activeColorVariant?.name || '',
                        colorHex: activeColorVariant?.hex || '',
                        image:
                          activeColorVariant?.images?.[0] ||
                          displayedImage ||
                          product.images?.[0] ||
                          '',
                      });
                      onClose();
                    }}
                    className="flex-1 py-3 px-4 rounded-xl bg-brand disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs sm:text-sm transition whitespace-nowrap"
                  >
                    {t.buyNow}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Reviews */}
          <div className="border-t border-slate-200 pt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                  <span>{t.reviewsTitle}</span>
                </h3>
                {totalReviews > 0 && (
                  <p className="text-xs text-slate-500 tabular-nums">
                    <span className="font-bold text-slate-900">{avgRating} ★</span>
                    <span aria-hidden="true"> · </span>
                    <span>
                      {totalReviews}{' '}
                      {lang === 'hi'
                        ? 'रिव्यू'
                        : totalReviews === 1
                        ? 'Review'
                        : 'Reviews'}
                    </span>
                    {allCustomerPhotos.length > 0 && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>
                          {allCustomerPhotos.length} {t.customerPhotos}
                        </span>
                      </>
                    )}
                  </p>
                )}
              </div>

              {totalReviews > 0 && allCustomerPhotos.length > 0 && (
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => setReviewFilter('all')}
                    className={`px-3 py-1 rounded-md font-semibold transition ${
                      reviewFilter === 'all'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.allReviewsFilter} ({totalReviews})
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewFilter('photos')}
                    className={`px-3 py-1 rounded-md font-semibold transition ${
                      reviewFilter === 'photos'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.withPhotosFilter} (
                    {allReviews.filter((r) => r.photos && r.photos.length > 0).length})
                  </button>
                </div>
              )}
            </div>

            {/* Customer Photos Gallery Strip */}
            {allCustomerPhotos.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-brand" />
                  <span>
                    {t.customerPhotos} ({allCustomerPhotos.length})
                  </span>
                </p>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {allCustomerPhotos.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setPhotoLightbox({ items: allCustomerPhotos, index: idx })
                      }
                      className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-xl overflow-hidden border border-slate-200 hover:border-brand transition bg-slate-100"
                    >
                      <img
                        src={item.src}
                        alt={`Customer photo by ${item.user}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Add Review Composer */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
                >
                  <option value={5}>{t.star5}</option>
                  <option value={4}>{t.star4}</option>
                  <option value={3}>{t.star3}</option>
                  <option value={2}>{t.star2}</option>
                  <option value={1}>{t.star1}</option>
                </select>
                <input
                  type="text"
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleReviewFormSubmit();
                  }}
                  placeholder={t.writeReviewPlaceholder}
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 bg-white outline-none focus:border-brand"
                />
                <button
                  type="button"
                  disabled={compressingPhotos}
                  onClick={handleReviewFormSubmit}
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold transition"
                >
                  {t.postReview}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-semibold inline-flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-brand" />
                  <span>
                    {compressingPhotos
                      ? t.uploadingPhotos
                      : `${t.addPhotosOptional} (${reviewPhotos.length}/3)`}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={compressingPhotos || reviewPhotos.length >= 3}
                    onChange={handleReviewPhotoChange}
                    className="sr-only"
                  />
                </label>

                {reviewPhotos.map((src, idx) => (
                  <div
                    key={idx}
                    className="relative w-12 h-12 rounded-lg overflow-hidden border border-slate-300 bg-white"
                  >
                    <img
                      src={src}
                      alt={`Selected review photo ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setReviewPhotos((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove photo"
                      className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-slate-900/80 text-white text-[10px] flex items-center justify-center"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Review List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1">
              {visibleReviews.length > 0 ? (
                visibleReviews.map((r, idx) => {
                  const rPhotos = (r.photos || []).filter(Boolean);
                  return (
                    <div
                      key={`${r.id || 'rev'}-${idx}`}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900">{r.user}</span>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                            {(r.verifiedPurchase || r.orderId) && (
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>{t.verifiedBuyer}</span>
                              </span>
                            )}
                            {(r.verifiedPurchase || r.orderId) && r.createdAt && (
                              <span aria-hidden="true">·</span>
                            )}
                            {r.createdAt && <span>{formatDateIN(r.createdAt)}</span>}
                          </div>
                        </div>
                        <span className="text-amber-500 font-bold shrink-0">
                          {'★'.repeat(Number(r.rating) || 5)}
                        </span>
                      </div>

                      <p className="text-slate-700 leading-relaxed">{r.comment}</p>

                      {rPhotos.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {rPhotos.map((src, pIdx) => {
                            const lbIndex = allCustomerPhotos.findIndex((x) => x.src === src);
                            return (
                              <button
                                key={pIdx}
                                type="button"
                                onClick={() =>
                                  setPhotoLightbox({
                                    items:
                                      lbIndex >= 0
                                        ? allCustomerPhotos
                                        : rPhotos.map((pSrc) => ({
                                            src: pSrc,
                                            user: r.user,
                                            rating: Number(r.rating) || 5,
                                            comment: r.comment,
                                          })),
                                    index: lbIndex >= 0 ? lbIndex : pIdx,
                                  })
                                }
                                className="w-16 h-16 rounded-lg overflow-hidden border border-slate-300 hover:border-brand transition bg-white"
                              >
                                <img
                                  src={src}
                                  alt={`Review photo ${pIdx + 1} by ${r.user}`}
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-slate-400 italic col-span-2">
                  {reviewFilter === 'photos' ? t.noPhotoReviewsYet : t.noReviewsYet}
                </p>
              )}
            </div>
          </div>

          {/* People Also Viewed / Related Variety Carousel */}
          {relatedAll.length > 0 && onSelectProduct && (
            <div className="border-t border-slate-200 pt-5 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {t.relatedProductsTitle}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {t.relatedProductsHint}
                  </p>
                </div>
              </div>

              <div className="flex items-stretch gap-3 overflow-x-auto pb-2 snap-x">
                {relatedAll.map((rel, idx) => {
                  const relOutOfStock = Number(rel.stock) <= 0;
                  const relDiscount =
                    rel.mrp > rel.price
                      ? Math.max(0, Math.round(((rel.mrp - rel.price) / rel.mrp) * 100))
                      : 0;
                  const relRevCount = rel.reviews?.length || 0;
                  const relRating =
                    relRevCount > 0
                      ? (
                          (rel.reviews || []).reduce(
                            (acc, r) => acc + (Number(r.rating) || 5),
                            0
                          ) / relRevCount
                        ).toFixed(1)
                      : null;

                  return (
                    <div
                      key={`${rel.id}-${idx}`}
                      onClick={() => onSelectProduct(rel)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectProduct(rel);
                        }
                      }}
                      className="w-36 sm:w-44 shrink-0 snap-start rounded-xl border border-slate-200 bg-white hover:border-brand hover:shadow-md transition overflow-hidden flex flex-col justify-between cursor-pointer group"
                    >
                      <div>
                        <div className="relative aspect-square bg-slate-50 border-b border-slate-100 p-2 flex items-center justify-center overflow-hidden">
                          <SafeImage
                            src={rel.color_variants?.[0]?.images?.[0] || rel.images?.[0] || ''}
                            alt={rel.title}
                            fallbackLabel={rel.title}
                            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                          />
                          {relDiscount > 0 && (
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                              {relDiscount}% {t.offLabel}
                            </span>
                          )}
                          {relOutOfStock && (
                            <span className="absolute inset-x-0 bottom-0 bg-slate-900/75 text-white text-[10px] font-bold text-center py-0.5">
                              {t.outOfStock}
                            </span>
                          )}
                        </div>

                        <div className="p-2.5 space-y-1">
                          <p className="text-[10px] font-semibold text-slate-400 truncate">
                            {rel.sub_category ||
                              (rel.main_category
                                ? localizeCategoryName(rel.main_category, lang)
                                : t.catalogFallback)}
                          </p>
                          <p className="text-xs font-bold text-slate-800 line-clamp-2 leading-snug group-hover:text-brand transition">
                            {rel.title}
                          </p>
                        </div>
                      </div>

                      <div className="px-2.5 pb-2.5 pt-1 space-y-1.5">
                        <div className="flex items-baseline gap-1.5 flex-wrap tabular-nums">
                          <span className="text-sm font-extrabold text-slate-900">
                            ₹{rel.price}
                          </span>
                          {rel.mrp > rel.price && (
                            <span className="text-[11px] text-slate-400 line-through">
                              ₹{rel.mrp}
                            </span>
                          )}
                          {relRating && (
                            <span className="ml-auto inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                              <span>{relRating}</span>
                              <span>★</span>
                            </span>
                          )}
                        </div>

                        {!relOutOfStock && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const firstColor = rel.color_variants?.[0];
                              onAddToCart(rel.id, 1, false, {
                                size: rel.sizes?.[0] || '',
                                color: firstColor?.name || '',
                                colorHex: firstColor?.hex || '',
                                image: firstColor?.images?.[0] || rel.images?.[0] || '',
                              });
                            }}
                            className="w-full py-1.5 rounded-lg bg-slate-900 hover:bg-brand text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 transition"
                          >
                            <Plus className="w-3 h-3" />
                            <span>{t.addBtn.replace(/^\+\s*/, '')}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Customer Review Photo Lightbox */}
      {photoLightbox && photoLightbox.items[photoLightbox.index] && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPhotoLightbox(null);
          }}
        >
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between text-xs">
              <div className="min-w-0">
                <p className="font-bold truncate">
                  {photoLightbox.items[photoLightbox.index].user} ·{' '}
                  <span className="text-amber-400">
                    {'★'.repeat(photoLightbox.items[photoLightbox.index].rating)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPhotoLightbox(null)}
                aria-label={t.close}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center max-h-[65vh] overflow-hidden">
              <img
                src={photoLightbox.items[photoLightbox.index].src}
                alt={`Review by ${photoLightbox.items[photoLightbox.index].user}`}
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>
            <div className="p-4 space-y-3 text-xs">
              <p className="text-slate-700 leading-relaxed">
                {photoLightbox.items[photoLightbox.index].comment}
              </p>
              {photoLightbox.items.length > 1 && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={photoLightbox.index <= 0}
                    onClick={() =>
                      setPhotoLightbox((prev) =>
                        prev && prev.index > 0 ? { ...prev, index: prev.index - 1 } : prev
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 font-bold inline-flex items-center gap-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {photoLightbox.index + 1} / {photoLightbox.items.length}
                  </span>
                  <button
                    type="button"
                    disabled={photoLightbox.index >= photoLightbox.items.length - 1}
                    onClick={() =>
                      setPhotoLightbox((prev) =>
                        prev && prev.index < prev.items.length - 1
                          ? { ...prev, index: prev.index + 1 }
                          : prev
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 font-bold inline-flex items-center gap-1"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <LiveTrialRoomModal
        open={trialRoomOpen}
        product={product}
        settings={settings}
        lang={lang}
        selectedColorId={selectedColorId}
        selectedSize={selectedSize}
        onSelectColor={(variant) => {
          setSelectedColorId(variant.id);
          if (variant.images.length > 0) {
            setSelectedImage(variant.images[0]);
          } else if (product.images?.[0]) {
            setSelectedImage(product.images[0]);
          }
        }}
        onAddToCart={(opts) => {
          onAddToCart(product.id, qty, false, opts);
          onClose();
        }}
        onClose={() => setTrialRoomOpen(false)}
        onToast={onToast}
      />
    </div>
  );
};
