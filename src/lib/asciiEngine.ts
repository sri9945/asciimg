import type { AsciiSettings, ColorMode } from '../types/ascii';

const SHAPE_COLS = 3;
const SHAPE_ROWS = 4;
const ZONE_COUNT = SHAPE_COLS * SHAPE_ROWS; // 12 sub-cell shape zones per glyph

export interface GlyphInfo {
  char: string;
  density: number; // raw 0..1 coverage
  normDensity: number; // normalized 0..1 across charset
  zones: Float32Array; // 3x4 normalized ink density vector (0..1)
}

export interface GlyphTable {
  key: string;
  glyphs: GlyphInfo[]; // sorted by density ascending
  flatZones: Float32Array; // contiguous [g * 12 + z] for cache-friendly fast matching
  flatNormDensities: Float32Array;
  lut: number[]; // 256-entry luminance -> index into glyphs
  charRatio: number; // exact width / height ratio of monospace glyph
}

export interface ComputedAsciiGrid {
  cols: number;
  rows: number;
  charRatio: number;
  chars: string[]; // length = cols * rows
  charIndices: Uint16Array; // index into glyph table or 65535 for edge override
  lums: Uint8Array; // 0..255 post-processed luminance
  rgbs: Uint8ClampedArray; // length = cols * rows * 3
  table: GlyphTable;
  totalChars: number;
}

const FONT_FAMILY = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
].map((v) => v / 16 - 0.5);

const glyphTableCache = new Map<string, GlyphTable>();

export function getActiveCharset(settings: AsciiSettings): string {
  const raw = settings.customCharset || ' .:-=+*#%@';
  const seen = new Set<string>();
  let out = '';
  for (const ch of Array.from(raw)) {
    if (!seen.has(ch) && ch !== '\n' && ch !== '\r') {
      seen.add(ch);
      out += ch;
    }
  }
  if (!out.length) return ' .:-=+*#%@';
  if (out.length === 1) return out === ' ' ? ' @' : ` ${out}`;
  return out;
}

export function measureFontRatio(fontWeight = 500): number {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return 0.6;
  const size = 60;
  ctx.font = `${fontWeight} ${size}px ${FONT_FAMILY}`;
  const metrics = ctx.measureText('MMMMMMMMMMMMMMMMMMMM');
  const avg = metrics.width / 20 / size;
  return avg > 0.35 && avg < 0.95 ? avg : 0.6;
}

export function buildGlyphTable(charset: string, fontWeight = 500): GlyphTable {
  const key = `${fontWeight}|${charset}`;
  const cached = glyphTableCache.get(key);
  if (cached) return cached;

  const charRatio = measureFontRatio(fontWeight);
  // Rasterize glyphs at high internal resolution matching the true glyph aspect ratio
  const cellH = 32;
  const cellW = Math.max(16, Math.round(cellH * charRatio));
  const canvas = document.createElement('canvas');
  canvas.width = cellW;
  canvas.height = cellH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  if (!ctx) {
    const fallback: GlyphInfo[] = Array.from(charset).map((ch, i, arr) => {
      const d = i / Math.max(1, arr.length - 1);
      return {
        char: ch,
        density: d,
        normDensity: d,
        zones: new Float32Array(ZONE_COUNT).fill(d),
      };
    });
    const lut = Array.from({ length: 256 }, (_, i) =>
      Math.min(fallback.length - 1, Math.round((i / 255) * (fallback.length - 1)))
    );
    const flatZones = new Float32Array(fallback.length * ZONE_COUNT);
    const flatNormDensities = new Float32Array(fallback.length);
    fallback.forEach((g, idx) => {
      flatZones.set(g.zones, idx * ZONE_COUNT);
      flatNormDensities[idx] = g.normDensity;
    });
    const tbl: GlyphTable = { key, glyphs: fallback, flatZones, flatNormDensities, lut, charRatio };
    glyphTableCache.set(key, tbl);
    return tbl;
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  // Match exact rendered font size scale used during output rendering
  ctx.font = `${fontWeight} ${cellH}px ${FONT_FAMILY}`;

  const rawList: GlyphInfo[] = [];
  let minD = Infinity;
  let maxD = -Infinity;
  let maxZone = 0.0001;

  for (const ch of Array.from(charset)) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, cellW, cellH);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(ch, cellW / 2, cellH / 2);

    const img = ctx.getImageData(0, 0, cellW, cellH).data;
    const zones = new Float32Array(ZONE_COUNT);
    const zoneCounts = new Uint16Array(ZONE_COUNT);
    let sum = 0;

    for (let y = 0; y < cellH; y++) {
      const zy = Math.min(SHAPE_ROWS - 1, Math.floor((y / cellH) * SHAPE_ROWS));
      for (let x = 0; x < cellW; x++) {
        const zx = Math.min(SHAPE_COLS - 1, Math.floor((x / cellW) * SHAPE_COLS));
        const zi = zy * SHAPE_COLS + zx;
        // Read red channel (white glyph on black bg) and lift slightly to compensate AA edges
        const val = img[(y * cellW + x) * 4] / 255;
        sum += val;
        zones[zi] += val;
        zoneCounts[zi]++;
      }
    }

    const density = sum / (cellW * cellH);
    for (let z = 0; z < ZONE_COUNT; z++) {
      const avg = zoneCounts[z] > 0 ? zones[z] / zoneCounts[z] : 0;
      zones[z] = avg;
      if (avg > maxZone) maxZone = avg;
    }

    if (density < minD) minD = density;
    if (density > maxD) maxD = density;

    rawList.push({
      char: ch,
      density,
      normDensity: 0,
      zones,
    });
  }

  const span = Math.max(0.0001, maxD - minD);
  // Normalize each zone by the maximum observed ink coverage across the charset (so @ / # / █ fill range properly)
  // Using soft-quantile peak avoids one solid block starving normal ASCII glyphs of brightness
  const zoneScale = Math.max(0.25, maxZone * 0.96);

  for (const g of rawList) {
    g.normDensity = Math.max(0, Math.min(1, (g.density - minD) / span));
    for (let z = 0; z < ZONE_COUNT; z++) {
      const scaled = g.zones[z] / zoneScale;
      g.zones[z] = scaled > 1 ? 1 : scaled;
    }
  }

  // Ensure glyph table is strictly sorted by density ascending for LUT lookup & auto-sort
  rawList.sort((a, b) => a.density - b.density);

  // Build flat contiguous Float32Array for super-fast inner loop matching
  const flatZones = new Float32Array(rawList.length * ZONE_COUNT);
  const flatNormDensities = new Float32Array(rawList.length);
  for (let i = 0; i < rawList.length; i++) {
    flatZones.set(rawList[i].zones, i * ZONE_COUNT);
    flatNormDensities[i] = rawList[i].normDensity;
  }

  // Build 256-entry luminance LUT
  const lut = new Array<number>(256);
  for (let i = 0; i < 256; i++) {
    const target = i / 255;
    let bestIdx = 0;
    let bestDiff = Infinity;
    for (let j = 0; j < rawList.length; j++) {
      const diff = Math.abs(rawList[j].normDensity - target);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = j;
      }
    }
    lut[i] = bestIdx;
  }

  const table: GlyphTable = { key, glyphs: rawList, flatZones, flatNormDensities, lut, charRatio };
  glyphTableCache.set(key, table);
  return table;
}

