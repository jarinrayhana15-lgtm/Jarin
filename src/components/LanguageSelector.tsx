import { ChevronDown, Globe } from 'lucide-react';
import { WORLD_LANGUAGES } from '../constants/translations';
import { LanguageMode } from '../types/chat';

interface LanguageSelectorProps {
  value: LanguageMode;
  onChange: (next: LanguageMode) => void;
  ariaLabel?: string;
  compact?: boolean;
}

export function LanguageSelector({
  value,
  onChange,
  ariaLabel = 'Language',
  compact = false,
}: LanguageSelectorProps) {
  return (
    <div className="relative w-full">
      <Globe
        className={`absolute left-3 top-1/2 -translate-y-1/2 text-sky-600 pointer-events-none ${
          compact ? 'h-3.5 w-3.5' : 'h-4 w-4'
        }`}
        aria-hidden="true"
      />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as LanguageMode)}
        aria-label={ariaLabel}
        className={`w-full appearance-none rounded-xl border border-slate-200 bg-white text-slate-800 font-medium cursor-pointer transition-colors hover:border-sky-300 focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100 ${
          compact
            ? 'min-h-[38px] pl-8 pr-8 text-xs'
            : 'min-h-[42px] pl-9 pr-9 text-sm'
        }`}
      >
        {WORLD_LANGUAGES.map((lang) => (
          <option key={lang.id} value={lang.id}>
            {lang.id === 'auto'
              ? lang.label
              : `${lang.nativeName} — ${lang.label}`}
          </option>
        ))}
      </select>
      <ChevronDown
        className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none"
        aria-hidden="true"
      />
    </div>
  );
}
