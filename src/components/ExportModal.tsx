import React, { useMemo, useRef, useState } from 'react';
import { Code2, Download, Film, FileText, Image as ImageIcon, Repeat, X } from 'lucide-react';
import type { AsciiSettings, LoadedMedia } from '../types/ascii';
import { computeGridDimensions, getActiveCharset, buildGlyphTable } from '../lib/asciiEngine';
import {
  exportAnimatedGif,
  exportAsciiVideo,
  exportHighResPng,
  exportHtmlFile,
  exportTextFile,
} from '../lib/exporters';
import { SliderControl } from './SliderControl';

type ExportTab = 'png' | 'gif' | 'video' | 'text';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  media: LoadedMedia | null;
  settings: AsciiSettings;
  currentTimeSec: number;
}

const PNG_PRESETS = [
  { id: 'hd', label: 'Full HD', width: 1920, columns: 260 },
  { id: '4k', label: '4K Ultra', width: 3840, columns: 480 },
  { id: '8k', label: '8K Print', width: 7680, columns: 820 },
  { id: 'custom', label: 'Custom', width: 2800, columns: 360 },
];

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  media,
  settings,
  currentTimeSec,
}) => {
  const [tab, setTab] = useState<ExportTab>('png');
  const [pngPreset, setPngPreset] = useState('4k');
  const [pngWidth, setPngWidth] = useState(3840);
  const [pngColumns, setPngColumns] = useState(480);
  const [transparentBg, setTransparentBg] = useState(false);

  const [gifWidth, setGifWidth] = useState(960);
  const [gifColumns, setGifColumns] = useState(Math.min(260, settings.columns));
  const [gifFps, setGifFps] = useState(settings.fps);
  const [gifDuration, setGifDuration] = useState(settings.loopDuration);
  const [gifColors, setGifColors] = useState(128);

  const [videoWidth, setVideoWidth] = useState(1280);
  const [videoColumns, setVideoColumns] = useState(Math.min(300, settings.columns));
  const [videoFps, setVideoFps] = useState(24);
  const [videoDuration, setVideoDuration] = useState(Math.max(2, settings.loopDuration));

  const [textColumns, setTextColumns] = useState(Math.min(220, settings.columns));

  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const cancelRef = useRef(false);

  const table = useMemo(
    () => buildGlyphTable(getActiveCharset(settings), settings.fontWeight),
    [settings]
  );

  const previewDims = useMemo(() => {
    if (!media) return { cols: 0, rows: 0, total: 0, height: 0 };
    const cols =
      tab === 'png' ? pngColumns : tab === 'gif' ? gifColumns : tab === 'video' ? videoColumns : textColumns;
    const width = tab === 'png' ? pngWidth : tab === 'gif' ? gifWidth : tab === 'video' ? videoWidth : 0;
    const { rows } = computeGridDimensions(
      media.width,
      media.height,
      cols,
      table.charRatio,
      settings.lineHeight,
      settings.letterSpacing
    );
    const height = Math.round((media.height / media.width) * width);
    return { cols, rows, total: cols * rows, height };
  }, [media, tab, pngColumns, pngWidth, gifColumns, gifWidth, videoColumns, videoWidth, textColumns, table.charRatio, settings.lineHeight, settings.letterSpacing]);

  if (!open || !media) return null;

  const handleSelectPngPreset = (presetId: string) => {
    setPngPreset(presetId);
    const found = PNG_PRESETS.find((p) => p.id === presetId);
    if (found && presetId !== 'custom') {
      setPngWidth(found.width);
      setPngColumns(found.columns);
    }
  };

  const handleExport = async () => {
    setErrorMsg('');
    setBusy(true);
    setProgress(0);
    setStatusLabel('Preparing...');
    cancelRef.current = false;

    try {
      if (tab === 'png') {
        await exportHighResPng(media, settings, currentTimeSec, {
          targetWidth: pngWidth,
          columns: pngColumns,
          transparentBg,
          onProgress: (p, l) => {
            setProgress(p);
            setStatusLabel(l);
          },
          shouldCancel: () => cancelRef.current,
        });
      } else if (tab === 'gif') {
        await exportAnimatedGif(media, settings, {
          targetWidth: gifWidth,
          columns: gifColumns,
          fps: gifFps,
          durationSec: gifDuration,
          maxColors: gifColors,
          onProgress: (p, l) => {
            setProgress(p);
            setStatusLabel(l);
          },
          shouldCancel: () => cancelRef.current,
        });
      } else if (tab === 'video') {
        await exportAsciiVideo(media, settings, {
          targetWidth: videoWidth,
          columns: videoColumns,
          fps: videoFps,
          durationSec: videoDuration,
          onProgress: (p, l) => {
            setProgress(p);
            setStatusLabel(l);
          },
          shouldCancel: () => cancelRef.current,
        });
      } else if (tab === 'text') {
        exportTextFile(media, settings, textColumns, currentTimeSec);
        setProgress(1);
        setStatusLabel('Downloaded .txt');
      }
      if (!cancelRef.current && tab !== 'text') {
        setTimeout(() => {
          setBusy(false);
          onClose();
        }, 450);
        return;
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Export failed. Try lowering resolution.');
    }
    setBusy(false);
  };

  const handleCancelOrClose = () => {
    if (busy) {
      cancelRef.current = true;
      setBusy(false);
      setStatusLabel('Canceled');
    } else {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={handleCancelOrClose}
    >
      <div
        className="w-full max-w-[540px] bg-[#111114] border border-[#27272A] rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#222226]">
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F5]">Export Artwork</h2>
            <p className="text-xs text-[#71717A] mt-0.5 truncate max-w-[380px]">{media.name}</p>
          </div>
          <button
            type="button"
            onClick={handleCancelOrClose}
            className="p-1.5 rounded text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E22] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Format Tabs */}
        <div className="grid grid-cols-4 border-b border-[#222226] px-4 pt-2 gap-1">
          {([
            { id: 'png', label: 'PNG Image', icon: <ImageIcon className="w-3.5 h-3.5" /> },
            { id: 'gif', label: 'Animated GIF', icon: <Repeat className="w-3.5 h-3.5" /> },
            { id: 'video', label: 'Video', icon: <Film className="w-3.5 h-3.5" /> },
            { id: 'text', label: 'Text / HTML', icon: <FileText className="w-3.5 h-3.5" /> },
          ] as { id: ExportTab; label: string; icon: React.ReactNode }[]).map((t) => (
            <button
              key={t.id}
              type="button"
              disabled={busy}
              onClick={() => setTab(t.id)}
              className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'border-[#E5A93C] text-[#F4F4F5]'
                  : 'border-transparent text-[#71717A] hover:text-[#D4D4D8]'
              }`}
            >
              {t.icon}
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </div>

        {/* Options Body */}
        <div className="px-6 py-5 space-y-5">
          {tab === 'png' && (
            <>
              <div className="grid grid-cols-4 gap-2">
                {PNG_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={busy}
                    onClick={() => handleSelectPngPreset(p.id)}
                    className={`py-2.5 px-2 rounded-md text-center transition-colors cursor-pointer ${
                      pngPreset === p.id
                        ? 'bg-[#1F1F24] text-[#F4F4F5] ring-1 ring-[#E5A93C]'
                        : 'bg-[#18181B] text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    <div className="text-xs font-semibold">{p.label}</div>
                    {p.id !== 'custom' && (
                      <div className="font-mono text-[10px] text-[#71717A] mt-0.5 tabular-nums">
                        {p.width}px
                      </div>
                    )}
                  </button>
                ))}
              </div>

              <div className="space-y-4">
                <SliderControl
                  label="Output width"
                  value={pngWidth}
                  min={1200}
                  max={9600}
                  step={160}
                  displayValue={`${pngWidth} px`}
                  onChange={(v) => {
                    setPngPreset('custom');
                    setPngWidth(v);
                  }}
                />
                <SliderControl
                  label="Character columns"
                  value={pngColumns}
                  min={120}
                  max={1200}
                  step={20}
                  displayValue={`${pngColumns} cols`}
                  onChange={(v) => {
                    setPngPreset('custom');
                    setPngColumns(v);
                  }}
                  hint="Higher columns pack hundreds of thousands to over a million crisp readable glyphs."
                />
                <label className="flex items-center justify-between pt-1 cursor-pointer select-none">
                  <span className="text-xs text-[#D4D4D8]">Transparent background</span>
                  <input
                    type="checkbox"
                    checked={transparentBg}
                    onChange={(e) => setTransparentBg(e.target.checked)}
                    className="accent-[#E5A93C] w-4 h-4 rounded cursor-pointer"
                  />
                </label>
              </div>
            </>
          )}

          {tab === 'gif' && (
            <div className="space-y-4">
              {media.kind === 'image' && settings.motionMode === 'still' && (
                <p className="text-xs text-[#E5A93C] leading-relaxed">
                  Your source is a static photo with motion set to Still — the GIF exporter will automatically apply subtle Shimmer motion. Pick any motion style in the Motion tab to customize.
                </p>
              )}
              <SliderControl
                label="GIF width"
                value={gifWidth}
                min={480}
                max={1600}
                step={80}
                displayValue={`${gifWidth} px`}
                onChange={setGifWidth}
              />
              <SliderControl
                label="Character columns"
                value={gifColumns}
                min={80}
                max={340}
                step={10}
                displayValue={`${gifColumns} cols`}
                onChange={setGifColumns}
              />
              <div className="grid grid-cols-2 gap-4">
                <SliderControl
                  label="Frame rate"
                  value={gifFps}
                  min={6}
                  max={24}
                  displayValue={`${gifFps} fps`}
                  onChange={setGifFps}
                />
                <SliderControl
                  label="Duration"
                  value={gifDuration}
                  min={1.0}
                  max={6.0}
                  step={0.5}
                  displayValue={`${gifDuration.toFixed(1)}s`}
                  onChange={setGifDuration}
                />
              </div>
              <SliderControl
                label="Color palette size"
                value={gifColors}
                min={32}
                max={256}
                step={32}
                displayValue={`${gifColors} colors`}
                onChange={setGifColors}
              />
            </div>
          )}

          {tab === 'video' && (
            <div className="space-y-4">
              {media.kind === 'image' && settings.motionMode === 'still' && (
                <p className="text-xs text-[#E5A93C] leading-relaxed">
                  Your source is a static photo with motion set to Still — the video exporter will apply Macro Zoom motion so you can watch the full portrait resolve out of individual glyphs.
                </p>
              )}
              <SliderControl
                label="Video width"
                value={videoWidth}
                min={720}
                max={1920}
                step={80}
                displayValue={`${videoWidth} px`}
                onChange={setVideoWidth}
              />
              <SliderControl
                label="Character columns"
                value={videoColumns}
                min={100}
                max={380}
                step={10}
                displayValue={`${videoColumns} cols`}
                onChange={setVideoColumns}
              />
              <div className="grid grid-cols-2 gap-4">
                <SliderControl
                  label="Frame rate"
                  value={videoFps}
                  min={12}
                  max={30}
                  displayValue={`${videoFps} fps`}
                  onChange={setVideoFps}
                />
                <SliderControl
                  label="Duration"
                  value={videoDuration}
                  min={1.5}
                  max={10.0}
                  step={0.5}
                  displayValue={`${videoDuration.toFixed(1)}s`}
                  onChange={setVideoDuration}
                />
              </div>
            </div>
          )}

          {tab === 'text' && (
            <div className="space-y-4">
              <SliderControl
                label="Text columns"
                value={textColumns}
                min={60}
                max={400}
                step={10}
                displayValue={`${textColumns} cols`}
                onChange={setTextColumns}
              />
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => exportTextFile(media, settings, textColumns, currentTimeSec)}
                  className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-md bg-[#18181B] hover:bg-[#222226] text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-[#A1A1AA]" />
                  <span>Download .TXT</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportHtmlFile(media, settings, textColumns, currentTimeSec)}
                  className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-md bg-[#18181B] hover:bg-[#222226] text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
                >
                  <Code2 className="w-4 h-4 text-[#A1A1AA]" />
                  <span>Download .HTML</span>
                </button>
              </div>
            </div>
          )}

          {/* Output summary line (clean unboxed metadata) */}
          <div className="pt-3 border-t border-[#222226] flex items-center justify-between text-xs text-[#A1A1AA]">
            <span className="font-mono tabular-nums">
              {tab === 'text'
                ? `${previewDims.cols} × ${previewDims.rows}`
                : `${tab === 'png' ? pngWidth : tab === 'gif' ? gifWidth : videoWidth} × ${previewDims.height} px`}
            </span>
            <span className="font-mono tabular-nums text-[#E4E4E7]">
              {previewDims.total.toLocaleString()} glyphs
            </span>
          </div>

          {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}

          {busy && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#D4D4D8]">{statusLabel}</span>
                <span className="font-mono tabular-nums text-[#E5A93C]">{Math.round(progress * 100)}%</span>
              </div>
              <div className="w-full h-1.5 bg-[#1F1F24] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#E5A93C] transition-[width] duration-150"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-[#222226] bg-[#0D0D0F] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleCancelOrClose}
            className="px-4 py-2 rounded-md text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
          >
            {busy ? 'Cancel Export' : 'Close'}
          </button>
          {tab !== 'text' && (
            <button
              type="button"
              disabled={busy}
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-md text-xs font-semibold bg-[#E5A93C] text-[#09090B] hover:bg-[#F2BA54] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {busy
                  ? 'Exporting...'
                  : tab === 'png'
                  ? 'Export High-Res PNG'
                  : tab === 'gif'
                  ? 'Export Animated GIF'
                  : 'Export Video'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
