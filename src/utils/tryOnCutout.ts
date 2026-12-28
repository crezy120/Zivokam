import { Product } from '../types/store';
import { normalizeHex, recolorGarmentDataUrl } from './garmentColor';

export interface TryOnCutoutResult {
  url: string;
  bgRemoved: boolean;
  isCorsBlocked: boolean;
  width: number;
  height: number;
}

const MAX_CUTOUT_CACHE = 40;
const cutoutCache = new Map<string, TryOnCutoutResult>();
const corsBlockedSet = new Set<string>();

const FASHION_INCLUDE_RE =
  /\b(fashion|t-?shirt|tee|shirt|kurti|kurta|saree|sadi|suit|salwar|lehenga|dress|gown|top|crop|jacket|hoodie|sweatshirt|sweater|cardigan|blazer|coat|jeans|trouser|pant|palazzo|skirt|frock|dupatta|shrug|polo|sleeve|apparel|cloth|wear|ethnic|garment|tunic|co-?ord|kaftan|vest|blouse|choli|anarkali)\b/i;

const NON_HUMAN_EXCLUDE_RE =
  /\b(pet|dog|cat|puppy|kitten|animal|kitchen|cleaning|scrubber|plate|cup|bowl|container|utensil|lint|remover|gadget|charger|cable|beauty|serum|cream|lotion|mist|shampoo|soap|lipstick|toy)\b/i;

/**
 * Returns true when a product is likely wearable clothing suitable for the live Trial Room.
 */
export function isFashionTryOnEligible(product: Product | null | undefined): boolean {
  if (!product) return false;
  const catText = `${product.main_category || ''} ${product.sub_category || ''}`.toLowerCase();
  const titleText = (product.title || '').toLowerCase();

  // Exclude pet apparel or kitchen/beauty items explicitly
  if (NON_HUMAN_EXCLUDE_RE.test(catText) || /\b(dog|cat|pet|puppy|kitten)\b/i.test(titleText)) {
    return false;
  }

  return FASHION_INCLUDE_RE.test(catText) || FASHION_INCLUDE_RE.test(titleText);
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = src;
  });
}

function distSq(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr + dg * dg + db * db;
}

/**
 * Prepares a clean garment overlay for the Live Trial Room:
 * 1) Applies Auto-Color tint if tintHex is provided.
 * 2) Flood-fills uniform studio background from the outer edges to transparency.
 * 3) Tightly trims outer transparent margins so the garment aligns cleanly to shoulders.
 */
