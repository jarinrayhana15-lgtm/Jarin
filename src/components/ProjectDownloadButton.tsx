import { useState } from 'react';
import { Check, Copy, FileArchive, Loader2, X } from 'lucide-react';
import { LanguageMode } from '../types/chat';

interface ProjectDownloadButtonProps {
  language: LanguageMode;
  compact?: boolean;
}

function fallbackCopyText(text: string): boolean {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ProjectDownloadButton({
  language,
  compact = false,
}: ProjectDownloadButtonProps) {
  const [downloading, setDownloading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!import.meta.env.DEV) {
    return null;
  }

  const isBn = language === 'bn';
  const downloadUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/download-zip`
      : '/api/download-zip';

  const handleDownload = async () => {
    setDownloading(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setModalOpen(true);

    try {
      const response = await fetch('/api/download-zip', { cache: 'no-store' });
      if (!response.ok) {
        throw new Error('Could not reach the project ZIP file.');
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = 'AIVANTA-project.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
      setStatusMessage(
        isBn
          ? 'ডাউনলোড শুরু হয়েছে! যদি ফোনে সেভ না হয়, নিচের লিংকটি কপি করে Chrome বা Safari-তে খুলুন।'
          : 'Download started! If your preview blocks saving, copy the link below and open it in Chrome or Safari.'
      );
    } catch {
      setErrorMessage(
        isBn
          ? 'অটো-ডাউনলোড শুরু করা যায়নি। নিচের লিংকটি কপি করে Chrome বা Safari-তে পেস্ট করুন।'
          : 'Automatic download was blocked here. Copy the link below and paste it into Chrome or Safari.'
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyUrl = async () => {
    let success = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(downloadUrl);
        success = true;
      }
    } catch {
      success = false;
    }
    if (!success) {
      success = fallbackCopyText(downloadUrl);
    }
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={downloading}
          className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 rounded-xl bg-sky-50 text-sky-700 hover:bg-sky-100 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          aria-label={isBn ? 'প্রজেক্ট ZIP ডাউনলোড' : 'Download Project ZIP'}
          title={isBn ? 'প্রজেক্ট ZIP ডাউনলোড' : 'Download Project ZIP'}
        >
          {downloading ? (
            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          ) : (
            <FileArchive className="h-4 w-4 shrink-0" />
          )}
          <span className="text-xs font-semibold hidden sm:inline">ZIP</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={downloading}
          className={`w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-sky-200 bg-sky-50/80 text-sky-800 text-sm font-semibold hover:bg-sky-100 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
            isBn ? 'font-[var(--font-bn)]' : ''
          }`}
        >
          {downloading ? (
            <Loader2 className="h-4 w-4 animate-spin text-sky-600 shrink-0" />
          ) : (
            <FileArchive className="h-4 w-4 text-sky-600 shrink-0" />
          )}
          <span>
            {downloading
              ? isBn
                ? 'প্রস্তুত হচ্ছে...'
                : 'Preparing ZIP...'
              : isBn
                ? 'প্রজেক্ট ZIP ডাউনলোড'
                : 'Download Project ZIP'}
          </span>
        </button>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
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
                {isBn ? 'AIVANTA প্রজেক্ট ZIP' : 'AIVANTA Project ZIP'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[36px] min-w-[36px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {downloading ? (
              <div className="flex items-center gap-2.5 text-sm text-slate-600 py-3">
                <Loader2 className="h-4 w-4 animate-spin text-sky-600 shrink-0" />
                <span className={isBn ? 'font-[var(--font-bn)]' : ''}>
                  {isBn ? 'ফাইল প্রস্তুত করা হচ্ছে...' : 'Preparing your ZIP file...'}
                </span>
              </div>
            ) : errorMessage ? (
              <p
                className={`text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3 mb-4 leading-relaxed ${
                  isBn ? 'font-[var(--font-bn)]' : ''
                }`}
              >
                {errorMessage}
              </p>
            ) : statusMessage ? (
              <p
                className={`text-sm text-sky-900 bg-sky-50 border border-sky-200 rounded-xl p-3 mb-4 leading-relaxed ${
                  isBn ? 'font-[var(--font-bn)]' : ''
                }`}
              >
                {statusMessage}
              </p>
            ) : null}

            <div className="space-y-2 mb-5">
              <label
                className={`block text-xs font-medium text-slate-500 ${
                  isBn ? 'font-[var(--font-bn)]' : ''
                }`}
              >
                {isBn
                  ? 'সরাসরি ডাউনলোড লিংক (Chrome / Safari-তে খুলুন):'
                  : 'Direct download link (open in Chrome / Safari):'}
              </label>
              <input
                type="text"
                readOnly
                value={downloadUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono text-slate-700 focus:outline-none focus:border-sky-400"
              />
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>{isBn ? 'লিংক কপি হয়েছে!' : 'Link copied!'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>{isBn ? 'ডাউনলোড লিংক কপি করুন' : 'Copy Download Link'}</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-full min-h-[42px] rounded-xl bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200 transition-colors cursor-pointer"
              >
                {isBn ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
