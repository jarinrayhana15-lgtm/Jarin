import {
  Cloud,
  Code2,
  HardDrive,
  LogOut,
  MessageSquarePlus,
  Trash2,
  X,
} from 'lucide-react';
import { formatRelativeTime, UiCopy } from '../constants/translations';
import { AuthUserInfo, Conversation, LanguageMode } from '../types/chat';
import { AivantaLogo } from './AivantaLogo';
import { LanguageSelector } from './LanguageSelector';
import { ProjectDownloadButton } from './ProjectDownloadButton';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  copy: UiCopy;
  language: LanguageMode;
  onSelectLanguage: (mode: LanguageMode) => void;
  conversations: Conversation[];
  activeConversationId: string | null;
  loadingHistory: boolean;
  onNewChat: () => void;
  onOpenCodeStudio: () => void;
  onSelectConversation: (id: string) => void;
  onRequestDeleteConversation: (id: string) => void;
  user: AuthUserInfo | null;
  authReady: boolean;
  signingIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function Sidebar({
  open,
  onClose,
  copy,
  language,
  onSelectLanguage,
  conversations,
  activeConversationId,
  loadingHistory,
  onNewChat,
  onOpenCodeStudio,
  onSelectConversation,
  onRequestDeleteConversation,
  user,
  authReady,
  signingIn,
  onSignIn,
  onSignOut,
}: SidebarProps) {
  const isBn = language === 'bn';

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/35 backdrop-blur-[2px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[290px] sm:w-80 lg:w-72 lg:static lg:z-auto flex flex-col bg-slate-50 border-r border-slate-200 transition-transform duration-200 ease-out ${
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
        aria-label={copy.historyTitle}
      >
        {/* Top brand row */}
        <div className="h-14 flex items-center justify-between px-4 border-b border-slate-200/80 shrink-0">
          <AivantaLogo size="sm" />
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer"
            aria-label={copy.closeMenuAria}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* New chat + Language controls */}
        <div className="p-3.5 space-y-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onClose();
            }}
            className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold hover:bg-sky-700 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 ${
              isBn ? 'font-[var(--font-bn)]' : ''
            }`}
          >
            <MessageSquarePlus className="h-4 w-4 shrink-0" />
            {copy.newChat}
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenCodeStudio();
              onClose();
            }}
            className={`w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-sky-200 bg-sky-50 text-sky-700 text-sm font-medium hover:bg-sky-100 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              isBn ? 'font-[var(--font-bn)]' : ''
            }`}
          >
            <Code2 className="h-4 w-4 shrink-0" />
            {isBn ? 'কোড এডিটর (Studio)' : 'Code Studio'}
          </button>

          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-200/65"
            role="group"
            aria-label={copy.languageLabel}
          >
            {(
              [
                { id: 'auto', label: 'Auto' },
                { id: 'en', label: 'EN' },
                { id: 'bn', label: 'বাংলা' },
              ] as const
            ).map((opt) => {
              const active = language === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectLanguage(opt.id)}
                  className={`min-h-[34px] px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    active
                      ? 'bg-white text-sky-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <LanguageSelector
            value={language}
            onChange={onSelectLanguage}
            ariaLabel={copy.languageLabel}
            compact
          />
        </div>

        {/* History list header */}
        <div className="px-4 pt-2 pb-1.5 flex items-center justify-between shrink-0">
          <span
            className={`text-xs font-semibold text-slate-500 ${
              isBn ? 'font-[var(--font-bn)]' : ''
            }`}
          >
            {copy.historyTitle}
          </span>
          {conversations.length > 0 && (
            <span className="text-xs text-slate-400 tabular-nums">
              {conversations.length}
            </span>
          )}
        </div>

        {/* Scrollable chat history */}
        <nav className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-1">
          {loadingHistory ? (
            <div className="space-y-2 px-1.5 pt-1">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-12 rounded-xl bg-slate-200/60 animate-pulse"
                />
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <div className="px-3 py-8 text-center">
              <p
                className={`text-xs text-slate-500 leading-relaxed ${
                  isBn ? 'font-[var(--font-bn)]' : ''
                }`}
              >
                {copy.emptyHistory}
              </p>
            </div>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === activeConversationId;
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center gap-1 rounded-xl transition-colors ${
                    isActive
                      ? 'bg-sky-50 text-sky-950'
                      : 'text-slate-700 hover:bg-slate-200/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectConversation(conv.id);
                      onClose();
                    }}
                    className="flex-1 min-w-0 min-h-[48px] px-3 py-2 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-xl"
                  >
                    <p
                      className={`text-sm truncate ${
                        isActive ? 'font-semibold text-sky-900' : 'font-medium text-slate-800'
                      }`}
                    >
                      {conv.title}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums truncate">
                      {formatRelativeTime(conv.updatedAt, language)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRequestDeleteConversation(conv.id);
                    }}
                    className="min-h-[40px] min-w-[40px] mr-0.5 flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 shrink-0"
                    aria-label={copy.deleteChatAria}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })
          )}
        </nav>

        {/* Bottom account & storage footer */}
        <div className="p-3.5 border-t border-slate-200/80 bg-white/70 shrink-0 space-y-2.5">
          <PWAInstallButton language={language} />
          <ProjectDownloadButton language={language} />
          {!authReady ? (
            <div className="h-12 rounded-xl bg-slate-200/60 animate-pulse" />
          ) : user ? (
            <div className="flex items-center gap-2.5">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName}
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 rounded-full object-cover shrink-0 border border-slate-200"
                />
              ) : (
                <div className="h-9 w-9 rounded-full bg-sky-100 text-sky-700 font-semibold text-sm flex items-center justify-center shrink-0">
                  {user.displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 truncate">
                  {user.displayName}
                </p>
                <p className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                  <Cloud className="h-3 w-3 text-sky-600 shrink-0" />
                  <span>{copy.syncedLabel}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                aria-label={copy.signOut}
                title={copy.signOut}
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 px-0.5">
                <HardDrive className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>
                  {copy.localLabel} · {copy.signInHint}
                </span>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-medium hover:border-sky-300 hover:bg-sky-50/50 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                {signingIn ? 'Signing in...' : copy.signInButton}
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
