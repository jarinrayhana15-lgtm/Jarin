import { useState } from 'react';
import { Download, MoreVertical, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { LanguageMode } from '../types/chat';

interface PWAInstallButtonProps {
  language: LanguageMode;
  compact?: boolean;
}

export function PWAInstallButton({ language, compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const isBn = language === 'bn';

  if (isInstalled) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 text-sky-700 text-xs font-semibold hover:bg-sky-100 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500'
            : `w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-sky-50 text-sky-700 text-sm font-semibold hover:bg-sky-100 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                isBn ? 'font-[var(--font-bn)]' : ''
              }`
        }
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{isBn ? 'ফোনে ইনস্টল করুন' : 'Install App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-xl border border-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 mb-3">
              <h2
                className={`text-lg font-semibold text-slate-900 ${
                  isBn ? 'font-[var(--font-bn)]' : ''
                }`}
              >
                {isIOS
                  ? isBn
                    ? 'iPhone / iPad-এ ইনস্টল'
                    : 'Install on iPhone / iPad'
                  : isBn
                    ? 'ফোনে অ্যাপ হিসেবে ইনস্টল'
                    : 'Install on your phone'}
              </h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[36px] min-w-[36px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol
                className={`space-y-2.5 text-sm text-slate-600 leading-relaxed mb-5 ${
                  isBn ? 'font-[var(--font-bn)]' : ''
                }`}
              >
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-sky-700">1.</span>
                  <span className="inline-flex items-center gap-1 flex-wrap">
                    {isBn ? 'Safari-তে নিচের' : 'Tap the'}
                    <Share className="h-4 w-4 text-sky-600 inline" />
                    <strong>Share</strong>
                    {isBn ? 'বাটনে ট্যাপ করুন।' : 'button in Safari.'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-sky-700">2.</span>
                  <span>
                    {isBn ? 'নিচে স্ক্রল করে ' : 'Scroll down and tap '}
                    <strong>Add to Home Screen</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol
                className={`space-y-2.5 text-sm text-slate-600 leading-relaxed mb-5 ${
                  isBn ? 'font-[var(--font-bn)]' : ''
                }`}
              >
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-sky-700">1.</span>
                  <span>
                    {isBn
                      ? 'প্রথমে পাবলিশ করা AIVANTA লিংকটি Chrome ব্রাউজারে খুলুন।'
                      : 'Open your published AIVANTA link directly in Chrome.'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold text-sky-700">2.</span>
                  <span className="inline-flex items-center gap-1 flex-wrap">
                    {isBn ? 'উপরের ডানদিকের' : 'Tap the'}
                    <MoreVertical className="h-4 w-4 text-sky-600 inline" />
                    <strong>{isBn ? 'মেনু' : 'menu'}</strong>
                    {isBn ? 'থেকে ' : 'and pick '}
                    <strong>Install app</strong>
                    {isBn ? ' বা ' : ' or '}
                    <strong>Add to Home screen</strong>.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 transition-colors cursor-pointer"
            >
              {isBn ? 'ঠিক আছে' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
