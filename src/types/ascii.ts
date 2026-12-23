import sampleStudioPortrait from '../assets/images/sample_studio_portrait_1798039216617.jpg';
import sampleAlpinePeaks from '../assets/images/sample_alpine_peaks_1798039214093.jpg';
import sampleTokyoRain from '../assets/images/sample_tokyo_rain_1798039213749.jpg';
import sampleBotanicalKoi from '../assets/images/sample_botanical_koi_1798039215069.jpg';

export type ColorMode = 'mono' | 'color' | 'duotone' | 'tinted';
export type DitherMode = 'none' | 'bayer' | 'floyd';
export type MatchMode = 'luminance' | 'shape';
export type MotionMode = 'still' | 'shimmer' | 'scanline' | 'rain' | 'breathe' | 'glitch' | 'zoom-reveal';
export type MediaKind = 'image' | 'gif' | 'video';

export interface AsciiSettings {
  // Density & geometry
  columns: number;
  fontSize: number; // pixel height per glyph cell in preview render
  lineHeight: number; // multiplier around 1.0
  letterSpacing: number; // multiplier on glyph width

  // Characters & matching
  charsetPresetId: string;
  customCharset: string;
  matchMode: MatchMode;
  shapeStrength: number; // 0..100 directional contrast exponent for 3x4 glyph shape matching
  tonalShading: number; // 0..100 blends glyph ink brightness toward exact cell luminance for smooth photo fidelity
  edgeEmphasis: number; // 0..100 optional Sobel edge direction mixing
  invert: boolean;
  autoLevels: boolean; // stretches low-contrast source photos across the full tonal range
  bgTintStrength: number; // 0..100 optional subtle background cell tint from photo

  // Image tone adjustments
  contrast: number; // -100..100
  brightness: number; // -100..100
  gamma: number; // 0.3..3.0
  sharpness: number; // 0..100
  saturation: number; // 0..200 (100 = normal)
  blackPoint: number; // 0..60 crushes shadows cleanly to blank space
  dither: DitherMode;

  // Color & palette
  colorMode: ColorMode;
  foreground: string;
  background: string;
  duotoneShadow: string;
  duotoneHighlight: string;
  fontWeight: 400 | 500 | 600 | 700;

  // Animation / motion synthesis
  motionMode: MotionMode;
  motionIntensity: number; // 0..100
  fps: number; // 6..30
  loopDuration: number; // seconds (1.5..8)
}

export interface CharsetPreset {
  id: string;
  label: string;
  description: string;
  chars: string;
}

export interface PalettePreset {
  id: string;
  label: string;
  colorMode: ColorMode;
  foreground: string;
  background: string;
  duotoneShadow: string;
  duotoneHighlight: string;
}

export interface SampleAsset {
  id: string;
  title: string;
  subtitle: string;
  url: string;
  aspect: string;
  recommendedSettings?: Partial<AsciiSettings>;
}

export interface LoadedMedia {
  kind: MediaKind;
  name: string;
  width: number;
  height: number;
  url: string;
  isSample?: boolean;
  image?: HTMLImageElement;
  gifFrames?: {
    canvas: HTMLCanvasElement;
    delayMs: number;
  }[];
  totalGifDurationMs?: number;
  video?: HTMLVideoElement;
  videoDurationSec?: number;
}

export const CHARSET_PRESETS: CharsetPreset[] = [
  {
    id: 'ultra',
    label: 'Ultra Photographic',
    description: 'Full 95-glyph printable ASCII set for accurate shape & tone matching',
    chars: " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~",
  },
  {
    id: 'precision-ramp',
    label: 'Graduated Ramp',
    description: '70 ordered characters tuned for pure density gradients',
    chars: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  },
  {
    id: 'geometry',
    label: 'Shape & Shade Blocks',
    description: 'Sub-pixel Unicode blocks + edges for razor-sharp accuracy',
    chars: ' ░▒▓█▀▄▌▐▖▗▘▝▚▞▛▜▙▟│─┌┐└┘├┤┬┴┼',
  },
  {
    id: 'standard',
    label: 'Classic ASCII',
    description: 'Balanced 10-step ramp for crisp editorial character art',
    chars: ' .:-=+*#%@',
  },
  {
    id: 'blocks',
    label: 'Smooth Blocks',
    description: 'Clean Unicode density blocks with zero gaps',
    chars: ' ░▒▓█',
  },
  {
    id: 'micro',
    label: 'Micro Dots & Punctuation',
    description: 'Delicate engraving aesthetic for portraits',
    chars: ' .·,:;!*oO0@#',
  },
  {
    id: 'binary',
    label: 'Binary',
    description: 'High-contrast zeros and ones',
    chars: ' 01',
  },
  {
    id: 'matrix',
    label: 'Glyph Matrix',
    description: 'Angular katakana and technical symbols',
    chars: ' .:-=+*アイウエオカキクケコサシスセソタチツテト01#%@',
  },
  {
    id: 'custom',
    label: 'Custom Set',
    description: 'Define your own alphabet or phrase',
    chars: ' .,:;ox%#@',
  },
];