export function sortCharsetByDensity(charset: string, fontWeight = 500): string {
  const table = buildGlyphTable(charset, fontWeight);
  return table.glyphs.map((g) => g.char).join('');
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function applySaturation(r: number, g: number, b: number, satFactor: number): [number, number, number] {
  if (Math.abs(satFactor - 1) < 0.01) return [r, g, b];
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [
    clamp255(lum + (r - lum) * satFactor),
    clamp255(lum + (g - lum) * satFactor),
    clamp255(lum + (b - lum) * satFactor),
  ];
}

function applyToneCurve(
  lum01: number,
  contrastFactor: number,
  brightnessOffset: number,
  invGamma: number,
  blackClip: number,
  invert: boolean
): number {
  let v = lum01 + brightnessOffset;
  v = (v - 0.5) * contrastFactor + 0.5;
  if (v < 0) v = 0;
  if (v > 1) v = 1;
  if (invGamma !== 1) v = Math.pow(v, invGamma);
  if (blackClip > 0) {
    v = (v - blackClip) / Math.max(0.05, 1 - blackClip);
  }
  if (v < 0) v = 0;
  if (v > 1) v = 1;
  return invert ? 1 - v : v;
}

function deterministicHash(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function applyUnsharpMask(lums: Float32Array, w: number, h: number, amount: number): void {
  if (amount <= 0.01) return;
  const copy = new Float32Array(lums);
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      const blur =
        (copy[idx - w] + copy[idx + w] + copy[idx - 1] + copy[idx + 1]) * 0.125 +
        copy[idx] * 0.5;
      const sharpened = copy[idx] + (copy[idx] - blur) * amount;
      lums[idx] = sharpened < 0 ? 0 : sharpened > 1 ? 1 : sharpened;
    }
  }
}

// Progressive 2x mipmap downsampling prevents pixel-skipping aliasing when shrinking 4K+ photos
let sampleCanvas: HTMLCanvasElement | null = null;
let sampleCtx: CanvasRenderingContext2D | null = null;
let mipCanvasA: HTMLCanvasElement | null = null;
let mipCtxA: CanvasRenderingContext2D | null = null;
let mipCanvasB: HTMLCanvasElement | null = null;
let mipCtxB: CanvasRenderingContext2D | null = null;

function getCanvasCtx(
  holder: 'sample' | 'mipA' | 'mipB',
  w: number,
  h: number
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (holder === 'sample') {
    if (!sampleCanvas) sampleCanvas = document.createElement('canvas');
    if (sampleCanvas.width !== w || sampleCanvas.height !== h) {
      sampleCanvas.width = w;
      sampleCanvas.height = h;
    }
    if (!sampleCtx) sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
    return sampleCtx ? { canvas: sampleCanvas, ctx: sampleCtx } : null;
  }
  if (holder === 'mipA') {
    if (!mipCanvasA) mipCanvasA = document.createElement('canvas');
    if (mipCanvasA.width !== w || mipCanvasA.height !== h) {
      mipCanvasA.width = w;
      mipCanvasA.height = h;
    }
    if (!mipCtxA) mipCtxA = mipCanvasA.getContext('2d');
    return mipCtxA ? { canvas: mipCanvasA, ctx: mipCtxA } : null;
  }
  if (!mipCanvasB) mipCanvasB = document.createElement('canvas');
  if (mipCanvasB.width !== w || mipCanvasB.height !== h) {
    mipCanvasB.width = w;
    mipCanvasB.height = h;
  }
  if (!mipCtxB) mipCtxB = mipCanvasB.getContext('2d');
  return mipCtxB ? { canvas: mipCanvasB, ctx: mipCtxB } : null;
}

