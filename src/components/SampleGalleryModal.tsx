import React from 'react';
import { Upload, X } from 'lucide-react';
import { SAMPLE_ASSETS, type SampleAsset } from '../types/ascii';

interface SampleGalleryModalProps {
  open: boolean;
  onClose: () => void;
  activeUrl?: string;
  onSelect: (sample: SampleAsset) => void;
  onTriggerUpload: () => void;
}

export const SampleGalleryModal: React.FC<SampleGalleryModalProps> = ({
  open,
  onClose,
  activeUrl,
  onSelect,
  onTriggerUpload,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-[#111114] border border-[#27272A] rounded-xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#222226]">
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F5]">Studio Samples</h2>
            <p className="text-xs text-[#71717A] mt-0.5">
              High-contrast photography tuned for dense ASCII conversion, or upload your own file.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E22] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {SAMPLE_ASSETS.map((sample) => {
            const active = activeUrl === sample.url;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => {
                  onSelect(sample);
                  onClose();
                }}
                className={`group text-left rounded-lg overflow-hidden bg-[#18181B] transition-all cursor-pointer ${
                  active ? 'ring-2 ring-[#E5A93C]' : 'ring-1 ring-[#27272A] hover:ring-[#52525B]'
                }`}
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#09090B]">
                  <img
                    src={sample.url}
                    alt={sample.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="px-3.5 py-2.5 flex items-baseline justify-between gap-2">
                  <span className="text-sm font-medium text-[#F4F4F5]">{sample.title}</span>
                  <span className="text-xs text-[#71717A] whitespace-nowrap">
                    {sample.subtitle} · {sample.aspect}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="px-6 py-3.5 border-t border-[#222226] bg-[#0D0D0F] flex items-center justify-between">
          <span className="text-xs text-[#71717A]">Supports PNG, JPG, WebP, Animated GIF, MP4, WebM</span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onTriggerUpload();
            }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-md text-xs font-medium bg-[#18181B] hover:bg-[#27272A] text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload file</span>
          </button>
        </div>
      </div>
    </div>
  );
};