export async function prepareTryOnCutout(
  src: string,
  tintHex?: string | null,
  removeBg = true
): Promise<TryOnCutoutResult> {
  const cleanSrc = String(src || '').trim().replace(/&amp;/g, '&');
  if (!cleanSrc) {
    return { url: '', bgRemoved: false, isCorsBlocked: false, width: 1, height: 1 };
  }

  const activeHex = tintHex ? normalizeHex(tintHex, '') : '';
  const cacheKey = `${cleanSrc}__${activeHex}__${removeBg ? 'nobg' : 'orig'}`;
  const cached = cutoutCache.get(cacheKey);
  if (cached) return cached;

  let workingSrc = cleanSrc;
  if (activeHex) {
    const tinted = await recolorGarmentDataUrl(cleanSrc, activeHex);
    if (tinted) {
      workingSrc = tinted;
    }
  }

  if (!removeBg) {
    const result: TryOnCutoutResult = {
      url: workingSrc,
      bgRemoved: false,
      isCorsBlocked: false,
      width: 1,
      height: 1,
    };
    return result;
  }

  if (corsBlockedSet.has(workingSrc)) {
    return {
      url: workingSrc,
      bgRemoved: false,
      isCorsBlocked: true,
      width: 1,
      height: 1,
    };
  }

  try {
    const img = await loadImg(workingSrc);
    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (!natW || !natH) {
      return { url: workingSrc, bgRemoved: false, isCorsBlocked: false, width: 1, height: 1 };
    }

    const maxDim = 640;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { url: workingSrc, bgRemoved: false, isCorsBlocked: false, width: w, height: h };
    }

    ctx.drawImage(img, 0, 0, w, h);
    let imgData: ImageData;
    try {
      imgData = ctx.getImageData(0, 0, w, h);
    } catch {
      corsBlockedSet.add(workingSrc);
      return { url: workingSrc, bgRemoved: false, isCorsBlocked: true, width: w, height: h };
    }

    const data = imgData.data;
    const total = w * h;

    // If image already has significant transparency (PNG cutout), just trim whitespace
    let transparentCount = 0;
    const sampleStep = Math.max(1, Math.floor(total / 1500));
    let sampledCount = 0;
    for (let i = 0; i < total; i += sampleStep) {
      sampledCount += 1;
      if (data[i * 4 + 3] < 40) transparentCount += 1;
    }
    const alreadyCutout = sampledCount > 0 && transparentCount / sampledCount > 0.14;

    let didRemoveBg = alreadyCutout;

    if (!alreadyCutout) {
      // Sample 4 corner patches to detect solid background color
      const patch = Math.min(6, Math.max(2, Math.floor(Math.min(w, h) * 0.04)));
      const samples: Array<[number, number, number]> = [];
      const addPatch = (sx: number, sy: number) => {
        for (let dy = 0; dy < patch; dy += 1) {
          for (let dx = 0; dx < patch; dx += 1) {
            const x = Math.min(w - 1, Math.max(0, sx + dx));
            const y = Math.min(h - 1, Math.max(0, sy + dy));
            const idx = (y * w + x) * 4;
            if (data[idx + 3] > 200) {
              samples.push([data[idx], data[idx + 1], data[idx + 2]]);
            }
          }
        }
      };
      addPatch(0, 0);
      addPatch(w - patch, 0);
      addPatch(0, h - patch);
      addPatch(w - patch, h - patch);

      if (samples.length >= 6) {
        const bgR = Math.round(samples.reduce((s, p) => s + p[0], 0) / samples.length);
        const bgG = Math.round(samples.reduce((s, p) => s + p[1], 0) / samples.length);
        const bgB = Math.round(samples.reduce((s, p) => s + p[2], 0) / samples.length);
        const maxSpreadSq = samples.reduce(
          (m, p) => Math.max(m, distSq(p[0], p[1], p[2], bgR, bgG, bgB)),
          0
        );

        // Only flood-fill when background is reasonably uniform (studio / white / light grey)
        const isUniformBg = maxSpreadSq < 58 * 58;
        if (isUniformBg) {
          const isBg = new Uint8Array(total);
          const queue = new Int32Array(total);
          let head = 0;
          let tail = 0;
          const strictThreshSq = 36 * 36;
          const softNearWhite = bgR > 215 && bgG > 215 && bgB > 215;

          const matchesBg = (pxIdx: number): boolean => {
            const i = pxIdx * 4;
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const a = data[i + 3];
            if (a < 30) return true;
            if (distSq(r, g, b, bgR, bgG, bgB) <= strictThreshSq) return true;
            if (softNearWhite && r > 224 && g > 224 && b > 224) {
              const chroma = Math.max(r, g, b) - Math.min(r, g, b);
              if (chroma < 20) return true;
            }
            return false;
          };

          const seed = (x: number, y: number) => {
            const idx = y * w + x;
            if (!isBg[idx] && matchesBg(idx)) {
              isBg[idx] = 1;
              queue[tail++] = idx;
            }
          };

          for (let x = 0; x < w; x += 1) {
            seed(x, 0);
            seed(x, h - 1);
          }
          for (let y = 1; y < h - 1; y += 1) {
            seed(0, y);
            seed(w - 1, y);
          }

          while (head < tail) {
            const curr = queue[head++];
            const x = curr % w;
            const y = (curr - x) / w;
            if (x > 0) {
              const n = curr - 1;
              if (!isBg[n] && matchesBg(n)) {
                isBg[n] = 1;
                queue[tail++] = n;
              }
            }
            if (x < w - 1) {
              const n = curr + 1;
              if (!isBg[n] && matchesBg(n)) {
                isBg[n] = 1;
                queue[tail++] = n;
              }
            }
            if (y > 0) {
              const n = curr - w;
              if (!isBg[n] && matchesBg(n)) {
                isBg[n] = 1;
                queue[tail++] = n;
              }
            }
            if (y < h - 1) {
              const n = curr + w;
              if (!isBg[n] && matchesBg(n)) {
                isBg[n] = 1;
                queue[tail++] = n;
              }
            }
          }

          const removedRatio = tail / total;
          // Guard against accidentally wiping out the entire shirt (keep if between 6% and 94%)
          if (removedRatio >= 0.06 && removedRatio <= 0.94) {
            for (let p = 0; p < total; p += 1) {
              if (isBg[p]) {
                data[p * 4 + 3] = 0;
              }
            }
            // Soft 1px feathering on boundary pixels adjacent to removed background
            for (let y = 1; y < h - 1; y += 1) {
              for (let x = 1; x < w - 1; x += 1) {
                const p = y * w + x;
                if (isBg[p]) continue;
                const adjBg =
                  isBg[p - 1] + isBg[p + 1] + isBg[p - w] + isBg[p + w];
                if (adjBg > 0) {
                  const i = p * 4;
                  const dist = Math.sqrt(distSq(data[i], data[i + 1], data[i + 2], bgR, bgG, bgB));
                  if (dist < 62) {
                    data[i + 3] = Math.round(data[i + 3] * Math.max(0.28, (dist - 22) / 40));
                  }
                }
              }
            }
            ctx.putImageData(imgData, 0, 0);
            didRemoveBg = true;
          }
        }
      }
    }

    // Tightly trim outer transparent box so sizing matches shoulders cleanly
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;
    if (didRemoveBg) {
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          if (data[(y * w + x) * 4 + 3] > 28) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
    }

    let outCanvas = canvas;
    if (didRemoveBg && maxX > minX && maxY > minY) {
      const pad = 6;
      const cx = Math.max(0, minX - pad);
      const cy = Math.max(0, minY - pad);
      const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
      const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);
      const trimmed = document.createElement('canvas');
      trimmed.width = cw;
      trimmed.height = ch;
      const tCtx = trimmed.getContext('2d');
      if (tCtx) {
        tCtx.drawImage(canvas, cx, cy, cw, ch, 0, 0, cw, ch);
        outCanvas = trimmed;
      }
    }

    const outUrl = outCanvas.toDataURL('image/png');
    const result: TryOnCutoutResult = {
      url: outUrl,
      bgRemoved: didRemoveBg,
      isCorsBlocked: false,
      width: outCanvas.width,
      height: outCanvas.height,
    };

    if (cutoutCache.size >= MAX_CUTOUT_CACHE) {
      const oldestKey = cutoutCache.keys().next().value;
      if (oldestKey) cutoutCache.delete(oldestKey);
    }
    cutoutCache.set(cacheKey, result);
    return result;
  } catch {
    return { url: workingSrc, bgRemoved: false, isCorsBlocked: false, width: 1, height: 1 };
  }
}