function drawProgressiveDownsample(
  source: CanvasImageSource,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  destW: number,
  destH: number
): Uint8ClampedArray | null {
  const target = getCanvasCtx('sample', destW, destH);
  if (!target) return null;

  target.ctx.imageSmoothingEnabled = true;
  target.ctx.imageSmoothingQuality = 'high';

  // If image is much larger than destination, step down progressively by 0.5x so fine details are averaged faithfully
  let curW = sw;
  let curH = sh;
  let curSrc: CanvasImageSource = source;
  let curSx = sx;
  let curSy = sy;
  let curSw = sw;
  let curSh = sh;
  let toggle = false;

  while (curW > destW * 2.1 && curH > destH * 2.1) {
    const nextW = Math.max(destW, Math.round(curW * 0.5));
    const nextH = Math.max(destH, Math.round(curH * 0.5));
    const mip = getCanvasCtx(toggle ? 'mipB' : 'mipA', nextW, nextH);
    if (!mip) break;
    mip.ctx.imageSmoothingEnabled = true;
    mip.ctx.imageSmoothingQuality = 'high';
    mip.ctx.clearRect(0, 0, nextW, nextH);
    mip.ctx.drawImage(curSrc, curSx, curSy, curSw, curSh, 0, 0, nextW, nextH);
    curSrc = mip.canvas;
    curSx = 0;
    curSy = 0;
    curSw = nextW;
    curSh = nextH;
    curW = nextW;
    curH = nextH;
    toggle = !toggle;
  }

  target.ctx.clearRect(0, 0, destW, destH);
  target.ctx.drawImage(curSrc, curSx, curSy, curSw, curSh, 0, 0, destW, destH);
  return target.ctx.getImageData(0, 0, destW, destH).data;
}

export function computeGridDimensions(
  srcWidth: number,
  srcHeight: number,
  columns: number,
  charRatio: number,
  lineHeight = 1.0,
  letterSpacing = 1.0
): { cols: number; rows: number } {
  const safeW = Math.max(1, srcWidth);
  const safeH = Math.max(1, srcHeight);
  const cols = Math.max(24, Math.min(1200, Math.round(columns)));
  const cellAspect = (charRatio * letterSpacing) / Math.max(0.6, lineHeight);
  const rows = Math.max(12, Math.round((safeH / safeW) * cols * cellAspect));
  return { cols, rows };
}

export interface ComputeOptions {
  overrideColumns?: number;
  timeProgress?: number; // 0..1 deterministic seamless loop position
  frameSeed?: number;
}

