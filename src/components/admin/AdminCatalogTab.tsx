import React, { useState } from 'react';
import { BellRing, ChevronDown, ChevronUp, Copy, Link2, MessageCircle, Trash2 } from 'lucide-react';
import { Category, Product, StockNotifyMap } from '../../types/store';
import { STORAGE_BUCKET_SQL } from '../../data/defaults';
import {
  compressProductPhotoToDataUrl,
  copyTextToClipboard,
  decodeProductSpec,
  encodeProductSpec,
  formatDateIN,
  normalizeImageList,
  parseProductImageUrls,
  resizeIconFileToDataUrl,
} from '../../utils/vault';
import { CategoryIcon, SafeImage } from '../SafeImage';

const DEFAULT_SPEC_LABELS = {
  s1: 'Material / Fabric',
  s2: 'Fit / Dimensions',
  s3: 'Wash & Care Instructions',
};

const SPEC_HEADING_PRESETS: Array<{ name: string; s1: string; s2: string; s3: string }> = [
  { name: 'Fashion', s1: 'Material / Fabric', s2: 'Fit / Dimensions', s3: 'Wash & Care Instructions' },
  { name: 'Electronics', s1: 'Model / Power', s2: 'Battery / Warranty', s3: 'Box Contents' },
  { name: 'Beauty & Care', s1: 'Key Ingredients', s2: 'Skin / Hair Type', s3: 'How to Use / Expiry' },
  { name: 'Home & Kitchen', s1: 'Material', s2: 'Size / Capacity', s3: 'Usage & Care' },
];

const CATEGORY_EMOJI_PRESETS = [
  '🛍️',
  '👔',
  '👗',
  '💄',
  '🔥',
  '⚡',
  '🍳',
  '👟',
  '👜',
  '💍',
  '📱',
  '🎧',
  '🏠',
  '🪴',
  '🎁',
  '🧴',
  '🧸',
  '🕶️',
  '📚',
  '⚽',
  '🐶',
  '✨',
];

