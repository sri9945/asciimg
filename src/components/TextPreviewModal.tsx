import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import type { AsciiSettings, LoadedMedia } from '../types/ascii';
import { computeAsciiGrid, gridToPlainText } from '../lib/asciiEngine';
import { getSourceDrawable } from '../lib/mediaLoader';
import { exportTextFile } from '../lib/exporters';

interface TextPreviewModalProps {
  open: boolean;
  onClose: () => void;
  media: LoadedMedia | null;
  settings: AsciiSettings;
  currentTimeSec: number;
}

export const TextPreviewModal: React.FC<TextPreviewModalProps> = ({
  open,
  onClose,
  media,
  settings,
  currentTimeSec,
}) => {
  const [copied, setCopied] = useState(false);
  const [columns, setColumns] = useState(140);

  const asciiText = useMemo(() => {
    if (!open || !media) return '';
    const src = getSourceDrawable(media, currentTimeSec);
    if (!src) return '';
    const grid = computeAsciiGrid(src, media.width, media.height, settings, {
      overrideColumns: columns,
    });
    return grid ? gridToPlainText(grid) : '';
  }, [open, media, settings, currentTimeSec, columns]);

  if (!open || !media) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(asciiText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-[82vh] bg-[#101012] border border-[#27272A] rounded-xl flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#222226]">
          <div className="flex items-center gap-4 min-w-0">
            <h2 className="text-sm font-semibold text-[#F4F4F5] whitespace-nowrap">Raw ASCII Text</h2>
            <div className="flex items-center gap-1 bg-[#18181B] p-0.5 rounded">
              {[80, 120, 140, 200].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColumns(c)}
                  className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded cursor-pointer transition-colors ${
                    columns === c ? 'bg-[#27272A] text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#D4D4D8]'
                  }`}
                >
                  {c}c
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#18181B] hover:bg-[#27272A] text-[#F4F4F5] transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              onClick={() => exportTextFile(media, settings, columns, currentTimeSec)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#E5A93C] text-[#09090B] hover:bg-[#F2BA54] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.TXT</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E22] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          className="flex-1 overflow-auto studio-scroll p-5 flex items-start justify-center"
          style={{ backgroundColor: settings.background }}
        >
          <pre
            className="font-mono leading-none select-all"
            style={{
              color: settings.colorMode === 'color' ? '#E4E4E7' : settings.foreground,
              fontSize: columns >= 180 ? '5px' : columns >= 130 ? '6.5px' : '9px',
              fontWeight: settings.fontWeight,
            }}
          >
            {asciiText}
          </pre>
        </div>
      </div>
    </div>
  );
};
