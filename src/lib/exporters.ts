import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import type { AsciiSettings, LoadedMedia } from '../types/ascii';
import {
  computeAsciiGrid,
  gridToColoredHtml,
  gridToPlainText,
  renderAsciiToCanvasAsync,
  renderAsciiToCanvasSync,
} from './asciiEngine';
import { getSourceDrawable } from './mediaLoader';

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function sanitizeBaseName(name: string): string {
  return name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9-_]+/g, '-').replace(/^-|-$/g, '') || 'glyph-art';
}

export interface PngExportOptions {
  targetWidth: number;
  columns: number;
  transparentBg?: boolean;
  onProgress?: (pct: number, label: string) => void;
  shouldCancel?: () => boolean;
}

export async function exportHighResPng(
  media: LoadedMedia,
  settings: AsciiSettings,
  currentTimeSec: number,
  options: PngExportOptions
): Promise<boolean> {
  const source = getSourceDrawable(media, currentTimeSec);
  if (!source) throw new Error('Source image is not ready yet.');

  options.onProgress?.(0.05, 'Analyzing pixel grid...');
  await new Promise((r) => setTimeout(r, 10));

  const grid = computeAsciiGrid(source, media.width, media.height, settings, {
    overrideColumns: options.columns,
    timeProgress:
      media.kind === 'image' && settings.motionMode !== 'still'
        ? (currentTimeSec % settings.loopDuration) / settings.loopDuration
        : 0,
  });

  if (!grid) throw new Error('Could not compute ASCII grid.');
  if (options.shouldCancel?.()) return false;

  const canvas = document.createElement('canvas');
  const ok = await renderAsciiToCanvasAsync(canvas, grid, settings, {
    targetWidth: options.targetWidth,
    backgroundTransparent: options.transparentBg,
    onProgress: (ratio) => {
      options.onProgress?.(0.1 + ratio * 0.82, `Drawing ${grid.totalChars.toLocaleString()} glyphs...`);
    },
    shouldCancel: options.shouldCancel,
  });

  if (!ok || options.shouldCancel?.()) return false;

  options.onProgress?.(0.95, 'Encoding PNG file...');
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG encoding failed. Try a smaller resolution.');

  triggerDownload(blob, `${sanitizeBaseName(media.name)}-${options.columns}col-${options.targetWidth}px.png`);
  options.onProgress?.(1, 'Done');
  return true;
}

export interface GifExportOptions {
  targetWidth: number;
  columns: number;
  fps: number;
  durationSec: number;
  maxColors?: number; // 32..256
  onProgress?: (pct: number, label: string) => void;
  shouldCancel?: () => boolean;
}

async function seekVideoTo(video: HTMLVideoElement, timeSec: number): Promise<void> {
  return new Promise((resolve) => {
    const clamped = Math.max(0, Math.min(video.duration || timeSec, timeSec));
    if (Math.abs(video.currentTime - clamped) < 0.015) {
      resolve();
      return;
    }
    const onSeeked = () => {
      video.removeEventListener('seeked', onSeeked);
      resolve();
    };
    video.addEventListener('seeked', onSeeked);
    video.currentTime = clamped;
    setTimeout(() => {
      video.removeEventListener('seeked', onSeeked);
      resolve();
    }, 350);
  });
}

export async function exportAnimatedGif(
  media: LoadedMedia,
  settings: AsciiSettings,
  options: GifExportOptions
): Promise<boolean> {
  const fps = Math.max(4, Math.min(30, options.fps));
  const duration =
    media.kind === 'gif' && media.totalGifDurationMs
      ? Math.min(options.durationSec, media.totalGifDurationMs / 1000)
      : media.kind === 'video' && media.videoDurationSec
      ? Math.min(options.durationSec, media.videoDurationSec)
      : options.durationSec;

  const totalFrames = Math.max(2, Math.round(duration * fps));
  const delayMs = Math.round(1000 / fps);
  const maxColors = Math.max(32, Math.min(256, options.maxColors ?? 128));

  const gif = GIFEncoder();
  const canvas = document.createElement('canvas');
  const effectiveSettings: AsciiSettings =
    media.kind === 'image' && settings.motionMode === 'still'
      ? { ...settings, motionMode: 'shimmer' }
      : settings;

  const wasPlaying = media.video ? !media.video.paused : false;
  if (media.video && wasPlaying) media.video.pause();

  for (let i = 0; i < totalFrames; i++) {
    if (options.shouldCancel?.()) {
      if (media.video && wasPlaying) media.video.play().catch(() => {});
      return false;
    }

    const tNorm = i / totalFrames;
    const tSec = tNorm * duration;

    if (media.kind === 'video' && media.video) {
      await seekVideoTo(media.video, tSec);
    }

    const source = getSourceDrawable(media, tSec);
    if (!source) continue;

    const grid = computeAsciiGrid(source, media.width, media.height, effectiveSettings, {
      overrideColumns: options.columns,
      timeProgress: tNorm,
      frameSeed: i,
    });
    if (!grid) continue;

    renderAsciiToCanvasSync(canvas, grid, effectiveSettings, {
      targetWidth: options.targetWidth,
    });

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) continue;

    const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const palette = quantize(rgba, maxColors, { format: 'rgb565' });
    const indexed = applyPalette(rgba, palette, 'rgb565');

    gif.writeFrame(indexed, canvas.width, canvas.height, {
      palette,
      delay: delayMs,
      repeat: 0,
    });

    options.onProgress?.((i + 1) / totalFrames * 0.94, `Encoding frame ${i + 1} of ${totalFrames}...`);
    await new Promise((r) => setTimeout(r, 0));
  }

  if (media.video && wasPlaying) media.video.play().catch(() => {});

  options.onProgress?.(0.97, 'Finalizing GIF stream...');
  gif.finish();
  const bytes = gif.bytes();
  const blob = new Blob([bytes as unknown as BlobPart], { type: 'image/gif' });
  triggerDownload(blob, `${sanitizeBaseName(media.name)}-ascii.gif`);
  options.onProgress?.(1, 'Done');
  return true;
}