export interface CompositeTryOnOptions {
  sourceEl: HTMLVideoElement | HTMLImageElement;
  containerW: number;
  containerH: number;
  mirrored: boolean;
  garmentUrl: string;
  garmentScale: number;
  garmentWidthFactor: number;
  garmentOffsetX: number; // % of container width
  garmentOffsetY: number; // % of container height
  garmentOpacity: number;
  useMultiplyBlend: boolean;
  storeName: string;
  productTitle: string;
  colorName?: string;
  price: number;
}

/**
 * Captures the live mirror / selfie photo with the positioned garment cutout and subtle ZIVOKAM tag.
 */
export async function captureTryOnComposite(opts: CompositeTryOnOptions): Promise<string | null> {
  try {
    const outW = 720;
    const aspect = opts.containerW > 0 && opts.containerH > 0 ? opts.containerH / opts.containerW : 1.33;
    const outH = Math.max(480, Math.min(1280, Math.round(outW * aspect)));

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, outW, outH);

    // Draw background video/image with object-cover framing
    const srcW =
      opts.sourceEl instanceof HTMLVideoElement
        ? opts.sourceEl.videoWidth
        : opts.sourceEl.naturalWidth;
    const srcH =
      opts.sourceEl instanceof HTMLVideoElement
        ? opts.sourceEl.videoHeight
        : opts.sourceEl.naturalHeight;

    if (srcW > 0 && srcH > 0) {
      const srcAspect = srcW / srcH;
      const dstAspect = outW / outH;
      let drawW = outW;
      let drawH = outH;
      let dx = 0;
      let dy = 0;
      if (srcAspect > dstAspect) {
        drawW = outH * srcAspect;
        dx = (outW - drawW) / 2;
      } else {
        drawH = outW / srcAspect;
        dy = (outH - drawH) / 2;
      }
      ctx.save();
      if (opts.mirrored) {
        ctx.translate(outW, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(opts.sourceEl, dx, dy, drawW, drawH);
      ctx.restore();
    }

    // Draw garment cutout at exact user-positioned frame
    if (opts.garmentUrl) {
      const gImg = await loadImg(opts.garmentUrl);
      const gwNat = gImg.naturalWidth || gImg.width || 1;
      const ghNat = gImg.naturalHeight || gImg.height || 1;
      const baseWidth = outW * 0.62 * opts.garmentScale * opts.garmentWidthFactor;
      const drawGH = (baseWidth / opts.garmentWidthFactor) * (ghNat / gwNat) * 0.96;
      const centerX = outW * (0.5 + opts.garmentOffsetX / 100);
      const centerY = outH * (0.56 + opts.garmentOffsetY / 100);

      ctx.save();
      ctx.globalAlpha = Math.max(0.4, Math.min(1, opts.garmentOpacity));
      if (opts.useMultiplyBlend) {
        ctx.globalCompositeOperation = 'multiply';
      }
      ctx.drawImage(gImg, centerX - baseWidth / 2, centerY - drawGH / 2, baseWidth, drawGH);
      ctx.restore();
    }

    // Subtle bottom watermark card
    const barH = 74;
    const grad = ctx.createLinearGradient(0, outH - barH - 24, 0, outH);
    grad.addColorStop(0, 'rgba(2, 6, 23, 0)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0.86)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, outH - barH - 24, outW, barH + 24);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'middle';
    const titleShort =
      opts.productTitle.length > 34 ? `${opts.productTitle.slice(0, 32)}…` : opts.productTitle;
    ctx.fillText(titleShort, 24, outH - 42);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 15px system-ui, -apple-system, sans-serif';
    const subParts = [
      opts.colorName ? opts.colorName : '',
      `₹${opts.price}`,
      `${opts.storeName} · Live Trial Room`,
    ].filter(Boolean);
    ctx.fillText(subParts.join('  •  '), 24, outH - 18);

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}
