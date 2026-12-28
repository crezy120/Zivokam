import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Images,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { Category, Product, ProductColorVariant } from '../../types/store';
import {
  compressProductPhotoToDataUrl,
  encodeProductSpec,
  normalizeImageList,
  parseProductImageUrls,
} from '../../utils/vault';
import { SafeImage } from '../SafeImage';
import { RgbColorPickerButton, RgbColorPickerModal } from '../common/RgbColorPicker';
import { TintedProductImage } from '../common/TintedProductImage';
import {
  APPAREL_COLOR_PRESETS,
  detectApparelColorFromText,
} from '../../utils/garmentColor';

type MarginMode = 'FIXED_RS' | 'PERCENT' | 'NONE';
type InputMode = 'PHOTOS' | 'CSV' | 'PASTE';

const BULK_COLOR_PRESETS = APPAREL_COLOR_PRESETS;
const detectColorFromText = detectApparelColorFromText;

function getAnglePriority(fileName: string): number {
  const lower = String(fileName || '').toLowerCase();
  if (lower.includes('front')) return 0;
  if (lower.includes('back')) return 2;
  if (lower.includes('pocket') || lower.includes('sleeve') || lower.includes('side')) return 3;
  return 1;
}

interface DraftBatchItem {
  uid: string;
  title: string;
  costPrice: number;
  images: string[];
  sizes: string[];
  colorName?: string;
  colorHex?: string;
  category?: string;
  subCategory?: string;
  description?: string;
  stock?: number;
}

const SPEC_PRESETS: Record<
  'Fashion' | 'Home & Kitchen' | 'Electronics' | 'Beauty' | 'None',
  {
    s1Label: string;
    s1Val: string;
    s2Label: string;
    s2Val: string;
    s3Label: string;
    s3Val: string;
    desc: string;
    ret: string;
  }
> = {
  Fashion: {
    s1Label: 'Material / Fabric',
    s1Val: '100% Bio-Wash Cotton (180–220 GSM)',
    s2Label: 'Fit / Dimensions',
    s2Val: 'Regular / Oversized Comfort Fit',
    s3Label: 'Wash & Care Instructions',
    s3Val: 'Cold Machine Wash · Do Not Iron on Print',
    desc: 'Premium soft-touch fabric crafted for everyday comfort and crisp print durability.',
    ret: '5 Days Easy Return / Size Exchange',
  },
  'Home & Kitchen': {
    s1Label: 'Material',
    s1Val: 'Durable Food-Grade BPA-Free / Steel',
    s2Label: 'Size / Capacity',
    s2Val: 'Standard Multi-Use Size',
    s3Label: 'Usage & Care',
    s3Val: 'Easy to Clean · Daily Utility',
    desc: 'Smart space-saving home & kitchen essential built for long-lasting daily use.',
    ret: '5 Days Easy Return on Damaged Items',
  },
  Electronics: {
    s1Label: 'Model / Power',
    s1Val: 'Universal USB / Smart Output',
    s2Label: 'Battery / Warranty',
    s2Val: '7 Days Replacement Guarantee',
    s3Label: 'Box Contents',
    s3Val: '1x Main Unit + Charging Cable',
    desc: 'Tested quality gadget with fast performance and protective packaging.',
    ret: '5 Days Replacement on Manufacturing Defect',
  },
  Beauty: {
    s1Label: 'Key Ingredients',
    s1Val: 'Skin-Safe Gentle Botanical Blend',
    s2Label: 'Skin / Hair Type',
    s2Val: 'Suitable for All Skin Types',
    s3Label: 'How to Use / Expiry',
    s3Val: '24 Months Shelf Life · Store in Cool Place',
    desc: 'Everyday self-care formula tested for gentle, effective daily glow.',
    ret: 'Return Eligible Only If Seal Intact / Damaged',
  },
  None: {
    s1Label: 'Material / Fabric',
    s1Val: '',
    s2Label: 'Fit / Dimensions',
    s2Val: '',
    s3Label: 'Wash & Care Instructions',
    s3Val: '',
    desc: '',
    ret: '5 Days Easy Return',
  },
};

function cleanTitleFromFilename(fileName: string): string {
  const noExt = fileName.replace(/\.[^/.]+$/, '');
  return noExt
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function parseCsvMatrix(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const clean = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell.trim());
    if (row.some((v) => v !== '')) rows.push(row);
  }
  return rows;
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractFirstNumber(val: string): number {
  const m = String(val || '')
    .replace(/,/g, '')
    .match(/\d+(\.\d+)?/);
  return m ? Math.round(Number(m[0])) : 0;
}

