import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Smartphone } from 'lucide-react';
import { searchPhoneModels, getPhoneModelsCount } from '../data/phoneModels';

export interface PhoneModelInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  maxResults?: number;
}

export const PhoneModelInput: React.FC<PhoneModelInputProps> = React.memo(({
  value,
  onChange,
  placeholder = 'مثال: Samsung A02، Redmi A2، Infinix Hot 8...',
  className = '',
  maxResults = 12
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const suggestions = useMemo(() => {
    if (!isOpen) return [];
    return searchPhoneModels(value, maxResults);
  }, [isOpen, value, maxResults]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [value, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  const handleSelect = (label: string) => {
    onChange(label);
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown') {
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.stopPropagation();
      setIsOpen(false);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (suggestions.length > 0) {
        setActiveIndex(prev => (prev + 1) % suggestions.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (suggestions.length > 0) {
        setActiveIndex(prev => (prev <= 0 ? suggestions.length - 1 : prev - 1));
      }
      return;
    }

    if (e.key === 'Enter' && activeIndex >= 0 && activeIndex < suggestions.length) {
      e.preventDefault();
      handleSelect(suggestions[activeIndex].entry.label);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <input
        type="text"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onFocus={() => setIsOpen(true)}
        onChange={e => {
          onChange(e.target.value);
          if (!isOpen) setIsOpen(true);
        }}
        onKeyDown={handleKeyDown}
        className={className}
      />

      {isOpen && suggestions.length > 0 && (
        <div
          role="listbox"
          className="absolute z-40 left-0 right-0 mt-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-xl shadow-lg overflow-hidden"
        >
          <div className="px-2.5 py-1 bg-stone-50 dark:bg-stone-800/90 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between text-[10px] text-stone-500 dark:text-stone-400 font-bold">
            <span>{value.trim() ? 'اقتراحات مطابقة' : 'الأكثر شيوعاً'}</span>
            <span className="font-mono tabular-nums font-normal">
              {getPhoneModelsCount()} موديل
            </span>
          </div>
          <ul className="max-h-56 overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800">
            {suggestions.map(({ entry, matchedCode }, idx) => {
              const isHighlighted = idx === activeIndex;
              return (
                <li key={entry.label}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseDown={e => {
                      e.preventDefault();
                      handleSelect(entry.label);
                    }}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={`w-full px-3 py-2 text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isHighlighted
                        ? 'bg-red-50 dark:bg-red-950/50 text-red-900 dark:text-red-200'
                        : 'hover:bg-stone-50 dark:hover:bg-stone-800/70 text-stone-800 dark:text-stone-200'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Smartphone
                        size={13}
                        className={`shrink-0 ${
                          isHighlighted
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-stone-400 dark:text-stone-500'
                        }`}
                      />
                      <span dir="ltr" className="text-xs font-bold truncate inline-block">
                        {entry.label}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {matchedCode && (
                        <span
                          dir="ltr"
                          className="text-[10px] font-mono font-bold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200/80 dark:border-red-800/60 px-1.5 py-0.5 rounded"
                        >
                          {matchedCode}
                        </span>
                      )}
                      {entry.brand && (
                        <span className="text-[10px] font-medium text-stone-400 dark:text-stone-500">
                          {entry.brand}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
});
