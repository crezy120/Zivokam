import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Palette, X } from 'lucide-react';
import {
  APPAREL_COLOR_PRESETS,
  clampByte,
  hexToRgb,
  normalizeHex,
  rgbToHex,
} from '../../utils/garmentColor';

interface RgbColorPickerModalProps {
  isOpen: boolean;
  initialHex: string;
  initialName?: string;
  showNameInput?: boolean;
  title?: string;
  onCancel: () => void;
  onConfirm: (result: { hex: string; name?: string }) => void;
}

export const RgbColorPickerModal: React.FC<RgbColorPickerModalProps> = ({
  isOpen,
  initialHex,
  initialName = '',
  showNameInput = false,
  title = 'Select Color (RGB / Hex)',
  onCancel,
  onConfirm,
}) => {
  const safeHex = normalizeHex(initialHex, '#111827');
  const startRgb = hexToRgb(safeHex);
  const [r, setR] = useState(startRgb.r);
  const [g, setG] = useState(startRgb.g);
  const [b, setB] = useState(startRgb.b);
  const [hexDraft, setHexDraft] = useState(safeHex.toUpperCase());
  const [nameDraft, setNameDraft] = useState(initialName);

  useEffect(() => {
    if (!isOpen) return;
    const norm = normalizeHex(initialHex, '#111827');
    const rgb = hexToRgb(norm);
    setR(rgb.r);
    setG(rgb.g);
    setB(rgb.b);
    setHexDraft(norm.toUpperCase());
    setNameDraft(initialName || '');
  }, [isOpen, initialHex, initialName]);

  if (!isOpen) return null;

  const liveHex = rgbToHex(r, g, b);

  const updateChannel = (channel: 'r' | 'g' | 'b', rawValue: string | number) => {
    const num = clampByte(Number(rawValue));
    const nr = channel === 'r' ? num : r;
    const ng = channel === 'g' ? num : g;
    const nb = channel === 'b' ? num : b;
    setR(nr);
    setG(ng);
    setB(nb);
    setHexDraft(rgbToHex(nr, ng, nb).toUpperCase());
  };

  const handleHexChange = (val: string) => {
    const cleaned = val.toUpperCase().slice(0, 7);
    setHexDraft(cleaned);
    const stripped = cleaned.replace(/^#/, '');
    if (/^[0-9A-F]{6}$/.test(stripped) || /^[0-9A-F]{3}$/.test(stripped)) {
      const rgb = hexToRgb(cleaned);
      setR(rgb.r);
      setG(rgb.g);
      setB(rgb.b);
    }
  };

  const handlePickPreset = (preset: { name: string; hex: string }) => {
    const rgb = hexToRgb(preset.hex);
    setR(rgb.r);
    setG(rgb.g);
    setB(rgb.b);
    setHexDraft(preset.hex.toUpperCase());
    if (showNameInput || !nameDraft.trim()) {
      setNameDraft(preset.name);
    }
  };

  const modalNode = (
    <div
      className="fixed inset-0 z-[95] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-brand" />
            <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close color picker"
            className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Live Preview Banner */}
          <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
            <div
              className="w-16 h-16 rounded-xl border-2 border-white shadow-md ring-1 ring-slate-300 shrink-0 transition-colors"
              style={{ backgroundColor: liveHex }}
            />
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                  RGB({r}, {g}, {b})
                </span>
                <span className="text-[11px] font-mono font-bold text-slate-500">
                  {liveHex.toUpperCase()}
                </span>
              </div>
              {showNameInput && (
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="Color Name (e.g. Bottle Green, Dusty Rose)"
                  className="w-full px-2.5 py-1.5 text-xs font-bold bg-white border border-slate-300 rounded-lg outline-none focus:border-brand"
                />
              )}
            </div>
          </div>

          {/* Exact RGB Number Inputs + Sliders */}
          <div className="space-y-3">
            <p className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wide">
              RGB Number Daal Kar Exact Color Banayein (0–255)
            </p>

            {/* R */}
            <div className="flex items-center gap-2.5">
              <span className="w-5 text-xs font-extrabold text-rose-600">R</span>
              <input
                type="range"
                min={0}
                max={255}
                value={r}
                onChange={(e) => updateChannel('r', e.target.value)}
                className="flex-1 accent-rose-600 h-2 cursor-pointer"
              />
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={255}
                value={r}
                onChange={(e) => updateChannel('r', e.target.value)}
                aria-label="Red value 0 to 255"
                className="w-16 px-2 py-1 text-xs font-extrabold text-center border border-slate-300 rounded-lg tabular-nums outline-none focus:border-rose-500"
              />
            </div>

            {/* G */}
            <div className="flex items-center gap-2.5">
              <span className="w-5 text-xs font-extrabold text-emerald-600">G</span>
              <input
                type="range"
                min={0}
                max={255}
                value={g}
                onChange={(e) => updateChannel('g', e.target.value)}
                className="flex-1 accent-emerald-600 h-2 cursor-pointer"
              />
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={255}
                value={g}
                onChange={(e) => updateChannel('g', e.target.value)}
                aria-label="Green value 0 to 255"
                className="w-16 px-2 py-1 text-xs font-extrabold text-center border border-slate-300 rounded-lg tabular-nums outline-none focus:border-emerald-500"
              />
            </div>

            {/* B */}
            <div className="flex items-center gap-2.5">
              <span className="w-5 text-xs font-extrabold text-blue-600">B</span>
              <input
                type="range"
                min={0}
                max={255}
                value={b}
                onChange={(e) => updateChannel('b', e.target.value)}
                className="flex-1 accent-blue-600 h-2 cursor-pointer"
              />
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={255}
                value={b}
                onChange={(e) => updateChannel('b', e.target.value)}
                aria-label="Blue value 0 to 255"
                className="w-16 px-2 py-1 text-xs font-extrabold text-center border border-slate-300 rounded-lg tabular-nums outline-none focus:border-blue-500"
              />
            </div>

            {/* Hex Code */}
            <div className="flex items-center gap-2 pt-1">
              <span className="text-[11px] font-bold text-slate-600 w-16">HEX Code</span>
              <input
                type="text"
                value={hexDraft}
                onChange={(e) => handleHexChange(e.target.value)}
                placeholder="#FF5733"
                className="flex-1 px-2.5 py-1.5 text-xs font-mono font-bold border border-slate-300 rounded-lg uppercase outline-none focus:border-brand"
              />
            </div>
          </div>

          {/* Apparel Quick Presets */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <p className="text-[11px] font-bold text-slate-500">
              Quick Kapde Colors (Tap karke RGB auto-fill karein):
            </p>
            <div className="grid grid-cols-7 sm:grid-cols-10 gap-1.5">
              {APPAREL_COLOR_PRESETS.map((preset) => {
                const isSelected = liveHex.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.name}
                    type="button"
                    title={`${preset.name} (${preset.hex})`}
                    onClick={() => handlePickPreset(preset)}
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center transition ${
                      isSelected
                        ? 'ring-2 ring-slate-900 ring-offset-1 border-white scale-105'
                        : 'border-slate-300 hover:scale-110'
                    }`}
                    style={{ backgroundColor: preset.hex }}
                  >
                    {isSelected && (
                      <Check
                        className={`w-3.5 h-3.5 ${
                          preset.hex.toLowerCase() === '#f8fafc' ||
                          preset.hex.toLowerCase() === '#fbcfe8' ||
                          preset.hex.toLowerCase() === '#d6c7b2'
                            ? 'text-slate-900'
                            : 'text-white'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() =>
                onConfirm({
                  hex: liveHex,
                  ...(showNameInput ? { name: nameDraft.trim() } : {}),
                })
              }
              className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-brand text-white text-xs font-extrabold transition shadow-xs"
            >
              Set Color
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};

interface RgbColorPickerButtonProps {
  value: string;
  colorName?: string;
  showNameInput?: boolean;
  onChange: (result: { hex: string; name?: string }) => void;
  title?: string;
  className?: string;
}

export const RgbColorPickerButton: React.FC<RgbColorPickerButtonProps> = ({
  value,
  colorName = '',
  showNameInput = false,
  onChange,
  title = 'RGB / Hex color picker kholne ke liye tap karein',
  className = 'w-7 h-7 rounded-lg border border-slate-300 shadow-inner cursor-pointer shrink-0',
}) => {
  const [open, setOpen] = useState(false);
  const safeHex = normalizeHex(value, '#111827');

  return (
    <>
      <button
        type="button"
        title={title}
        aria-label={title}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className={`${className} transition hover:scale-105 focus:outline-none focus:ring-2 focus:ring-brand/40`}
        style={{ backgroundColor: safeHex }}
      />
      <RgbColorPickerModal
        isOpen={open}
        initialHex={safeHex}
        initialName={colorName}
        showNameInput={showNameInput}
        title={colorName ? `Color Edit: ${colorName}` : 'RGB / Hex Color Picker'}
        onCancel={() => setOpen(false)}
        onConfirm={(res) => {
          onChange(res);
          setOpen(false);
        }}
      />
    </>
  );
};
