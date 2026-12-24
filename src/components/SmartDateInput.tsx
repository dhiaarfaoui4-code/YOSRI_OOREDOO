import React, { useState, useEffect, useRef } from 'react';
import { Calendar } from 'lucide-react';

export const DUE_DATE_PRESETS: readonly { label: string; days: number }[] = [
  { label: 'يوم', days: 1 },
  { label: 'يومين', days: 2 },
  { label: '3 أيام', days: 3 },
  { label: '7 أيام', days: 7 },
  { label: '15 يوم', days: 15 },
  { label: '30 يوم', days: 30 },
  { label: '60 يوم', days: 60 }
];

export function addDaysISO(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isoToDisplay(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function formatDigitsToDisplay(digits: string): string {
  const clean = digits.slice(0, 8);
  if (clean.length <= 2) return clean;
  if (clean.length <= 4) return `${clean.slice(0, 2)}/${clean.slice(2)}`;
  return `${clean.slice(0, 2)}/${clean.slice(2, 4)}/${clean.slice(4, 8)}`;
}

function buildValidISO(dayStr: string, monthStr: string, yearStr: string): string | null {
  const d = parseInt(dayStr, 10);
  const m = parseInt(monthStr, 10);
  const y = parseInt(yearStr, 10);
  if (Number.isNaN(d) || Number.isNaN(m) || Number.isNaN(y)) return null;
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const check = new Date(y, m - 1, d);
  if (check.getFullYear() !== y || check.getMonth() !== m - 1 || check.getDate() !== d) {
    return null;
  }
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export interface SmartDateInputProps {
  value: string; // YYYY-MM-DD or ''
  onChange: (isoDate: string) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  buttonClassName?: string;
  autoFocus?: boolean;
}

export const SmartDateInput: React.FC<SmartDateInputProps> = ({
  value,
  onChange,
  disabled = false,
  placeholder = 'DD/MM/YYYY (اكتب الأرقام فقط)',
  className = '',
  buttonClassName = '',
  autoFocus = false
}) => {
  const [text, setText] = useState<string>(() => isoToDisplay(value));
  const [error, setError] = useState<string | null>(null);
  const lastEmittedRef = useRef<string>(value || '');
  const hiddenPickerRef = useRef<HTMLInputElement>(null);

  // Sync display text when value changes externally (preset click, reset, initial load)
  useEffect(() => {
    if (value !== lastEmittedRef.current) {
      lastEmittedRef.current = value || '';
      setText(isoToDisplay(value));
      setError(null);
    }
  }, [value]);

  const applyDigits = (rawDigits: string) => {
    const digits = rawDigits.replace(/\D/g, '').slice(0, 8);
    setText(formatDigitsToDisplay(digits));

    if (digits.length === 0) {
      setError(null);
      if (lastEmittedRef.current !== '') {
        lastEmittedRef.current = '';
        onChange('');
      }
      return;
    }

    if (digits.length === 8) {
      const iso = buildValidISO(digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8));
      if (iso) {
        setError(null);
        lastEmittedRef.current = iso;
        onChange(iso);
      } else {
        setError('تاريخ غير صحيح');
      }
      return;
    }

    // Clear error while still typing
    setError(null);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    // If pasted/entered directly in YYYY-MM-DD or YYYY/MM/DD format
    const isoMatch = raw.trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (isoMatch) {
      const [, y, m, d] = isoMatch;
      applyDigits(`${d.padStart(2, '0')}${m.padStart(2, '0')}${y}`);
      return;
    }
    applyDigits(raw);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').trim();
    if (!pasted) return;
    const isoMatch = pasted.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (isoMatch) {
      e.preventDefault();
      const [, y, m, d] = isoMatch;
      applyDigits(`${d.padStart(2, '0')}${m.padStart(2, '0')}${y}`);
      return;
    }
    const dmyMatch = pasted.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
    if (dmyMatch) {
      e.preventDefault();
      const [, d, m, yRaw] = dmyMatch;
      const y = yRaw.length === 2 ? `20${yRaw}` : yRaw;
      applyDigits(`${d.padStart(2, '0')}${m.padStart(2, '0')}${y}`);
      return;
    }
    e.preventDefault();
    applyDigits(pasted);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Backspace') return;
    const el = e.currentTarget;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === null || end === null || start !== end || start <= 0) return;

    // Make Backspace smoothly remove the digit before an auto-inserted '/'
    if (text[start - 1] === '/') {
      e.preventDefault();
      const digitsBefore = text.slice(0, start - 1).replace(/\D/g, '');
      const digitsAfter = text.slice(start).replace(/\D/g, '');
      applyDigits(digitsBefore.slice(0, -1) + digitsAfter);
    }
  };

  const handleBlur = () => {
    const digits = text.replace(/\D/g, '');
    if (digits.length === 0) {
      setError(null);
      return;
    }
    // Allow 6-digit shorthand DDMMYY (e.g. 251226 -> 25/12/2026)
    if (digits.length === 6) {
      const fullYear = `20${digits.slice(4, 6)}`;
      const iso = buildValidISO(digits.slice(0, 2), digits.slice(2, 4), fullYear);
      if (iso) {
        setText(isoToDisplay(iso));
        setError(null);
        lastEmittedRef.current = iso;
        onChange(iso);
        return;
      }
      setError('تاريخ غير صحيح');
      return;
    }
    if (digits.length < 8) {
      setError('أكمل التاريخ (مثال: 25122026)');
      return;
    }
    const iso = buildValidISO(digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8));
    if (!iso) {
      setError('تاريخ غير صحيح');
    }
  };

  const openNativePicker = () => {
    if (disabled || !hiddenPickerRef.current) return;
    const picker = hiddenPickerRef.current as HTMLInputElement & { showPicker?: () => void };
    if (typeof picker.showPicker === 'function') {
      try {
        picker.showPicker();
        return;
      } catch {
        // Fallback below if showPicker is blocked
      }
    }
    picker.click();
  };

  return (
    <div className="space-y-0.5 flex-1 min-w-0">
      <div className="relative flex items-center" dir="ltr">
        <input
          type="text"
          inputMode="numeric"
          dir="ltr"
          disabled={disabled}
          autoFocus={autoFocus}
          autoComplete="off"
          maxLength={10}
          placeholder={placeholder}
          value={text}
          onChange={handleInputChange}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          className={`${className} pr-8 ${error ? 'border-rose-500! ring-1 ring-rose-400' : ''}`}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onClick={openNativePicker}
          title="اختيار من التقويم"
          className={`absolute right-1.5 p-1 rounded-md text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer disabled:opacity-50 transition-colors ${buttonClassName}`}
        >
          <Calendar size={13} />
        </button>
        <input
          ref={hiddenPickerRef}
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          value={value}
          onChange={e => {
            const nextIso = e.target.value;
            lastEmittedRef.current = nextIso;
            setText(isoToDisplay(nextIso));
            setError(null);
            onChange(nextIso);
          }}
          className="sr-only pointer-events-none"
        />
      </div>
      {error && (
        <p className="text-[10px] font-bold text-rose-600 dark:text-rose-400">{error}</p>
      )}
    </div>
  );
};