export function computeAsciiGrid(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  settings: AsciiSettings,
  options: ComputeOptions = {}
): ComputedAsciiGrid | null {
  const charset = getActiveCharset(settings);
  const table = buildGlyphTable(charset, settings.fontWeight);
  const targetCols = options.overrideColumns ?? settings.columns;
  const { cols, rows } = computeGridDimensions(
    srcWidth,
    srcHeight,
    targetCols,
    table.charRatio,
    settings.lineHeight,
    settings.letterSpacing
  );

  // Use 3x4 sub-pixel sampling for accurate glyph geometry matching (up to 360k cells)
  const useShape = settings.matchMode === 'shape' && cols * rows <= 360000;
  const subX = useShape ? SHAPE_COLS : 1;
  const subY = useShape ? SHAPE_ROWS : 1;
  const sampW = cols * subX;
  const sampH = rows * subY;

  // Optional Macro Zoom Reveal motion transforms source viewport smoothly
  const t = options.timeProgress ?? 0;
  const intensity = settings.motionIntensity / 100;
  let sx = 0;
  let sy = 0;
  let sw = srcWidth;
  let sh = srcHeight;
  if (settings.motionMode === 'zoom-reveal' && t > 0) {
    const wave = 0.5 - 0.5 * Math.cos(t * Math.PI * 2);
    const zoom = 1 + wave * (1.2 + intensity * 1.4);
    sw = srcWidth / zoom;
    sh = srcHeight / zoom;
    sx = (srcWidth - sw) * 0.5;
    sy = (srcHeight - sh) * (0.5 - 0.14 * wave);
  }

  const rawData = drawProgressiveDownsample(source, sx, sy, sw, sh, sampW, sampH);
  if (!rawData) return null;

  // Optional auto-levels histogram stretch (clips 0.5% shadows/highlights)
  let autoLo = 0;
  let autoScale = 1;
  if (settings.autoLevels) {
    const hist = new Uint32Array(256);
    const totalPx = sampW * sampH;
    for (let i = 0; i < totalPx; i++) {
      const p = i * 4;
      const l = Math.round(0.2126 * rawData[p] + 0.7152 * rawData[p + 1] + 0.0722 * rawData[p + 2]);
      hist[l]++;
    }
    const loCut = Math.floor(totalPx * 0.005);
    const hiCut = Math.floor(totalPx * 0.995);
    let acc = 0;
    let loBin = 0;
    let hiBin = 255;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= loCut) {
        loBin = i;
        break;
      }
    }
    acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= hiCut) {
        hiBin = i;
        break;
      }
    }
    if (hiBin > loBin + 12) {
      autoLo = loBin / 255;
      autoScale = 255 / (hiBin - loBin);
    }
  }

  // Tone parameters
  const contrastNorm = settings.contrast / 100;
  const contrastFactor = Math.pow(1 + Math.abs(contrastNorm), contrastNorm >= 0 ? 1.8 : -1.5);
  const breatheBoost =
    settings.motionMode === 'breathe'
      ? Math.sin(t * Math.PI * 2) * 0.16 * intensity
      : 0;
  const brightnessOffset = (settings.brightness / 100) * 0.5 + breatheBoost;
  const invGamma = 1 / Math.max(0.25, settings.gamma);
  const blackClip = settings.blackPoint / 100;
  const satFactor = settings.saturation / 100;
  const sharpAmount = (settings.sharpness / 100) * 1.6;

  const cellCount = cols * rows;
  const cellLumF = new Float32Array(cellCount);
  const rgbs = new Uint8ClampedArray(cellCount * 3);
  const subLumF = useShape ? new Float32Array(sampW * sampH) : null;

  if (useShape && subLumF) {
    for (let i = 0; i < sampW * sampH; i++) {
      const p = i * 4;
      const r = rawData[p];
      const g = rawData[p + 1];
      const b = rawData[p + 2];
      const a = rawData[p + 3] / 255;
      let rawL = ((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255) * a;
      if (settings.autoLevels) {
        rawL = Math.max(0, Math.min(1, (rawL - autoLo) * autoScale));
      }
      subLumF[i] = applyToneCurve(rawL, contrastFactor, brightnessOffset, invGamma, blackClip, settings.invert);
    }
    if (sharpAmount > 0.01) {
      applyUnsharpMask(subLumF, sampW, sampH, sharpAmount * 0.6);
    }
  }

  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const ci = cy * cols + cx;
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let aSum = 0;
      let lumSum = 0;

      for (let sy2 = 0; sy2 < subY; sy2++) {
        const py = cy * subY + sy2;
        for (let sx2 = 0; sx2 < subX; sx2++) {
          const px = cx * subX + sx2;
          const p = (py * sampW + px) * 4;
          const a = rawData[p + 3] / 255;
          rSum += rawData[p] * a;
          gSum += rawData[p + 1] * a;
          bSum += rawData[p + 2] * a;
          aSum += a;
          if (subLumF) {
            lumSum += subLumF[py * sampW + px];
          }
        }
      }

      const samples = subX * subY;
      const rAvg = rSum / samples;
      const gAvg = gSum / samples;
      const bAvg = bSum / samples;
      const [sr, sg, sb] = applySaturation(rAvg, gAvg, bAvg, satFactor);
      const ri = ci * 3;
      rgbs[ri] = sr;
      rgbs[ri + 1] = sg;
      rgbs[ri + 2] = sb;

      if (subLumF) {
        cellLumF[ci] = lumSum / samples;
      } else {
        let rawL = ((0.2126 * rAvg + 0.7152 * gAvg + 0.0722 * bAvg) / 255) * (aSum / samples || 0);
        if (settings.autoLevels) {
          rawL = Math.max(0, Math.min(1, (rawL - autoLo) * autoScale));
        }
        cellLumF[ci] = applyToneCurve(rawL, contrastFactor, brightnessOffset, invGamma, blackClip, settings.invert);
      }
    }
  }

  if (!useShape && sharpAmount > 0.01) {
    applyUnsharpMask(cellLumF, cols, rows, sharpAmount);
  }

  const glyphs = table.glyphs;
  const gLen = glyphs.length;
  const flatZones = table.flatZones;
  const flatNormD = table.flatNormDensities;
  const lut = table.lut;

  // Optional dithering
  const ditheredLum = new Float32Array(cellLumF);
  if (settings.dither === 'bayer') {
    const strength = Math.max(0.04, 1 / Math.max(2, gLen));
    for (let y = 0; y < rows; y++) {
      const bRow = (y & 3) * 4;
      for (let x = 0; x < cols; x++) {
        const idx = y * cols + x;
        const v = ditheredLum[idx] + BAYER_4X4[bRow + (x & 3)] * strength;
        ditheredLum[idx] = v < 0 ? 0 : v > 1 ? 1 : v;
      }
    }
  } else if (settings.dither === 'floyd') {
    const levels = Math.max(2, gLen - 1);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const idx = y * cols + x;
        const oldV = ditheredLum[idx];
        const newV = Math.round(oldV * levels) / levels;
        ditheredLum[idx] = newV;
        const err = (oldV - newV) * 0.72;
        if (x + 1 < cols) ditheredLum[idx + 1] += err * (7 / 16);
        if (y + 1 < rows) {
          if (x > 0) ditheredLum[idx + cols - 1] += err * (3 / 16);
          ditheredLum[idx + cols] += err * (5 / 16);
          if (x + 1 < cols) ditheredLum[idx + cols + 1] += err * (1 / 16);
        }
      }
    }
    for (let i = 0; i < cellCount; i++) {
      const v = ditheredLum[i];
      ditheredLum[i] = v < 0 ? 0 : v > 1 ? 1 : v;
    }
  }

  // Optional Sobel edge override (default 0 so shape matching carries true contours cleanly)
  const edgeStrength = settings.edgeEmphasis / 100;
  const edgeChars = ['|', '-', '/', '\\'];
  const useEdge = edgeStrength > 0.04 && cols > 8 && rows > 8;
  const edgeThreshold = 0.62 - edgeStrength * 0.36;

  // Directional contrast enhancement factor for 3x4 shape matching
  // Higher values emphasize internal edges/curves inside each character cell (Alex Harri technique)
  const shapePower = 1 + (settings.shapeStrength / 100) * 1.45;
  const fullCharsetScan = gLen <= 110;
  const scanWindow = Math.min(gLen, 44);
  const densityPenalty = 0.38; // keeps overall brightness accurate while snapping to best contour

  const chars = new Array<string>(cellCount);
  const charIndices = new Uint16Array(cellCount);
  const lums = new Uint8Array(cellCount);

  const motion = settings.motionMode;
  const frameSeed = options.frameSeed ?? Math.floor(t * 24);
  const scanCenter = t * (rows + rows * 0.35) - rows * 0.175;
  const scanWidth = Math.max(4, rows * (0.09 + 0.08 * intensity));

  const glitchShifts = motion === 'glitch' ? new Int16Array(rows) : null;
  if (glitchShifts) {
    const bandStep = Math.max(2, Math.round(rows / 22));
    for (let y = 0; y < rows; y++) {
      const band = Math.floor(y / bandStep);
      const trigger = deterministicHash(band, Math.floor(t * 16), 91);
      if (trigger > 1 - intensity * 0.32) {
        const dir = deterministicHash(band, Math.floor(t * 16), 37) > 0.5 ? 1 : -1;
        glitchShifts[y] = Math.round(dir * cols * 0.035 * intensity * deterministicHash(band, Math.floor(t * 16), 19));
      }
    }
  }

  const zonesBuf = useShape ? new Float32Array(ZONE_COUNT) : null;

  for (let cy = 0; cy < rows; cy++) {
    const shiftX = glitchShifts ? glitchShifts[cy] : 0;
    const scanDist = motion === 'scanline' ? Math.abs(cy - scanCenter) : 9999;
    const scanBoost =
      motion === 'scanline' && scanDist < scanWidth
        ? Math.pow(1 - scanDist / scanWidth, 1.8) * 0.42 * intensity
        : 0;

    for (let cx = 0; cx < cols; cx++) {
      const sx2 = glitchShifts ? (cx - shiftX + cols) % cols : cx;
      const ci = cy * cols + cx;
      const si = cy * cols + sx2;

      let lum = ditheredLum[si];
      if (scanBoost > 0) {
        lum = Math.min(1, lum + scanBoost * (0.35 + lum * 0.65));
      }

      if (glitchShifts && sx2 !== cx) {
        const dst = ci * 3;
        const src = si * 3;
        rgbs[dst] = rgbs[src];
        rgbs[dst + 1] = rgbs[src + 1];
        rgbs[dst + 2] = rgbs[src + 2];
      }

      const lumByte = Math.round(Math.max(0, Math.min(255, lum * 255)));
      lums[ci] = lumByte;

      let chosenIdx = lut[lumByte];
      let chosenChar = glyphs[chosenIdx].char;

      // High-accuracy 3x4 directional vector shape matching
      if (useShape && subLumF && zonesBuf && settings.dither === 'none') {
        let zMin = 1;
        let zMax = 0;
        let zi = 0;
        for (let zy = 0; zy < SHAPE_ROWS; zy++) {
          const py = cy * SHAPE_ROWS + zy;
          const rowOff = py * sampW + sx2 * SHAPE_COLS;
          for (let zx = 0; zx < SHAPE_COLS; zx++) {
            const v = subLumF[rowOff + zx];
            zonesBuf[zi++] = v;
            if (v < zMin) zMin = v;
            if (v > zMax) zMax = v;
          }
        }

        const localSpan = zMax - zMin;
        // Enhance internal cell contrast so edges, eyelashes, and hair snap to directional glyphs
        if (localSpan > 0.045) {
          const invSpan = 1 / localSpan;
          for (let z = 0; z < ZONE_COUNT; z++) {
            const rawV = zonesBuf[z];
            const norm = (rawV - zMin) * invSpan;
            const boosted = zMin + Math.pow(norm, shapePower) * localSpan;
            zonesBuf[z] = boosted;
          }

          let start = 0;
          let end = gLen;
          if (!fullCharsetScan) {
            const half = Math.floor(scanWindow / 2);
            start = Math.max(0, Math.min(gLen - scanWindow, chosenIdx - half));
            end = Math.min(gLen, start + scanWindow);
          }

          let bestIdx = chosenIdx;
          let bestErr = Infinity;
          for (let g = start; g < end; g++) {
            const gOff = g * ZONE_COUNT;
            let err = 0;
            // Manual unrolled 12-zone squared error for maximum V8 speed
            let d = flatZones[gOff] - zonesBuf[0]; err += d * d;
            d = flatZones[gOff + 1] - zonesBuf[1]; err += d * d;
            d = flatZones[gOff + 2] - zonesBuf[2]; err += d * d;
            d = flatZones[gOff + 3] - zonesBuf[3]; err += d * d;
            d = flatZones[gOff + 4] - zonesBuf[4]; err += d * d;
            d = flatZones[gOff + 5] - zonesBuf[5]; err += d * d;
            d = flatZones[gOff + 6] - zonesBuf[6]; err += d * d;
            d = flatZones[gOff + 7] - zonesBuf[7]; err += d * d;
            d = flatZones[gOff + 8] - zonesBuf[8]; err += d * d;
            d = flatZones[gOff + 9] - zonesBuf[9]; err += d * d;
            d = flatZones[gOff + 10] - zonesBuf[10]; err += d * d;
            d = flatZones[gOff + 11] - zonesBuf[11]; err += d * d;

            // Anchor overall density so bright cells don't collapse to hollow outlines
            const dd = flatNormD[g] - lum;
            err += dd * dd * densityPenalty;

            if (err < bestErr) {
              bestErr = err;
              bestIdx = g;
            }
          }
          chosenIdx = bestIdx;
          chosenChar = glyphs[bestIdx].char;
        }
      }

      // Optional Sobel edge override
      if (useEdge && cx > 0 && cx < cols - 1 && cy > 0 && cy < rows - 1 && lum > 0.08) {
        const tl = cellLumF[si - cols - 1];
        const tc = cellLumF[si - cols];
        const tr = cellLumF[si - cols + 1];
        const ml = cellLumF[si - 1];
        const mr = cellLumF[si + 1];
        const bl = cellLumF[si + cols - 1];
        const bc = cellLumF[si + cols];
        const br = cellLumF[si + cols + 1];

        const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        const mag = Math.hypot(gx, gy);

        if (mag > edgeThreshold) {
          const angle = (Math.atan2(gy, gx) * 180) / Math.PI;
          const absA = Math.abs(angle);
          if (absA < 22.5 || absA > 157.5) {
            chosenChar = edgeChars[0];
          } else if (absA > 67.5 && absA < 112.5) {
            chosenChar = edgeChars[1];
          } else if (angle > 0) {
            chosenChar = angle < 90 ? edgeChars[3] : edgeChars[2];
          } else {
            chosenChar = angle > -90 ? edgeChars[2] : edgeChars[3];
          }
          chosenIdx = 65535;
        }
      }

      // Subtle living shimmer motion
      if (motion === 'shimmer' && chosenChar !== ' ' && lum > 0.08) {
        const r = deterministicHash(cx, cy, frameSeed);
        if (r < intensity * 0.14) {
          const offset = r < intensity * 0.07 ? 1 : -1;
          const base = chosenIdx === 65535 ? lut[lumByte] : chosenIdx;
          const next = Math.max(1, Math.min(gLen - 1, base + offset * 2));
          chosenIdx = next;
          chosenChar = glyphs[next].char;
        }
      }

      // Kinetic rain streaks falling through the photograph
      if (motion === 'rain') {
        const colSpeed = 1 + Math.floor(deterministicHash(cx, 7, 13) * 3);
        const colPhase = Math.floor(deterministicHash(cx, 3, 29) * rows);
        const headY = (colPhase + Math.floor(t * rows * colSpeed)) % rows;
        const tailLen = Math.max(4, Math.round(rows * 0.16 * intensity));
        const distBehind = (headY - cy + rows) % rows;
        if (distBehind < tailLen) {
          const fade = 1 - distBehind / tailLen;
          if (lum > 0.03 || distBehind === 0) {
            lums[ci] = Math.min(255, Math.round(lumByte + fade * 110 * intensity));
            if (distBehind < 2 || deterministicHash(cx, cy, frameSeed) < 0.28 * intensity) {
              const rIdx = Math.max(1, Math.floor(deterministicHash(cx, cy, frameSeed + 5) * (gLen - 1)));
              chosenIdx = rIdx;
              chosenChar = glyphs[rIdx].char;
            }
          }
        }
      }

      chars[ci] = chosenChar;
      charIndices[ci] = chosenIdx;
    }
  }

  return {
    cols,
    rows,
    charRatio: table.charRatio,
    chars,
    charIndices,
    lums,
    rgbs,
    table,
    totalChars: cellCount,
  };
}

