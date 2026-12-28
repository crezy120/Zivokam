export interface ApparelColorPreset {
  name: string;
  hex: string;
}

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export const APPAREL_COLOR_PRESETS: ApparelColorPreset[] = [
  { name: 'White', hex: '#f8fafc' },
  { name: 'Black', hex: '#111827' },
  { name: 'Acid Black', hex: '#1f2937' },
  { name: 'Charcoal Grey', hex: '#374151' },
  { name: 'Heather Grey', hex: '#6b7280' },
  { name: 'Navy Blue', hex: '#1e3a8a' },
  { name: 'Royal Blue', hex: '#2563eb' },
  { name: 'Sky Blue', hex: '#38bdf8' },
  { name: 'Petrol Blue', hex: '#0f4c5c' },
  { name: 'Teal', hex: '#0d9488' },
  { name: 'Light Pink', hex: '#fbcfe8' },
  { name: 'Baby Pink', hex: '#f9a8d4' },
  { name: 'Pink', hex: '#f472b6' },
  { name: 'Lavender', hex: '#c4b5fd' },
  { name: 'Purple', hex: '#7e22ce' },
  { name: 'Bottle Green', hex: '#064e3b' },
  { name: 'Dark Green', hex: '#14532d' },
  { name: 'Olive', hex: '#4d5d33' },
  { name: 'Mint Green', hex: '#6ee7b7' },
  { name: 'Maroon', hex: '#7f1d1d' },
  { name: 'Burgundy', hex: '#881337' },
  { name: 'Red', hex: '#dc2626' },
  { name: 'Coral', hex: '#fb7185' },
  { name: 'Peach', hex: '#fdba74' },
  { name: 'Orange', hex: '#ea580c' },
  { name: 'Mustard', hex: '#ca8a04' },
  { name: 'Yellow', hex: '#eab308' },
  { name: 'Beige', hex: '#d6c7b2' },
  { name: 'Coffee Brown', hex: '#4b2e2a' },
];

export function clampByte(val: number): number {
  const n = Number.isFinite(val) ? Math.round(val) : 0;
  return Math.max(0, Math.min(255, n));
}

export function normalizeHex(raw: string, fallback = '#111827'): string {
  const cleaned = String(raw || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((c) => c + c)
      .join('');
    return `#${expanded.toLowerCase()}`;
  }
  if (/^[0-9a-f]{6}$/i.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`;
  }
  if (/^[0-9a-f]{8}$/i.test(cleaned)) {
    return `#${cleaned.slice(0, 6).toLowerCase()}`;
  }
  return fallback;
}

