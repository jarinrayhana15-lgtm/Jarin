import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Code2, Copy } from 'lucide-react';
import { containsBengali } from '../constants/translations';

interface MarkdownMessageProps {
  content: string;
  onEditCode?: (code: string, language: string) => void;
}

function CodeBlock({
  className,
  children,
  onEditCode,
}: {
  className?: string;
  children?: React.ReactNode;
  onEditCode?: (code: string, language: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const match = /language-(\w+)/.exec(className || '');
  const language = match ? match[1] : 'code';
  const codeText = String(children ?? '').replace(/\n$/, '');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 text-slate-100">
      <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-slate-800 bg-slate-900/90">
        <span className="text-xs font-mono text-slate-300 truncate">{language}</span>
        <div className="flex items-center gap-1 shrink-0">
          {onEditCode && (
            <button
              type="button"
              onClick={() => onEditCode(codeText, language)}
              className="inline-flex items-center gap-1.5 text-xs text-sky-300 hover:text-sky-200 transition-colors px-2 py-1 rounded-md hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
              aria-label="Edit code in AIVANTA Code Studio"
            >
              <Code2 className="h-3.5 w-3.5" />
              Edit
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white transition-colors px-2 py-1 rounded-md hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
            aria-label="Copy code"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-sky-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </>
            )}
          </button>
        </div>
      </div>
      <pre className="p-4 overflow-x-auto text-[13px] leading-relaxed font-mono">
        <code className={className}>{codeText}</code>
      </pre>
    </div>
  );
}

export function MarkdownMessage({ content, onEditCode }: MarkdownMessageProps) {
  const isBn = containsBengali(content);

  return (
    <div
      className={`markdown-body text-slate-800 ${isBn ? 'font-[var(--font-bn)] leading-[1.8]' : ''}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre({ children }) {
            return <>{children}</>;
          },
          code({ className, children, ...props }) {
            const isBlock = Boolean(className) || String(children).includes('\n');
            if (isBlock) {
              return (
                <CodeBlock className={className} onEditCode={onEditCode}>
                  {children}
                </CodeBlock>
              );
            }
            return (
              <code {...props} className={className}>
                {children}
              </code>
            );
          },
          a({ href, children, ...props }) {
            const safeHref =
              href && /^(https?:|mailto:)/i.test(href) ? href : undefined;
            return (
              <a
                {...props}
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