function buildDuotonePalette(shadowHex: string, highlightHex: string): string[] {
  const [r1, g1, b1] = hexToRgb(shadowHex);
  const [r2, g2, b2] = hexToRgb(highlightHex);
  const arr = new Array<string>(256);
  for (let i = 0; i < 256; i++) {
    const f = i / 255;
    const t = Math.pow(f, 0.94);
    arr[i] = `rgb(${Math.round(r1 + (r2 - r1) * t)},${Math.round(g1 + (g2 - g1) * t)},${Math.round(b1 + (b2 - b1) * t)})`;
  }
  return arr;
}

function buildMonoShadedPalette(fgHex: string, bgHex: string, shadingStrength: number): string[] {
  const [r1, g1, b1] = hexToRgb(bgHex);
  const [r2, g2, b2] = hexToRgb(fgHex);
  const s = Math.max(0, Math.min(1, shadingStrength / 100));
  const arr = new Array<string>(256);
  for (let i = 0; i < 256; i++) {
    const f = i / 255;
    // Smoothly blend from pure full-intensity ink (s=0) to exact luminance-shaded ink (s=1)
    const t = (1 - s) + s * (0.14 + f * 0.86);
    arr[i] = `rgb(${Math.round(r1 + (r2 - r1) * t)},${Math.round(g1 + (g2 - g1) * t)},${Math.round(b1 + (b2 - b1) * t)})`;
  }
  return arr;
}

