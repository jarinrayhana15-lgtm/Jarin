import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode2,
  GitCompareArrows,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { computeLineDiff } from '../lib/codeDiff';
import { LanguageMode } from '../types/chat';

export interface CodeStudioInitialPayload {
  code: string;
  language?: string;
  fileName?: string;
}

interface CodeStudioModalProps {
  open: boolean;
  uiLanguage: LanguageMode;
  initialPayload?: CodeStudioInitialPayload | null;
  onClose: () => void;
}

interface CodeVersion {
  code: string;
  summary: string;
}

const CODE_LANGUAGES = [
  { id: 'html', label: 'HTML / Web', ext: 'html' },
  { id: 'javascript', label: 'JavaScript', ext: 'js' },
  { id: 'typescript', label: 'TypeScript', ext: 'ts' },
  { id: 'tsx', label: 'React (TSX)', ext: 'tsx' },
  { id: 'css', label: 'CSS', ext: 'css' },
  { id: 'python', label: 'Python', ext: 'py' },
  { id: 'java', label: 'Java', ext: 'java' },
  { id: 'cpp', label: 'C++', ext: 'cpp' },
  { id: 'json', label: 'JSON', ext: 'json' },
  { id: 'sql', label: 'SQL', ext: 'sql' },
  { id: 'auto', label: 'Auto-detect', ext: 'txt' },
];

const EXT_TO_LANG: Record<string, string> = {
  html: 'html',
  htm: 'html',
  css: 'css',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsx: 'tsx',
  ts: 'typescript',
  tsx: 'tsx',
  py: 'python',
  java: 'java',
  cpp: 'cpp',
  cc: 'cpp',
  c: 'cpp',
  json: 'json',
  sql: 'sql',
};

function looksLikeHtml(code: string, lang: string): boolean {
  if (lang === 'html') return true;
  const trimmed = code.trim().toLowerCase();
  return (
    trimmed.includes('<!doctype html') ||
    trimmed.includes('<html') ||
    trimmed.includes('<body') ||
    (trimmed.includes('<div') && (trimmed.includes('<style') || trimmed.includes('<script')))
  );
}

function getDefaultFileName(lang: string): string {
  const match = CODE_LANGUAGES.find((item) => item.id === lang);
  const ext = match?.ext || 'txt';
  return lang === 'html' ? 'index.html' : `edited-code.${ext}`;
}

