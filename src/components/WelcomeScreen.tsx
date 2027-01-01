import { ArrowUpRight } from 'lucide-react';
import { UiCopy } from '../constants/translations';
import { LanguageMode } from '../types/chat';
import { AivantaLogo } from './AivantaLogo';
import { LanguageSelector } from './LanguageSelector';

interface WelcomeScreenProps {
  copy: UiCopy;
  language: LanguageMode;
  onSelectLanguage: (mode: LanguageMode) => void;
  onSelectPrompt: (prompt: string) => void;
}

export function WelcomeScreen({
  copy,
  language,
  onSelectLanguage,
  onSelectPrompt,
}: WelcomeScreenProps) {
  const isBn = language === 'bn';

  return (
    <div className="flex flex-col items-center justify-center min-h-full px-4 sm:px-6 py-8 sm:py-12">
      <div className="w-full max-w-2xl flex flex-col items-center text-center">
        <div className="mb-5">
          <AivantaLogo size="lg" showWordmark={false} />
        </div>

        <h1
          className={`text-2xl sm:text-[32px] font-bold text-slate-900 tracking-tight mb-2.5 [text-wrap:balance] ${
            isBn ? 'font-[var(--font-bn)] leading-[1.35]' : 'leading-tight'
          }`}
        >
          {copy.welcomeHeadline}
        </h1>

        <p
          className={`text-[15px] sm:text-base text-slate-500 max-w-lg mb-6 leading-relaxed ${
            isBn ? 'font-[var(--font-bn)]' : ''
          }`}
        >
          {copy.welcomeSubtitle}
        </p>

        {/* Interactive language selector segmented control */}
        <div className="flex flex-col sm:flex-row items-center gap-2.5 mb-8">
          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100"
            role="group"
            aria-label={copy.languageLabel}
          >
            {(
              [
                { id: 'auto', label: 'Auto' },
                { id: 'en', label: 'English' },
                { id: 'bn', label: 'বাংলা' },
              ] as const
            ).map((option) => {
              const active = language === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onSelectLanguage(option.id)}
                  className={`min-h-[38px] px-4 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    active
                      ? 'bg-white text-sky-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          <div className="w-56">
            <LanguageSelector
              value={language}
              onChange={onSelectLanguage}
              ariaLabel={copy.languageLabel}
              compact
            />
          </div>
        </div>

        {/* Friendly starter prompt grid */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          {copy.starters.map((starter) => (
            <button
              key={starter.title}
              type="button"
              onClick={() => onSelectPrompt(starter.prompt)}
              className="group min-h-[76px] flex items-start justify-between gap-3 p-4 rounded-2xl border border-slate-200 bg-white hover:border-sky-300 hover:bg-sky-50/50 transition-all text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-[0.99]"
            >
              <div className="min-w-0">
                <p
                  className={`text-sm font-semibold text-slate-900 group-hover:text-sky-900 mb-0.5 ${
                    isBn ? 'font-[var(--font-bn)]' : ''
                  }`}
                >
                  {starter.title}
                </p>
                <p
                  className={`text-xs text-slate-500 leading-relaxed ${
                    isBn ? 'font-[var(--font-bn)]' : ''
                  }`}
                >
                  {starter.subtitle}
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-sky-600 shrink-0 mt-0.5 transition-colors" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