export interface RenderCanvasOptions {
  targetWidth?: number;
  maxDimension?: number;
  fontSizeOverride?: number;
  backgroundTransparent?: boolean;
  onProgress?: (ratio: number) => void;
  shouldCancel?: () => boolean;
}

export function getRenderGeometry(
  grid: ComputedAsciiGrid,
  settings: AsciiSettings,
  options: RenderCanvasOptions = {}
): { width: number; height: number; cellW: number; cellH: number; fontPx: number } {
  const maxDim = options.maxDimension ?? 5800;
  let fontPx: number;

  if (options.targetWidth) {
    const rawCellW = options.targetWidth / grid.cols;
    fontPx = rawCellW / (grid.charRatio * settings.letterSpacing);
  } else {
    fontPx = Math.max(4, options.fontSizeOverride ?? settings.fontSize);
  }

  let cellW = fontPx * grid.charRatio * settings.letterSpacing;
  let cellH = fontPx * settings.lineHeight;
  let width = Math.round(grid.cols * cellW);
  let height = Math.round(grid.rows * cellH);

  if (!options.targetWidth && (width > maxDim || height > maxDim)) {
    const scale = Math.min(maxDim / width, maxDim / height);
    fontPx *= scale;
    cellW *= scale;
    cellH *= scale;
    width = Math.round(grid.cols * cellW);
    height = Math.round(grid.rows * cellH);
  }

  // Exact match: fontPx is strictly synchronized with cellW/cellH (zero horizontal drift!)
  return { width: Math.max(1, width), height: Math.max(1, height), cellW, cellH, fontPx };
}

