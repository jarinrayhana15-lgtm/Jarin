import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { LanguageMode } from '../types/chat';

export function OfflineIndicator({ language }: { language: LanguageMode }) {
  const isOnline = useOnlineStatus();
  const isBn = language === 'bn';

  if (isOnline) return null;

  return (
    <div
      className={`px-4 py-2 bg-amber-50 border-b border-amber-200 text-amber-900 text-xs font-medium flex items-center justify-center gap-2 shrink-0 ${
        isBn ? 'font-[var(--font-bn)]' : ''
      }`}
      role="status"
      aria-live="polite"
    >
      <WifiOff className="h-3.5 w-3.5 text-amber-700 shrink-0" />
      <span>
        {isBn
          ? 'আপনি অফলাইনে আছেন — সংরক্ষিত চ্যাটগুলো দেখা যাবে, নতুন প্রশ্নের জন্য ইন্টারনেট দরকার।'
          : 'You are offline — saved chats remain available, reconnect to ask new questions.'}
      </span>
    </div>
  );
}
