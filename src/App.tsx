import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  AlertCircle,
  ArrowUp,
  AudioLines,
  Check,
  Code2,
  Copy,
  Eraser,
  ImagePlus,
  Loader2,
  Menu,
  MessageSquarePlus,
  Mic,
  MicOff,
  Pencil,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { AivantaLogo } from './components/AivantaLogo';
import { CodeStudioInitialPayload, CodeStudioModal } from './components/CodeStudioModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { MarkdownMessage } from './components/MarkdownMessage';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PhotoEditorModal } from './components/PhotoEditorModal';
import { ProjectDownloadButton } from './components/ProjectDownloadButton';
import { Sidebar } from './components/Sidebar';
import { VoiceModeModal } from './components/VoiceModeModal';
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  containsBengali,
  detectSpeechLocale,
  generateChatTitle,
  getCopy,
  getLanguageOption,
} from './constants/translations';
import {
  appendCloudMessage,
  clearCloudConversationMessages,
  createClientId,
  createCloudConversation,
  deleteCloudConversation,
  deleteCloudMessagesByIds,
  listCloudConversations,
  loadCloudMessages,
  loadGuestConversations,
  loadSavedLanguage,
  saveGuestConversations,
  saveLanguagePref,
} from './lib/chatStorage';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import { processImageFile } from './lib/imageUtils';
import {
  AttachedImage,
  AuthUserInfo,
  ChatMessage,
  Conversation,
  LanguageMode,
} from './types/chat';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function stripMarkdownForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[#*_~>]+/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export default function App() {
  const [language, setLanguage] = useState<LanguageMode>(() => loadSavedLanguage());
  const copy = getCopy(language);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AuthUserInfo | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [inputValue, setInputValue] = useState('');
  const [attachedImage, setAttachedImage] = useState<AttachedImage | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [loadingTtsMessageId, setLoadingTtsMessageId] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);

  const [photoEditorOpen, setPhotoEditorOpen] = useState(false);
  const [voiceModeOpen, setVoiceModeOpen] = useState(false);
  const [codeStudioOpen, setCodeStudioOpen] = useState(false);
  const [codeStudioInitial, setCodeStudioInitial] = useState<CodeStudioInitialPayload | null>(null);
  const [voiceName, setVoiceName] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('aivanta_voice_name_v1');
      if (saved && ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'].includes(saved)) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'Kore';
  });

  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const guestConversationsRef = useRef<Conversation[]>([]);

  const handleSelectVoice = useCallback((nextVoice: string) => {
    setVoiceName(nextVoice);
    try {
      localStorage.setItem('aivanta_voice_name_v1', nextVoice);
    } catch {
      // ignore storage errors
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
        audioElRef.current.onended = null;
        audioElRef.current.onerror = null;
      } catch {
        // ignore audio reset issues
      }
      audioElRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setLoadingTtsMessageId(null);
    setSpeakingMessageId(null);
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // already stopped
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, [stopListening, stopSpeaking]);

  const handleToggleVoice = useCallback(() => {
    if (isListening) {
      stopListening();
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!Recognition) {
      setErrorMessage(copy.voiceUnsupported);
      return;
    }

    setErrorMessage(null);
    stopSpeaking();

    try {
      const recognition = new Recognition();
      const langOpt = getLanguageOption(language);
      recognition.lang = langOpt.speechLang || navigator.language || 'en-US';
      recognition.continuous = false;
      recognition.interimResults = true;

      const baseText = inputValue.trim();

      recognition.onresult = (event) => {
        let spoken = '';
        for (let i = 0; i < event.results.length; i++) {
          spoken += event.results[i][0].transcript;
        }
        const combined = baseText ? `${baseText} ${spoken.trim()}` : spoken.trim();
        setInputValue(combined);
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setErrorMessage('Microphone permission denied. Please allow mic access in your browser settings.');
        }
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setErrorMessage(copy.voiceUnsupported);
    }
  }, [copy.voiceUnsupported, inputValue, isListening, language, stopListening, stopSpeaking]);

  const speakWithBrowserFallback = useCallback(
    (cleanText: string, msgId: string | null, onEnd?: () => void) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        if (msgId) {
          setErrorMessage('Read-aloud audio is not supported in this browser.');
        }
        onEnd?.();
        return;
      }

      const utterance = new SpeechSynthesisUtterance(cleanText);
      const locale = detectSpeechLocale(cleanText, language);
      utterance.lang = locale;
      utterance.rate = 0.98;

      const voices = window.speechSynthesis.getVoices();
      const exactVoice =
        voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(locale.slice(0, 2).toLowerCase()));
      if (exactVoice) {
        utterance.voice = exactVoice;
      }

      utterance.onend = () => {
        setSpeakingMessageId((curr) => (curr === msgId ? null : curr));
        onEnd?.();
      };
      utterance.onerror = () => {
        setSpeakingMessageId((curr) => (curr === msgId ? null : curr));
        onEnd?.();
      };

      if (msgId) setSpeakingMessageId(msgId);
      window.speechSynthesis.speak(utterance);
    },
    [language]
  );

  const playNaturalVoice = useCallback(
    async (text: string, msgId: string | null, onEnd?: () => void) => {
      stopSpeaking();
      const cleanText = stripMarkdownForSpeech(text).slice(0, 1200);
      if (!cleanText) {
        onEnd?.();
        return;
      }

      const cacheKey = `${voiceName}:${language}:${cleanText}`;
      const playDataUrl = (dataUrl: string) => {
        try {
          const audio = new Audio(dataUrl);
          audioElRef.current = audio;
          if (msgId) setSpeakingMessageId(msgId);
          audio.onended = () => {
            if (audioElRef.current === audio) {
              audioElRef.current = null;
            }
            if (msgId) setSpeakingMessageId((curr) => (curr === msgId ? null : curr));
            onEnd?.();
          };
          audio.onerror = () => {
            if (audioElRef.current === audio) {
              audioElRef.current = null;
            }
            if (msgId) setSpeakingMessageId((curr) => (curr === msgId ? null : curr));
            speakWithBrowserFallback(cleanText, msgId, onEnd);
          };
          void audio.play().catch(() => {
            if (audioElRef.current === audio) {
              audioElRef.current = null;
            }
            if (msgId) setSpeakingMessageId((curr) => (curr === msgId ? null : curr));
            speakWithBrowserFallback(cleanText, msgId, onEnd);
          });
        } catch {
          speakWithBrowserFallback(cleanText, msgId, onEnd);
        }
      };

      const cached = ttsCacheRef.current.get(cacheKey);
      if (cached) {
        playDataUrl(cached);
        return;
      }

      const controller = new AbortController();
      ttsAbortRef.current = controller;
      if (msgId) setLoadingTtsMessageId(msgId);

      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: cleanText, voice: voiceName, language }),
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error('TTS unavailable');
        }

        const json = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (!json.audioBase64) {
          throw new Error('Empty audio payload');
        }

        if (ttsAbortRef.current !== controller) {
          return;
        }
        ttsAbortRef.current = null;
        if (msgId) setLoadingTtsMessageId((curr) => (curr === msgId ? null : curr));

        const dataUrl = `data:${json.mimeType || 'audio/wav'};base64,${json.audioBase64}`;
        if (ttsCacheRef.current.size >= 24) {
          const firstKey = ttsCacheRef.current.keys().next().value;
          if (firstKey !== undefined) {
            ttsCacheRef.current.delete(firstKey);
          }
        }
        ttsCacheRef.current.set(cacheKey, dataUrl);
        playDataUrl(dataUrl);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          return;
        }
        if (ttsAbortRef.current === controller) {
          ttsAbortRef.current = null;
        }
        if (msgId) setLoadingTtsMessageId((curr) => (curr === msgId ? null : curr));
        speakWithBrowserFallback(cleanText, msgId, onEnd);
      }
    },
    [language, speakWithBrowserFallback, stopSpeaking, voiceName]
  );

  const handleSpeakMessage = useCallback(
    (msgId: string, text: string) => {
      if (speakingMessageId === msgId || loadingTtsMessageId === msgId) {
        stopSpeaking();
        return;
      }
      void playNaturalVoice(text, msgId);
    },
    [loadingTtsMessageId, playNaturalVoice, speakingMessageId, stopSpeaking]
  );

  const handlePhotoSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMessage(null);
    try {
      const processed = await processImageFile(file);
      setAttachedImage(processed);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not load the selected photo.'
      );
    }
  }, []);

  const handleLanguageChange = useCallback((nextLang: LanguageMode) => {
    setLanguage(nextLang);
    saveLanguagePref(nextLang);
  }, []);

  /* ---------- Auth state listener ---------- */
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser && fbUser.emailVerified) {
        setUser({
          uid: fbUser.uid,
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'User',
          email: fbUser.email || '',
          photoURL: fbUser.photoURL,
          emailVerified: fbUser.emailVerified,
        });
      } else {
        setUser(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  /* ---------- Load conversations on auth change ---------- */
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const loadHistory = async () => {
      setLoadingHistory(true);
      setErrorMessage(null);
      setActiveConversationId(null);
      setMessages([]);

      if (user) {
        try {
          const cloudList = await listCloudConversations(user.uid);
          if (!cancelled) {
            setConversations(cloudList);
          }
        } catch {
          if (!cancelled) {
            setErrorMessage('Could not load saved chat history. Please refresh to try again.');
          }
        }
      } else {
        const guestList = loadGuestConversations();
        guestConversationsRef.current = guestList;
        if (!cancelled) {
          setConversations(guestList);
        }
      }

      if (!cancelled) {
        setLoadingHistory(false);
      }
    };

    void loadHistory();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  /* ---------- Auto-scroll & textarea resize ---------- */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
  }, [messages, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 152)}px`;
  }, [inputValue]);

  const stopStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
  }, []);

  /* ---------- Persist guest helper ---------- */
  const upsertGuestConversation = useCallback(
    (convId: string, nextMessages: ChatMessage[], title: string, lang: LanguageMode) => {
      const now = Date.now();
      const prev = guestConversationsRef.current;
      const existing = prev.find((c) => c.id === convId);
      const updatedConv: Conversation = {
        id: convId,
        title: title || existing?.title || copy.untitledChat,
        language: lang,
        messageCount: nextMessages.length,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        messages: nextMessages,
      };
      const nextList = [
        updatedConv,
        ...prev.filter((c) => c.id !== convId),
      ].sort((a, b) => b.updatedAt - a.updatedAt);

      guestConversationsRef.current = nextList;
      saveGuestConversations(nextList);
      setConversations(nextList);
    },
    [copy.untitledChat]
  );

  /* ---------- Conversation navigation ---------- */
  const handleNewChat = useCallback(() => {
    stopStreaming();
    stopSpeaking();
    setEditingMessageId(null);
    setEditingText('');
    setActiveConversationId(null);
    setMessages([]);
    setInputValue('');
    setAttachedImage(null);
    setErrorMessage(null);
    setLastFailedPrompt(null);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }, [stopSpeaking, stopStreaming]);

  const handleSelectConversation = useCallback(
    async (convId: string) => {
      stopStreaming();
      stopSpeaking();
      setEditingMessageId(null);
      setEditingText('');
      setErrorMessage(null);
      setLastFailedPrompt(null);
      setActiveConversationId(convId);

      if (user) {
        setLoadingMessages(true);
        try {
          const loaded = await loadCloudMessages(user.uid, convId);
          setMessages(loaded);
        } catch {
          setErrorMessage('Could not load this conversation. Please try again.');
        } finally {
          setLoadingMessages(false);
        }
      } else {
        const found = guestConversationsRef.current.find((c) => c.id === convId);
        setMessages(found?.messages ?? []);
      }
    },
    [stopSpeaking, stopStreaming, user]
  );

  /* ---------- Auth handlers ---------- */
  const handleSignIn = useCallback(async () => {
    setSigningIn(true);
    setErrorMessage(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setErrorMessage('Sign-in could not be completed. Please try again.');
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    stopStreaming();
    try {
      await signOutUser();
    } catch {
      setErrorMessage('Could not sign out cleanly. Please refresh the page.');
    }
  }, [stopStreaming]);

  /* ---------- Clear chat & Delete conversation ---------- */
  const handleConfirmClearChat = useCallback(async () => {
    setClearDialogOpen(false);
    stopStreaming();
    stopSpeaking();
    setEditingMessageId(null);
    setEditingText('');
    setErrorMessage(null);
    setLastFailedPrompt(null);

    if (!activeConversationId) {
      setMessages([]);
      return;
    }

    if (user) {
      try {
        await clearCloudConversationMessages(user.uid, activeConversationId, copy.untitledChat);
        setMessages([]);
        setConversations((prev) =>
          prev
            .map((c) =>
              c.id === activeConversationId
                ? { ...c, title: copy.untitledChat, messageCount: 0, updatedAt: Date.now() }
                : c
            )
            .sort((a, b) => b.updatedAt - a.updatedAt)
        );
      } catch {
        setErrorMessage('Could not clear this chat. Please try again.');
      }
    } else {
      setMessages([]);
      upsertGuestConversation(activeConversationId, [], copy.untitledChat, language);
    }
  }, [activeConversationId, copy.untitledChat, language, stopSpeaking, stopStreaming, upsertGuestConversation, user]);

  const handleConfirmDeleteConversation = useCallback(async () => {
    const targetId = pendingDeleteId;
    setPendingDeleteId(null);
    if (!targetId) return;

    if (targetId === activeConversationId) {
      stopStreaming();
      setActiveConversationId(null);
      setMessages([]);
    }

    if (user) {
      try {
        await deleteCloudConversation(user.uid, targetId);
        setConversations((prev) => prev.filter((c) => c.id !== targetId));
      } catch {
        setErrorMessage('Could not delete this conversation. Please try again.');
      }
    } else {
      const nextList = guestConversationsRef.current.filter((c) => c.id !== targetId);
      guestConversationsRef.current = nextList;
      saveGuestConversations(nextList);
      setConversations(nextList);
    }
  }, [activeConversationId, pendingDeleteId, stopStreaming, user]);

  /* ---------- Send message + SSE streaming ---------- */
  const sendMessage = useCallback(
    async (
      rawText: string,
      options?: {
        overrideImage?: AttachedImage | null;
        baseMessages?: ChatMessage[];
        deletedIds?: string[];
      }
    ): Promise<string> => {
      const imageToSend =
        options?.overrideImage !== undefined ? options.overrideImage : attachedImage;
      const baseHistory = options?.baseMessages ?? messages;
      const deletedIds = options?.deletedIds ?? [];
      const prompt = rawText.trim() || (imageToSend ? copy.photoPromptDefault : '');
      if ((!prompt && !imageToSend) || isStreaming) return '';

      stopListening();
      stopSpeaking();
      setEditingMessageId(null);
      setEditingText('');
      setErrorMessage(null);
      setLastFailedPrompt(null);
      if (options?.overrideImage === undefined && !options?.baseMessages) {
        setInputValue('');
        setAttachedImage(null);
      }

      let convId = activeConversationId;
      const isNewConversation = !convId;
      const isFirstMessage = baseHistory.length === 0;
      const derivedTitle = isFirstMessage
        ? generateChatTitle(prompt, copy.untitledChat)
        : conversations.find((c) => c.id === convId)?.title || copy.untitledChat;

      if (!convId) {
        convId = createClientId('conv');
        setActiveConversationId(convId);
      }
      const targetConvId = convId;

      const userMessage: ChatMessage = {
        id: createClientId('msg'),
        role: 'user',
        content: prompt,
        ...(imageToSend
          ? {
              image: {
                dataUrl: imageToSend.dataUrl,
                mimeType: imageToSend.mimeType,
                name: imageToSend.name,
              },
            }
          : {}),
        createdAt: Date.now(),
      };
      const assistantPlaceholderId = createClientId('msg');
      const assistantPlaceholder: ChatMessage = {
        id: assistantPlaceholderId,
        role: 'assistant',
        content: '',
        createdAt: Date.now() + 1,
      };

      const historyForApi = [...baseHistory, userMessage]
        .filter((m) => !m.error && (m.content.trim().length > 0 || m.image))
        .map((m, idx, arr) => {
          // Attach binary image payload only for the latest turn to keep follow-up requests fast
          if (idx === arr.length - 1 && imageToSend && m.role === 'user') {
            return {
              role: m.role,
              content: m.content,
              image: {
                mimeType: imageToSend.mimeType,
                base64: imageToSend.base64,
              },
            };
          }
          return { role: m.role, content: m.content };
        });

      const nextMessagesWithUser = [...baseHistory, userMessage];
      setMessages([...nextMessagesWithUser, assistantPlaceholder]);
      setIsStreaming(true);

      // Update sidebar immediately for instant feedback
      const now = Date.now();
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === targetConvId);
        const updatedConv: Conversation = exists
          ? {
              ...prev.find((c) => c.id === targetConvId)!,
              title: isFirstMessage ? derivedTitle : prev.find((c) => c.id === targetConvId)!.title,
              messageCount: nextMessagesWithUser.length,
              updatedAt: now,
            }
          : {
              id: targetConvId,
              title: derivedTitle,
              language,
              messageCount: nextMessagesWithUser.length,
              createdAt: now,
              updatedAt: now,
            };
        return [updatedConv, ...prev.filter((c) => c.id !== targetConvId)].sort(
          (a, b) => b.updatedAt - a.updatedAt
        );
      });

      // Persist conversation + user message in the background so AI streaming starts immediately
      const cloudPrepPromise: Promise<boolean> = user
        ? (async () => {
            try {
              if (isNewConversation) {
                await createCloudConversation(user.uid, targetConvId, derivedTitle, language);
              } else if (deletedIds.length > 0) {
                await deleteCloudMessagesByIds(user.uid, targetConvId, deletedIds);
              }
              await appendCloudMessage(
                user.uid,
                targetConvId,
                userMessage,
                nextMessagesWithUser.length,
                isFirstMessage ? derivedTitle : undefined
              );
              return true;
            } catch {
              return false;
            }
          })()
        : Promise.resolve(false);

      if (!user) {
        upsertGuestConversation(targetConvId, nextMessagesWithUser, derivedTitle, language);
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      let streamedText = '';

      const processFrame = (frame: string) => {
        const line = frame
          .split('\n')
          .find((l) => l.startsWith('data:'));
        if (!line) return;

        const payloadStr = line.slice(5).trim();
        if (!payloadStr) return;

        let event: { type?: string; text?: string; error?: string };
        try {
          event = JSON.parse(payloadStr);
        } catch {
          return;
        }

        if (event.type === 'delta' && event.text) {
          streamedText += event.text;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantPlaceholderId
                ? { ...m, content: streamedText }
                : m
            )
          );
        } else if (event.type === 'error') {
          throw new Error(event.error || 'Failed to generate a reply.');
        }
      };

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: historyForApi, language }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errorJson = await response.json().catch(() => null);
          throw new Error(errorJson?.error || 'Could not reach AIVANTA right now.');
        }

        const reader = response.body?.getReader();
        if (!reader) {
          throw new Error('Streaming response is unavailable in this browser.');
        }

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            processFrame(frame);
          }
        }

        if (buffer.trim()) {
          processFrame(buffer);
        }

        if (!streamedText.trim()) {
          throw new Error('No reply was received from AIVANTA. Please try again.');
        }

        const finalAssistantMsg: ChatMessage = {
          id: assistantPlaceholderId,
          role: 'assistant',
          content: streamedText,
          createdAt: Date.now(),
        };

        const finalList = [...nextMessagesWithUser, finalAssistantMsg];
        setMessages(finalList);

        if (user) {
          const ready = await cloudPrepPromise;
          if (ready) {
            await appendCloudMessage(user.uid, targetConvId, finalAssistantMsg, finalList.length).catch(() => {});
          }
          setConversations((prev) =>
            prev
              .map((c) =>
                c.id === targetConvId
                  ? { ...c, messageCount: finalList.length, updatedAt: Date.now() }
                  : c
              )
              .sort((a, b) => b.updatedAt - a.updatedAt)
          );
        } else {
          upsertGuestConversation(targetConvId, finalList, derivedTitle, language);
        }

        return streamedText;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          if (streamedText.trim()) {
            const partialMsg: ChatMessage = {
              id: assistantPlaceholderId,
              role: 'assistant',
              content: streamedText,
              createdAt: Date.now(),
            };
            const partialList = [...nextMessagesWithUser, partialMsg];
            setMessages(partialList);
            if (user) {
              const ready = await cloudPrepPromise;
              if (ready) {
                await appendCloudMessage(user.uid, targetConvId, partialMsg, partialList.length).catch(() => {});
              }
            } else {
              upsertGuestConversation(targetConvId, partialList, derivedTitle, language);
            }
          } else {
            setMessages(nextMessagesWithUser);
          }
        } else {
          const message =
            err instanceof Error ? err.message : 'Something went wrong. Please try again.';
          setMessages(nextMessagesWithUser);
          setErrorMessage(message);
          setLastFailedPrompt(prompt);
        }
        return '';
      } finally {
        abortControllerRef.current = null;
        setIsStreaming(false);
      }
    },
    [
      activeConversationId,
      attachedImage,
      conversations,
      copy.photoPromptDefault,
      copy.untitledChat,
      isStreaming,
      language,
      messages,
      stopListening,
      stopSpeaking,
      upsertGuestConversation,
      user,
    ]
  );

  const handleStartEdit = useCallback((msg: ChatMessage) => {
    setEditingMessageId(msg.id);
    setEditingText(msg.content);
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditingMessageId(null);
    setEditingText('');
  }, []);

  const handleSubmitEdit = useCallback(
    (targetMsg: ChatMessage, msgIndex: number) => {
      const trimmed = editingText.trim();
      if (!trimmed && !targetMsg.image) return;
      const baseMessages = messages.slice(0, msgIndex);
      const deletedIds = messages.slice(msgIndex).map((m) => m.id);

      let overrideImage: AttachedImage | null = null;
      if (targetMsg.image?.dataUrl) {
        const commaIdx = targetMsg.image.dataUrl.indexOf(',');
        if (commaIdx >= 0) {
          overrideImage = {
            dataUrl: targetMsg.image.dataUrl,
            base64: targetMsg.image.dataUrl.slice(commaIdx + 1),
            mimeType: targetMsg.image.mimeType,
            name: targetMsg.image.name,
          };
        }
      }

      void sendMessage(trimmed, {
        baseMessages,
        deletedIds,
        overrideImage,
      });
    },
    [editingText, messages, sendMessage]
  );

  const handleVoiceModeTurn = useCallback(
    (spokenText: string) => sendMessage(spokenText, { overrideImage: null }),
    [sendMessage]
  );

  const handleVoiceModeSpeak = useCallback(
    (text: string, onEnd: () => void) => {
      void playNaturalVoice(text, null, onEnd);
    },
    [playNaturalVoice]
  );

  const handleOpenCodeStudio = useCallback((initial?: CodeStudioInitialPayload | null) => {
    stopListening();
    stopSpeaking();
    setCodeStudioInitial(initial ?? null);
    setCodeStudioOpen(true);
  }, [stopListening, stopSpeaking]);

  const handleCopyMessage = useCallback(async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMessageId(id);
      setTimeout(() => setCopiedMessageId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // clipboard unavailable
    }
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(inputValue);
    }
  };

  const activeConversation = conversations.find((c) => c.id === activeConversationId);
  const hasMessages = messages.length > 0;
  const isBn = language === 'bn';

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden bg-white text-slate-900">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        copy={copy}
        language={language}
        onSelectLanguage={handleLanguageChange}
        conversations={conversations}
        activeConversationId={activeConversationId}
        loadingHistory={loadingHistory}
        onNewChat={handleNewChat}
        onOpenCodeStudio={() => handleOpenCodeStudio(null)}
        onSelectConversation={handleSelectConversation}
        onRequestDeleteConversation={(id) => setPendingDeleteId(id)}
        user={user}
        authReady={authReady}
        signingIn={signingIn}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      {/* Main chat pane */}
      <div className="flex-1 min-w-0 flex flex-col h-full bg-white">
        {/* Compact sticky top bar (56px, well under 15% mobile viewport cap) */}
        <header className="h-14 shrink-0 px-3 sm:px-5 border-b border-slate-200/80 bg-white/90 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-1 flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              aria-label={copy.openMenuAria}
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="lg:hidden shrink-0">
              <AivantaLogo size="sm" />
            </div>

            <div className="hidden lg:flex items-center gap-2 min-w-0">
              <span className="text-sm font-semibold text-slate-900 truncate max-w-md">
                {activeConversation?.title || copy.untitledChat}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenCodeStudio(null)}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-xs sm:text-sm font-medium text-sky-700 hover:bg-sky-100 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                isBn ? 'font-[var(--font-bn)]' : ''
              }`}
              aria-label={isBn ? 'কোড এডিটর খুলুন' : 'Open Code Studio'}
              title={isBn ? 'কোড এডিটর' : 'Code Studio'}
            >
              <Code2 className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{isBn ? 'কোড এডিটর' : 'Code Studio'}</span>
            </button>

            <ProjectDownloadButton language={language} compact />

            {hasMessages && (
              <button
                type="button"
                onClick={() => setClearDialogOpen(true)}
                disabled={isStreaming}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  isBn ? 'font-[var(--font-bn)]' : ''
                }`}
                aria-label={copy.clearChat}
              >
                <Eraser className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">{copy.clearChat}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNewChat}
              className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-sky-600 hover:bg-sky-50 transition-colors cursor-pointer shrink-0"
              aria-label={copy.newChat}
              title={copy.newChat}
            >
              <MessageSquarePlus className="h-5 w-5" />
            </button>
          </div>
        </header>

        <OfflineIndicator language={language} />

        {/* Scrollable chat feed */}
        <main className="flex-1 overflow-y-auto overscroll-contain">
          {loadingMessages ? (
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-5">
              <div className="flex justify-end">
                <div className="h-12 w-48 rounded-3xl bg-sky-100/80 animate-pulse" />
              </div>
              <div className="flex justify-start">
                <div className="h-24 w-72 sm:w-96 rounded-3xl bg-slate-100 animate-pulse" />
              </div>
            </div>
          ) : !hasMessages ? (
            <WelcomeScreen
              copy={copy}
              language={language}
              onSelectLanguage={handleLanguageChange}
              onSelectPrompt={(prompt) => void sendMessage(prompt)}
            />
          ) : (
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
              {messages.map((msg, msgIndex) => {
                const isUser = msg.role === 'user';
                const msgIsBn = containsBengali(msg.content);

                if (isUser) {
                  const isEditingThis = editingMessageId === msg.id;
                  return (
                    <div key={msg.id} className="flex flex-col items-end gap-1">
                      <div
                        className={`${
                          isEditingThis ? 'w-full sm:max-w-[78%]' : 'max-w-[88%] sm:max-w-[78%]'
                        } rounded-3xl rounded-br-md bg-sky-600 text-white px-4 sm:px-5 py-3 shadow-xs space-y-2.5 ${
                          msgIsBn ? 'font-[var(--font-bn)] leading-[1.75]' : 'leading-relaxed'
                        }`}
                      >
                        {msg.image?.dataUrl && (
                          <img
                            src={msg.image.dataUrl}
                            alt={msg.image.name || copy.photoUploadedLabel}
                            className="rounded-2xl max-h-64 w-auto object-cover border border-white/20"
                          />
                        )}
                        {isEditingThis ? (
                          <div className="space-y-2.5">
                            <textarea
                              value={editingText}
                              onChange={(e) => setEditingText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') {
                                  handleCancelEdit();
                                } else if (e.key === 'Enter' && !e.shiftKey) {
                                  e.preventDefault();
                                  handleSubmitEdit(msg, msgIndex);
                                }
                              }}
                              rows={3}
                              autoFocus
                              aria-label={isBn ? 'বার্তা এডিট করুন' : 'Edit message'}
                              className="w-full rounded-2xl bg-white/15 border border-white/30 px-3 py-2 text-[15px] text-white placeholder:text-sky-100 focus:outline-none focus:ring-2 focus:ring-white/60 resize-none leading-relaxed"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={handleCancelEdit}
                                className="min-h-[34px] px-3 rounded-xl bg-white/15 text-xs font-medium text-white hover:bg-white/25 cursor-pointer"
                              >
                                {copy.cancel}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSubmitEdit(msg, msgIndex)}
                                disabled={!editingText.trim() && !msg.image}
                                className="min-h-[34px] px-3.5 rounded-xl bg-white text-sky-700 text-xs font-semibold hover:bg-sky-50 disabled:opacity-50 cursor-pointer"
                              >
                                {isBn ? 'সংরক্ষণ ও পাঠান' : 'Save & Send'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-[15px] whitespace-pre-wrap break-words">
                            {msg.content}
                          </p>
                        )}
                      </div>

                      {!isEditingThis && !isStreaming && (
                        <button
                          type="button"
                          onClick={() => handleStartEdit(msg)}
                          className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-sky-700 transition-colors cursor-pointer px-1.5 py-0.5"
                          aria-label={isBn ? 'বার্তা এডিট করুন' : 'Edit message'}
                        >
                          <Pencil className="h-3 w-3" />
                          <span>{isBn ? 'এডিট' : 'Edit'}</span>
                        </button>
                      )}
                    </div>
                  );
                }

                const isEmptyStreaming = isStreaming && !msg.content;

                return (
                  <div key={msg.id} className="flex items-start gap-2.5 sm:gap-3">
                    <div className="mt-1 shrink-0 hidden sm:block">
                      <AivantaLogo size="sm" showWordmark={false} />
                    </div>
                    <div className="min-w-0 max-w-[94%] sm:max-w-[84%]">
                      <div className="rounded-3xl rounded-bl-md bg-slate-50 border border-slate-200/80 px-4 sm:px-5 py-3.5">
                        {isEmptyStreaming ? (
                          <div className="flex items-center gap-2 py-1 text-sm text-slate-500">
                            <span className="inline-flex gap-1" aria-hidden="true">
                              <span className="h-1.5 w-1.5 rounded-full bg-sky-500 animate-bounce [animation-delay:-0.2s]" />
                              <span className="h-1.5 w-1.5 rounded-full bg-sky-500 animate-bounce [animation-delay:-0.1s]" />
                              <span className="h-1.5 w-1.5 rounded-full bg-sky-500 animate-bounce" />
                            </span>
                            <span className={isBn ? 'font-[var(--font-bn)]' : ''}>
                              {copy.thinking}
                            </span>
                          </div>
                        ) : (
                          <MarkdownMessage
                            content={msg.content}
                            onEditCode={(codeText, codeLang) =>
                              handleOpenCodeStudio({ code: codeText, language: codeLang })
                            }
                          />
                        )}
                      </div>

                      {msg.content && !isEmptyStreaming && (
                        <div className="flex items-center gap-4 mt-1.5 px-1.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(msg.id, msg.content)}
                            className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-sky-700 transition-colors cursor-pointer py-0.5"
                          >
                            {copiedMessageId === msg.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-sky-600" />
                                <span className="text-sky-700">{copy.copied}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>{copy.copy}</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSpeakMessage(msg.id, msg.content)}
                            className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-sky-700 transition-colors cursor-pointer py-0.5"
                          >
                            {loadingTtsMessageId === msg.id ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />
                                <span className="text-sky-700">{isBn ? 'প্রস্তুত হচ্ছে…' : 'Loading…'}</span>
                              </>
                            ) : speakingMessageId === msg.id ? (
                              <>
                                <Square className="h-3 w-3 fill-sky-600 text-sky-600" />
                                <span className="text-sky-700">{copy.stopAudio}</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="h-3.5 w-3.5" />
                                <span>{copy.listen}</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {errorMessage && (
                <div
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm"
                  role="alert"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                    <span className="leading-relaxed">{errorMessage}</span>
                  </div>
                  {lastFailedPrompt && (
                    <button
                      type="button"
                      onClick={() => void sendMessage(lastFailedPrompt)}
                      className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white border border-rose-200 text-rose-700 text-xs font-medium hover:bg-rose-100/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {copy.retry}
                    </button>
                  )}
                </div>
              )}

              <div ref={messagesEndRef} className="h-2" />
            </div>
          )}
        </main>

        {/* Bottom thumb-friendly composer */}
        <footer className="shrink-0 px-3 sm:px-6 pt-2 pb-safe bg-gradient-to-t from-white via-white to-white/85">
          <div className="max-w-3xl mx-auto">
            {attachedImage && (
              <div className="mb-2 px-1 flex items-center gap-2.5">
                <div className="relative inline-block">
                  <img
                    src={attachedImage.dataUrl}
                    alt={attachedImage.name || copy.photoUploadedLabel}
                    className="h-16 w-16 rounded-2xl object-cover border border-sky-200 shadow-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setAttachedImage(null)}
                    aria-label={copy.removePhoto}
                    className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-slate-900 text-white flex items-center justify-center hover:bg-slate-700 cursor-pointer shadow-xs"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex flex-col items-start gap-1">
                  <span className={`text-xs text-slate-500 ${isBn ? 'font-[var(--font-bn)]' : ''}`}>
                    {copy.photoUploadedLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPhotoEditorOpen(true)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-xs font-medium text-sky-700 hover:bg-sky-100 cursor-pointer ${
                      isBn ? 'font-[var(--font-bn)]' : ''
                    }`}
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    <span>{isBn ? 'ছবি এডিট করুন' : 'Edit photo'}</span>
                  </button>
                </div>
              </div>
            )}

            {isListening && (
              <div className={`mb-2 px-2 text-xs font-medium text-sky-700 flex items-center gap-2 ${isBn ? 'font-[var(--font-bn)]' : ''}`}>
                <Mic className="h-3.5 w-3.5 text-rose-600" />
                <span>{copy.voiceListening}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(inputValue);
              }}
              className="flex items-end gap-1 sm:gap-1.5 p-1.5 rounded-3xl border border-slate-200 bg-white shadow-sm focus-within:border-sky-400 focus-within:ring-4 focus-within:ring-sky-50 transition-all"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handlePhotoSelect(e)}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isStreaming}
                className="h-11 w-11 shrink-0 rounded-full text-slate-500 hover:text-sky-600 hover:bg-sky-50 disabled:opacity-50 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                aria-label={copy.attachPhoto}
                title={copy.attachPhoto}
              >
                <ImagePlus className="h-5 w-5" />
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={copy.placeholder}
                disabled={isStreaming}
                aria-label={copy.placeholder}
                className={`flex-1 max-h-[152px] min-h-[40px] py-2.5 bg-transparent resize-none text-[15px] text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:opacity-60 leading-relaxed ${
                  containsBengali(inputValue) || isBn ? 'font-[var(--font-bn)]' : ''
                }`}
              />

              <button
                type="button"
                onClick={handleToggleVoice}
                disabled={isStreaming}
                className={`h-11 w-11 shrink-0 rounded-full flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  isListening
                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                    : 'text-slate-500 hover:text-sky-600 hover:bg-sky-50'
                }`}
                aria-label={isListening ? copy.voiceStop : copy.voiceStart}
                title={isListening ? copy.voiceStop : copy.voiceStart}
              >
                {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  stopListening();
                  stopSpeaking();
                  setVoiceModeOpen(true);
                }}
                disabled={isStreaming}
                className="h-11 w-11 shrink-0 rounded-full text-sky-600 bg-sky-50 hover:bg-sky-100 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                aria-label={isBn ? 'লাইভ ভয়েস চ্যাট' : 'Live voice mode'}
                title={isBn ? 'লাইভ ভয়েস চ্যাট' : 'Live voice mode'}
              >
                <AudioLines className="h-5 w-5" />
              </button>

              {isStreaming ? (
                <button
                  type="button"
                  onClick={stopStreaming}
                  className="h-11 w-11 shrink-0 rounded-full bg-slate-900 text-white flex items-center justify-center hover:bg-slate-800 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  aria-label={copy.stop}
                  title={copy.stop}
                >
                  <Square className="h-4 w-4 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!inputValue.trim() && !attachedImage}
                  className="h-11 w-11 shrink-0 rounded-full bg-sky-600 text-white flex items-center justify-center hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-400 active:scale-95 transition-all cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  aria-label={copy.send}
                  title={copy.send}
                >
                  <ArrowUp className="h-5 w-5" strokeWidth={2.5} />
                </button>
              )}
            </form>

            <p
              className={`text-center text-[11px] text-slate-400 mt-2 hidden sm:block ${
                isBn ? 'font-[var(--font-bn)]' : ''
              }`}
            >
              {copy.disclaimer}
            </p>
          </div>
        </footer>
      </div>

      {/* Confirm Clear Chat Modal */}
      <ConfirmDialog
        open={clearDialogOpen}
        title={copy.clearModalTitle}
        body={copy.clearModalBody}
        confirmLabel={copy.confirmClear}
        cancelLabel={copy.cancel}
        destructive
        onConfirm={() => void handleConfirmClearChat()}
        onCancel={() => setClearDialogOpen(false)}
      />

      {/* Confirm Delete Conversation Modal */}
      <ConfirmDialog
        open={Boolean(pendingDeleteId)}
        title={copy.deleteModalTitle}
        body={copy.deleteModalBody}
        confirmLabel={copy.confirmDelete}
        cancelLabel={copy.cancel}
        destructive
        onConfirm={() => void handleConfirmDeleteConversation()}
        onCancel={() => setPendingDeleteId(null)}
      />

      {/* Built-in Photo Editor Modal */}
      <PhotoEditorModal
        open={photoEditorOpen}
        image={attachedImage}
        language={language}
        onApply={(updated) => {
          setAttachedImage(updated);
          setPhotoEditorOpen(false);
        }}
        onCancel={() => setPhotoEditorOpen(false)}
      />

      {/* Hands-Free Live Voice Mode Modal */}
      <VoiceModeModal
        open={voiceModeOpen}
        language={language}
        voiceName={voiceName}
        onSelectVoice={handleSelectVoice}
        onSendTurn={handleVoiceModeTurn}
        onSpeakText={handleVoiceModeSpeak}
        onStopSpeaking={stopSpeaking}
        onClose={() => {
          stopSpeaking();
          setVoiceModeOpen(false);
        }}
      />

      {/* AI Code Studio Modal */}
      <CodeStudioModal
        open={codeStudioOpen}
        uiLanguage={language}
        initialPayload={codeStudioInitial}
        onClose={() => setCodeStudioOpen(false)}
      />
    </div>
  );
}
