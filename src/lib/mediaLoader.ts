import { decompressFrames, parseGIF } from 'gifuct-js';
import type { LoadedMedia } from '../types/ascii';

export async function loadImageFromUrl(url: string, name: string, isSample = false): Promise<LoadedMedia> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      resolve({
        kind: 'image',
        name,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        url,
        isSample,
        image: img,
      });
    };
    img.onerror = () => reject(new Error(`Unable to load image: ${name}`));
    img.src = url;
  });
}

async function decodeAnimatedGif(file: File): Promise<LoadedMedia> {
  const buffer = await file.arrayBuffer();
  const parsed = parseGIF(buffer);
  const rawFrames = decompressFrames(parsed, true);

  if (!rawFrames.length) {
    throw new Error('This GIF does not contain any readable frames.');
  }

  const width = parsed.lsd.width || rawFrames[0].dims.width;
  const height = parsed.lsd.height || rawFrames[0].dims.height;

  // Cap decoded frames to keep browser memory responsive for huge GIFs
  const maxFrames = 90;
  const step = Math.max(1, Math.ceil(rawFrames.length / maxFrames));

  const compCanvas = document.createElement('canvas');
  compCanvas.width = width;
  compCanvas.height = height;
  const compCtx = compCanvas.getContext('2d');
  if (!compCtx) throw new Error('Canvas 2D context unavailable.');

  const patchCanvas = document.createElement('canvas');
  const patchCtx = patchCanvas.getContext('2d');
  if (!patchCtx) throw new Error('Canvas 2D context unavailable.');

  const gifFrames: { canvas: HTMLCanvasElement; delayMs: number }[] = [];
  let previousSnapshot: ImageData | null = null;
  let totalMs = 0;

  for (let i = 0; i < rawFrames.length; i++) {
    const frame = rawFrames[i];
    if (frame.disposalType === 3) {
      previousSnapshot = compCtx.getImageData(0, 0, width, height);
    }

    patchCanvas.width = frame.dims.width;
    patchCanvas.height = frame.dims.height;
    const patchImage = patchCtx.createImageData(frame.dims.width, frame.dims.height);
    patchImage.data.set(frame.patch);
    patchCtx.putImageData(patchImage, 0, 0);

    compCtx.drawImage(patchCanvas, frame.dims.left, frame.dims.top);

    const delayMs = Math.max(20, frame.delay || 80);

    if (i % step === 0) {
      const frameCanvas = document.createElement('canvas');
      frameCanvas.width = width;
      frameCanvas.height = height;
      const fCtx = frameCanvas.getContext('2d');
      if (fCtx) {
        fCtx.drawImage(compCanvas, 0, 0);
      }
      gifFrames.push({ canvas: frameCanvas, delayMs: delayMs * step });
      totalMs += delayMs * step;
    }

    if (frame.disposalType === 2) {
      compCtx.clearRect(frame.dims.left, frame.dims.top, frame.dims.width, frame.dims.height);
    } else if (frame.disposalType === 3 && previousSnapshot) {
      compCtx.putImageData(previousSnapshot, 0, 0);
    }
  }

  return {
    kind: 'gif',
    name: file.name,
    width,
    height,
    url: URL.createObjectURL(file),
    gifFrames,
    totalGifDurationMs: Math.max(100, totalMs),
  };
}

async function loadVideoFile(file: File): Promise<LoadedMedia> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.crossOrigin = 'anonymous';

    video.onloadedmetadata = () => {
      video.currentTime = 0;
      const onReady = () => {
        video.removeEventListener('seeked', onReady);
        resolve({
          kind: 'video',
          name: file.name,
          width: video.videoWidth || 1280,
          height: video.videoHeight || 720,
          url,
          video,
          videoDurationSec: Number.isFinite(video.duration) ? video.duration : 4,
        });
      };
      video.addEventListener('seeked', onReady);
      // Fallback in case seeked doesn't fire when already at 0
      setTimeout(() => {
        video.removeEventListener('seeked', onReady);
        resolve({
          kind: 'video',
          name: file.name,
          width: video.videoWidth || 1280,
          height: video.videoHeight || 720,
          url,
          video,
          videoDurationSec: Number.isFinite(video.duration) ? video.duration : 4,
        });
      }, 350);
    };

    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Unsupported video format. Try MP4 or WebM.'));
    };

    video.src = url;
  });
}

const MAX_IMAGE_BYTES = 40 * 1024 * 1024;
const MAX_GIF_BYTES = 30 * 1024 * 1024;
const MAX_VIDEO_BYTES = 150 * 1024 * 1024;

export async function loadMediaFile(file: File): Promise<LoadedMedia> {
  const type = file.type.toLowerCase();
  const nameLower = file.name.toLowerCase();

  if (type === 'image/gif' || nameLower.endsWith('.gif')) {
    if (file.size > MAX_GIF_BYTES) {
      throw new Error('GIF exceeds the 30 MB browser safety limit. Please trim or compress it first.');
    }
    try {
      return await decodeAnimatedGif(file);
    } catch {
      // Fallback to static image if GIF decoding fails
      const url = URL.createObjectURL(file);
      return loadImageFromUrl(url, file.name);
    }
  }

  if (type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(nameLower)) {
    if (file.size > MAX_VIDEO_BYTES) {
      throw new Error('Video exceeds the 150 MB browser safety limit. Please use a shorter clip.');
    }
    return loadVideoFile(file);
  }

  if (type.startsWith('image/') || /\.(png|jpe?g|webp|bmp|svg|avif)$/i.test(nameLower)) {
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error('Image exceeds the 40 MB browser safety limit. Please resize it first.');
    }
    const url = URL.createObjectURL(file);
    return loadImageFromUrl(url, file.name);
  }

  throw new Error('Please upload an image (PNG, JPG, WebP), animated GIF, or video (MP4, WebM).');
}

export function getSourceDrawable(
  media: LoadedMedia,
  timeSec: number
): CanvasImageSource | null {
  if (media.kind === 'image') return media.image ?? null;
  if (media.kind === 'gif' && media.gifFrames && media.gifFrames.length > 0) {
    const total = media.totalGifDurationMs ?? 1000;
    const ms = ((timeSec * 1000) % total + total) % total;
    let acc = 0;
    for (const f of media.gifFrames) {
      acc += f.delayMs;
      if (ms < acc) return f.canvas;
    }
    return media.gifFrames[media.gifFrames.length - 1].canvas;
  }
  if (media.kind === 'video' && media.video) {
    return media.video;
  }
  return null;
}

export function disposeMedia(media: LoadedMedia | null) {
  if (!media || media.isSample) return;
  if (media.video) {
    media.video.pause();
    media.video.src = '';
    media.video.load();
  }
  if (media.url.startsWith('blob:')) {
    URL.revokeObjectURL(media.url);
  }
}
