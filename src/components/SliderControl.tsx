import React from 'react';

interface SliderControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  displayValue?: string;
  onChange: (value: number) => void;
  defaultValue?: number;
  hint?: string;
}

export const SliderControl: React.FC<SliderControlProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  displayValue,
  onChange,
  defaultValue,
  hint,
}) => {
  const canReset = defaultValue !== undefined && Math.abs(value - defaultValue) > 0.001;

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <button
          type="button"
          onClick={() => canReset && onChange(defaultValue!)}
          title={canReset ? `Click to reset to ${defaultValue}` : undefined}
          className={`text-xs font-medium transition-colors text-left ${
            canReset ? 'text-[#E4E4E7] hover:text-[#E5A93C] cursor-pointer' : 'text-[#A1A1AA] cursor-default'
          }`}
        >
          {label}
        </button>
        <span className="font-mono text-[11px] tabular-nums text-[#D4D4D8] shrink-0">
          {displayValue ?? value}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="studio-slider"
      />
      {hint && <p className="text-[11px] text-[#71717A] leading-snug">{hint}</p>}
    </div>
  );
};