interface AdminCatalogTabProps {
  categories: Category[];
  products: Product[];
  stockNotifyRequests?: StockNotifyMap;
  cloudConnected?: boolean;
  onUploadMedia?: (
    file: File,
    folder?: string,
    maxDim?: number
  ) => Promise<{
    url: string;
    viaCloud: boolean;
    bucketSetupNeeded?: boolean;
    errorMsg?: string;
  }>;
  onAddCategory: (name: string, emoji: string) => void;
  onUpdateCategoryEmoji: (catId: string, emoji: string) => void;
  onRemoveCategory: (catId: string) => void;
  onAddSubcategory: (parentName: string, subName: string) => void;
  onRemoveSubcategory: (catId: string, subName: string) => void;
  onSaveProduct: (
    product: Omit<Product, 'id' | 'reviews'>,
    editId?: string
  ) => Promise<boolean> | boolean | void;
  onQuickRestock?: (productId: string, newStock: number) => Promise<boolean> | void;
  onClearStockNotify?: (productId: string) => void;
  onDeleteProduct: (productId: string) => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminCatalogTab: React.FC<AdminCatalogTabProps> = ({
  categories,
  products,
  stockNotifyRequests = {},
  cloudConnected = false,
  onUploadMedia,
  onAddCategory,
  onUpdateCategoryEmoji,
  onRemoveCategory,
  onAddSubcategory,
  onRemoveSubcategory,
  onSaveProduct,
  onQuickRestock,
  onClearStockNotify,
  onDeleteProduct,
  onToast,
}) => {
  const [newCatName, setNewCatName] = useState('');
  const [newCatEmoji, setNewCatEmoji] = useState('🛍️');
  const [editingCatIconId, setEditingCatIconId] = useState<string | null>(null);
  const [subParentName, setSubParentName] = useState(categories[0]?.name || '');
  const [newSubName, setNewSubName] = useState('');

  const [editingId, setEditingId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [mainCat, setMainCat] = useState(categories[0]?.name || '');
  const [subCat, setSubCat] = useState(categories[0]?.subcategories?.[0] || '');
  const [mrp, setMrp] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('100');
  const [sizesStr, setSizesStr] = useState('');
  const [galleryUrl, setGalleryUrl] = useState('');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [brokenDraftUrls, setBrokenDraftUrls] = useState<Record<string, boolean>>({});
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [showBucketSqlHelp, setShowBucketSqlHelp] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [spec1Label, setSpec1Label] = useState(DEFAULT_SPEC_LABELS.s1);
  const [material, setMaterial] = useState('');
  const [spec2Label, setSpec2Label] = useState(DEFAULT_SPEC_LABELS.s2);
  const [dimensions, setDimensions] = useState('');
  const [spec3Label, setSpec3Label] = useState(DEFAULT_SPEC_LABELS.s3);
  const [care, setCare] = useState('');
  const [description, setDescription] = useState('');
  const [returnPolicy, setReturnPolicy] = useState('');

  const [prodFilter, setProdFilter] = useState('');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'OUT' | 'LOW' | 'DEMAND'>('ALL');
  const [quickStockMap, setQuickStockMap] = useState<Record<string, string>>({});
  const [expandedNotifyMap, setExpandedNotifyMap] = useState<Record<string, boolean>>({});

  const selectedMainCatObj = categories.find((c) => c.name === mainCat);
  const availableSubcats = selectedMainCatObj?.subcategories || [];

  const handleMainCatChange = (newMain: string) => {
    setMainCat(newMain);
    const cat = categories.find((c) => c.name === newMain);
    setSubCat(cat?.subcategories?.[0] || '');
  };

  const handleAddGalleryUrl = () => {
    const clean = galleryUrl.trim();
    if (!clean) return;
    const { urls, rejectedBlob, rejectedInvalid } = parseProductImageUrls(clean);
    if (rejectedBlob > 0) {
      onToast(
        'Temporary blob: link save nahi hota. Direct https:// image link ya "Choose files" use karein.',
        'error'
      );
      return;
    }
    if (urls.length === 0) {
      onToast(
        rejectedInvalid > 0
          ? 'Valid image URL (https://...) paste karein.'
          : 'Please paste an image URL first.',
        'error'
      );
      return;
    }
    setGalleryImages((prev) => normalizeImageList([...prev, ...urls]));
    setGalleryUrl('');
  };

  const handleGalleryFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    setUploadingPhotos(true);
    try {
      let cloudLinkCount = 0;
      let needsBucketSql = false;
      const resolvedUrls: string[] = [];

      for (const f of files) {
        if (onUploadMedia) {
          const res = await onUploadMedia(f, 'products', 900);
          if (res.url) resolvedUrls.push(res.url);
          if (res.viaCloud) cloudLinkCount += 1;
          if (res.bucketSetupNeeded) needsBucketSql = true;
        } else {
          const dataUrl = await compressProductPhotoToDataUrl(f, 900);
          if (dataUrl) resolvedUrls.push(dataUrl);
        }
      }

      if (!resolvedUrls.length) {
        onToast('Photo read nahi ho payi — dubara try karein.', 'error');
        return;
      }

      setGalleryImages((prev) => normalizeImageList([...prev, ...resolvedUrls]));

      if (needsBucketSql) {
        setShowBucketSqlHelp(true);
        onToast(
          'Storage Bucket SQL ek baar run karein (niche box me Copy button hai) — tab auto-link banega!',
          'info'
        );
      } else if (cloudLinkCount > 0) {
        setShowBucketSqlHelp(false);
        onToast(
          `${cloudLinkCount} photo(s) compressed & Supabase Auto-Link ready! (0 DB MB used)`,
          'success'
        );
      } else {
        onToast(`${resolvedUrls.length} photo(s) compressed & added!`, 'success');
      }
    } finally {
      setUploadingPhotos(false);
    }
  };

  const resetForm = () => {
    setEditingId('');
    setTitle('');
    setMrp('');
    setPrice('');
    setStock('100');
    setSizesStr('');
    setGalleryUrl('');
    setGalleryImages([]);
    setBrokenDraftUrls({});
    setSpec1Label(DEFAULT_SPEC_LABELS.s1);
    setMaterial('');
    setSpec2Label(DEFAULT_SPEC_LABELS.s2);
    setDimensions('');
    setSpec3Label(DEFAULT_SPEC_LABELS.s3);
    setCare('');
    setDescription('');
    setReturnPolicy('');
  };

  const startEditProduct = (p: Product) => {
    const s1 = decodeProductSpec(p.material, DEFAULT_SPEC_LABELS.s1);
    const s2 = decodeProductSpec(p.dimensions, DEFAULT_SPEC_LABELS.s2);
    const s3 = decodeProductSpec(p.care, DEFAULT_SPEC_LABELS.s3);
    setEditingId(p.id);
    setTitle(p.title);
    setMainCat(p.main_category);
    setSubCat(p.sub_category || '');
    setMrp(String(p.mrp));
    setPrice(String(p.price));
    setStock(String(p.stock));
    setSizesStr((p.sizes || []).join(', '));
    setGalleryUrl('');
    setGalleryImages(normalizeImageList(p.images));
    setBrokenDraftUrls({});
    setSpec1Label(s1.label);
    setMaterial(s1.value);
    setSpec2Label(s2.label);
    setDimensions(s2.value);
    setSpec3Label(s3.label);
    setCare(s3.value);
    setDescription(p.description || '');
    setReturnPolicy(p.return_policy || '');
    window.scrollTo({ top: 240, behavior: 'smooth' });
  };

  const handleSave = async () => {
    if (savingProduct) return;
    if (!title.trim() || !Number(mrp) || !Number(price)) {
      onToast('Please enter Product Title, MRP, and Selling Price', 'error');
      return;
    }

    let finalImages = normalizeImageList(galleryImages);
    const pendingUrl = galleryUrl.trim();
    if (pendingUrl) {
      const { urls, rejectedBlob, rejectedInvalid } = parseProductImageUrls(pendingUrl);
      if (rejectedBlob > 0) {
        onToast(
          'Temporary blob: link save nahi hota. Direct https:// image link ya "Choose files" use karein.',
          'error'
        );
        return;
      }
      if (urls.length === 0 && rejectedInvalid > 0) {
        onToast('Image URL box me valid https:// image link paste karein.', 'error');
        return;
      }
      if (urls.length > 0) {
        finalImages = normalizeImageList([...finalImages, ...urls]);
        setGalleryImages(finalImages);
        setGalleryUrl('');
      }
    }

    setSavingProduct(true);
    try {
      const ok = await onSaveProduct(
        {
          title: title.trim(),
          main_category: mainCat || categories[0]?.name || 'General',
          sub_category: subCat,
          mrp: Number(mrp),
          price: Number(price),
          stock: Math.max(0, Number(stock) || 0),
          sizes: sizesStr
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          images: finalImages,
          material: encodeProductSpec(spec1Label, material, DEFAULT_SPEC_LABELS.s1),
          dimensions: encodeProductSpec(spec2Label, dimensions, DEFAULT_SPEC_LABELS.s2),
          care: encodeProductSpec(spec3Label, care, DEFAULT_SPEC_LABELS.s3),
          description: description.trim(),
          return_policy: returnPolicy.trim(),
        },
        editingId || undefined
      );
      if (ok !== false) {
        resetForm();
      }
    } finally {
      setSavingProduct(false);
    }
  };

  const outOfStockCount = products.filter((p) => Number(p.stock) <= 0).length;
  const lowStockCount = products.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= 5).length;
  const demandProductCount = products.filter(
    (p) => (stockNotifyRequests[p.id]?.length || 0) > 0
  ).length;
  const totalInterestedCustomers = products.reduce(
    (sum, p) => sum + (stockNotifyRequests[p.id]?.length || 0),
    0
  );