export function hexToRgb(hex: string): RgbColor {
  const normalized = normalizeHex(hex, '#111827').slice(1);
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function detectApparelColorFromText(text: string): ApparelColorPreset | null {
  const lower = String(text || '').toLowerCase();
  if (!lower.trim()) return null;
  const sorted = [...APPAREL_COLOR_PRESETS].sort((a, b) => b.name.length - a.name.length);
  for (const preset of sorted) {
    if (lower.includes(preset.name.toLowerCase())) return preset;
  }
  if (lower.includes('navy')) return APPAREL_COLOR_PRESETS.find((c) => c.name === 'Navy Blue') || null;
  if (lower.includes('grey') || lower.includes('gray'))
    return APPAREL_COLOR_PRESETS.find((c) => c.name === 'Heather Grey') || null;
  if (lower.includes('brown') || lower.includes('coffee'))
    return APPAREL_COLOR_PRESETS.find((c) => c.name === 'Coffee Brown') || null;
  if (lower.includes('green'))
    return APPAREL_COLOR_PRESETS.find((c) => c.name === 'Dark Green') || null;
  if (lower.includes('blue'))
    return APPAREL_COLOR_PRESETS.find((c) => c.name === 'Sky Blue') || null;
  return null;
}

const MAX_RECOLOR_CACHE = 64;
const recolorCache = new Map<string, string>();
const failedCorsSet = new Set<string>();

function loadImageForCanvas(src: string): Promise<HTMLImageElement> {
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

function colorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Recolors the garment inside a product mockup while preserving the outer
 * background (via edge flood-fill) and fabric folds/shadows/highlights.
 * Returns null if the image blocks canvas pixel access (CORS).
 */
export async function recolorGarmentDataUrl(
  src: string,
  targetHex: string
): Promise<string | null> {
  const cleanSrc = String(src || '').trim().replace(/&amp;/g, '&');
  if (!cleanSrc) return null;
  const normHex = normalizeHex(targetHex, '');
  if (!normHex) return null;

  const cacheKey = `${cleanSrc}__${normHex}`;
  const cached = recolorCache.get(cacheKey);
  if (cached) return cached;
  if (failedCorsSet.has(cleanSrc)) return null;

  try {
    const img = await loadImageForCanvas(cleanSrc);
    const maxDim = 540;
    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (!natW || !natH) return null;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, w, h);
    let imgData: ImageData;
    try {
      imgData = ctx.getImageData(0, 0, w, h);
    } catch {
      failedCorsSet.add(cleanSrc);
      return null;
    }

    const data = imgData.data;
    const total = w * h;

    // 1. Sample 4 corners (small 3x3 patches) to detect solid background color
    const cornerSamples: RgbColor[] = [];
    const patchSize = Math.min(4, Math.floor(Math.min(w, h) * 0.04) + 1);
    const sampleCorner = (sx: number, sy: number) => {
      for (let dy = 0; dy < patchSize; dy++) {
        for (let dx = 0; dx < patchSize; dx++) {
          const x = Math.min(w - 1, Math.max(0, sx + dx));
          const y = Math.min(h - 1, Math.max(0, sy + dy));
          const i = (y * w + x) * 4;
          if (data[i + 3] > 200) {
            cornerSamples.push({ r: data[i], g: data[i + 1], b: data[i + 2] });
          }
        }
      }
    };
    sampleCorner(0, 0);
    sampleCorner(w - patchSize, 0);
    sampleCorner(0, h - patchSize);
    sampleCorner(w - patchSize, h - patchSize);

    let bgR = 255;
    let bgG = 255;
    let bgB = 255;
    let hasUniformBg = false;

    if (cornerSamples.length >= 4) {
      bgR = Math.round(cornerSamples.reduce((s, c) => s + c.r, 0) / cornerSamples.length);
      bgG = Math.round(cornerSamples.reduce((s, c) => s + c.g, 0) / cornerSamples.length);
      bgB = Math.round(cornerSamples.reduce((s, c) => s + c.b, 0) / cornerSamples.length);
      const maxCornerSpread = cornerSamples.reduce(
        (m, c) => Math.max(m, colorDist(c.r, c.g, c.b, bgR, bgG, bgB)),
        0
      );
      hasUniformBg = maxCornerSpread < 60;
    }

    // 2. Flood-fill background pixels from image borders (separates shirt silhouette cleanly)
    const isBg = new Uint8Array(total);
    if (hasUniformBg) {
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;
      const bgThreshold = 42;

      const trySeed = (x: number, y: number) => {
        const idx = y * w + x;
        if (isBg[idx]) return;
        const p = idx * 4;
        const a = data[p + 3];
        if (a < 40 || colorDist(data[p], data[p + 1], data[p + 2], bgR, bgG, bgB) <= bgThreshold) {
          isBg[idx] = 1;
          queue[tail++] = idx;
        }
      };

      for (let x = 0; x < w; x++) {
        trySeed(x, 0);
        trySeed(x, h - 1);
      }
      for (let y = 1; y < h - 1; y++) {
        trySeed(0, y);
        trySeed(w - 1, y);
      }

      while (head < tail) {
        const idx = queue[head++];
        const x = idx % w;
        const y = (idx - x) / w;
        const neighbors: number[] = [];
        if (x > 0) neighbors.push(idx - 1);
        if (x < w - 1) neighbors.push(idx + 1);
        if (y > 0) neighbors.push(idx - w);
        if (y < h - 1) neighbors.push(idx + w);

        for (let k = 0; k < neighbors.length; k++) {
          const nIdx = neighbors[k];
          if (isBg[nIdx]) continue;
          const p = nIdx * 4;
          const a = data[p + 3];
          const d = colorDist(data[p], data[p + 1], data[p + 2], bgR, bgG, bgB);
          if (a < 40 || d <= bgThreshold) {
            isBg[nIdx] = 1;
            queue[tail++] = nIdx;
          }
        }
      }
    } else {
      // Transparent background fallback
      for (let idx = 0; idx < total; idx++) {
        if (data[idx * 4 + 3] < 40) isBg[idx] = 1;
      }
    }

    // 3. Measure median garment brightness & base color from central foreground pixels
    const lumBins = new Uint32Array(256);
    let fgR = 0;
    let fgG = 0;
    let fgB = 0;
    let fgCount = 0;

    const minX = Math.floor(w * 0.25);
    const maxX = Math.floor(w * 0.75);
    const minY = Math.floor(h * 0.25);
    const maxY = Math.floor(h * 0.75);

    for (let y = minY; y < maxY; y++) {
      for (let x = minX; x < maxX; x++) {
        const idx = y * w + x;
        if (isBg[idx]) continue;
        const p = idx * 4;
        if (data[p + 3] < 120) continue;
        const lum = Math.min(255, Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]));
        lumBins[lum]++;
        fgR += data[p];
        fgG += data[p + 1];
        fgB += data[p + 2];
        fgCount++;
      }
    }

    if (fgCount < 20) return null;

    // 70th percentile luminance approximates lit fabric (avoids dark print ink skewing baseLum)
    let cum = 0;
    const targetRank = Math.floor(fgCount * 0.68);
    let baseLum = 200;
    for (let i = 0; i < 256; i++) {
      cum += lumBins[i];
      if (cum >= targetRank) {
        baseLum = Math.max(45, i);
        break;
      }
    }

    const avgBaseR = fgR / fgCount;
    const avgBaseG = fgG / fgCount;
    const avgBaseB = fgB / fgCount;

    const target = hexToRgb(normHex);
    const targetLum = 0.299 * target.r + 0.587 * target.g + 0.114 * target.b;

    // Compute a tiny border softening ring (1px) so shirt edges stay smooth
    const isEdge = new Uint8Array(total);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (isBg[idx]) continue;
        if (isBg[idx - 1] || isBg[idx + 1] || isBg[idx - w] || isBg[idx + w]) {
          isEdge[idx] = 1;
        }
      }
    }

    // 4. Recolor garment pixels preserving folds, shadows, and darker print details
    for (let idx = 0; idx < total; idx++) {
      if (isBg[idx]) continue;
      const p = idx * 4;
      const a = data[p + 3];
      if (a < 40) continue;

      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      // Relative fabric shading (wrinkles, creases, highlights)
      const rel = Math.max(0.18, Math.min(1.42, lum / baseLum));

      let nr: number;
      let ng: number;
      let nb: number;

      if (targetLum < 38) {
        // Dark shades (Black / Acid Black): keep soft charcoal folds visible
        const lift = 12 + (rel - 0.18) * 28;
        nr = target.r * (0.45 + rel * 0.72) + lift * 0.35;
        ng = target.g * (0.45 + rel * 0.72) + lift * 0.35;
        nb = target.b * (0.45 + rel * 0.72) + lift * 0.35;
      } else if (targetLum > 228) {
        // White / Cream shades: keep crisp bright cloth with natural grey shadows
        nr = Math.min(255, target.r * Math.min(1.06, 0.25 + rel * 0.75));
        ng = Math.min(255, target.g * Math.min(1.06, 0.25 + rel * 0.75));
        nb = Math.min(255, target.b * Math.min(1.06, 0.25 + rel * 0.75));
      } else {
        // Vibrant / Mid-tone colors (Navy, Maroon, Olive, Mustard, Pink, Sky Blue...)
        nr = target.r * rel;
        ng = target.g * rel;
        nb = target.b * rel;
      }

      // Gently preserve distinct high-contrast printed artwork on light/mid garments
      const baseDist = colorDist(r, g, b, avgBaseR, avgBaseG, avgBaseB);
      let blendStrength = isEdge[idx] ? 0.65 : 0.96;
      if (targetLum > 85 && baseDist > 85 && lum < baseLum * 0.78) {
        blendStrength *= 0.42;
      }

      data[p] = clampByte(r * (1 - blendStrength) + nr * blendStrength);
      data[p + 1] = clampByte(g * (1 - blendStrength) + ng * blendStrength);
      data[p + 2] = clampByte(b * (1 - blendStrength) + nb * blendStrength);
    }

    ctx.putImageData(imgData, 0, 0);
    const outUrl = canvas.toDataURL('image/webp', 0.86);
    if (recolorCache.size >= MAX_RECOLOR_CACHE) {
      const oldestKey = recolorCache.keys().next().value;
      if (oldestKey) recolorCache.delete(oldestKey);
    }
    recolorCache.set(cacheKey, outUrl);
    return outUrl;
  } catch {
    failedCorsSet.add(cleanSrc);
    return null;
  }
}