interface BulkImportPanelProps {
  categories: Category[];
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
  onBulkSaveProducts?: (products: Array<Omit<Product, 'id' | 'reviews'>>) => Promise<number>;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const BulkImportPanel: React.FC<BulkImportPanelProps> = ({
  categories,
  onUploadMedia,
  onBulkSaveProducts,
  onToast,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [inputMode, setInputMode] = useState<InputMode>('PHOTOS');

  // Global Defaults & Margin
  const [defaultCat, setDefaultCat] = useState(categories[0]?.name || '');
  const [defaultSubCat, setDefaultSubCat] = useState(categories[0]?.subcategories?.[0] || '');
  const [marginMode, setMarginMode] = useState<MarginMode>('FIXED_RS');
  const [marginValue, setMarginValue] = useState('150');
  const [mrpMarkupRs, setMrpMarkupRs] = useState('250');
  const [defaultCostRs, setDefaultCostRs] = useState('220');
  const [defaultSizesStr, setDefaultSizesStr] = useState('M, L, XL, XXL');
  const [defaultStock, setDefaultStock] = useState('100');
  const [specPresetKey, setSpecPresetKey] =
    useState<keyof typeof SPEC_PRESETS>('Fashion');
  const [spec1Label, setSpec1Label] = useState(SPEC_PRESETS.Fashion.s1Label);
  const [spec1Val, setSpec1Val] = useState(SPEC_PRESETS.Fashion.s1Val);
  const [spec2Label, setSpec2Label] = useState(SPEC_PRESETS.Fashion.s2Label);
  const [spec2Val, setSpec2Val] = useState(SPEC_PRESETS.Fashion.s2Val);
  const [spec3Label, setSpec3Label] = useState(SPEC_PRESETS.Fashion.s3Label);
  const [spec3Val, setSpec3Val] = useState(SPEC_PRESETS.Fashion.s3Val);
  const [customDesc, setCustomDesc] = useState(SPEC_PRESETS.Fashion.desc);
  const [customReturnPolicy, setCustomReturnPolicy] = useState(SPEC_PRESETS.Fashion.ret);
  const [zoomImageUrl, setZoomImageUrl] = useState<string>('');

  const [pasteText, setPasteText] = useState('');
  const [draftItems, setDraftItems] = useState<DraftBatchItem[]>([]);
  const [combineAsSingleColorProduct, setCombineAsSingleColorProduct] = useState(false);
  const [combinedProductTitle, setCombinedProductTitle] = useState('');
  const [extraAutoColors, setExtraAutoColors] = useState<
    Array<{ id: string; name: string; hex: string }>
  >([]);
  const [customAutoColorModalOpen, setCustomAutoColorModalOpen] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const handleSpecPresetChange = (key: keyof typeof SPEC_PRESETS) => {
    setSpecPresetKey(key);
    const p = SPEC_PRESETS[key];
    setSpec1Label(p.s1Label);
    setSpec1Val(p.s1Val);
    setSpec2Label(p.s2Label);
    setSpec2Val(p.s2Val);
    setSpec3Label(p.s3Label);
    setSpec3Val(p.s3Val);
    setCustomDesc(p.desc);
    setCustomReturnPolicy(p.ret);
  };

  const selectedCatObj = categories.find((c) => c.name === defaultCat);
  const availableSubcats = selectedCatObj?.subcategories || [];

  const handleCatChange = (nextCat: string) => {
    setDefaultCat(nextCat);
    const found = categories.find((c) => c.name === nextCat);
    setDefaultSubCat(found?.subcategories?.[0] || '');
  };

  const calcSellingPrice = (cost: number): number => {
    const cleanCost = Math.max(1, Math.round(Number(cost) || 0));
    const mVal = Math.max(0, Number(marginValue) || 0);
    if (marginMode === 'FIXED_RS') return Math.max(1, Math.round(cleanCost + mVal));
    if (marginMode === 'PERCENT') return Math.max(1, Math.round(cleanCost * (1 + mVal / 100)));
    return cleanCost;
  };

  const calcMrp = (sellingPrice: number): number => {
    const boost = Math.max(0, Math.round(Number(mrpMarkupRs) || 0));
    return Math.max(sellingPrice, sellingPrice + boost);
  };

  const parsedDefaultSizes = useMemo(
    () =>
      defaultSizesStr
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [defaultSizesStr]
  );

  // 1. Multi-Photo Batch Handler (auto-sorts Front before Back)
  const handleBulkPhotoFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (!rawFiles.length) return;

    const files = [...rawFiles].sort((a, b) => {
      const diff = getAnglePriority(a.name) - getAnglePriority(b.name);
      return diff !== 0 ? diff : a.name.localeCompare(b.name);
    });

    setUploadingPhotos(true);
    try {
      const baseCost = Math.max(1, Math.round(Number(defaultCostRs) || 220));
      const nextItems: DraftBatchItem[] = [];
      let cloudCount = 0;

      for (let i = 0; i < files.length; i += 1) {
        const f = files[i];
        let imgUrl = '';
        if (onUploadMedia) {
          const res = await onUploadMedia(f, 'products', 900);
          imgUrl = res.url || '';
          if (res.viaCloud) cloudCount += 1;
        } else {
          imgUrl = await compressProductPhotoToDataUrl(f, 900);
        }

        if (!imgUrl) continue;
        const autoColor = detectColorFromText(f.name);
        nextItems.push({
          uid: `bulk-ph-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          title: cleanTitleFromFilename(f.name) || `Product ${draftItems.length + nextItems.length + 1}`,
          costPrice: baseCost,
          images: [imgUrl],
          sizes: parsedDefaultSizes,
          colorName: autoColor?.name || '',
          colorHex: autoColor?.hex || '#111827',
        });
      }

      if (nextItems.length === 0) {
        onToast('Koi valid photo read nahi ho payi — dubara try karein.', 'error');
        return;
      }

      setDraftItems((prev) => [...prev, ...nextItems]);
      onToast(
        `${nextItems.length} product(s) batch me add ho gaye${cloudCount > 0 ? ` (${cloudCount} cloud-linked)` : ''}! Naam & Cost check karke Publish All dabayein.`,
        'success'
      );
    } finally {
      setUploadingPhotos(false);
    }
  };

  // 2. CSV File Handler (Qikink Export / DeoDap / Custom Excel CSV)
  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const matrix = parseCsvMatrix(text);
      if (matrix.length < 2) {
        onToast('CSV khali hai ya sirf header row hai.', 'error');
        return;
      }

      const headers = matrix[0].map((h) => h.toLowerCase().trim());
      const findCol = (candidates: string[]) =>
        headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));

      const titleIdx = findCol(['title', 'product name', 'name', 'design name', 'item name']);
      const priceIdx = findCol([
        'product price',
        'base price',
        'cost price',
        'wholesale price',
        'cost',
        'variant price',
        'price',
      ]);
      const imgIdx = findCol([
        'image src',
        'image url',
        'variant image',
        'image',
        'photo',
        'thumbnail',
        'img',
      ]);
      const catIdx = findCol(['main_category', 'category', 'product category', 'type']);
      const subCatIdx = findCol(['sub_category', 'subcategory', 'sub category']);
      const sizeIdx = findCol(['sizes', 'size', 'option1 value']);
      const stockIdx = findCol(['stock', 'inventory', 'qty', 'quantity']);
      const descIdx = findCol(['body (html)', 'body', 'description', 'desc']);

      const groupedMap = new Map<string, DraftBatchItem>();
      const fallbackCost = Math.max(1, Math.round(Number(defaultCostRs) || 220));

      for (let r = 1; r < matrix.length; r += 1) {
        const row = matrix[r];
        const rawTitle = titleIdx >= 0 ? row[titleIdx] || '' : row[0] || '';
        const cleanName = rawTitle.trim();
        const rawCostStr = priceIdx >= 0 ? row[priceIdx] || '' : row[1] || '';
        const parsedCost = extractFirstNumber(rawCostStr) || fallbackCost;

        const rawImgField = imgIdx >= 0 ? row[imgIdx] || '' : row[2] || '';
        const { urls } = parseProductImageUrls(
          rawImgField.replace(/;/g, '\n')
        );

        const rowCat = catIdx >= 0 && row[catIdx] ? row[catIdx].trim() : undefined;
        const rowSubCat = subCatIdx >= 0 && row[subCatIdx] ? row[subCatIdx].trim() : undefined;
        const rowDesc = descIdx >= 0 && row[descIdx] ? stripHtmlTags(row[descIdx]) : undefined;
        const rowStock = stockIdx >= 0 && row[stockIdx] ? extractFirstNumber(row[stockIdx]) : undefined;
        const rowSizes =
          sizeIdx >= 0 && row[sizeIdx]
            ? row[sizeIdx]
                .split(/[,/|]/)
                .map((s) => s.trim())
                .filter(Boolean)
            : [];

        const key = cleanName.toLowerCase();
        if (!cleanName && urls.length === 0) continue;

        if (key && groupedMap.has(key)) {
          const existing = groupedMap.get(key)!;
          existing.images = normalizeImageList([...existing.images, ...urls]);
          if (rowSizes.length > 0) {
            existing.sizes = Array.from(new Set([...existing.sizes, ...rowSizes]));
          }
          if (!existing.costPrice && parsedCost > 0) existing.costPrice = parsedCost;
        } else {
          groupedMap.set(key || `row-${r}`, {
            uid: `bulk-csv-${Date.now()}-${r}`,
            title: cleanName || `Product ${r}`,
            costPrice: parsedCost,
            images: urls,
            sizes: rowSizes.length > 0 ? rowSizes : parsedDefaultSizes,
            category: rowCat,
            subCategory: rowSubCat,
            description: rowDesc,
            stock: rowStock,
          });
        }
      }

      const parsedItems = Array.from(groupedMap.values());
      if (parsedItems.length === 0) {
        onToast(
          'CSV se valid products nahi mile. Columns: Title, Price, Image URL check karein.',
          'error'
        );
        return;
      }

      setDraftItems((prev) => [...prev, ...parsedItems]);
      onToast(
        `${parsedItems.length} product(s) CSV se load ho gaye! Margin check karke Publish All dabayein.`,
        'success'
      );
    } catch {
      onToast('CSV file read karne me error aaya — valid .csv file chunein.', 'error');
    }
  };

  // 3. Quick Copy-Paste Parser
  const handleParsePasteLines = () => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      onToast('Pehle kam se kam 1 line paste karein (Name | Price | Photo URL)', 'error');
      return;
    }

    const fallbackCost = Math.max(1, Math.round(Number(defaultCostRs) || 220));
    const parsed: DraftBatchItem[] = [];

    lines.forEach((line, idx) => {
      const parts = line.includes('|')
        ? line.split('|')
        : line.includes('\t')
        ? line.split('\t')
        : line.split(',');

      const name = (parts[0] || '').trim();
      if (!name) return;

      const costPart = parts[1] ? extractFirstNumber(parts[1]) : 0;
      const cost = costPart > 0 ? costPart : fallbackCost;
      const imgRaw = parts.slice(2).join(',').trim();
      const { urls } = parseProductImageUrls(imgRaw);

      parsed.push({
        uid: `bulk-paste-${Date.now()}-${idx}`,
        title: name,
        costPrice: cost,
        images: urls,
        sizes: parsedDefaultSizes,
      });
    });

    if (parsed.length === 0) {
      onToast('Lines parse nahi ho payi — format: Product Name | 220 | https://...', 'error');
      return;
    }

    setDraftItems((prev) => [...prev, ...parsed]);
    setPasteText('');
    onToast(`${parsed.length} item(s) batch me add ho gaye!`, 'success');
  };

  const handleDownloadSampleCsv = () => {
    const sample = [
      'Title,Product Price,Image URL,Sizes,Category,Subcategory,Stock,Description',
      '"Oversized Acid Black T-Shirt",220,"https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800","M,L,XL,XXL","Men\'s Fashion","T-Shirt",100,"100% Bio-Wash Heavy Cotton Oversized Tee"',
      '"Classic Cotton Polo Tee",260,"https://images.unsplash.com/photo-1586363104862-3a5e2ab60d99?w=800","M,L,XL","Men\'s Fashion","T-Shirt",80,"Soft breathable collar polo T-shirt"',
    ].join('\n');
    const blob = new Blob(['\uFEFF' + sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zivokam-bulk-products-sample.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleApplyDefaultCostToAll = () => {
    const nextCost = Math.max(1, Math.round(Number(defaultCostRs) || 220));
    setDraftItems((prev) => prev.map((it) => ({ ...it, costPrice: nextCost })));
    onToast(`Sabhi ${draftItems.length} items ka Cost Price ₹${nextCost} set ho gaya!`, 'success');
  };

  const moveDraftItem = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= draftItems.length) return;
    setDraftItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const makeFirstDraftItem = (idx: number) => {
    if (idx <= 0 || idx >= draftItems.length) return;
    setDraftItems((prev) => {
      const copy = [...prev];
      const [picked] = copy.splice(idx, 1);
      return [picked, ...copy];
    });
    onToast('Selected photo 1st (Front Main) par set ho gayi!', 'success');
  };

  const handlePublishAll = async () => {
    if (!draftItems.length || !onBulkSaveProducts) return;
    const stockNum = Math.max(0, Math.round(Number(defaultStock) || 100));
    const encMat = encodeProductSpec(spec1Label, spec1Val, 'Material / Fabric');
    const encDim = encodeProductSpec(spec2Label, spec2Val, 'Fit / Dimensions');
    const encCare = encodeProductSpec(spec3Label, spec3Val, 'Wash & Care Instructions');
    const finalDesc = customDesc.trim();
    const finalRet = customReturnPolicy.trim();

    let payloads: Array<Omit<Product, 'id' | 'reviews'>> = [];

    if (combineAsSingleColorProduct) {
      const mainTitle =
        combinedProductTitle.trim() ||
        draftItems[0]?.title.trim() ||
        'Multi-Color Fashion Product';
      const baseCost =
        draftItems.find((d) => d.costPrice > 0)?.costPrice ||
        Math.max(1, Math.round(Number(defaultCostRs) || 220));
      const sellingPrice = calcSellingPrice(baseCost);
      const mrpPrice = calcMrp(sellingPrice);
      const catName = defaultCat || categories[0]?.name || 'General';
      const subName = defaultSubCat || '';

      const colorMap = new Map<string, ProductColorVariant>();
      draftItems.forEach((it, idx) => {
        const cName = (it.colorName || '').trim() || `Color ${idx + 1}`;
        const cKey = cName.toLowerCase();
        const cHex =
          it.colorHex ||
          BULK_COLOR_PRESETS.find((p) => p.name.toLowerCase() === cKey)?.hex ||
          '#111827';
        const existing = colorMap.get(cKey);
        if (existing) {
          existing.images = normalizeImageList([...existing.images, ...it.images]);
        } else {
          colorMap.set(cKey, {
            id: `clr-${Date.now()}-${idx}`,
            name: cName,
            hex: cHex,
            images: normalizeImageList(it.images),
          });
        }
      });

      extraAutoColors.forEach((ec, eIdx) => {
        const cName = ec.name.trim() || `Color ${eIdx + 1}`;
        const cKey = cName.toLowerCase();
        if (!colorMap.has(cKey)) {
          colorMap.set(cKey, {
            id: ec.id || `clr-auto-${Date.now()}-${eIdx}`,
            name: cName,
            hex: ec.hex || '#111827',
            images: [],
            autoTint: true,
          });
        }
      });

      const mergedVariants = Array.from(colorMap.values());
      const allImages = normalizeImageList(draftItems.flatMap((d) => d.images));
      const mergedSizes = Array.from(
        new Set(draftItems.flatMap((d) => d.sizes).concat(parsedDefaultSizes))
      );

      payloads = [
        {
          title: mainTitle,
          main_category: catName,
          sub_category: subName,
          mrp: mrpPrice,
          price: sellingPrice,
          stock: stockNum,
          sizes: mergedSizes,
          images: allImages,
          color_variants: mergedVariants,
          material: encMat,
          dimensions: encDim,
          care: encCare,
          description: finalDesc,
          return_policy: finalRet,
        },
      ];
    } else {
      payloads = draftItems
        .filter((it) => it.title.trim())
        .map((it) => {
          const sellingPrice = calcSellingPrice(it.costPrice);
          const mrpPrice = calcMrp(sellingPrice);
          const catName = it.category || defaultCat || categories[0]?.name || 'General';
          const subName = it.subCategory || defaultSubCat || '';
          const itemImgs = normalizeImageList(it.images);
          const singleColorVariant: ProductColorVariant[] = it.colorName?.trim()
            ? [
                {
                  id: `clr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  name: it.colorName.trim(),
                  hex: it.colorHex || '#111827',
                  images: itemImgs,
                },
              ]
            : [];

          return {
            title: it.title.trim(),
            main_category: catName,
            sub_category: subName,
            mrp: mrpPrice,
            price: sellingPrice,
            stock: typeof it.stock === 'number' && it.stock > 0 ? it.stock : stockNum,
            sizes: it.sizes.length > 0 ? it.sizes : parsedDefaultSizes,
            images: itemImgs,
            color_variants: singleColorVariant,
            material: encMat,
            dimensions: encDim,
            care: encCare,
            description: it.description?.trim() || finalDesc,
            return_policy: finalRet,
          };
        });
    }

    if (payloads.length === 0) {
      onToast('Publish karne ke liye kam se kam 1 valid product name hona chahiye.', 'error');
      return;
    }

    setPublishing(true);
    try {
      const savedCount = await onBulkSaveProducts(payloads);
      if (savedCount > 0) {
        setDraftItems([]);
        setCombinedProductTitle('');
        setExtraAutoColors([]);
      }
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="bg-gradient-to-br from-emerald-50/70 via-white to-amber-50/50 rounded-2xl border-2 border-emerald-200 overflow-hidden shadow-xs">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-emerald-50/40 transition"
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Zap className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                ⚡ Bulk Upload + Auto Margin (Qikink / CSV / Photos)
              </h2>
              {draftItems.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold">
                  {draftItems.length} Ready
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Ek saath 10–100 photos, Qikink CSV ya pasted list upload karein — apna margin (+₹ ya +%) ek baar set karein aur 1 click me sab live!
            </p>
          </div>
        </div>
        <div className="p-2 rounded-xl bg-white border border-slate-200 text-slate-700 shrink-0">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {expanded && (
        <div className="p-4 sm:p-6 pt-0 sm:pt-0 space-y-5 border-t border-emerald-100 mt-1">
          {/* Step 1: Global Auto-Profit & Category Settings */}
          <div className="mt-4 p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>Step 1: Default Category, Sizes &amp; Apna Profit Margin Set Karein</span>
              </span>
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                Example: ₹{defaultCostRs || 220} Cost → ₹{calcSellingPrice(Number(defaultCostRs) || 220)} Selling (MRP ₹{calcMrp(calcSellingPrice(Number(defaultCostRs) || 220))})
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-600 mb-1 block">
                  Default Category
                </label>
                <select
                  value={defaultCat}
                  onChange={(e) => handleCatChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 mb-1 block">
                  Default Subcategory
                </label>
                <select
                  value={defaultSubCat}
                  onChange={(e) => setDefaultSubCat(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                >
                  <option value="">None</option>
                  {availableSubcats.map((sub, idx) => (
                    <option key={`${sub}-${idx}`} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 mb-1 block">
                  Margin Type (Har Product Par Munafa)
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={marginMode}
                    onChange={(e) => setMarginMode(e.target.value as MarginMode)}
                    className="flex-1 px-2.5 py-2 text-xs border border-slate-300 rounded-xl bg-white font-semibold"
                  >
                    <option value="FIXED_RS">+ ₹ Fixed Margin</option>
                    <option value="PERCENT">+ % Margin</option>
                    <option value="NONE">Direct Price (0)</option>
                  </select>
                  {marginMode !== 'NONE' && (
                    <input
                      type="number"
                      min="0"
                      value={marginValue}
                      onChange={(e) => setMarginValue(e.target.value)}
                      placeholder={marginMode === 'FIXED_RS' ? '150' : '40'}
                      className="w-20 px-2.5 py-2 text-xs border border-emerald-400 rounded-xl font-extrabold text-emerald-700 bg-emerald-50/40"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 mb-1 block">
                  Extra MRP Strike (+ ₹ upar)
                </label>
                <input
                  type="number"
                  min="0"
                  value={mrpMarkupRs}
                  onChange={(e) => setMrpMarkupRs(e.target.value)}
                  placeholder="250"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              <div>
                <label className="text-[11px] font-bold text-slate-600 mb-1 block">
                  Default Cost Price ₹ (e.g. Qikink Base ₹220)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min="1"
                    value={defaultCostRs}
                    onChange={(e) => setDefaultCostRs(e.target.value)}
                    placeholder="220"
                    className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold"
                  />
                  {draftItems.length > 0 && (
                    <button
                      type="button"
                      onClick={handleApplyDefaultCostToAll}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-900 text-white text-[11px] font-bold whitespace-nowrap"
                    >
                      Apply All
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 mb-1 block">
                  Default Sizes (comma-separated)
                </label>
                <input
                  type="text"
                  value={defaultSizesStr}
                  onChange={(e) => setDefaultSizesStr(e.target.value)}
                  placeholder="M, L, XL, XXL"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 mb-1 block">
                  Default Stock Qty
                </label>
                <input
                  type="number"
                  min="1"
                  value={defaultStock}
                  onChange={(e) => setDefaultStock(e.target.value)}
                  placeholder="100"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 mb-1 block">
                  Auto Specs &amp; Care Preset
                </label>
                <select
                  value={specPresetKey}
                  onChange={(e) =>
                    handleSpecPresetChange(e.target.value as keyof typeof SPEC_PRESETS)
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                >
                  <option value="Fashion">Fashion / T-Shirt (Auto Bio-Wash Specs)</option>
                  <option value="Home & Kitchen">Home &amp; Kitchen (Auto Specs)</option>
                  <option value="Electronics">Electronics (Auto Specs)</option>
                  <option value="Beauty">Beauty &amp; Care (Auto Specs)</option>
                  <option value="None">Blank (Custom Likhein)</option>
                </select>
              </div>
            </div>

            {/* Editable Cloth Details & Description */}
            <div className="pt-2 border-t border-slate-100 space-y-2.5">
              <p className="text-[11px] font-extrabold text-slate-700">
                Kapde / Product Details (Yahan apni marzi se edit karein — sabhi products me save hoga):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 mb-1 block">
                    {spec1Label || 'Material / Fabric'}
                  </label>
                  <input
                    type="text"
                    value={spec1Val}
                    onChange={(e) => setSpec1Val(e.target.value)}
                    placeholder="e.g. 100% Cotton 220 GSM"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 mb-1 block">
                    {spec2Label || 'Fit / Dimensions'}
                  </label>
                  <input
                    type="text"
                    value={spec2Val}
                    onChange={(e) => setSpec2Val(e.target.value)}
                    placeholder="e.g. Oversized / Regular Fit"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 mb-1 block">
                    {spec3Label || 'Wash & Care'}
                  </label>
                  <input
                    type="text"
                    value={spec3Val}
                    onChange={(e) => setSpec3Val(e.target.value)}
                    placeholder="e.g. Cold Wash Only"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="text-[10px] font-bold text-slate-500 mb-1 block">
                    Product Description
                  </label>
                  <textarea
                    rows={2}
                    value={customDesc}
                    onChange={(e) => setCustomDesc(e.target.value)}
                    placeholder="Product ke baare me short details likhein..."
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 mb-1 block">
                    Return / Exchange Policy
                  </label>
                  <textarea
                    rows={2}
                    value={customReturnPolicy}
                    onChange={(e) => setCustomReturnPolicy(e.target.value)}
                    placeholder="5 Days Easy Return"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Step 2: 3 Ways to Add Products in Bulk */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setInputMode('PHOTOS')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition ${
                  inputMode === 'PHOTOS'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Images className="w-4 h-4" />
                <span>1. Select Multiple Photos (Sabse Easy)</span>
              </button>
              <button
                type="button"
                onClick={() => setInputMode('CSV')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition ${
                  inputMode === 'CSV'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>2. Upload CSV (Qikink Export / Excel)</span>
              </button>
              <button
                type="button"
                onClick={() => setInputMode('PASTE')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition ${
                  inputMode === 'PASTE'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <ClipboardPaste className="w-4 h-4" />
                <span>3. Quick Paste List (Name | Price | Link)</span>
              </button>
            </div>

            {inputMode === 'PHOTOS' && (
              <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-emerald-400 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-extrabold text-slate-900">
                    Apne folder / phone se 10, 20 ya 50 product photos ek saath select karein!
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Photo ke filename se naam automatic ban jayega aur Default Cost (₹{defaultCostRs || 220}) + aapka Margin automatic jud jayega. Niche table me aap kisi bhi item ka naam ya cost turant badal sakte hain.
                  </p>
                </div>
                <label className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 shadow-xs">
                  <Upload className="w-4 h-4" />
                  <span>{uploadingPhotos ? 'Compressing Photos...' : 'Choose Multiple Photos'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={uploadingPhotos}
                    onChange={handleBulkPhotoFiles}
                    className="hidden"
                  />
                </label>
              </div>
            )}

            {inputMode === 'CSV' && (
              <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-extrabold text-slate-900">
                    Qikink Export CSV ya Excel (.csv) file upload karein
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Supported columns: <span className="font-semibold">Title / Product Name, Product Price / Cost, Image URL / Image Src, Sizes, Category, Stock</span>. Same naam wale Qikink rows automatically 1 product me merge ho jayenge.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDownloadSampleCsv}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Sample CSV</span>
                  </button>
                  <label className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs">
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Upload CSV File</span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={handleCsvUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            )}

            {inputMode === 'PASTE' && (
              <div className="space-y-2.5">
                <p className="text-[11px] text-slate-600">
                  Har line me ek product dalein format: <span className="font-mono font-bold text-slate-800">Product Name | Cost Price | Image URL</span> (Excel / Sheets se direct copy-paste bhi chalega):
                </p>
                <textarea
                  rows={4}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={`Oversized Black Graphic Tee | 220 | https://example.com/tee1.jpg\nClassic White Cotton Polo | 260 | https://example.com/tee2.jpg`}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={handleParsePasteLines}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Pasted Products to Batch</span>
                </button>
              </div>
            )}
          </div>

          {/* Step 3: Batch Review Table & 1-Click Publish All */}
          {draftItems.length > 0 && (
            <div className="p-4 rounded-2xl bg-white border border-emerald-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Batch Preview ({draftItems.length} Photos / Rows Ready)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Yahan naam, Color aur Cost ₹ edit karein — Selling Price &amp; MRP margin ke hisab se live update hota hai.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCombineAsSingleColorProduct((v) => !v)}
                    className={`px-3 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 border transition ${
                      combineAsSingleColorProduct
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5" />
                    <span>
                      {combineAsSingleColorProduct
                        ? '✓ Multi-Color 1 Product ON'
                        : 'Combine as 1 Multi-Color Product'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftItems([])}
                    className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear All</span>
                  </button>
                  <button
                    type="button"
                    disabled={publishing || uploadingPhotos}
                    onClick={handlePublishAll}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-60"
                  >
                    <Zap className="w-4 h-4" />
                    <span>
                      {publishing
                        ? 'Publishing...'
                        : combineAsSingleColorProduct
                        ? `Publish 1 Product (${draftItems.length} Photo${draftItems.length > 1 ? 's' : ''}${extraAutoColors.length > 0 ? ` + ${extraAutoColors.length} Auto-Colors` : ''})`
                        : `Publish All ${draftItems.length} Products Live`}
                    </span>
                  </button>
                </div>
              </div>

              {combineAsSingleColorProduct && (
                <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <div className="flex-1">
                      <label className="text-[11px] font-extrabold text-indigo-950 block mb-1">
                        🎨 Combined Multi-Color Product Name (Jaise: &quot;Gentle Soul Cute Dog Crop T-Shirt&quot;)
                      </label>
                      <input
                        type="text"
                        value={combinedProductTitle}
                        onChange={(e) => setCombinedProductTitle(e.target.value)}
                        placeholder={draftItems[0]?.title || 'Enter main product title...'}
                        className="w-full px-3 py-2 text-xs border border-indigo-300 rounded-xl bg-white font-bold text-slate-900"
                      />
                    </div>
                    <p className="text-[11px] text-indigo-800 sm:max-w-xs leading-snug">
                      Niche table me har photo ka <strong>Color</strong> chunein — same color ki Front/Back photos automatic 1 color dot me merge ho jayengi!
                    </p>
                  </div>

                  {/* 1-Photo Extra Auto-Tint Colors */}
                  <div className="pt-2.5 border-t border-indigo-200/80 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-extrabold text-indigo-950">
                          ✨ 1-Photo Auto-Colors (Bina alag photo upload kiye aur colors add karein)
                        </p>
                        <p className="text-[10px] text-indigo-800">
                          Upar 1st photo par ye colors automatic set ho jayenge — customer color dot dabate hi kapda us color ka dikhega!
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCustomAutoColorModalOpen(true)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-brand text-white text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Custom RGB Color</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {BULK_COLOR_PRESETS.slice(0, 18).map((preset) => {
                        const already = extraAutoColors.some(
                          (c) => c.name.toLowerCase() === preset.name.toLowerCase()
                        );
                        return (
                          <button
                            key={`auto-preset-${preset.name}`}
                            type="button"
                            onClick={() => {
                              if (already) {
                                setExtraAutoColors((prev) =>
                                  prev.filter((c) => c.name.toLowerCase() !== preset.name.toLowerCase())
                                );
                              } else {
                                setExtraAutoColors((prev) => [
                                  ...prev,
                                  {
                                    id: `clr-auto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                                    name: preset.name,
                                    hex: preset.hex,
                                  },
                                ]);
                              }
                            }}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold transition ${
                              already
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white text-slate-700 border-indigo-200 hover:border-indigo-400'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-slate-300 shrink-0"
                              style={{ backgroundColor: preset.hex }}
                            />
                            <span>{preset.name}</span>
                          </button>
                        );
                      })}
                    </div>

                    {extraAutoColors.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {extraAutoColors.map((ec) => (
                          <div
                            key={ec.id}
                            className="flex items-center gap-2 p-1.5 pr-2 rounded-xl bg-white border border-indigo-200 shadow-2xs"
                          >
                            <div className="w-11 h-11 rounded-lg bg-slate-50 border border-slate-200 overflow-hidden shrink-0">
                              <TintedProductImage
                                src={draftItems[0]?.images?.[0] || ''}
                                tintHex={ec.hex}
                                alt={ec.name}
                                className="w-full h-full object-contain p-0.5"
                              />
                            </div>
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1">
                                <RgbColorPickerButton
                                  value={ec.hex}
                                  colorName={ec.name}
                                  showNameInput
                                  onChange={({ hex, name }) =>
                                    setExtraAutoColors((prev) =>
                                      prev.map((x) =>
                                        x.id === ec.id
                                          ? { ...x, hex, ...(name ? { name } : {}) }
                                          : x
                                      )
                                    )
                                  }
                                  className="w-4 h-4 rounded-md border border-slate-300 cursor-pointer shrink-0"
                                />
                                <span className="text-[11px] font-extrabold text-slate-900">
                                  {ec.name}
                                </span>
                              </div>
                              <span className="text-[9px] font-mono text-slate-400 uppercase">
                                {ec.hex}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setExtraAutoColors((prev) => prev.filter((x) => x.id !== ec.id))
                              }
                              aria-label={`Remove ${ec.name}`}
                              className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-[28rem] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 sticky top-0 z-10 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-2.5 font-bold">Order / Photo (Click to Zoom)</th>
                      <th className="py-2 px-2.5 font-bold min-w-[180px]">Product Name</th>
                      <th className="py-2 px-2.5 font-bold min-w-[140px]">Color Dot (Optional)</th>
                      <th className="py-2 px-2.5 font-bold w-24">Cost ₹</th>
                      <th className="py-2 px-2.5 font-bold whitespace-nowrap">Selling Price</th>
                      <th className="py-2 px-2.5 font-bold whitespace-nowrap">Auto MRP</th>
                      <th className="py-2 px-2.5 font-bold">Profit</th>
                      <th className="py-2 px-2.5 font-bold text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {draftItems.map((item, idx) => {
                      const selling = calcSellingPrice(item.costPrice);
                      const mrpVal = calcMrp(selling);
                      const profit = Math.max(0, selling - item.costPrice);
                      const isFirstRow = idx === 0;
                      return (
                        <tr key={item.uid} className="hover:bg-slate-50/70">
                          <td className="py-2 px-2.5">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => item.images[0] && setZoomImageUrl(item.images[0])}
                                title="Bada photo dekhne ke liye click karein"
                                className="relative w-16 h-16 rounded-xl bg-white border border-slate-200 overflow-hidden shrink-0 hover:border-brand transition"
                              >
                                <SafeImage
                                  src={item.images[0] || ''}
                                  alt={item.title}
                                  className="w-full h-full object-contain p-0.5"
                                />
                                {isFirstRow && combineAsSingleColorProduct && (
                                  <span className="absolute top-0.5 left-0.5 px-1 py-0.5 rounded bg-emerald-600 text-white text-[8px] font-extrabold leading-none">
                                    1st
                                  </span>
                                )}
                              </button>
                              <div className="flex flex-col gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={isFirstRow}
                                  onClick={() => makeFirstDraftItem(idx)}
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold inline-flex items-center gap-0.5 ${
                                    isFirstRow
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-slate-900 hover:bg-brand text-white'
                                  }`}
                                >
                                  {isFirstRow ? (
                                    <>
                                      <Check className="w-2.5 h-2.5" />
                                      <span>1st</span>
                                    </>
                                  ) : (
                                    <span>Set 1st</span>
                                  )}
                                </button>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={isFirstRow}
                                    onClick={() => moveDraftItem(idx, -1)}
                                    title="Move Up"
                                    className="p-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30 text-slate-700"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === draftItems.length - 1}
                                    onClick={() => moveDraftItem(idx, 1)}
                                    title="Move Down"
                                    className="p-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30 text-slate-700"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2 px-2.5">
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDraftItems((prev) =>
                                  prev.map((x) => (x.uid === item.uid ? { ...x, title: val } : x))
                                );
                              }}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg font-semibold text-slate-900"
                            />
                          </td>
                          <td className="py-2 px-2.5">
                            <div className="flex items-center gap-1.5 min-w-[155px]">
                              <RgbColorPickerButton
                                value={item.colorHex || '#111827'}
                                colorName={item.colorName || ''}
                                showNameInput
                                onChange={({ hex: newHex, name: newName }) => {
                                  setDraftItems((prev) =>
                                    prev.map((x) =>
                                      x.uid === item.uid
                                        ? {
                                            ...x,
                                            colorHex: newHex,
                                            ...(newName ? { colorName: newName } : {}),
                                          }
                                        : x
                                    )
                                  );
                                }}
                                title="RGB number / Hex se color set karein"
                                className="w-7 h-7 rounded-lg border-2 border-slate-300 shadow-inner cursor-pointer shrink-0"
                              />
                              <input
                                type="text"
                                list="bulk-color-suggestions"
                                value={item.colorName || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const exactMatch = BULK_COLOR_PRESETS.find(
                                    (p) => p.name.toLowerCase() === val.trim().toLowerCase()
                                  );
                                  const smartMatch = exactMatch || detectColorFromText(val);
                                  setDraftItems((prev) =>
                                    prev.map((x) =>
                                      x.uid === item.uid
                                        ? {
                                            ...x,
                                            colorName: val,
                                            ...(smartMatch ? { colorHex: smartMatch.hex } : {}),
                                          }
                                        : x
                                    )
                                  );
                                }}
                                placeholder="Color name / pick..."
                                className="w-full px-2 py-1.5 text-[11px] border border-slate-300 rounded-lg bg-white font-semibold text-slate-800"
                              />
                            </div>
                          </td>
                          <td className="py-2 px-2.5">
                            <input
                              type="number"
                              min="1"
                              value={item.costPrice}
                              onChange={(e) => {
                                const val = Math.max(0, Number(e.target.value) || 0);
                                setDraftItems((prev) =>
                                  prev.map((x) =>
                                    x.uid === item.uid ? { ...x, costPrice: val } : x
                                  )
                                );
                              }}
                              className="w-20 px-2 py-1.5 text-xs border border-slate-300 rounded-lg font-bold tabular-nums"
                            />
                          </td>
                          <td className="py-2 px-2.5 font-extrabold text-emerald-700 tabular-nums">
                            ₹{selling}
                          </td>
                          <td className="py-2 px-2.5 text-slate-400 line-through tabular-nums">
                            ₹{mrpVal}
                          </td>
                          <td className="py-2 px-2.5">
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold tabular-nums">
                              +₹{profit}
                            </span>
                          </td>
                          <td className="py-2 px-2.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setDraftItems((prev) => prev.filter((x) => x.uid !== item.uid))
                              }
                              aria-label="Remove batch item"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      <datalist id="bulk-color-suggestions">
        {BULK_COLOR_PRESETS.map((c) => (
          <option key={c.name} value={c.name} />
        ))}
      </datalist>

      <RgbColorPickerModal
        isOpen={customAutoColorModalOpen}
        initialHex="#1e3a8a"
        initialName=""
        showNameInput
        title="Add Custom Auto-Color (RGB / Hex)"
        onCancel={() => setCustomAutoColorModalOpen(false)}
        onConfirm={({ hex, name }) => {
          const cleanName = (name || '').trim() || `Color ${hex.toUpperCase()}`;
          setExtraAutoColors((prev) => [
            ...prev,
            {
              id: `clr-auto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: cleanName,
              hex,
            },
          ]);
          setCustomAutoColorModalOpen(false);
        }}
      />

      {zoomImageUrl && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomImageUrl('')}
        >
          <div
            className="relative bg-white rounded-2xl p-2 max-w-md w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomImageUrl('')}
              aria-label="Close photo preview"
              className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-slate-900/80 text-white flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
            <SafeImage
              src={zoomImageUrl}
              alt="Zoomed product photo"
              className="w-full max-h-[75vh] object-contain rounded-xl bg-slate-50"
            />
          </div>
        </div>
      )}
    </div>
  );
};
