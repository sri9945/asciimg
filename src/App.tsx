import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, SlidersHorizontal, X } from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  SAMPLE_ASSETS,
  type AsciiSettings,
  type LoadedMedia,
  type SampleAsset,
} from './types/ascii';
import { computeAsciiGrid, renderAsciiToCanvasSync } from './lib/asciiEngine';
import { disposeMedia, getSourceDrawable, loadImageFromUrl, loadMediaFile } from './lib/mediaLoader';
import { StudioCanvas } from './components/StudioCanvas';
import { InspectorPanel } from './components/InspectorPanel';
import { ExportModal } from './components/ExportModal';
import { TextPreviewModal } from './components/TextPreviewModal';
import { SampleGalleryModal } from './components/SampleGalleryModal';
import { InitWarningModal } from './components/InitWarningModal';
import { LegalSubpage } from './components/LegalSubpage';

const SETTINGS_STORAGE_KEY = 'glyphpress_settings_v2';
const WARNING_ACCEPTED_KEY = 'glyphpress_notice_accepted_v1';

type AppRoute = 'studio' | 'privacy' | 'terms';

function getRouteFromHash(): AppRoute {
  const h = window.location.hash.toLowerCase();
  if (h === '#/privacy' || h === '#privacy') return 'privacy';
  if (h === '#/terms' || h === '#terms') return 'terms';
  return 'studio';
}

function hasAcceptedWarning(): boolean {
  try {
    return localStorage.getItem(WARNING_ACCEPTED_KEY) === 'true';
  } catch {
    return false;
  }
}

