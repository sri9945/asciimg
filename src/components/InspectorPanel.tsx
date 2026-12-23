import React, { useState } from 'react';
import { ArrowDownWideNarrow, RotateCcw, SlidersHorizontal, Type, Palette, PlaySquare } from 'lucide-react';
import {
  CHARSET_PRESETS,
  DEFAULT_SETTINGS,
  MOTION_OPTIONS,
  PALETTE_PRESETS,
  type AsciiSettings,
  type ColorMode,
  type DitherMode,
  type LoadedMedia,
} from '../types/ascii';
import { sortCharsetByDensity } from '../lib/asciiEngine';
import { SliderControl } from './SliderControl';

type InspectorTab = 'adjust' | 'glyphs' | 'palette' | 'motion';

interface InspectorPanelProps {
  settings: AsciiSettings;
  onChange: (patch: Partial<AsciiSettings>) => void;
  onReset: () => void;
  media: LoadedMedia | null;
  gridStats: { cols: number; rows: number; totalChars: number };
  onSortCharset?: () => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  settings,
  onChange,
  onReset,
  media,
  gridStats,
}) => {
  const [tab, setTab] = useState<InspectorTab>('adjust');

  const tabs: { id: InspectorTab; label: string; icon: React.ReactNode }[] = [
    { id: 'adjust', label: 'Adjust', icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
    { id: 'glyphs', label: 'Glyphs', icon: <Type className="w-3.5 h-3.5" /> },
    { id: 'palette', label: 'Palette', icon: <Palette className="w-3.5 h-3.5" /> },
    { id: 'motion', label: 'Motion', icon: <PlaySquare className="w-3.5 h-3.5" /> },
  ];

  const handleSelectCharsetPreset = (id: string) => {
    const preset = CHARSET_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    if (id === 'custom') {
      onChange({ charsetPresetId: 'custom' });
    } else {
      onChange({ charsetPresetId: id, customCharset: preset.chars });
    }
  };

  const handleAutoSort = () => {
    const sorted = sortCharsetByDensity(settings.customCharset, settings.fontWeight);
    onChange({ customCharset: sorted, charsetPresetId: 'custom' });
  };

  return (
    <aside className="w-full lg:w-[320px] shrink-0 bg-[#101012] border-t lg:border-t-0 lg:border-l border-[#222226] flex flex-col h-full min-h-0">
      {/* Inspector Tab Bar */}
      <div className="flex items-center border-b border-[#222226] px-2 pt-2 gap-1 shrink-0">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-[#E5A93C] text-[#F4F4F5]'
                  : 'border-transparent text-[#71717A] hover:text-[#D4D4D8]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto studio-scroll px-5 py-5 space-y-6">
        {tab === 'adjust' && (
          <>
            <section className="space-y-4">
              <div className="flex items-baseline justify-between">
                <h3 className="text-xs font-semibold text-[#F4F4F5]">Fidelity Profile</h3>
              </div>
              <div className="grid grid-cols-3 gap-1 bg-[#18181B] p-1 rounded-md">
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      charsetPresetId: 'ultra',
                      customCharset: CHARSET_PRESETS[0].chars,
                      matchMode: 'shape',
                      shapeStrength: 65,
                      tonalShading: 70,
                      edgeEmphasis: 0,
                      blackPoint: 0,
                      columns: Math.max(settings.columns, 320),
                    })
                  }
                  className={`py-1.5 px-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    settings.matchMode === 'shape' && settings.charsetPresetId === 'ultra' && settings.tonalShading > 20
                      ? 'bg-[#27272A] text-[#F4F4F5]'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  Photo
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      charsetPresetId: 'precision-ramp',
                      customCharset: CHARSET_PRESETS[1].chars,
                      matchMode: 'shape',
                      shapeStrength: 50,
                      tonalShading: 0,
                      edgeEmphasis: 0,
                      bgTintStrength: 0,
                    })
                  }
                  className={`py-1.5 px-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    settings.tonalShading === 0 && settings.charsetPresetId === 'precision-ramp'
                      ? 'bg-[#27272A] text-[#F4F4F5]'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  Pure Ink
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      charsetPresetId: 'geometry',
                      customCharset: CHARSET_PRESETS[2].chars,
                      matchMode: 'shape',
                      shapeStrength: 80,
                      tonalShading: 75,
                      edgeEmphasis: 0,
                      blackPoint: 0,
                    })
                  }
                  className={`py-1.5 px-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    settings.charsetPresetId === 'geometry'
                      ? 'bg-[#27272A] text-[#F4F4F5]'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  Blocks
                </button>
              </div>

              <div className="h-px bg-[#222226]" />

              <div className="flex items-baseline justify-between">
                <h3 className="text-xs font-semibold text-[#F4F4F5]">Resolution & Density</h3>
                <span className="font-mono text-[11px] tabular-nums text-[#71717A]">
                  {gridStats.cols} × {gridStats.rows}
                </span>
              </div>

              <SliderControl
                label="Character columns"
                value={settings.columns}
                min={80}
                max={600}
                step={8}
                defaultValue={DEFAULT_SETTINGS.columns}
                displayValue={`${settings.columns} cols`}
                onChange={(columns) => onChange({ columns })}
                hint={`${gridStats.totalChars.toLocaleString()} live glyphs on canvas`}
              />

              <SliderControl
                label="Tonal shading"
                value={settings.tonalShading}
                min={0}
                max={100}
                defaultValue={DEFAULT_SETTINGS.tonalShading}
                displayValue={`${settings.tonalShading}%`}
                onChange={(tonalShading) => onChange({ tonalShading })}
                hint="Shades each glyph smoothly toward exact photo brightness. Set 0% for pure 1-tone ink."
              />

              <SliderControl
                label="Cell clarity"
                value={settings.fontSize}
                min={5}
                max={16}
                step={1}
                defaultValue={DEFAULT_SETTINGS.fontSize}
                displayValue={`${settings.fontSize}px`}
                onChange={(fontSize) => onChange({ fontSize })}
              />
            </section>

            <div className="h-px bg-[#222226]" />

            <section className="space-y-4">
              <h3 className="text-xs font-semibold text-[#F4F4F5]">Tonal Response</h3>

              <SliderControl
                label="Contrast"
                value={settings.contrast}
                min={-60}
                max={85}
                defaultValue={DEFAULT_SETTINGS.contrast}
                displayValue={`${settings.contrast > 0 ? '+' : ''}${settings.contrast}`}
                onChange={(contrast) => onChange({ contrast })}
              />

              <SliderControl
                label="Brightness"
                value={settings.brightness}
                min={-60}
                max={60}
                defaultValue={DEFAULT_SETTINGS.brightness}
                displayValue={`${settings.brightness > 0 ? '+' : ''}${settings.brightness}`}
                onChange={(brightness) => onChange({ brightness })}
              />

              <SliderControl
                label="Gamma"
                value={settings.gamma}
                min={0.4}
                max={2.4}
                step={0.05}
                defaultValue={DEFAULT_SETTINGS.gamma}
                displayValue={settings.gamma.toFixed(2)}
                onChange={(gamma) => onChange({ gamma })}
              />

              <SliderControl
                label="Black clip"
                value={settings.blackPoint}
                min={0}
                max={45}
                defaultValue={DEFAULT_SETTINGS.blackPoint}
                displayValue={`${settings.blackPoint}%`}
                onChange={(blackPoint) => onChange({ blackPoint })}
              />

              <SliderControl
                label="Sharpness"
                value={settings.sharpness}
                min={0}
                max={100}
                defaultValue={DEFAULT_SETTINGS.sharpness}
                displayValue={`${settings.sharpness}%`}
                onChange={(sharpness) => onChange({ sharpness })}
              />

              {settings.colorMode === 'color' && (
                <SliderControl
                  label="Saturation"
                  value={settings.saturation}
                  min={0}
                  max={200}
                  defaultValue={DEFAULT_SETTINGS.saturation}
                  displayValue={`${settings.saturation}%`}
                  onChange={(saturation) => onChange({ saturation })}
                />
              )}
            </section>

            <div className="h-px bg-[#222226]" />

            <section className="space-y-3">
              <h3 className="text-xs font-semibold text-[#F4F4F5]">Tone Dithering</h3>
              <div className="grid grid-cols-3 gap-1 bg-[#18181B] p-1 rounded-md">
                {([
                  { id: 'none', label: 'Off' },
                  { id: 'bayer', label: 'Bayer' },
                  { id: 'floyd', label: 'Diffusion' },
                ] as { id: DitherMode; label: string }[]).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ dither: opt.id })}
                    className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      settings.dither === opt.id
                        ? 'bg-[#27272A] text-[#F4F4F5]'
                        : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between py-1 cursor-pointer select-none">
                <span className="text-xs text-[#D4D4D8]">Auto-levels range</span>
                <input
                  type="checkbox"
                  checked={settings.autoLevels}
                  onChange={(e) => onChange({ autoLevels: e.target.checked })}
                  className="accent-[#E5A93C] w-4 h-4 rounded cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between py-1 cursor-pointer select-none">
                <span className="text-xs text-[#D4D4D8]">Invert luminance</span>
                <input
                  type="checkbox"
                  checked={settings.invert}
                  onChange={(e) => onChange({ invert: e.target.checked })}
                  className="accent-[#E5A93C] w-4 h-4 rounded cursor-pointer"
                />
              </label>
            </section>
          </>
        )}

        {tab === 'glyphs' && (
          <>
            <section className="space-y-3">
              <h3 className="text-xs font-semibold text-[#F4F4F5]">Matching Engine</h3>
              <div className="grid grid-cols-2 gap-1 bg-[#18181B] p-1 rounded-md">
                <button
                  type="button"
                  onClick={() => onChange({ matchMode: 'shape' })}
                  className={`py-1.5 px-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    settings.matchMode === 'shape'
                      ? 'bg-[#27272A] text-[#F4F4F5]'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  Shape 3×4
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ matchMode: 'luminance' })}
                  className={`py-1.5 px-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    settings.matchMode === 'luminance'
                      ? 'bg-[#27272A] text-[#F4F4F5]'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                >
                  Density Ramp
                </button>
              </div>
              <p className="text-[11px] text-[#71717A] leading-relaxed">
                3×4 vector shape matching evaluates 12 sub-pixels per glyph cell against every character&apos;s real rendered bitmap for accurate curves, eyes, and textures.
              </p>

              {settings.matchMode === 'shape' && (
                <SliderControl
                  label="Contour sharpness"
                  value={settings.shapeStrength}
                  min={0}
                  max={100}
                  defaultValue={DEFAULT_SETTINGS.shapeStrength}
                  displayValue={`${settings.shapeStrength}%`}
                  onChange={(shapeStrength) => onChange({ shapeStrength })}
                  hint="Boosts directional matching on internal edges inside each character cell."
                />
              )}

              <SliderControl
                label="Edge line override"
                value={settings.edgeEmphasis}
                min={0}
                max={100}
                defaultValue={DEFAULT_SETTINGS.edgeEmphasis}
                displayValue={`${settings.edgeEmphasis}%`}
                onChange={(edgeEmphasis) => onChange({ edgeEmphasis })}
                hint="Optional: replaces strong outlines with | - / \ glyphs."
              />
            </section>

            <div className="h-px bg-[#222226]" />

            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold text-[#F4F4F5]">Character Set</h3>
              <div className="space-y-1">
                {CHARSET_PRESETS.filter((p) => p.id !== 'custom').map((preset) => {
                  const active = settings.charsetPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectCharsetPreset(preset.id)}
                      className={`w-full text-left px-3 py-2 rounded-md transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1D1D21] text-[#F4F4F5] ring-1 ring-[#E5A93C]/60'
                          : 'hover:bg-[#18181B] text-[#D4D4D8]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium">{preset.label}</span>
                        <span className="text-[10px] font-mono tabular-nums text-[#71717A]">
                          {Array.from(preset.chars).length}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-[#71717A] truncate mt-0.5">
                        {preset.chars.trim() || ' '}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="h-px bg-[#222226]" />

            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#F4F4F5]">Custom Ramp</h3>
                <button
                  type="button"
                  onClick={handleAutoSort}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#E5A93C] hover:text-[#F2C15F] cursor-pointer"
                >
                  <ArrowDownWideNarrow className="w-3 h-3" />
                  <span>Sort by density</span>
                </button>
              </div>
              <textarea
                value={settings.customCharset}
                onChange={(e) =>
                  onChange({
                    customCharset: e.target.value,
                    charsetPresetId: 'custom',
                  })
                }
                rows={3}
                spellCheck={false}
                placeholder="Type any symbols, letters, or words..."
                className="w-full rounded-md bg-[#161619] border border-[#27272A] px-3 py-2 font-mono text-xs text-[#F4F4F5] focus:outline-none focus:border-[#E5A93C] resize-none"
              />
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#A1A1AA]">Glyph weight</span>
                  <div className="flex gap-1 bg-[#18181B] p-0.5 rounded">
                    {([400, 500, 600, 700] as const).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => onChange({ fontWeight: w })}
                        className={`px-2 py-1 text-[11px] font-mono rounded cursor-pointer transition-colors ${
                          settings.fontWeight === w
                            ? 'bg-[#27272A] text-[#F4F4F5]'
                            : 'text-[#71717A] hover:text-[#D4D4D8]'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
                <SliderControl
                  label="Line spacing"
                  value={settings.lineHeight}
                  min={0.82}
                  max={1.25}
                  step={0.02}
                  defaultValue={DEFAULT_SETTINGS.lineHeight}
                  displayValue={`${settings.lineHeight.toFixed(2)}×`}
                  onChange={(lineHeight) => onChange({ lineHeight })}
                />
                <SliderControl
                  label="Character tracking"
                  value={settings.letterSpacing}
                  min={0.82}
                  max={1.3}
                  step={0.02}
                  defaultValue={DEFAULT_SETTINGS.letterSpacing}
                  displayValue={`${settings.letterSpacing.toFixed(2)}×`}
                  onChange={(letterSpacing) => onChange({ letterSpacing })}
                />
              </div>
            </section>
          </>
        )}

        {tab === 'palette' && (
          <>
            <section className="space-y-3">
              <h3 className="text-xs font-semibold text-[#F4F4F5]">Color Mode</h3>
              <div className="grid grid-cols-2 gap-1 bg-[#18181B] p-1 rounded-md">
                {([
                  { id: 'mono', label: 'Monochrome' },
                  { id: 'color', label: 'True Color' },
                  { id: 'duotone', label: 'Duotone' },
                  { id: 'tinted', label: 'Soft Fade' },
                ] as { id: ColorMode; label: string }[]).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChange({ colorMode: m.id })}
                    className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      settings.colorMode === m.id
                        ? 'bg-[#27272A] text-[#F4F4F5]'
                        : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </section>

            <div className="h-px bg-[#222226]" />

            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold text-[#F4F4F5]">Darkroom Palettes</h3>
              <div className="space-y-1">
                {PALETTE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      onChange({
                        colorMode: p.colorMode,
                        foreground: p.foreground,
                        background: p.background,
                        duotoneShadow: p.duotoneShadow,
                        duotoneHighlight: p.duotoneHighlight,
                      })
                    }
                    className="w-full flex items-center justify-between px-3 py-2 rounded-md hover:bg-[#18181B] transition-colors cursor-pointer text-left"
                  >
                    <span className="text-xs text-[#E4E4E7] font-medium">{p.label}</span>
                    <div className="flex items-center gap-1">
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-white/15"
                        style={{ backgroundColor: p.background }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-white/15"
                        style={{
                          background:
                            p.colorMode === 'color'
                              ? 'linear-gradient(135deg, #f97316, #38bdf8, #a3e635)'
                              : p.colorMode === 'duotone'
                              ? `linear-gradient(135deg, ${p.duotoneShadow}, ${p.duotoneHighlight})`
                              : p.foreground,
                        }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <div className="h-px bg-[#222226]" />

            <section className="space-y-3">
              <h3 className="text-xs font-semibold text-[#F4F4F5]">Custom Swatches</h3>
              <div className="space-y-2.5">
                <label className="flex items-center justify-between text-xs text-[#D4D4D8]">
                  <span>Background</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-[#71717A] uppercase">{settings.background}</span>
                    <input
                      type="color"
                      value={settings.background}
                      onChange={(e) => onChange({ background: e.target.value })}
                      className="w-7 h-6 rounded border border-[#27272A] bg-transparent cursor-pointer"
                    />
                  </div>
                </label>

                {(settings.colorMode === 'mono' || settings.colorMode === 'tinted') && (
                  <label className="flex items-center justify-between text-xs text-[#D4D4D8]">
                    <span>Glyph ink</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[#71717A] uppercase">{settings.foreground}</span>
                      <input
                        type="color"
                        value={settings.foreground}
                        onChange={(e) => onChange({ foreground: e.target.value })}
                        className="w-7 h-6 rounded border border-[#27272A] bg-transparent cursor-pointer"
                      />
                    </div>
                  </label>
                )}

                {settings.colorMode === 'duotone' && (
                  <>
                    <label className="flex items-center justify-between text-xs text-[#D4D4D8]">
                      <span>Shadow tone</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-[#71717A] uppercase">{settings.duotoneShadow}</span>
                        <input
                          type="color"
                          value={settings.duotoneShadow}
                          onChange={(e) => onChange({ duotoneShadow: e.target.value })}
                          className="w-7 h-6 rounded border border-[#27272A] bg-transparent cursor-pointer"
                        />
                      </div>
                    </label>
                    <label className="flex items-center justify-between text-xs text-[#D4D4D8]">
                      <span>Highlight tone</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-[#71717A] uppercase">{settings.duotoneHighlight}</span>
                        <input
                          type="color"
                          value={settings.duotoneHighlight}
                          onChange={(e) => onChange({ duotoneHighlight: e.target.value })}
                          className="w-7 h-6 rounded border border-[#27272A] bg-transparent cursor-pointer"
                        />
                      </div>
                    </label>
                  </>
                )}

                <div className="pt-2">
                  <SliderControl
                    label="Cell color underlay"
                    value={settings.bgTintStrength}
                    min={0}
                    max={80}
                    defaultValue={0}
                    displayValue={`${settings.bgTintStrength}%`}
                    onChange={(bgTintStrength) => onChange({ bgTintStrength })}
                    hint="Adds subtle photographic color behind each character for richer midtones."
                  />
                </div>
              </div>
            </section>
          </>
        )}

        {tab === 'motion' && (
          <>
            <section className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h3 className="text-xs font-semibold text-[#F4F4F5]">Animation Style</h3>
                {media && media.kind !== 'image' && (
                  <span className="text-[11px] text-[#E5A93C] capitalize">{media.kind} source</span>
                )}
              </div>
              <div className="space-y-1">
                {MOTION_OPTIONS.map((opt) => {
                  const active = settings.motionMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ motionMode: opt.id })}
                      className={`w-full text-left px-3 py-2 rounded-md transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1D1D21] text-[#F4F4F5] ring-1 ring-[#E5A93C]/60'
                          : 'hover:bg-[#18181B] text-[#D4D4D8]'
                      }`}
                    >
                      <div className="text-xs font-medium">{opt.label}</div>
                      <div className="text-[11px] text-[#71717A]">{opt.description}</div>
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="h-px bg-[#222226]" />

            <section className="space-y-4">
              <h3 className="text-xs font-semibold text-[#F4F4F5]">Timing</h3>
              <SliderControl
                label="Intensity"
                value={settings.motionIntensity}
                min={5}
                max={100}
                defaultValue={DEFAULT_SETTINGS.motionIntensity}
                displayValue={`${settings.motionIntensity}%`}
                onChange={(motionIntensity) => onChange({ motionIntensity })}
              />
              <SliderControl
                label="Frame rate"
                value={settings.fps}
                min={6}
                max={30}
                defaultValue={DEFAULT_SETTINGS.fps}
                displayValue={`${settings.fps} fps`}
                onChange={(fps) => onChange({ fps })}
              />
              <SliderControl
                label="Loop length"
                value={settings.loopDuration}
                min={1.5}
                max={8}
                step={0.5}
                defaultValue={DEFAULT_SETTINGS.loopDuration}
                displayValue={`${settings.loopDuration.toFixed(1)}s`}
                onChange={(loopDuration) => onChange({ loopDuration })}
              />
            </section>
          </>
        )}
      </div>

      {/* Footer Reset */}
      <div className="px-5 py-3 border-t border-[#222226] flex items-center justify-between shrink-0 bg-[#0D0D0F]">
        <div className="text-[11px] font-mono tabular-nums text-[#71717A] truncate">
          {gridStats.totalChars.toLocaleString()} chars
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </div>
    </aside>
  );
};