function buildPreviewDoc(code: string, lang: string): string {
  const trimmed = code.trim();
  if (!trimmed) {
    return '<html><body style="font-family:system-ui,sans-serif;color:#64748b;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">No HTML code to preview yet.</body></html>';
  }
  if (lang === 'css') {
    return `<!doctype html><html><head><style>${trimmed}</style></head><body><div class="preview">CSS Preview</div></body></html>`;
  }
  if (trimmed.toLowerCase().includes('<html') || trimmed.toLowerCase().includes('<!doctype')) {
    return trimmed;
  }
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="font-family:system-ui,sans-serif;padding:16px;">${trimmed}</body></html>`;
}

export function CodeStudioModal({
  open,
  uiLanguage,
  initialPayload,
  onClose,
}: CodeStudioModalProps) {
  const isBn = uiLanguage === 'bn';

  const [code, setCode] = useState('');
  const [previousCode, setPreviousCode] = useState('');
  const [history, setHistory] = useState<CodeVersion[]>([]);
  const [codeLanguage, setCodeLanguage] = useState('html');
  const [fileName, setFileName] = useState('index.html');
  const [instruction, setInstruction] = useState('');
  const [lastSummary, setLastSummary] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'code' | 'diff' | 'preview'>('code');
  const [desktopRightTab, setDesktopRightTab] = useState<'diff' | 'preview'>('diff');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialPayload) {
      const normalizedLang = (initialPayload.language || '').toLowerCase();
      const matchedLang =
        normalizedLang === 'js'
          ? 'javascript'
          : normalizedLang === 'ts'
            ? 'typescript'
            : normalizedLang === 'py'
              ? 'python'
              : normalizedLang === 'htm'
                ? 'html'
                : CODE_LANGUAGES.some((l) => l.id === normalizedLang)
                  ? normalizedLang
                  : 'auto';

      setCode(initialPayload.code);
      setPreviousCode(initialPayload.code);
      setHistory([]);
      setCodeLanguage(matchedLang);
      setFileName(initialPayload.fileName || getDefaultFileName(matchedLang));
      setLastSummary(null);
      setError(null);
      setInstruction('');
      setActiveTab('code');
      setDesktopRightTab(looksLikeHtml(initialPayload.code, matchedLang) ? 'preview' : 'diff');
    }
  }, [open, initialPayload]);

  const canPreview = useMemo(() => looksLikeHtml(code, codeLanguage), [code, codeLanguage]);
  const diff = useMemo(() => computeLineDiff(previousCode, code), [previousCode, code]);
  const hasDiff = diff.added > 0 || diff.removed > 0;

  const quickPrompts = isBn
    ? [
        'বাগ ঠিক করো',
        'ডিজাইন আরও সুন্দর করো',
        'মোবাইল রেসপন্সিভ করো',
        'কমেন্ট যোগ করো',
      ]
    : [
        'Fix bugs',
        'Improve design',
        'Make mobile responsive',
        'Add comments',
      ];

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    if (file.size > 150_000) {
      setError(
        isBn
          ? 'ফাইলটি অনেক বড় (সর্বোচ্চ ১৫০ KB)। ছোট একটি কোড ফাইল দিন।'
          : 'File is too large (max 150 KB). Please select a smaller code file.'
      );
      return;
    }

    try {
      const text = await file.text();
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const inferredLang = EXT_TO_LANG[ext] || 'auto';
      setHistory((prev) => (code.trim() ? [...prev, { code, summary: lastSummary || '' }] : prev));
      setPreviousCode(text);
      setCode(text);
      setFileName(file.name);
      setCodeLanguage(inferredLang);
      setLastSummary(null);
      setActiveTab('code');
      if (looksLikeHtml(text, inferredLang)) {
        setDesktopRightTab('preview');
      }
    } catch {
      setError(isBn ? 'ফাইলটি পড়া যায়নি।' : 'Could not read the selected file.');
    }
  };

  const handleApplyAiEdit = useCallback(
    async (customInstruction?: string) => {
      const prompt = (customInstruction ?? instruction).trim();
      if (!prompt || editing) return;

      setEditing(true);
      setError(null);

      try {
        const res = await fetch('/api/edit-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code,
            instruction: prompt,
            codeLanguage,
            fileName,
            language: uiLanguage,
          }),
        });

        const data = (await res.json().catch(() => null)) as {
          summary?: string;
          editedCode?: string;
          detectedLanguage?: string;
          error?: string;
        } | null;

        if (!res.ok || !data?.editedCode) {
          throw new Error(
            data?.error ||
              (isBn ? 'কোড এডিট করা যায়নি। আবার চেষ্টা করুন।' : 'Could not edit code right now.')
          );
        }

        const nextLang =
          data.detectedLanguage && CODE_LANGUAGES.some((l) => l.id === data.detectedLanguage)
            ? data.detectedLanguage
            : codeLanguage;

        setHistory((prev) => [...prev.slice(-14), { code, summary: lastSummary || '' }]);
        setPreviousCode(code);
        setCode(data.editedCode);
        setLastSummary(data.summary || (isBn ? 'কোড আপডেট করা হয়েছে।' : 'Code updated.'));
        setCodeLanguage(nextLang);
        if (!fileName || fileName === getDefaultFileName(codeLanguage)) {
          setFileName(getDefaultFileName(nextLang));
        }
        setInstruction('');

        const previewable = looksLikeHtml(data.editedCode, nextLang);
        setDesktopRightTab('diff');
        setActiveTab(previewable && !code.trim() ? 'preview' : 'diff');
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : isBn
              ? 'কোড এডিট করার সময় সমস্যা হয়েছে।'
              : 'Something went wrong while editing code.'
        );
      } finally {
        setEditing(false);
      }
    },
    [code, codeLanguage, editing, fileName, instruction, isBn, lastSummary, uiLanguage]
  );

  const handleUndo = () => {
    if (history.length === 0) return;
    const prevEntry = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setPreviousCode(code);
    setCode(prevEntry.code);
    setLastSummary(
      prevEntry.summary || (isBn ? 'আগের সংস্করণে ফিরে যাওয়া হয়েছে।' : 'Reverted to previous version.')
    );
  };

  const handleCopy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const handleDownload = () => {
    if (!code) return;
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.trim() || getDefaultFileName(codeLanguage);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center sm:p-3 lg:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="AIVANTA Code Studio"
    >
      <div className="w-full h-full sm:h-[94dvh] sm:max-w-6xl bg-white sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200">
        {/* Top bar */}
        <header className="shrink-0 px-3.5 sm:px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
              <Code2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                AIVANTA Code Studio
              </h2>
              <p className={`text-[11px] text-slate-500 truncate ${isBn ? 'font-[var(--font-bn)]' : ''}`}>
                {isBn
                  ? 'কোড দিন, কী বদলাতে হবে বলুন—AIVANTA নিজেই এডিট করে দেবে'
                  : 'Paste or upload code and tell AIVANTA what to edit'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".html,.htm,.css,.js,.jsx,.ts,.tsx,.mjs,.cjs,.py,.java,.cpp,.cc,.c,.h,.json,.sql,.php,.rb,.go,.rs,.md,.txt,.xml,.yaml,.yml"
              className="hidden"
              onChange={(e) => void handleUploadFile(e)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[38px] px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 cursor-pointer"
              title={isBn ? 'কোড ফাইল আপলোড' : 'Upload code file'}
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isBn ? 'ফাইল' : 'Upload'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              disabled={!code}
              className="min-h-[38px] px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 disabled:opacity-40 cursor-pointer"
              title={isBn ? 'কোড কপি' : 'Copy code'}
            >
              {copied ? <Check className="h-3.5 w-3.5 text-sky-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{copied ? (isBn ? 'কপি হয়েছে' : 'Copied') : (isBn ? 'কপি' : 'Copy')}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={!code}
              className="min-h-[38px] px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 disabled:opacity-40 cursor-pointer"
              title={isBn ? 'ফাইল ডাউনলোড' : 'Download file'}
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{isBn ? 'ডাউনলোড' : 'Download'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* File & Language toolbar + mobile tabs */}
        <div className="shrink-0 px-3.5 sm:px-5 py-2 border-b border-slate-200/80 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileCode2 className="h-4 w-4 text-sky-600 shrink-0" />
            <input
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              placeholder="index.html"
              aria-label="Filename"
              className="w-32 sm:w-44 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono text-slate-800 focus:outline-none focus:border-sky-400"
            />
            <select
              value={codeLanguage}
              onChange={(e) => {
                const next = e.target.value;
                setCodeLanguage(next);
                if (!code.trim() || fileName.startsWith('edited-code.') || fileName === 'index.html') {
                  setFileName(getDefaultFileName(next));
                }
              }}
              aria-label="Code language"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:border-sky-400 cursor-pointer"
            >
              {CODE_LANGUAGES.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.label}
                </option>
              ))}
            </select>
            {history.length > 0 && (
              <button
                type="button"
                onClick={handleUndo}
                className="min-h-[30px] px-2.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                title={isBn ? 'আগের কোডে ফিরে যান' : 'Undo last AI edit'}
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{isBn ? 'আনডু' : 'Undo'}</span>
              </button>
            )}
            {code && (
              <button
                type="button"
                onClick={() => {
                  setHistory((prev) => [...prev.slice(-14), { code, summary: lastSummary || '' }]);
                  setPreviousCode('');
                  setCode('');
                  setLastSummary(null);
                }}
                className="min-h-[30px] px-2 inline-flex items-center gap-1 rounded-lg text-xs text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                title={isBn ? 'কোড মুছুন' : 'Clear code'}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Mobile view tabs */}
          <div className="flex lg:hidden items-center gap-1 p-0.5 rounded-xl bg-slate-200/75">
            <button
              type="button"
              onClick={() => setActiveTab('code')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                activeTab === 'code' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              {isBn ? 'কোড' : 'Code'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('diff')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer inline-flex items-center gap-1 ${
                activeTab === 'diff' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              <span>{isBn ? 'পরিবর্তন' : 'Diff'}</span>
              {hasDiff && (
                <span className="text-[10px] font-mono text-emerald-700">+{diff.added}</span>
              )}
            </button>
            {canPreview && (
              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  activeTab === 'preview' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                {isBn ? 'প্রিভিউ' : 'Preview'}
              </button>
            )}
          </div>

          {/* Desktop right-pane toggle */}
          <div className="hidden lg:flex items-center gap-1 p-0.5 rounded-xl bg-slate-200/75">
            <button
              type="button"
              onClick={() => setDesktopRightTab('diff')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer inline-flex items-center gap-1.5 ${
                desktopRightTab === 'diff' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
              <span>{isBn ? 'পরিবর্তন (Diff)' : 'Changes (Diff)'}</span>
              {hasDiff && (
                <span className="font-mono text-[10px]">
                  <span className="text-emerald-700">+{diff.added}</span>{' '}
                  <span className="text-rose-600">-{diff.removed}</span>
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setDesktopRightTab('preview')}
              disabled={!canPreview}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed ${
                desktopRightTab === 'preview' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{isBn ? 'লাইভ প্রিভিউ' : 'Live Preview'}</span>
            </button>
          </div>
        </div>

        {/* Main workspace */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {/* Left: Editable code */}
          <div
            className={`min-h-0 flex flex-col bg-slate-950 ${
              activeTab === 'code' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              placeholder={
                isBn
                  ? 'এখানে আপনার কোড পেস্ট করুন (HTML, JavaScript, Python, React...) অথবা খালি রেখেই নিচে লিখুন: "একটি সুন্দর ক্যালকুলেটর HTML কোড বানাও"'
                  : 'Paste your code here (HTML, JavaScript, Python, React...), or leave blank and ask below: "Create a sleek calculator in HTML"'
              }
              className="flex-1 w-full min-h-[220px] p-4 bg-slate-950 text-slate-100 placeholder:text-slate-500 font-mono text-[13px] leading-relaxed resize-none focus:outline-none overflow-auto"
            />
          </div>

          {/* Right: Summary + Diff / Preview */}
          <div
            className={`min-h-0 flex flex-col bg-white ${
              activeTab !== 'code' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {lastSummary && (
              <div className="shrink-0 px-4 py-3 bg-sky-50 border-b border-sky-100 flex items-start gap-2.5">
                <Sparkles className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className={`text-xs font-semibold text-sky-800 ${isBn ? 'font-[var(--font-bn)]' : ''}`}>
                    {isBn ? 'AIVANTA যা পরিবর্তন করেছে' : 'What AIVANTA changed'}
                  </p>
                  <p className={`text-xs text-slate-700 leading-relaxed mt-0.5 ${isBn ? 'font-[var(--font-bn)]' : ''}`}>
                    {lastSummary}
                  </p>
                </div>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={handleUndo}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-white border border-sky-200 text-[11px] font-medium text-sky-700 hover:bg-sky-100 cursor-pointer inline-flex items-center gap-1"
                  >
                    <RotateCcw className="h-3 w-3" />
                    {isBn ? 'ফিরান' : 'Revert'}
                  </button>
                )}
              </div>
            )}

            {/* Diff View */}
            {((activeTab === 'diff' && true) || desktopRightTab === 'diff') && (
              <div
                className={`flex-1 min-h-0 overflow-auto font-mono text-[12px] leading-relaxed ${
                  activeTab === 'diff'
                    ? 'block'
                    : desktopRightTab === 'diff'
                      ? 'hidden lg:block'
                      : 'hidden'
                }`}
              >
                {!hasDiff && !lastSummary ? (
                  <div className="h-full flex flex-col items-center justify-center p-8 text-center">
                    <GitCompareArrows className="h-8 w-8 text-slate-300 mb-3" />
                    <p className={`text-sm font-medium text-slate-700 ${isBn ? 'font-[var(--font-bn)]' : ''}`}>
                      {isBn
                        ? 'এডিটের পর সব পরিবর্তন এখানে দেখা যাবে'
                        : 'Line-by-line changes will appear here'}
                    </p>
                    <p className={`text-xs text-slate-400 mt-1 max-w-xs ${isBn ? 'font-[var(--font-bn)]' : ''}`}>
                      {isBn
                        ? 'নিচের বক্সে লিখুন কী বদলাতে হবে, তারপর Edit with AI চাপুন।'
                        : 'Describe what you want to change below and tap Edit with AI.'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100/60">
                    {diff.lines.map((line, idx) => (
                      <div
                        key={idx}
                        className={`flex items-start px-2 py-0.5 whitespace-pre-wrap break-all ${
                          line.type === 'add'
                            ? 'bg-emerald-50 text-emerald-950'
                            : line.type === 'remove'
                              ? 'bg-rose-50 text-rose-900 line-through decoration-rose-300'
                              : 'text-slate-600'
                        }`}
                      >
                        <span className="w-8 shrink-0 text-right pr-2 text-[10px] text-slate-400 select-none tabular-nums">
                          {line.oldNum ?? ''}
                        </span>
                        <span className="w-8 shrink-0 text-right pr-2 text-[10px] text-slate-400 select-none tabular-nums">
                          {line.newNum ?? ''}
                        </span>
                        <span
                          className={`w-4 shrink-0 select-none font-bold ${
                            line.type === 'add'
                              ? 'text-emerald-600'
                              : line.type === 'remove'
                                ? 'text-rose-500'
                                : 'text-slate-300'
                          }`}
                        >
                          {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}
                        </span>
                        <span className="flex-1 min-w-0">{line.text || ' '}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Sandboxed HTML Preview */}
            {canPreview && (
              <div
                className={`flex-1 min-h-0 flex flex-col bg-white ${
                  activeTab === 'preview'
                    ? 'flex'
                    : desktopRightTab === 'preview'
                      ? 'hidden lg:flex'
                      : 'hidden'
                }`}
              >
                <iframe
                  title="AIVANTA live code preview"
                  sandbox="allow-scripts"
                  srcDoc={buildPreviewDoc(code, codeLanguage)}
                  className="flex-1 w-full h-full border-0 bg-white"
                />
              </div>
            )}
          </div>
        </div>

        {/* Bottom AI instruction bar */}
        <footer className="shrink-0 p-3 sm:p-4 border-t border-slate-200 bg-white space-y-2.5 pb-safe">
          {error && (
            <div className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {quickPrompts.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={editing}
                onClick={() => void handleApplyAiEdit(chip)}
                className={`px-3 py-1.5 rounded-full bg-slate-100 hover:bg-sky-50 hover:text-sky-700 border border-transparent hover:border-sky-200 text-xs font-medium text-slate-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                  isBn ? 'font-[var(--font-bn)]' : ''
                }`}
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleApplyAiEdit();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              disabled={editing}
              placeholder={
                isBn
                  ? 'কী এডিট করতে চান লিখুন... যেমন: "রঙ নীল করো আর বাটন বড় করো"'
                  : 'Tell AIVANTA what to edit... e.g., "Add dark mode toggle and fix bugs"'
              }
              className={`flex-1 min-h-[44px] px-4 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100 disabled:opacity-60 ${
                isBn ? 'font-[var(--font-bn)]' : ''
              }`}
            />
            <button
              type="submit"
              disabled={!instruction.trim() || editing}
              className={`min-h-[44px] px-4 sm:px-5 rounded-2xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors ${
                isBn ? 'font-[var(--font-bn)]' : ''
              }`}
            >
              {editing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="hidden sm:inline">{isBn ? 'এডিট হচ্ছে…' : 'Editing…'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>{isBn ? 'এডিট করো' : 'Edit with AI'}</span>
                </>
              )}
            </button>
          </form>
        </footer>
      </div>
    </div>
  );
}
