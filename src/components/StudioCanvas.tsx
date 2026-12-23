import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  SplitSquareHorizontal,
  Upload,
} from 'lucide-react';
import type { AsciiSettings, LoadedMedia } from '../types/ascii';

interface StudioCanvasProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  media: LoadedMedia | null;
  settings: AsciiSettings;
  canvasSize: { width: number; height: number };
  gridStats: { cols: number; rows: number; totalChars: number };
  showSplit: boolean;
  onToggleSplit: () => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  canAnimate: boolean;
  onFileDrop: (file: File) => void;
  isRendering: boolean;
  onZoomApiReady?: (api: { fit: () => void; zoomIn: () => void; zoomOut: () => void }) => void;
}

export const StudioCanvas: React.FC<StudioCanvasProps> = ({
  canvasRef,
  media,
  settings,
  canvasSize,
  gridStats,
  showSplit,
  onToggleSplit,
  isPlaying,
  onTogglePlay,
  canAnimate,
  onFileDrop,
  isRendering,
  onZoomApiReady,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isFileHover, setIsFileHover] = useState(false);
  const [splitPos, setSplitPos] = useState(0.5);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number }>({
    x: 0,
    y: 0,
    panX: 0,
    panY: 0,
  });

  const computeFitZoom = useCallback(() => {
    const el = containerRef.current;
    if (!el || canvasSize.width === 0 || canvasSize.height === 0) return 1;
    const padX = 48;
    const padY = 84;
    const availW = Math.max(120, el.clientWidth - padX);
    const availH = Math.max(120, el.clientHeight - padY);
    return Math.min(availW / canvasSize.width, availH / canvasSize.height, 2.5);
  }, [canvasSize.width, canvasSize.height]);

  const handleFit = useCallback(() => {
    setZoom(computeFitZoom());
    setPan({ x: 0, y: -12 });
  }, [computeFitZoom]);

  const handleZoomBy = useCallback((factor: number) => {
    setZoom((prev) => Math.max(0.08, Math.min(18, prev * factor)));
  }, []);

  useEffect(() => {
    onZoomApiReady?.({
      fit: handleFit,
      zoomIn: () => handleZoomBy(1.35),
      zoomOut: () => handleZoomBy(1 / 1.35),
    });
  }, [handleFit, handleZoomBy, onZoomApiReady]);

  // Auto-fit when a new media or canvas aspect changes substantially
  const lastMediaUrlRef = useRef<string>('');
  useEffect(() => {
    if (!media || canvasSize.width === 0) return;
    if (lastMediaUrlRef.current !== media.url) {
      lastMediaUrlRef.current = media.url;
      handleFit();
    }
  }, [media, canvasSize.width, canvasSize.height, handleFit]);

  // Initial fit once first render completes
  const didInitialFitRef = useRef(false);
  useEffect(() => {
    if (!didInitialFitRef.current && canvasSize.width > 0) {
      didInitialFitRef.current = true;
      handleFit();
    }
  }, [canvasSize.width, handleFit]);

  // Keep fit balanced on window resize when near default pan
  useEffect(() => {
    const onResize = () => {
      if (Math.abs(pan.x) < 2 && Math.abs(pan.y + 12) < 2) {
        setZoom(computeFitZoom());
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [computeFitZoom, pan.x, pan.y]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cursorX = e.clientX - rect.left - rect.width / 2;
    const cursorY = e.clientY - rect.top - rect.height / 2;

    const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
    const nextZoom = Math.max(0.08, Math.min(18, zoom * factor));
    const ratio = nextZoom / zoom;

    setPan((prev) => ({
      x: cursorX - (cursorX - prev.x) * ratio,
      y: cursorY - (cursorY - prev.y) * ratio,
    }));
    setZoom(nextZoom);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || isDraggingSplit) return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingSplit && containerRef.current && canvasSize.width > 0) {
      const rect = containerRef.current.getBoundingClientRect();
      const stageLeft = rect.left + rect.width / 2 + pan.x - (canvasSize.width * zoom) / 2;
      const stageW = canvasSize.width * zoom;
      const next = Math.max(0.02, Math.min(0.98, (e.clientX - stageLeft) / Math.max(1, stageW)));
      setSplitPos(next);
      return;
    }
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy,
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    setIsDraggingSplit(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsFileHover(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileDrop(file);
  };

  const displayZoomPct = Math.round(zoom * 100);

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={handleFit}
      onDragOver={(e) => {
        e.preventDefault();
        setIsFileHover(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsFileHover(false);
      }}
      onDrop={handleDrop}
      className={`relative flex-1 min-w-0 min-h-0 overflow-hidden viewport-grid select-none ${
        isDragging ? 'cursor-grabbing' : isDraggingSplit ? 'cursor-ew-resize' : 'cursor-grab'
      }`}
    >
      {/* Centered pan/zoom stage */}
      <div
        className="absolute left-1/2 top-1/2 origin-center will-change-transform"
        style={{
          width: canvasSize.width || 1,
          height: canvasSize.height || 1,
          transform: `translate(-50%, -50%) translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
        }}
      >
        <div
          className="relative shadow-[0_24px_80px_rgba(0,0,0,0.72)] ring-1 ring-white/10"
          style={{
            width: canvasSize.width || 1,
            height: canvasSize.height || 1,
            backgroundColor: settings.background,
          }}
        >
          <canvas
            ref={canvasRef}
            className="block w-full h-full"
            style={{ imageRendering: zoom > 2.8 ? 'pixelated' : 'auto' }}
          />

          {/* Original Image Split Comparison Overlay */}
          {showSplit && media && media.kind !== 'video' && (
            <>
              <div
                className="absolute inset-0 overflow-hidden pointer-events-none"
                style={{ clipPath: `inset(0 ${(1 - splitPos) * 100}% 0 0)` }}
              >
                <img
                  src={media.url}
                  alt={media.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-fill"
                />
              </div>
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setIsDraggingSplit(true);
                  containerRef.current?.setPointerCapture(e.pointerId);
                }}
                className="absolute top-0 bottom-0 cursor-ew-resize group"
                style={{
                  left: `${splitPos * 100}%`,
                  width: `${Math.max(12, 24 / zoom)}px`,
                  transform: 'translateX(-50%)',
                }}
              >
                <div
                  className="mx-auto h-full bg-[#E5A93C]"
                  style={{ width: `${Math.max(1, 2 / zoom)}px` }}
                />
                <div
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-sm bg-[#E5A93C] text-[#09090B] flex items-center justify-center shadow-lg"
                  style={{
                    width: `${28 / zoom}px`,
                    height: `${28 / zoom}px`,
                  }}
                >
                  <SplitSquareHorizontal
                    style={{ width: `${14 / zoom}px`, height: `${14 / zoom}px` }}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Top-left subtle image caption (no pill boxes, clean unboxed metadata) */}
      {media && (
        <div className="pointer-events-none absolute top-4 left-5 flex items-center gap-2 text-xs text-[#A1A1AA]">
          <span className="font-medium text-[#E4E4E7] truncate max-w-[200px]">{media.name}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {media.width} × {media.height}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {gridStats.cols} × {gridStats.rows} ({gridStats.totalChars.toLocaleString()} glyphs)
          </span>
          {isRendering && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#E5A93C]">Rendering…</span>
            </>
          )}
        </div>
      )}

      {/* Split labels when comparing */}
      {showSplit && media && media.kind !== 'video' && (
        <div className="pointer-events-none absolute top-4 right-5 flex items-center gap-2 text-xs text-[#A1A1AA]">
          <span>Original</span>
          <span aria-hidden="true">/</span>
          <span className="text-[#E5A93C]">ASCII</span>
        </div>
      )}

      {/* Drag-and-drop overlay */}
      {isFileHover && (
        <div className="absolute inset-0 bg-[#09090B]/85 backdrop-blur-sm border-2 border-dashed border-[#E5A93C] flex flex-col items-center justify-center gap-3 z-30 pointer-events-none">
          <Upload className="w-8 h-8 text-[#E5A93C]" />
          <p className="text-sm font-medium text-[#F4F4F5]">Drop image, GIF, or video to convert</p>
          <p className="text-xs text-[#A1A1AA]">PNG · JPG · WebP · Animated GIF · MP4 · WebM</p>
        </div>
      )}

      {/* Floating bottom-center viewport toolbar */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#141417]/95 border border-[#27272A] shadow-xl backdrop-blur-md z-10"
      >
        <button
          type="button"
          onClick={() => handleZoomBy(1 / 1.35)}
          title="Zoom out"
          className="p-1.5 rounded text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#222226] transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <span className="font-mono text-[11px] tabular-nums text-[#E4E4E7] min-w-[46px] text-center">
          {displayZoomPct}%
        </span>
        <button
          type="button"
          onClick={() => handleZoomBy(1.35)}
          title="Zoom in"
          className="p-1.5 rounded text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#222226] transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-[#27272A] mx-1" />

        <button
          type="button"
          onClick={handleFit}
          title="Fit to screen (0)"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#222226] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Fit</span>
        </button>

        <button
          type="button"
          onClick={onToggleSplit}
          title="Compare with original (C)"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            showSplit
              ? 'bg-[#E5A93C] text-[#09090B]'
              : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#222226]'
          }`}
        >
          <SplitSquareHorizontal className="w-3.5 h-3.5" />
          <span>Split</span>
        </button>

        {canAnimate && (
          <>
            <div className="w-px h-4 bg-[#27272A] mx-1" />
            <button
              type="button"
              onClick={onTogglePlay}
              title={isPlaying ? 'Pause animation (Space)' : 'Play animation (Space)'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium text-[#E4E4E7] hover:bg-[#222226] transition-colors cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
