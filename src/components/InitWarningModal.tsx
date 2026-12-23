import React, { useState } from 'react';
import { AlertTriangle, ShieldCheck } from 'lucide-react';

interface InitWarningModalProps {
  open: boolean;
  onAccept: () => void;
  onNavigate: (route: 'privacy' | 'terms') => void;
}

export const InitWarningModal: React.FC<InitWarningModalProps> = ({
  open,
  onAccept,
  onNavigate,
}) => {
  const [checked, setChecked] = useState(false);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="init-warning-title"
    >
      <div className="w-full max-w-[520px] bg-[#111114] border border-[#27272A] rounded-xl shadow-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-[#222226] flex items-start gap-3.5">
          <div className="mt-0.5 text-[#E5A93C] shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h2 id="init-warning-title" className="text-base font-semibold text-[#F4F4F5]">
              Before you begin
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-1 leading-relaxed">
              GlyphPress runs entirely inside your browser with no account, server upload, or backend tracking. Please review these quick notices.
            </p>
          </div>
        </div>

        <div className="px-6 py-5 space-y-3.5 text-xs leading-relaxed text-[#D4D4D8]">
          <div className="flex gap-3">
            <ShieldCheck className="w-4 h-4 text-[#E5A93C] shrink-0 mt-0.5" />
            <p>
              <span className="font-semibold text-[#F4F4F5]">100% local processing.</span> Images, GIFs, and videos stay strictly on your device and are never transmitted or stored remotely.
            </p>
          </div>
          <div className="flex gap-3">
            <AlertTriangle className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
            <p>
              <span className="font-semibold text-[#F4F4F5]">High memory &amp; CPU usage.</span> Ultra-dense renders (8K PNG, long animated GIFs, or 1080p video exports) can temporarily slow or pause your browser tab. Save other work before running large exports.
            </p>
          </div>
          <div className="flex gap-3">
            <AlertTriangle className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
            <p>
              <span className="font-semibold text-[#F4F4F5]">Flashing visuals warning.</span> Optional motion styles such as Slice, Scanline, and Shimmer can create rapid flickering effects. Avoid them if you are sensitive to flashing light.
            </p>
          </div>
          <div className="flex gap-3">
            <AlertTriangle className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
            <p>
              <span className="font-semibold text-[#F4F4F5]">Content responsibility.</span> Only upload and convert photographs, GIFs, or videos you own or have permission to transform.
            </p>
          </div>

          <div className="pt-2 border-t border-[#222226]">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
                className="accent-[#E5A93C] w-4 h-4 mt-0.5 rounded cursor-pointer shrink-0"
              />
              <span className="text-xs text-[#A1A1AA] leading-snug">
                I understand these notices and accept the{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('terms')}
                  className="text-[#E5A93C] hover:underline cursor-pointer"
                >
                  Terms &amp; Conditions
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('privacy')}
                  className="text-[#E5A93C] hover:underline cursor-pointer"
                >
                  Privacy Policy
                </button>
                .
              </span>
            </label>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#222226] bg-[#0D0D0F] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-[11px] text-[#71717A]">
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="hover:text-[#D4D4D8] transition-colors cursor-pointer"
            >
              Privacy
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('terms')}
              className="hover:text-[#D4D4D8] transition-colors cursor-pointer"
            >
              Terms
            </button>
          </div>

          <button
            type="button"
            disabled={!checked}
            onClick={onAccept}
            className="px-5 py-2 rounded-md text-xs font-semibold bg-[#E5A93C] text-[#09090B] hover:bg-[#F2BA54] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
          >
            Continue to Studio
          </button>
        </div>
      </div>
    </div>
  );
};