export function renderAsciiToCanvasSync(
  canvas: HTMLCanvasElement,
  grid: ComputedAsciiGrid,
  settings: AsciiSettings,
  options: RenderCanvasOptions = {}
): { width: number; height: number } {
  const geom = getRenderGeometry(grid, settings, options);
  if (canvas.width !== geom.width || canvas.height !== geom.height) {
    canvas.width = geom.width;
    canvas.height = geom.height;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return { width: geom.width, height: geom.height };

  drawGridRows(ctx, grid, settings, geom, 0, grid.rows, options.backgroundTransparent);
  return { width: geom.width, height: geom.height };
}

export async function renderAsciiToCanvasAsync(
  canvas: HTMLCanvasElement,
  grid: ComputedAsciiGrid,
  settings: AsciiSettings,
  options: RenderCanvasOptions = {}
): Promise<boolean> {
  const geom = getRenderGeometry(grid, settings, options);
  canvas.width = geom.width;
  canvas.height = geom.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  if (!options.backgroundTransparent) {
    ctx.fillStyle = settings.background;
    ctx.fillRect(0, 0, geom.width, geom.height);
  } else {
    ctx.clearRect(0, 0, geom.width, geom.height);
  }

  const batchRows = grid.cols > 500 ? 12 : 28;
  for (let startY = 0; startY < grid.rows; startY += batchRows) {
    if (options.shouldCancel?.()) return false;
    const endY = Math.min(grid.rows, startY + batchRows);
    drawGridRows(ctx, grid, settings, geom, startY, endY, true);
    options.onProgress?.(endY / grid.rows);
    await new Promise((r) => setTimeout(r, 0));
  }
  return true;
}

function drawGridRows(
  ctx: CanvasRenderingContext2D,
  grid: ComputedAsciiGrid,
  settings: AsciiSettings,
  geom: { width: number; height: number; cellW: number; cellH: number; fontPx: number },
  startRow: number,
  endRow: number,
  skipClear = false
) {
  const { cols, chars, lums, rgbs } = grid;
  const { cellW, cellH, fontPx } = geom;

  if (startRow === 0 && !skipClear) {
    ctx.fillStyle = settings.background;
    ctx.fillRect(0, 0, geom.width, geom.height);
  }

  ctx.textBaseline = 'middle';
  ctx.font = `${settings.fontWeight} ${fontPx.toFixed(2)}px ${FONT_FAMILY}`;
  const mode: ColorMode = settings.colorMode;
  const bgTint = settings.bgTintStrength / 100;

  // Optional background photo cell tint for rich photographic depth while remaining crisp ASCII
  if (bgTint > 0.01) {
    ctx.save();
    ctx.globalAlpha = bgTint * 0.72;
    for (let y = startRow; y < endRow; y++) {
      const py = y * cellH;
      for (let x = 0; x < cols; x++) {
        const ri = (y * cols + x) * 3;
        const r = rgbs[ri];
        const g = rgbs[ri + 1];
        const b = rgbs[ri + 2];
        if (r + g + b < 14) continue;
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x * cellW, py, cellW + 0.4, cellH + 0.4);
      }
    }
    ctx.restore();
  }

  // Pure unshaded monochrome fast path (single fillText per line with exact aligned fontPx)
  if (mode === 'mono' && settings.tonalShading <= 1) {
    ctx.textAlign = 'left';
    ctx.fillStyle = settings.foreground;
    const useExactSpacing = Math.abs(settings.letterSpacing - 1.0) > 0.02;
    for (let y = startRow; y < endRow; y++) {
      const py = y * cellH + cellH * 0.5;
      const rowOffset = y * cols;
      if (!useExactSpacing) {
        let line = '';
        for (let x = 0; x < cols; x++) line += chars[rowOffset + x];
        if (line.trim().length > 0) {
          ctx.fillText(line, 0, py);
        }
      } else {
        for (let x = 0; x < cols; x++) {
          const ch = chars[rowOffset + x];
          if (ch === ' ') continue;
          ctx.fillText(ch, x * cellW, py);
        }
      }
    }
    return;
  }

  ctx.textAlign = 'center';
  const duotoneLut = mode === 'duotone' ? buildDuotonePalette(settings.duotoneShadow, settings.duotoneHighlight) : null;
  const monoShadedLut =
    mode === 'mono'
      ? buildMonoShadedPalette(settings.foreground, settings.background, settings.tonalShading)
      : mode === 'tinted'
      ? buildMonoShadedPalette(settings.foreground, settings.background, 92)
      : null;

  let lastStyle = '';

  for (let y = startRow; y < endRow; y++) {
    const py = y * cellH + cellH * 0.5;
    const rowOffset = y * cols;
    for (let x = 0; x < cols; x++) {
      const ci = rowOffset + x;
      const ch = chars[ci];
      if (ch === ' ') continue;

      let style: string;
      if (mode === 'color') {
        const ri = ci * 3;
        const r = rgbs[ri] & 0xfe;
        const g = rgbs[ri + 1] & 0xfe;
        const b = rgbs[ri + 2] & 0xfe;
        style = `rgb(${r},${g},${b})`;
      } else if (mode === 'duotone' && duotoneLut) {
        style = duotoneLut[lums[ci]];
      } else if (monoShadedLut) {
        // Subtle 2-step quantization on shaded mono keeps draw calls fast with zero banding
        style = monoShadedLut[lums[ci] & 0xfe];
      } else {
        style = settings.foreground;
      }

      if (style !== lastStyle) {
        ctx.fillStyle = style;
        lastStyle = style;
      }
      ctx.fillText(ch, x * cellW + cellW * 0.5, py);
    }
  }
}