export const PALETTE_PRESETS: PalettePreset[] = [
  {
    id: 'silver-gelatin',
    label: 'Silver Gelatin',
    colorMode: 'mono',
    foreground: '#F4F4F5',
    background: '#09090B',
    duotoneShadow: '#18181B',
    duotoneHighlight: '#F4F4F5',
  },
  {
    id: 'true-color',
    label: 'True Color',
    colorMode: 'color',
    foreground: '#F4F4F5',
    background: '#08080A',
    duotoneShadow: '#18181B',
    duotoneHighlight: '#F4F4F5',
  },
  {
    id: 'archival-paper',
    label: 'Archival Ink',
    colorMode: 'mono',
    foreground: '#141416',
    background: '#F4F1EA',
    duotoneShadow: '#141416',
    duotoneHighlight: '#F4F1EA',
  },
  {
    id: 'amber-darkroom',
    label: 'Darkroom Amber',
    colorMode: 'duotone',
    foreground: '#F5B841',
    background: '#0B0907',
    duotoneShadow: '#42280B',
    duotoneHighlight: '#FFE08A',
  },
  {
    id: 'phosphor-crt',
    label: 'P31 Phosphor',
    colorMode: 'duotone',
    foreground: '#5EEB8F',
    background: '#050B07',
    duotoneShadow: '#0C3B22',
    duotoneHighlight: '#9BFFC0',
  },
  {
    id: 'cyanotype',
    label: 'Cyanotype',
    colorMode: 'duotone',
    foreground: '#7DD3FC',
    background: '#07111C',
    duotoneShadow: '#123A61',
    duotoneHighlight: '#E0F2FE',
  },
  {
    id: 'crimson-print',
    label: 'Crimson Plate',
    colorMode: 'duotone',
    foreground: '#FB7185',
    background: '#0E0709',
    duotoneShadow: '#4C1020',
    duotoneHighlight: '#FFE4E6',
  },
];

export const DEFAULT_SETTINGS: AsciiSettings = {
  columns: 320,
  fontSize: 9,
  lineHeight: 1.0,
  letterSpacing: 1.0,

  charsetPresetId: 'ultra',
  customCharset: CHARSET_PRESETS[0].chars,
  matchMode: 'shape',
  shapeStrength: 65,
  tonalShading: 65,
  edgeEmphasis: 0,
  invert: false,
  autoLevels: false,
  bgTintStrength: 0,

  contrast: 6,
  brightness: 0,
  gamma: 1.0,
  sharpness: 12,
  saturation: 105,
  blackPoint: 0,
  dither: 'none',

  colorMode: 'mono',
  foreground: '#F4F4F5',
  background: '#09090B',
  duotoneShadow: '#18181B',
  duotoneHighlight: '#F4F4F5',
  fontWeight: 500,

  motionMode: 'still',
  motionIntensity: 48,
  fps: 15,
  loopDuration: 3,
};

export const SAMPLE_ASSETS: SampleAsset[] = [
  {
    id: 'sculptor',
    title: 'The Sculptor',
    subtitle: 'Chiaroscuro portrait',
    url: sampleStudioPortrait,
    aspect: '4:3',
    recommendedSettings: {
      colorMode: 'mono',
      foreground: '#F4F4F5',
      background: '#09090B',
      contrast: 8,
      brightness: 0,
      gamma: 1.0,
      sharpness: 14,
      edgeEmphasis: 0,
      blackPoint: 0,
      tonalShading: 70,
      invert: false,
    },
  },
  {
    id: 'alpine',
    title: 'Alpine Storm',
    subtitle: 'Monochrome landscape',
    url: sampleAlpinePeaks,
    aspect: '16:9',
    recommendedSettings: {
      colorMode: 'mono',
      foreground: '#F4F4F5',
      background: '#08090C',
      contrast: 10,
      brightness: 0,
      gamma: 1.0,
      sharpness: 16,
      edgeEmphasis: 0,
      blackPoint: 0,
      tonalShading: 70,
      invert: false,
    },
  },
  {
    id: 'tokyo',
    title: 'Tokyo Rain',
    subtitle: 'True-color street scene',
    url: sampleTokyoRain,
    aspect: '16:9',
    recommendedSettings: {
      colorMode: 'color',
      background: '#070709',
      contrast: 8,
      brightness: 4,
      gamma: 1.05,
      saturation: 112,
      sharpness: 12,
      edgeEmphasis: 0,
      blackPoint: 0,
      bgTintStrength: 22,
      invert: false,
    },
  },
  {
    id: 'koi',
    title: 'Obsidian Koi',
    subtitle: 'Overhead macro',
    url: sampleBotanicalKoi,
    aspect: '4:3',
    recommendedSettings: {
      colorMode: 'color',
      background: '#050708',
      contrast: 8,
      brightness: 2,
      gamma: 1.02,
      saturation: 115,
      sharpness: 15,
      edgeEmphasis: 0,
      blackPoint: 0,
      bgTintStrength: 20,
      invert: false,
    },
  },
];

export const MOTION_OPTIONS: { id: MotionMode; label: string; description: string }[] = [
  { id: 'still', label: 'Still', description: 'Crisp static frame' },
  { id: 'shimmer', label: 'Shimmer', description: 'Subtle glyph sparkle across highlights' },
  { id: 'scanline', label: 'Scanline', description: 'Traveling light exposure wave' },
  { id: 'rain', label: 'Rain', description: 'Falling character drift over the image' },
  { id: 'breathe', label: 'Exposure', description: 'Smooth rhythmic contrast pulse' },
  { id: 'glitch', label: 'Slice', description: 'Controlled horizontal scan shift' },
  { id: 'zoom-reveal', label: 'Macro Zoom', description: 'Pull back from single glyphs to full frame' },
];