function loadSavedSettings(): AsciiSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AsciiSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [settings, setSettings] = useState<AsciiSettings>(loadSavedSettings);
  const [media, setMedia] = useState<LoadedMedia | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [gridStats, setGridStats] = useState({ cols: 0, rows: 0, totalChars: 0 });
  const [isRendering, setIsRendering] = useState(false);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [fontsLoadedTick, setFontsLoadedTick] = useState(0);

  const [showSplit, setShowSplit] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [exportOpen, setExportOpen] = useState(false);
  const [textOpen, setTextOpen] = useState(false);
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [route, setRoute] = useState<AppRoute>(getRouteFromHash);
  const [showInitWarning, setShowInitWarning] = useState<boolean>(() => !hasAcceptedWarning());

  const navigateTo = useCallback((next: AppRoute) => {
    const targetHash = next === 'studio' ? '#/' : `#/${next}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setRoute(next);
  }, []);

  useEffect(() => {
    const onHashChange = () => setRoute(getRouteFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleAcceptWarning = useCallback(() => {
    try {
      localStorage.setItem(WARNING_ACCEPTED_KEY, 'true');
    } catch {
      // ignore storage errors
    }
    setShowInitWarning(false);
  }, []);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const currentTimeRef = useRef(0);
  const mediaRef = useRef<LoadedMedia | null>(null);
  const settingsRef = useRef<AsciiSettings>(settings);
  const zoomApiRef = useRef<{ fit: () => void; zoomIn: () => void; zoomOut: () => void } | null>(null);

  mediaRef.current = media;
  settingsRef.current = settings;

  // Persist user settings
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  // Wait for JetBrains Mono webfont so measured glyph densities are exact
  useEffect(() => {
    let active = true;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (active) setFontsLoadedTick((t) => t + 1);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  // Load default hero sample immediately on boot
  useEffect(() => {
    let cancelled = false;
    const firstSample = SAMPLE_ASSETS[0];
    loadImageFromUrl(firstSample.url, firstSample.title, true)
      .then((loaded) => {
        if (!cancelled) {
          setMedia(loaded);
          if (firstSample.recommendedSettings) {
            setSettings((prev) => ({ ...prev, ...firstSample.recommendedSettings }));
          }
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorToast(err instanceof Error ? err.message : 'Failed to load default photo.');
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Clean up object URLs on unmount or media swap
  useEffect(() => {
    return () => {
      disposeMedia(media);
    };
  }, [media]);

  const showError = useCallback((message: string) => {
    setErrorToast(message);
    setTimeout(() => {
      setErrorToast((prev) => (prev === message ? null : prev));
    }, 4500);
  }, []);

  const renderSingleFrame = useCallback((timeSec: number, frameSeed = 0) => {
    const activeMedia = mediaRef.current;
    const activeSettings = settingsRef.current;
    const canvas = canvasRef.current;
    if (!activeMedia || !canvas) return;

    const src = getSourceDrawable(activeMedia, timeSec);
    if (!src) return;

    const tNorm =
      activeSettings.motionMode !== 'still'
        ? ((timeSec % activeSettings.loopDuration) / activeSettings.loopDuration + 1) % 1
        : 0;

    const grid = computeAsciiGrid(src, activeMedia.width, activeMedia.height, activeSettings, {
      timeProgress: tNorm,
      frameSeed,
    });
    if (!grid) return;

    // Ensure high internal pixel resolution for razor-sharp zooming into individual glyphs
    const dims = renderAsciiToCanvasSync(canvas, grid, activeSettings, {
      maxDimension: 5800,
    });

    setCanvasSize((prev) =>
      prev.width === dims.width && prev.height === dims.height ? prev : dims
    );
    setGridStats((prev) =>
      prev.cols === grid.cols && prev.rows === grid.rows ? prev : { cols: grid.cols, rows: grid.rows, totalChars: grid.totalChars }
    );
  }, []);

  const canAnimate =
    Boolean(media && (media.kind === 'gif' || media.kind === 'video')) ||
    settings.motionMode !== 'still';

  // Render static frame when settings, media, or font metrics change
  useEffect(() => {
    if (!media) return;
    if (canAnimate && isPlaying) return;

    setIsRendering(true);
    const id = requestAnimationFrame(() => {
      renderSingleFrame(currentTimeRef.current, Math.floor(currentTimeRef.current * settings.fps));
      setIsRendering(false);
    });
    return () => cancelAnimationFrame(id);
  }, [media, settings, fontsLoadedTick, canAnimate, isPlaying, renderSingleFrame]);

  // Animated playback loop for GIFs, videos, and synthesized photo motion
  useEffect(() => {
    if (!media || !canAnimate || !isPlaying || exportOpen) {
      if (media?.video && !media.video.paused) {
        media.video.pause();
      }
      return;
    }

    if (media.video && media.video.paused) {
      media.video.play().catch(() => {});
    }

    let rafId = 0;
    let lastDrawMs = 0;
    const startWall = performance.now() - currentTimeRef.current * 1000;
    let frameCount = 0;

    const tick = (now: number) => {
      const targetInterval = 1000 / Math.max(4, Math.min(30, settingsRef.current.fps));
      if (now - lastDrawMs >= targetInterval) {
        lastDrawMs = now;
        const elapsedSec =
          media.kind === 'video' && media.video
            ? media.video.currentTime
            : (now - startWall) / 1000;
        currentTimeRef.current = elapsedSec;
        renderSingleFrame(elapsedSec, frameCount++);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [media, canAnimate, isPlaying, exportOpen, renderSingleFrame]);

  const handleSettingsChange = useCallback((patch: Partial<AsciiSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
  }, []);

  const handleFileUpload = useCallback(
    async (file: File) => {
      setIsRendering(true);
      try {
        const loaded = await loadMediaFile(file);
        currentTimeRef.current = 0;
        setMedia(loaded);
        if (loaded.kind === 'gif' || loaded.kind === 'video') {
          setIsPlaying(true);
          // Sensible starting column count for smooth live video/GIF playback
          setSettings((prev) => ({
            ...prev,
            columns: Math.min(prev.columns, 220),
            colorMode: loaded.kind === 'video' ? 'color' : prev.colorMode,
          }));
        }
      } catch (err) {
        showError(err instanceof Error ? err.message : 'Unable to open that file.');
      } finally {
        setIsRendering(false);
      }
    },
    [showError]
  );

  const handleSelectSample = useCallback(
    async (sample: SampleAsset) => {
      setIsRendering(true);
      try {
        const loaded = await loadImageFromUrl(sample.url, sample.title, true);
        currentTimeRef.current = 0;
        setMedia(loaded);
        if (sample.recommendedSettings) {
          setSettings((prev) => ({ ...prev, ...sample.recommendedSettings }));
        }
      } catch (err) {
        showError(err instanceof Error ? err.message : 'Failed to load sample photo.');
      } finally {
        setIsRendering(false);
      }
    },
    [showError]
  );

  // Global keyboard shortcuts (active only inside studio view without blocking modals)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT')) {
        return;
      }
      if (e.key === 'Escape') {
        setExportOpen(false);
        setTextOpen(false);
        setSamplesOpen(false);
        return;
      }
      if (route !== 'studio' || showInitWarning || exportOpen || textOpen || samplesOpen) return;

      if (e.code === 'Space' && canAnimate) {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === '0') {
        zoomApiRef.current?.fit();
      } else if (e.key === '+' || e.key === '=') {
        zoomApiRef.current?.zoomIn();
      } else if (e.key === '-') {
        zoomApiRef.current?.zoomOut();
      } else if (e.key.toLowerCase() === 'c') {
        setShowSplit((s) => !s);
      } else if (e.key.toLowerCase() === 'e') {
        setExportOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canAnimate, exportOpen, textOpen, samplesOpen, route, showInitWarning]);

  if (route === 'privacy' || route === 'terms') {
    return (
      <LegalSubpage
        page={route}
        onNavigate={navigateTo}
        onShowWarnings={() => {
          navigateTo('studio');
          setShowInitWarning(true);
        }}
      />
    );
  }

  return (
    <div className="h-full w-full flex flex-col bg-[#09090B] text-[#F4F4F5] overflow-hidden">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*,.gif,.mp4,.webm,.mov"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileUpload(file);
          e.target.value = '';
        }}
      />

      {/* Top Bar — clean 3-zone contract */}
      <header className="h-14 shrink-0 px-5 lg:px-6 border-b border-[#222226] bg-[#0C0C0E] flex items-center justify-between gap-8 z-20">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            zoomApiRef.current?.fit();
          }}
          className="text-base font-bold tracking-tight text-[#F4F4F5] whitespace-nowrap shrink-0"
        >
          GlyphPress
        </a>

        {/* Zone 2: Concise single-line navigation controls */}
        <nav className="hidden sm:flex items-center gap-6 text-sm font-medium text-[#A1A1AA]">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Upload
          </button>
          <button
            type="button"
            onClick={() => setSamplesOpen(true)}
            className="hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Samples
          </button>
          <button
            type="button"
            onClick={() => setShowSplit((s) => !s)}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showSplit ? 'text-[#E5A93C]' : 'hover:text-[#F4F4F5]'
            }`}
          >
            Compare
          </button>
          <button
            type="button"
            onClick={() => setTextOpen(true)}
            className="hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Text
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileInspectorOpen((v) => !v)}
            aria-label="Toggle studio controls"
            className="lg:hidden p-2 rounded-md text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#18181B] cursor-pointer"
          >
            {mobileInspectorOpen ? <X className="w-4 h-4" /> : <SlidersHorizontal className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            disabled={!media}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-[#E5A93C] text-[#09090B] hover:bg-[#F2BA54] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
        </div>
      </header>

      {/* Main Studio Split Workspace */}
      <main className="flex-1 min-h-0 flex relative overflow-hidden">
        <StudioCanvas
          canvasRef={canvasRef}
          media={media}
          settings={settings}
          canvasSize={canvasSize}
          gridStats={gridStats}
          showSplit={showSplit}
          onToggleSplit={() => setShowSplit((s) => !s)}
          isPlaying={isPlaying}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          canAnimate={canAnimate}
          onFileDrop={handleFileUpload}
          isRendering={isRendering}
          onZoomApiReady={(api) => {
            zoomApiRef.current = api;
          }}
        />

        {/* Desktop Right Inspector */}
        <div className="hidden lg:flex h-full min-h-0">
          <InspectorPanel
            settings={settings}
            onChange={handleSettingsChange}
            onReset={handleResetSettings}
            media={media}
            gridStats={gridStats}
          />
        </div>

        {/* Mobile Slide-Over Inspector */}
        {mobileInspectorOpen && (
          <div className="lg:hidden fixed inset-x-0 bottom-0 top-14 z-30 flex flex-col bg-[#101012]">
            <div className="flex sm:hidden items-center justify-around border-b border-[#222226] py-2 text-xs font-medium text-[#A1A1AA]">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 text-[#F4F4F5]"
              >
                Upload
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileInspectorOpen(false);
                  setSamplesOpen(true);
                }}
                className="px-3 py-1.5"
              >
                Samples
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileInspectorOpen(false);
                  setShowSplit((s) => !s);
                }}
                className="px-3 py-1.5"
              >
                Compare
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileInspectorOpen(false);
                  setTextOpen(true);
                }}
                className="px-3 py-1.5"
              >
                Text
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <InspectorPanel
                settings={settings}
                onChange={handleSettingsChange}
                onReset={handleResetSettings}
                media={media}
                gridStats={gridStats}
              />
            </div>
          </div>
        )}
      </main>

      {/* Quiet Footer Link Bar aligned with main root page */}
      <footer className="h-8 shrink-0 px-5 border-t border-[#1C1C20] bg-[#0B0B0D] flex items-center justify-between text-[11px] text-[#71717A] z-20">
        <span className="truncate">Local-only processing · No uploads · No account required</span>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowInitWarning(true)}
            className="hover:text-[#D4D4D8] transition-colors cursor-pointer whitespace-nowrap"
          >
            Notice
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => navigateTo('privacy')}
            className="hover:text-[#D4D4D8] transition-colors cursor-pointer whitespace-nowrap"
          >
            Privacy Policy
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => navigateTo('terms')}
            className="hover:text-[#D4D4D8] transition-colors cursor-pointer whitespace-nowrap"
          >
            Terms
          </button>
        </div>
      </footer>

      {/* Error Toast */}
      {errorToast && (
        <div className="fixed bottom-12 left-5 z-50 px-4 py-2.5 rounded-md bg-rose-950/95 border border-rose-500/40 text-xs text-rose-100 shadow-lg flex items-center gap-3">
          <span>{errorToast}</span>
          <button
            type="button"
            onClick={() => setErrorToast(null)}
            className="text-rose-300 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Modals */}
      <InitWarningModal
        open={showInitWarning}
        onAccept={handleAcceptWarning}
        onNavigate={(next) => navigateTo(next)}
      />

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        media={media}
        settings={settings}
        currentTimeSec={currentTimeRef.current}
      />

      <TextPreviewModal
        open={textOpen}
        onClose={() => setTextOpen(false)}
        media={media}
        settings={settings}
        currentTimeSec={currentTimeRef.current}
      />

      <SampleGalleryModal
        open={samplesOpen}
        onClose={() => setSamplesOpen(false)}
        activeUrl={media?.url}
        onSelect={handleSelectSample}
        onTriggerUpload={() => fileInputRef.current?.click()}
      />
    </div>
  );
}
