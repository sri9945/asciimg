import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface LegalSubpageProps {
  page: 'privacy' | 'terms';
  onNavigate: (route: 'studio' | 'privacy' | 'terms') => void;
  onShowWarnings: () => void;
}

export const LegalSubpage: React.FC<LegalSubpageProps> = ({
  page,
  onNavigate,
  onShowWarnings,
}) => {
  const isPrivacy = page === 'privacy';
  const lastUpdated = 'December 2026';

  return (
    <div className="h-full w-full flex flex-col bg-[#09090B] text-[#F4F4F5] overflow-hidden">
      {/* Shared 3-zone header aligned with root page */}
      <header className="h-14 shrink-0 px-5 lg:px-6 border-b border-[#222226] bg-[#0C0C0E] flex items-center justify-between gap-8">
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('studio');
          }}
          className="text-base font-bold tracking-tight text-[#F4F4F5] whitespace-nowrap shrink-0"
        >
          GlyphPress
        </a>

        <nav className="flex items-center gap-6 text-sm font-medium text-[#A1A1AA]">
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Studio
          </button>
          <button
            type="button"
            onClick={() => onNavigate('privacy')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isPrivacy ? 'text-[#E5A93C]' : 'hover:text-[#F4F4F5]'
            }`}
          >
            Privacy
          </button>
          <button
            type="button"
            onClick={() => onNavigate('terms')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !isPrivacy ? 'text-[#E5A93C]' : 'hover:text-[#F4F4F5]'
            }`}
          >
            Terms
          </button>
        </nav>

        <button
          type="button"
          onClick={() => onNavigate('studio')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-[#E5A93C] text-[#09090B] hover:bg-[#F2BA54] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Studio</span>
        </button>
      </header>

      {/* Scrollable Editorial Policy Body */}
      <main className="flex-1 overflow-y-auto studio-scroll">
        <div className="max-w-3xl mx-auto px-6 py-12 space-y-10">
          <div className="space-y-3 border-b border-[#222226] pb-8">
            <p className="text-xs text-[#71717A] font-mono">
              GlyphPress · Last updated {lastUpdated}
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-[#F4F4F5]">
              {isPrivacy ? 'Privacy Policy' : 'Terms & Conditions'}
            </h1>
            <p className="text-sm text-[#A1A1AA] leading-relaxed max-w-2xl">
              {isPrivacy
                ? 'GlyphPress is built as a local-first static web application. Your files and exports remain completely inside your browser.'
                : 'These terms govern your use of GlyphPress, a client-side photo, GIF, and video to ASCII art generator hosted statically without user accounts.'}
            </p>
          </div>

          {isPrivacy ? (
            <div className="space-y-8 text-sm leading-relaxed text-[#D4D4D8]">
              <section className="space-y-2.5">
                <h2 className="text-base font-semibold text-[#F4F4F5]">1. Zero Server Uploads</h2>
                <p className="text-[#A1A1AA]">
                  All image analysis, GIF decoding, ASCII glyph generation, PNG rendering, and video encoding execute entirely on your device using browser APIs (HTML5 Canvas and MediaRecorder). No media files, pixel buffers, or exported artwork are uploaded to any server.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="text-base font-semibold text-[#F4F4F5]">2. Local Storage Preferences</h2>
                <p className="text-[#A1A1AA]">
                  GlyphPress stores only two small items inside your browser&apos;s <span className="font-mono text-xs text-[#E4E4E7]">localStorage</span>: your visual adjustment settings (such as columns, contrast, palette, and custom character sets) and whether you have acknowledged the startup warning notice. You can clear these anytime through your browser settings.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="text-base font-semibold text-[#F4F4F5]">3. No Accounts, Cookies, or Tracking</h2>
                <p className="text-[#A1A1AA]">
                  This application requires no sign-in or authorization. It sets no advertising or analytics cookies and performs no behavioral tracking or third-party telemetry.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="text-base font-semibold text-[#F4F4F5]">4. External Static Assets &amp; Security</h2>
                <p className="text-[#A1A1AA]">
                  Typography files (<span className="text-[#E4E4E7]">Plus Jakarta Sans</span> and <span className="text-[#E4E4E7]">JetBrains Mono</span>) are loaded from Google Fonts with a restrictive Content Security Policy (CSP) meta header and <span className="font-mono text-xs text-[#E4E4E7]">no-referrer</span> policy so outbound requests do not share page URLs or local data. Hosting providers such as GitHub Pages may record standard HTTP access logs according to their own privacy policies.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="text-base font-semibold text-[#F4F4F5]">5. Changes to This Policy</h2>
                <p className="text-[#A1A1AA]">
                  Any updates to this Privacy Policy will be reflected on this page alongside the updated revision date above. Continued use of the studio after changes indicates acceptance of the revised policy.
                </p>
              </section>
            </div>
          ) : (
            <div className="space-y-8 text-sm leading-relaxed text-[#D4D4D8]">
              <section className="space-y-2.5">
                <h2 className="text-base font-semibold text-[#F4F4F5]">1. Acceptance of Terms</h2>
                <p className="text-[#A1A1AA]">
                  By accessing or using GlyphPress, you agree to these Terms &amp; Conditions. If you do not agree, please close the application without using the studio.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="text-base font-semibold text-[#F4F4F5]">2. User Media &amp; Copyright</h2>
                <p className="text-[#A1A1AA]">
                  You retain full ownership of any photographs, GIFs, or videos you load into GlyphPress and any ASCII outputs you generate from them. You represent that you own or hold the necessary rights and permissions to process the media you select.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="text-base font-semibold text-[#F4F4F5]">3. Client-Side Limits &amp; Performance</h2>
                <p className="text-[#A1A1AA]">
                  Because all processing runs locally inside your browser, upload guards limit images to 40 MB, GIFs to 30 MB, and videos to 150 MB to help reduce accidental tab crashes. High-resolution exports (such as 8K PNGs or high-FPS GIFs) remain hardware-dependent and may temporarily slow or freeze low-memory devices.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="text-base font-semibold text-[#F4F4F5]">4. Photosensitive Motion Notice</h2>
                <p className="text-[#A1A1AA]">
                  Certain optional animation modes (including Slice, Scanline, Shimmer, and Rain) can generate rapid visual contrast shifts. Users sensitive to flashing visuals should keep motion set to <span className="text-[#E4E4E7]">Still</span>.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="text-base font-semibold text-[#F4F4F5]">5. Provided As-Is &amp; Limitation of Liability</h2>
                <p className="text-[#A1A1AA]">
                  GlyphPress is provided &ldquo;as is&rdquo; without warranties of any kind, express or implied, including merchantability, fitness for a particular purpose, or uninterrupted browser compatibility. To the maximum extent permitted by law, the maintainers are not liable for any data loss, browser instability, or damages arising from use of the tool or exported files.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="text-base font-semibold text-[#F4F4F5]">6. Intellectual Property</h2>
                <p className="text-[#A1A1AA]">
                  The GlyphPress interface design, layout, and bundled studio sample images are provided for demonstration and personal creative experimentation inside the app. Do not redistribute the application under misleading branding or bypass frontend safety protections.
                </p>
              </section>
            </div>
          )}

          <footer className="pt-8 border-t border-[#222226] flex flex-wrap items-center justify-between gap-4 text-xs text-[#71717A]">
            <span>GlyphPress · 100% client-side studio</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={onShowWarnings}
                className="hover:text-[#D4D4D8] transition-colors cursor-pointer"
              >
                Startup Notice
              </button>
              <button
                type="button"
                onClick={() => onNavigate('privacy')}
                className="hover:text-[#D4D4D8] transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => onNavigate('terms')}
                className="hover:text-[#D4D4D8] transition-colors cursor-pointer"
              >
                Terms &amp; Conditions
              </button>
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
};