  const filteredProducts = products.filter((p) => {
    if (stockFilter === 'OUT' && Number(p.stock) > 0) return false;
    if (stockFilter === 'LOW' && (Number(p.stock) <= 0 || Number(p.stock) > 5)) return false;
    if (stockFilter === 'DEMAND' && (stockNotifyRequests[p.id]?.length || 0) === 0) return false;
    if (!prodFilter.trim()) return true;
    const q = prodFilter.trim().toLowerCase();
    return (
      p.title.toLowerCase().includes(q) ||
      (p.main_category || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Categories & Subcategories Manager */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-5">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Catalog Categories &amp; Subcategories Manager
          </h2>
          <p className="text-xs text-slate-500">
            Add new main categories or subcategories, or remove existing ones live.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          <div className="md:col-span-5 flex gap-2 items-center">
            <div
              className="w-9 h-9 rounded-xl border border-slate-300 bg-slate-50 flex items-center justify-center shrink-0"
              title="Selected Category Icon"
            >
              <CategoryIcon
                icon={newCatEmoji}
                alt={newCatName || 'New Category'}
                imgClassName="w-7 h-7 rounded-lg object-cover"
                emojiClassName="text-lg leading-none"
              />
            </div>
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newCatName.trim()) {
                  onAddCategory(newCatName.trim(), newCatEmoji.trim() || '🛍️');
                  setNewCatName('');
                }
              }}
              placeholder="New Main Category (e.g. Kids Wear)"
              className="flex-1 min-w-0 px-3.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl outline-none focus:border-brand"
            />
            <button
              type="button"
              onClick={() => {
                if (!newCatName.trim()) return;
                onAddCategory(newCatName.trim(), newCatEmoji.trim() || '🛍️');
                setNewCatName('');
              }}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold whitespace-nowrap shrink-0"
            >
              + Add Category
            </button>
          </div>

          <div className="md:col-span-3">
            <select
              value={subParentName}
              onChange={(e) => setSubParentName(e.target.value)}
              className="w-full px-3.5 py-2 text-xs sm:text-sm font-semibold border border-slate-300 rounded-xl bg-white outline-none focus:border-brand"
            >
              {categories.map((c, idx) => (
                <option key={`${c.id}-${idx}`} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4 flex gap-2">
            <input
              type="text"
              value={newSubName}
              onChange={(e) => setNewSubName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newSubName.trim()) {
                  onAddSubcategory(subParentName || categories[0]?.name || '', newSubName.trim());
                  setNewSubName('');
                }
              }}
              placeholder="Subcategory (e.g. Blazer)"
              className="flex-1 min-w-0 px-3.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl outline-none focus:border-brand"
            />
            <button
              type="button"
              onClick={() => {
                if (!newSubName.trim()) return;
                onAddSubcategory(subParentName || categories[0]?.name || '', newSubName.trim());
                setNewSubName('');
              }}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0"
            >
              + Add Sub
            </button>
          </div>
        </div>

        {/* New Category Icon / Emoji Picker Bar */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-600">
              Select Icon / Emoji for New Category:
            </span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newCatEmoji}
                onChange={(e) => setNewCatEmoji(e.target.value)}
                placeholder="Emoji or Icon Image URL"
                className="w-40 sm:w-48 px-2.5 py-1 text-[11px] border border-slate-300 rounded-lg bg-white outline-none focus:border-brand"
              />
              <label className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:border-brand text-[11px] font-bold text-slate-700 cursor-pointer whitespace-nowrap">
                Upload Icon
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    if (onUploadMedia) {
                      const res = await onUploadMedia(file, 'icons', 180);
                      if (res.url) {
                        setNewCatEmoji(res.url);
                        onToast(
                          res.viaCloud
                            ? 'Category icon uploaded as Supabase Link!'
                            : 'Category mini-icon ready!',
                          'success'
                        );
                      }
                    } else {
                      const dataUrl = await resizeIconFileToDataUrl(file, 96);
                      if (dataUrl) {
                        setNewCatEmoji(dataUrl);
                        onToast('Category mini-icon ready!', 'success');
                      }
                    }
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_EMOJI_PRESETS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setNewCatEmoji(em)}
                className={`w-8 h-8 rounded-lg text-base flex items-center justify-center border transition ${
                  newCatEmoji === em
                    ? 'border-brand bg-brand-soft shadow-xs scale-105'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
                title={`Use ${em}`}
              >
                {em}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {categories.map((cat, idx) => {
            const isEditingIcon = editingCatIconId === cat.id;
            return (
              <div
                key={`${cat.id}-${idx}`}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 min-w-0">
                    <CategoryIcon
                      icon={cat.emoji}
                      alt={cat.name}
                      imgClassName="w-6 h-6 rounded-md object-cover shrink-0"
                      emojiClassName="text-lg leading-none shrink-0"
                    />
                    <span className="truncate">{cat.name}</span>
                  </h3>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingCatIconId(isEditingIcon ? null : cat.id)}
                      className="text-xs font-bold text-indigo-600 hover:underline"
                    >
                      {isEditingIcon ? 'Done' : 'Edit Icon'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveCategory(cat.id)}
                      className="text-xs font-bold text-rose-600 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>

                {isEditingIcon && (
                  <div className="p-2.5 rounded-xl bg-white border border-indigo-200 space-y-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={cat.emoji}
                        onChange={(e) => onUpdateCategoryEmoji(cat.id, e.target.value)}
                        placeholder="Emoji or Image URL"
                        className="flex-1 min-w-0 px-2 py-1 text-[11px] border border-slate-300 rounded-lg outline-none focus:border-brand"
                      />
                      <label className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer whitespace-nowrap">
                        Upload
                        <input
                          type="file"
                          accept="image/*"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            if (onUploadMedia) {
                              const res = await onUploadMedia(file, 'icons', 180);
                              if (res.url) {
                                onUpdateCategoryEmoji(cat.id, res.url);
                                onToast(`Updated icon for "${cat.name}"`, 'success');
                              }
                            } else {
                              const dataUrl = await resizeIconFileToDataUrl(file, 96);
                              if (dataUrl) {
                                onUpdateCategoryEmoji(cat.id, dataUrl);
                                onToast(`Updated icon for "${cat.name}"`, 'success');
                              }
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {CATEGORY_EMOJI_PRESETS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => {
                            onUpdateCategoryEmoji(cat.id, em);
                            setEditingCatIconId(null);
                          }}
                          className={`w-7 h-7 rounded-md text-sm flex items-center justify-center border ${
                            cat.emoji === em
                              ? 'border-brand bg-brand-soft'
                              : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                          }`}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              <div className="flex flex-wrap gap-1.5">
                {cat.subcategories.length === 0 ? (
                  <span className="text-[11px] text-slate-400 italic">No subcategories</span>
                ) : (
                  cat.subcategories.map((sub, idx) => (
                    <span
                      key={`${sub}-${idx}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700"
                    >
                      <span>{sub}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveSubcategory(cat.id, sub)}
                        className="text-slate-400 hover:text-rose-600 font-bold leading-none"
                        title="Remove subcategory"
                      >
                        ×
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>
            );
          })}
        </div>
      </div>

      {/* Add / Edit Product Form */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900">
            {editingId ? `Edit Product: ${title}` : 'Add New Product to Store'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-rose-600 hover:underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Product Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. 6 Pcs Leaf Chutney Plate"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Main Category *</label>
            <select
              value={mainCat}
              onChange={(e) => handleMainCatChange(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white outline-none focus:border-brand"
            >
              {categories.map((c, idx) => (
                <option key={`${c.id}-${idx}`} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Subcategory</label>
            <select
              value={subCat}
              onChange={(e) => setSubCat(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white outline-none focus:border-brand"
            >
              {availableSubcats.length === 0 ? (
                <option value="">General</option>
              ) : (
                availableSubcats.map((s, idx) => (
                  <option key={`${s}-${idx}`} value={s}>
                    {s}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Original MRP (₹) *
            </label>
            <input
              type="number"
              value={mrp}
              onChange={(e) => setMrp(e.target.value)}
              placeholder="149"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Selling Price (₹) *
            </label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="49"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Stock Quantity *</label>
            <input
              type="number"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Available Sizes (comma separated)
            </label>
            <input
              type="text"
              value={sizesStr}
              onChange={(e) => setSizesStr(e.target.value)}
              placeholder="S, M, L, XL or Pack of 6"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-brand"
            />
          </div>
        </div>

        {/* Gallery Upload */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-800">
              Product Photos Gallery (URLs or Device Uploads)
            </label>
            <span className="text-xs font-bold text-brand">
              {galleryImages.length} photo(s) added
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="url"
              value={galleryUrl}
              onChange={(e) => setGalleryUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddGalleryUrl();
                }
              }}
              placeholder="Paste image URL (https://...)"
              className="flex-1 min-w-[200px] px-3.5 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-xl outline-none focus:border-brand"
            />
            <button
              type="button"
              onClick={handleAddGalleryUrl}
              className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              + Add URL
            </button>
            <label className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold cursor-pointer">
              {uploadingPhotos ? 'Adding...' : 'Choose files'}
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleGalleryFiles}
                className="hidden"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <p className="text-slate-500">
              {cloudConnected
                ? '✨ Auto-Link Active: "Choose files" se photo compress (~80 KB) hokar seedha Supabase Storage Link me badal jati hai (Database MB bilkul nahi bharta).'
                : 'Tip: Supabase connect karke "Choose files" use karne par photo automatic cloud link ban jati hai.'}
            </p>
            <button
              type="button"
              onClick={() => setShowBucketSqlHelp((v) => !v)}
              className="font-bold text-brand hover:underline shrink-0"
            >
              {showBucketSqlHelp ? 'Hide Bucket SQL' : '1-Time Bucket Setup SQL'}
            </button>
          </div>

          {showBucketSqlHelp && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-2 text-[11px] text-amber-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-extrabold">
                  1-Time Supabase Auto-Link Bucket Setup (Run once in Supabase → SQL Editor):
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyTextToClipboard(STORAGE_BUCKET_SQL);
                    onToast(
                      ok
                        ? 'Bucket SQL copied! Paste in Supabase SQL Editor and click RUN.'
                        : 'Copy failed — select SQL below manually',
                      ok ? 'success' : 'error'
                    );
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy Bucket SQL</span>
                </button>
              </div>
              <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-200 font-mono text-[10px] overflow-x-auto leading-relaxed">
                {STORAGE_BUCKET_SQL}
              </pre>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            {galleryImages.length === 0 ? (
              <span className="text-xs text-slate-400">
                No photos added yet. Add URLs or upload photos above.
              </span>
            ) : (
              galleryImages.map((src, idx) => {
                const isCloudLink = /^https?:\/\//i.test(src);
                return (
                  <div
                    key={`${src.slice(0, 40)}-${idx}`}
                    className={`relative w-16 h-16 rounded-xl border overflow-hidden bg-white ${
                      brokenDraftUrls[src] ? 'border-amber-500' : 'border-slate-300'
                    }`}
                  >
                    <SafeImage
                      src={src}
                      alt={`Draft ${idx + 1}`}
                      className="w-full h-full object-contain p-0.5"
                      onImageFail={() =>
                        setBrokenDraftUrls((prev) => ({ ...prev, [src]: true }))
                      }
                    />
                    {brokenDraftUrls[src] ? (
                      <span
                        title="Image link load nahi ho rahi — file upload ya dusra URL try karein"
                        className="absolute inset-x-0 bottom-0 bg-amber-500/95 text-[8px] font-extrabold text-slate-950 text-center leading-tight py-0.5"
                      >
                        Blocked Link
                      </span>
                    ) : (
                      <span
                        title={isCloudLink ? src : 'Compressed inline image'}
                        className={`absolute bottom-0.5 left-0.5 px-1 py-0.5 rounded text-[8px] font-extrabold inline-flex items-center gap-0.5 ${
                          isCloudLink
                            ? 'bg-emerald-600/90 text-white'
                            : 'bg-slate-800/80 text-white'
                        }`}
                      >
                        {isCloudLink && <Link2 className="w-2 h-2" />}
                        <span>{isCloudLink ? 'Link' : 'Local'}</span>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setGalleryImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-rose-600 text-white text-xs font-bold leading-none flex items-center justify-center"
                    >
                      ×
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-extrabold text-slate-800 block">
                Product Highlight Cards (Editable Headings + Details)
              </span>
              <span className="text-[11px] text-slate-500">
                Edit any heading below for Fashion, Electronics, Beauty, or Kitchen — or tap a preset:
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SPEC_HEADING_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    setSpec1Label(preset.s1);
                    setSpec2Label(preset.s2);
                    setSpec3Label(preset.s3);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-brand text-[11px] font-bold text-slate-700 transition"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                1. Heading (Editable)
              </label>
              <input
                type="text"
                value={spec1Label}
                onChange={(e) => setSpec1Label(e.target.value)}
                placeholder="e.g. Material / Battery / Ingredients"
                className="w-full px-3 py-1.5 text-xs font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded-lg outline-none focus:border-brand"
              />
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Details / Value
              </label>
              <input
                type="text"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                placeholder="e.g. 100% Cotton / 5000mAh / Vitamin C"
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg outline-none focus:border-brand"
              />
            </div>

            <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                2. Heading (Editable)
              </label>
              <input
                type="text"
                value={spec2Label}
                onChange={(e) => setSpec2Label(e.target.value)}
                placeholder="e.g. Fit / Warranty / Skin Type"
                className="w-full px-3 py-1.5 text-xs font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded-lg outline-none focus:border-brand"
              />
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Details / Value
              </label>
              <input
                type="text"
                value={dimensions}
                onChange={(e) => setDimensions(e.target.value)}
                placeholder="e.g. Regular Fit / 1 Year / All Skin"
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg outline-none focus:border-brand"
              />
            </div>

            <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                3. Heading (Editable)
              </label>
              <input
                type="text"
                value={spec3Label}
                onChange={(e) => setSpec3Label(e.target.value)}
                placeholder="e.g. Care / Box Contents / Usage"
                className="w-full px-3 py-1.5 text-xs font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded-lg outline-none focus:border-brand"
              />
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Details / Value
              </label>
              <input
                type="text"
                value={care}
                onChange={(e) => setCare(e.target.value)}
                placeholder="e.g. Machine Wash / Cable + Manual"
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg outline-none focus:border-brand"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Product Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed product description visible to customers..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Return Policy (Optional — defaults to Store Global Policy)
            </label>
            <textarea
              rows={3}
              value={returnPolicy}
              onChange={(e) => setReturnPolicy(e.target.value)}
              placeholder="Optional item-specific return/replacement note..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-brand"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={savingProduct || uploadingPhotos}
            onClick={handleSave}
            className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs sm:text-sm font-bold"
          >
            {savingProduct ? 'Saving & Syncing...' : 'Save Product'}
          </button>
          <button
            type="button"
            disabled={savingProduct}
            onClick={resetForm}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-700 text-xs sm:text-sm font-bold"
          >
            Clear Form
          </button>
        </div>
      </div>

      {/* Existing Store Products */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-extrabold text-slate-900">Existing Store Products</h3>
            <div className="flex items-center gap-1.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setStockFilter('ALL')}
                className={`px-2.5 py-1 rounded-lg border ${
                  stockFilter === 'ALL'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                All ({products.length})
              </button>
              <button
                type="button"
                onClick={() => setStockFilter('OUT')}
                className={`px-2.5 py-1 rounded-lg border ${
                  stockFilter === 'OUT'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : outOfStockCount > 0
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}
              >
                Out of Stock ({outOfStockCount})
              </button>
              <button
                type="button"
                onClick={() => setStockFilter('LOW')}
                className={`px-2.5 py-1 rounded-lg border ${
                  stockFilter === 'LOW'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : lowStockCount > 0
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}
              >
                Low Stock ≤5 ({lowStockCount})
              </button>
              <button
                type="button"
                onClick={() => setStockFilter('DEMAND')}
                className={`px-2.5 py-1 rounded-lg border ${
                  stockFilter === 'DEMAND'
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : totalInterestedCustomers > 0
                    ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                    : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}
              >
                Notify Demand ({demandProductCount} · {totalInterestedCustomers})
              </button>
            </div>
          </div>
          <input
            type="text"
            value={prodFilter}
            onChange={(e) => setProdFilter(e.target.value)}
            placeholder="Filter products..."
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-xl outline-none focus:border-brand"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredProducts.map((p, idx) => {
            const isOut = Number(p.stock) <= 0;
            const isLow = Number(p.stock) > 0 && Number(p.stock) <= 5;
            const restockVal = quickStockMap[p.id] ?? '50';
            const notifyList = stockNotifyRequests[p.id] || [];
            const isNotifyExpanded = Boolean(expandedNotifyMap[p.id]);
            return (
              <div
                key={`${p.id}-${idx}`}
                className={`p-3 rounded-xl border space-y-2.5 ${
                  isOut
                    ? 'border-rose-300 bg-rose-50/70'
                    : isLow
                    ? 'border-amber-300 bg-amber-50/60'
                    : notifyList.length > 0
                    ? 'border-indigo-200 bg-indigo-50/30'
                    : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <div className="flex items-center gap-3">
                  <SafeImage
                    src={p.images?.[0]}
                    alt={p.title}
                    className="w-14 h-14 rounded-xl object-contain p-0.5 bg-white border border-slate-200 shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="text-[11px] font-bold text-brand truncate">
                      {p.main_category}
                      {p.sub_category ? ` · ${p.sub_category}` : ''}
                    </p>
                    <h4 className="text-xs font-bold text-slate-900 truncate">{p.title}</h4>
                    <p className="text-xs text-slate-600 tabular-nums flex flex-wrap items-center gap-1.5">
                      <span>
                        <strong>₹{p.price}</strong>{' '}
                        <span className="line-through text-slate-400">₹{p.mrp}</span>
                      </span>
                      <span>·</span>
                      {isOut ? (
                        <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold">
                          OUT OF STOCK (0)
                        </span>
                      ) : isLow ? (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white text-[10px] font-extrabold">
                          LOW STOCK ({p.stock})
                        </span>
                      ) : (
                        <span>
                          Stock: <strong>{p.stock}</strong>
                        </span>
                      )}
                    </p>
                    {notifyList.length > 0 && (
                      <div className="pt-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedNotifyMap((prev) => ({ ...prev, [p.id]: !prev[p.id] }))
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-extrabold transition"
                        >
                          <BellRing className="w-3 h-3" />
                          <span>
                            {notifyList.length} Customer{notifyList.length > 1 ? 's' : ''} Interested
                          </span>
                          {isNotifyExpanded ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    )}
                    {(isOut || isLow) && onQuickRestock && (
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <input
                          type="number"
                          min={1}
                          value={restockVal}
                          onChange={(e) =>
                            setQuickStockMap((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          className="w-16 px-2 py-0.5 text-[11px] font-bold border border-slate-300 rounded-md bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const qty = Math.max(1, Number(restockVal) || 50);
                            void onQuickRestock(p.id, Number(p.stock) + qty);
                          }}
                          className="px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                        >
                          + Restock
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditProduct(p)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProduct(p.id)}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 text-xs font-bold text-rose-700 border border-rose-200"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {isNotifyExpanded && notifyList.length > 0 && (
                  <div className="rounded-lg bg-white border border-indigo-200 p-2.5 space-y-2 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-indigo-900">
                        Interested Customers ({notifyList.length})
                      </span>
                      {onClearStockNotify && (
                        <button
                          type="button"
                          onClick={() => onClearStockNotify(p.id)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 font-bold text-[10px]"
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                          <span>Clear List</span>
                        </button>
                      )}
                    </div>
                    <div className="max-h-36 overflow-y-auto divide-y divide-slate-100">
                      {notifyList.map((entry, idx) => {
                        const waText = encodeURIComponent(
                          `Namaste ${entry.customerName}! Good news from ZIVOKAM: "${p.title}" (₹${p.price}) is back in stock now. Order before it sells out!`
                        );
                        return (
                          <div
                            key={`${entry.id}-${idx}`}
                            className="py-1.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate">
                                {entry.customerName} · +91 {entry.customerPhone}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                Requested {formatDateIN(entry.createdAt)}
                              </p>
                            </div>
                            <a
                              href={`https://wa.me/91${entry.customerPhone}?text=${waText}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-[10px] inline-flex items-center gap-1 shrink-0"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>WhatsApp</span>
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