export function gridToPlainText(grid: ComputedAsciiGrid): string {
  const lines: string[] = [];
  for (let y = 0; y < grid.rows; y++) {
    const start = y * grid.cols;
    let line = '';
    for (let x = 0; x < grid.cols; x++) {
      line += grid.chars[start + x];
    }
    lines.push(line);
  }
  return lines.join('\n');
}

function escapeHtmlChar(ch: string): string {
  if (ch === '<') return '&lt;';
  if (ch === '>') return '&gt;';
  if (ch === '&') return '&amp;';
  return ch;
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHexColor(hex: string, fallback: string): string {
  return /^#[0-9a-fA-F]{3,8}$/.test(hex) ? hex : fallback;
}

export function gridToColoredHtml(grid: ComputedAsciiGrid, settings: AsciiSettings, title = 'GlyphPress ASCII'): string {
  const rowsHtml: string[] = [];
  const safeBg = sanitizeHexColor(settings.background, '#09090B');
  const safeFg = sanitizeHexColor(settings.foreground, '#F4F4F5');
  const safeTitle = escapeHtmlText(title);
  const duotoneLut =
    settings.colorMode === 'duotone'
      ? buildDuotonePalette(settings.duotoneShadow, settings.duotoneHighlight)
      : null;

  for (let y = 0; y < grid.rows; y++) {
    let line = '';
    let openColor = '';
    const start = y * grid.cols;
    for (let x = 0; x < grid.cols; x++) {
      const ci = start + x;
      const ch = escapeHtmlChar(grid.chars[ci]);
      if (settings.colorMode === 'mono' && settings.tonalShading <= 1) {
        line += ch;
      } else {
        const ri = ci * 3;
        const c =
          settings.colorMode === 'color'
            ? `rgb(${grid.rgbs[ri]},${grid.rgbs[ri + 1]},${grid.rgbs[ri + 2]})`
            : duotoneLut
            ? duotoneLut[grid.lums[ci]]
            : safeFg;
        if (c !== openColor) {
          if (openColor) line += '</span>';
          line += `<span style="color:${c}">`;
          openColor = c;
        }
        line += ch;
      }
    }
    if (openColor) line += '</span>';
    rowsHtml.push(line);
  }

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';" />
<title>${safeTitle}</title>
<style>
  body { margin: 0; padding: 24px; background: ${safeBg}; color: ${safeFg}; display: flex; justify-content: center; }
  pre { margin: 0; font-family: "JetBrains Mono", ui-monospace, monospace; font-weight: ${Number(settings.fontWeight) || 500}; font-size: clamp(2px, ${Math.max(1.5, 95 / grid.cols).toFixed(2)}vw, 10px); line-height: ${Number(settings.lineHeight).toFixed(2)}; letter-spacing: ${(Number(settings.letterSpacing) - 1).toFixed(2)}em; white-space: pre; }
</style>
</head>
<body><pre>${rowsHtml.join('\n')}</pre></body>
</html>`;
}
