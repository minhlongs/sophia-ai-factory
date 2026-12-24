/**
 * White-Label Manager Color Picker Input Field.
 *
 * Layer: forest (UI component composition)
 *
 * @module forest/admin/white-label/branding-color-picker
 */

import React from 'react';
import * as nextIntl from 'next-intl';
import { PRESET_SWATCHES } from './types';

const useSafeLocale: () => string = (() => {
  try {
    return typeof nextIntl.useLocale === 'function' ? nextIntl.useLocale : () => 'en';
  } catch {
    return () => 'en';
  }
})();

interface BrandingColorPickerProps {
  label: string;
  helpText: string;
  color: string;
  onChange: (hex: string) => void;
}

export function BrandingColorPicker({
  label,
  helpText,
  color,
  onChange,
}: BrandingColorPickerProps) {
  const locale = useSafeLocale();
  const isVi = locale.startsWith('vi');

  return (
    <div className="space-y-2 p-3.5 rounded-xl border border-outline-variant/25 bg-surface-container-low">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-on-surface">{label}</label>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-on-surface-variant">{color}</span>
          <span className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl hover:bg-surface-container-high transition-colors">
            <input
              type="color"
              value={color}
              onChange={(e) => onChange(e.target.value)}
              aria-label={label}
              className="min-h-[44px] min-w-[44px] p-2 rounded-xl cursor-pointer border-0 bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </span>
        </div>
      </div>
      <p className="text-[11px] text-on-surface-variant">{helpText}</p>
      <div className="flex flex-wrap items-center gap-1 pt-1">
        {PRESET_SWATCHES.map((swatch) => {
          const swatchLabel = isVi && swatch.nameVi ? swatch.nameVi : swatch.name;
          return (
            <button
              key={swatch.hex}
              type="button"
              onClick={() => onChange(swatch.hex)}
              className="group inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors"
              title={swatchLabel}
              aria-label={swatchLabel}
            >
              <span
                className="w-6 h-6 rounded-full border border-outline-variant/40 transition-transform group-hover:scale-110"
                style={{ backgroundColor: swatch.hex }}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