export interface VideoExportOptions {
  targetWidth: number;
  columns: number;
  fps: number;
  durationSec: number;
  onProgress?: (pct: number, label: string) => void;
  shouldCancel?: () => boolean;
}

function pickVideoMimeType(): { mimeType: string; extension: string } {
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: 'video/webm', extension: 'webm' };
}

export async function exportAsciiVideo(
  media: LoadedMedia,
  settings: AsciiSettings,
  options: VideoExportOptions
): Promise<boolean> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video recording is not supported in this browser. Try Animated GIF export instead.');
  }

  const fps = Math.max(12, Math.min(30, options.fps));
  const duration =
    media.kind === 'video' && media.videoDurationSec
      ? Math.min(options.durationSec, media.videoDurationSec)
      : options.durationSec;

  const effectiveSettings: AsciiSettings =
    media.kind === 'image' && settings.motionMode === 'still'
      ? { ...settings, motionMode: 'zoom-reveal' }
      : settings;

  const source0 = getSourceDrawable(media, 0);
  if (!source0) throw new Error('Source media not ready.');

  const firstGrid = computeAsciiGrid(source0, media.width, media.height, effectiveSettings, {
    overrideColumns: options.columns,
    timeProgress: 0,
    frameSeed: 0,
  });
  if (!firstGrid) throw new Error('Unable to initialize video frame.');

  const canvas = document.createElement('canvas');
  renderAsciiToCanvasSync(canvas, firstGrid, effectiveSettings, {
    targetWidth: options.targetWidth,
  });
  // Ensure even dimensions for video codecs
  if (canvas.width % 2 !== 0) canvas.width -= 1;
  if (canvas.height % 2 !== 0) canvas.height -= 1;

  const { mimeType, extension } = pickVideoMimeType();
  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: options.targetWidth >= 1600 ? 8_000_000 : 4_500_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stopPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType }));
    };
  });

  const wasPlaying = media.video ? !media.video.paused : false;
  if (media.video && wasPlaying) media.video.pause();

  const totalFrames = Math.max(2, Math.round(duration * fps));
  const frameIntervalMs = 1000 / fps;

  recorder.start();

  for (let i = 0; i < totalFrames; i++) {
    if (options.shouldCancel?.()) {
      recorder.stop();
      if (media.video && wasPlaying) media.video.play().catch(() => {});
      return false;
    }

    const startTime = performance.now();
    const tNorm = i / totalFrames;
    const tSec = tNorm * duration;

    if (media.kind === 'video' && media.video) {
      await seekVideoTo(media.video, tSec);
    }

    const src = getSourceDrawable(media, tSec);
    if (src) {
      const grid = computeAsciiGrid(src, media.width, media.height, effectiveSettings, {
        overrideColumns: options.columns,
        timeProgress: tNorm,
        frameSeed: i,
      });
      if (grid) {
        renderAsciiToCanvasSync(canvas, grid, effectiveSettings, {
          targetWidth: canvas.width,
        });
      }
    }

    options.onProgress?.(((i + 1) / totalFrames) * 0.96, `Recording video frame ${i + 1} of ${totalFrames}...`);
    const elapsed = performance.now() - startTime;
    const waitMs = Math.max(4, frameIntervalMs - elapsed);
    await new Promise((r) => setTimeout(r, waitMs));
  }

  recorder.stop();
  const blob = await stopPromise;
  if (media.video && wasPlaying) media.video.play().catch(() => {});

  triggerDownload(blob, `${sanitizeBaseName(media.name)}-ascii.${extension}`);
  options.onProgress?.(1, 'Done');
  return true;
}

export function exportTextFile(
  media: LoadedMedia,
  settings: AsciiSettings,
  columns: number,
  currentTimeSec: number
) {
  const source = getSourceDrawable(media, currentTimeSec);
  if (!source) return;
  const grid = computeAsciiGrid(source, media.width, media.height, settings, { overrideColumns: columns });
  if (!grid) return;
  const text = gridToPlainText(grid);
  triggerDownload(new Blob([text], { type: 'text/plain;charset=utf-8' }), `${sanitizeBaseName(media.name)}-${columns}col.txt`);
}

export function exportHtmlFile(
  media: LoadedMedia,
  settings: AsciiSettings,
  columns: number,
  currentTimeSec: number
) {
  const source = getSourceDrawable(media, currentTimeSec);
  if (!source) return;
  const grid = computeAsciiGrid(source, media.width, media.height, settings, { overrideColumns: columns });
  if (!grid) return;
  const html = gridToColoredHtml(grid, settings, media.name);
  triggerDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), `${sanitizeBaseName(media.name)}-${columns}col.html`);
}
