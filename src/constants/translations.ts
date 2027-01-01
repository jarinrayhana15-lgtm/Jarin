import { LanguageMode } from '../types/chat';

export interface LanguageOption {
  id: LanguageMode;
  label: string;
  nativeName: string;
  speechLang: string;
}

export const WORLD_LANGUAGES: LanguageOption[] = [
  { id: 'auto', label: 'Auto (All languages)', nativeName: 'Auto', speechLang: '' },
  { id: 'en', label: 'English', nativeName: 'English', speechLang: 'en-US' },
  { id: 'bn', label: 'Bengali', nativeName: 'বাংলা', speechLang: 'bn-BD' },
  { id: 'hi', label: 'Hindi', nativeName: 'हिन्दी', speechLang: 'hi-IN' },
  { id: 'ur', label: 'Urdu', nativeName: 'اردو', speechLang: 'ur-PK' },
  { id: 'ar', label: 'Arabic', nativeName: 'العربية', speechLang: 'ar-SA' },
  { id: 'es', label: 'Spanish', nativeName: 'Español', speechLang: 'es-ES' },
  { id: 'fr', label: 'French', nativeName: 'Français', speechLang: 'fr-FR' },
  { id: 'de', label: 'German', nativeName: 'Deutsch', speechLang: 'de-DE' },
  { id: 'pt', label: 'Portuguese', nativeName: 'Português', speechLang: 'pt-BR' },
  { id: 'it', label: 'Italian', nativeName: 'Italiano', speechLang: 'it-IT' },
  { id: 'ru', label: 'Russian', nativeName: 'Русский', speechLang: 'ru-RU' },
  { id: 'zh', label: 'Chinese', nativeName: '中文', speechLang: 'zh-CN' },
  { id: 'ja', label: 'Japanese', nativeName: '日本語', speechLang: 'ja-JP' },
  { id: 'ko', label: 'Korean', nativeName: '한국어', speechLang: 'ko-KR' },
  { id: 'id', label: 'Indonesian', nativeName: 'Bahasa Indonesia', speechLang: 'id-ID' },
  { id: 'tr', label: 'Turkish', nativeName: 'Türkçe', speechLang: 'tr-TR' },
  { id: 'vi', label: 'Vietnamese', nativeName: 'Tiếng Việt', speechLang: 'vi-VN' },
  { id: 'th', label: 'Thai', nativeName: 'ไทย', speechLang: 'th-TH' },
];

export const VALID_LANGUAGE_IDS = new Set<string>(WORLD_LANGUAGES.map((l) => l.id));

export function getLanguageOption(id: LanguageMode): LanguageOption {
  return WORLD_LANGUAGES.find((l) => l.id === id) || WORLD_LANGUAGES[0];
}

export function detectSpeechLocale(text: string, fallbackMode: LanguageMode): string {
  if (/[\u0980-\u09FF]/.test(text)) return 'bn-BD';
  if (/[\u0900-\u097F]/.test(text)) return 'hi-IN';
  if (/[\u0600-\u06FF]/.test(text)) return 'ar-SA';
  if (/[\u0400-\u04FF]/.test(text)) return 'ru-RU';
  if (/[\u3040-\u30FF]/.test(text)) return 'ja-JP';
  if (/[\uAC00-\uD7AF]/.test(text)) return 'ko-KR';
  if (/[\u4E00-\u9FFF]/.test(text)) return 'zh-CN';
  if (/[\u0E00-\u0E7F]/.test(text)) return 'th-TH';

  const opt = getLanguageOption(fallbackMode);
  return opt.speechLang || 'en-US';
}

export interface StarterPrompt {
  title: string;
  prompt: string;
  subtitle: string;
}

export interface UiCopy {
  newChat: string;
  clearChat: string;
  historyTitle: string;
  emptyHistory: string;
  placeholder: string;
  send: string;
  stop: string;
  thinking: string;
  copy: string;
  copied: string;
  listen: string;
  stopAudio: string;
  voiceStart: string;
  voiceStop: string;
  voiceListening: string;
  voiceUnsupported: string;
  attachPhoto: string;
  removePhoto: string;
  photoPromptDefault: string;
  photoUploadedLabel: string;
  retry: string;
  welcomeHeadline: string;
  welcomeSubtitle: string;
  signInTitle: string;
  signInButton: string;
  signInHint: string;
  signOut: string;
  syncedLabel: string;
  localLabel: string;
  clearModalTitle: string;
  clearModalBody: string;
  deleteModalTitle: string;
  deleteModalBody: string;
  cancel: string;
  confirmClear: string;
  confirmDelete: string;
  disclaimer: string;
  untitledChat: string;
  justNow: string;
  deleteChatAria: string;
  openMenuAria: string;
  closeMenuAria: string;
  languageLabel: string;
  starters: StarterPrompt[];
}

const EN_COPY: UiCopy = {
  newChat: 'New Chat',
  clearChat: 'Clear chat',
  historyTitle: 'Chat history',
  emptyHistory: 'Your conversations will appear here.',
  placeholder: 'Ask in any language, speak, or add a photo...',
  send: 'Send',
  stop: 'Stop',
  thinking: 'Thinking...',
  copy: 'Copy',
  copied: 'Copied',
  listen: 'Listen',
  stopAudio: 'Stop audio',
  voiceStart: 'Voice input',
  voiceStop: 'Stop listening',
  voiceListening: 'Listening...',
  voiceUnsupported: 'Voice input is not supported in this browser.',
  attachPhoto: 'Upload photo',
  removePhoto: 'Remove photo',
  photoPromptDefault: 'Describe and explain this photo clearly.',
  photoUploadedLabel: 'Photo attached',
  retry: 'Try again',
  welcomeHeadline: 'Hello! How can I help you today?',
  welcomeSubtitle: 'Chat in any language, speak by voice, or upload a photo for instant help.',
  signInTitle: 'Save chat history',
  signInButton: 'Sign in with Google',
  signInHint: 'Sync chats across devices securely',
  signOut: 'Sign out',
  syncedLabel: 'Cloud synced',
  localLabel: 'Saved on device',
  clearModalTitle: 'Clear this chat?',
  clearModalBody: 'All messages in the current conversation will be removed. This cannot be undone.',
  deleteModalTitle: 'Delete conversation?',
  deleteModalBody: 'This conversation and its messages will be permanently deleted from your history.',
  cancel: 'Cancel',
  confirmClear: 'Clear chat',
  confirmDelete: 'Delete',
  disclaimer: 'AIVANTA can make mistakes. Double-check important details.',
  untitledChat: 'New Chat',
  justNow: 'Just now',
  deleteChatAria: 'Delete conversation',
  openMenuAria: 'Open chat history',
  closeMenuAria: 'Close chat history',
  languageLabel: 'Language',
  starters: [
    {
      title: 'Explain a topic simply',
      subtitle: 'Clear breakdown for beginners',
      prompt: 'Explain how the internet works in simple, beginner-friendly steps.',
    },
    {
      title: 'Translate any language',
      subtitle: 'English, বাংলা, Hindi, Arabic & more',
      prompt: 'Translate "Learning something new every day keeps the mind bright" into Bengali, Hindi, and Spanish.',
    },
    {
      title: 'Write a friendly message',
      subtitle: 'Emails, notes, or replies',
      prompt: 'Help me write a polite and friendly thank-you email after a job interview.',
    },
    {
      title: 'Plan my day',
      subtitle: 'Simple study or work schedule',
      prompt: 'Create a balanced daily study schedule for a beginner learning web development.',
    },
  ],
};

const BN_COPY: UiCopy = {
  newChat: 'নতুন চ্যাট',
  clearChat: 'চ্যাট মুছুন',
  historyTitle: 'চ্যাটের ইতিহাস',
  emptyHistory: 'আপনার আগের কথোপকথনগুলো এখানে দেখা যাবে।',
  placeholder: 'যেকোনো ভাষায় লিখুন, কথা বলুন বা ছবি দিন...',
  send: 'পাঠান',
  stop: 'থামান',
  thinking: 'ভাবছি...',
  copy: 'কপি',
  copied: 'কপি হয়েছে',
  listen: 'শুনুন',
  stopAudio: 'বন্ধ করুন',
  voiceStart: 'ভয়েসে বলুন',
  voiceStop: 'শোনা থামান',
  voiceListening: 'শুনছি...',
  voiceUnsupported: 'এই ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়।',
  attachPhoto: 'ছবি যোগ করুন',
  removePhoto: 'ছবি সরান',
  photoPromptDefault: 'এই ছবিটি ভালোভাবে দেখে সহজ বাংলায় বুঝিয়ে বলো।',
  photoUploadedLabel: 'ছবি সংযুক্ত',
  retry: 'আবার চেষ্টা করুন',
  welcomeHeadline: 'নমস্কার! আজ আপনাকে কীভাবে সাহায্য করতে পারি?',
  welcomeSubtitle: 'যেকোনো ভাষায় কথা বলুন, ভয়েসে প্রশ্ন করুন বা ছবি আপলোড করে উত্তর জানুন।',
  signInTitle: 'চ্যাট সংরক্ষণ করুন',
  signInButton: 'Google দিয়ে সাইন ইন',
  signInHint: 'সব ডিভাইসে চ্যাট হিস্ট্রি সিঙ্ক করুন',
  signOut: 'সাইন আউট',
  syncedLabel: 'ক্লাউডে সংরক্ষিত',
  localLabel: 'এই ডিভাইসে সংরক্ষিত',
  clearModalTitle: 'এই চ্যাটটি মুছে ফেলবেন?',
  clearModalBody: 'বর্তমান চ্যাটের সব মেসেজ মুছে যাবে। এটি আর ফিরিয়ে আনা যাবে না।',
  deleteModalTitle: 'কথোপকথনটি ডিলিট করবেন?',
  deleteModalBody: 'এই কথোপকথন ও এর সব মেসেজ আপনার ইতিহাস থেকে স্থায়ীভাবে মুছে যাবে।',
  cancel: 'বাতিল',
  confirmClear: 'মুছে ফেলুন',
  confirmDelete: 'ডিলিট',
  disclaimer: 'AIVANTA মাঝে মাঝে ভুল করতে পারে। গুরুত্বপূর্ণ তথ্য যাচাই করে নিন।',
  untitledChat: 'নতুন চ্যাট',
  justNow: 'এইমাত্র',
  deleteChatAria: 'কথোপকথন ডিলিট করুন',
  openMenuAria: 'চ্যাটের ইতিহাস খুলুন',
  closeMenuAria: 'চ্যাটের ইতিহাস বন্ধ করুন',
  languageLabel: 'ভাষা',
  starters: [
    {
      title: 'সহজ ব্যাখ্যা জানুন',
      subtitle: 'নতুনদের জন্য ধাপে ধাপে উত্তর',
      prompt: 'ইন্টারনেট কীভাবে কাজ করে তা খুব সহজ বাংলায় ধাপে ধাপে বুঝিয়ে বলো।',
    },
    {
      title: 'যেকোনো ভাষায় অনুবাদ',
      subtitle: 'বাংলা, ইংরেজি, হিন্দি, আরবি ও আরও',
      prompt: '"প্রতিদিন নতুন কিছু শেখা মনকে উজ্জ্বল রাখে" — এই বাক্যটি ইংরেজি, হিন্দি ও আরবিতে অনুবাদ করে দাও।',
    },
    {
      title: 'সুন্দর চিঠি বা ইমেইল',
      subtitle: 'ভদ্র ও প্রাঞ্জল লেখা',
      prompt: 'চাকরির ইন্টারভিউ শেষে ধন্যবাদ জানিয়ে একটি ভদ্র ও সংক্ষিপ্ত ইমেইল লিখে দাও।',
    },
    {
      title: 'পড়ার রুটিন তৈরি',
      subtitle: 'দৈনন্দিন কাজের সহজ পরিকল্পনা',
      prompt: 'নতুনদের জন্য ওয়েব ডেভেলপমেন্ট শেখার একটি সহজ দৈনিক রুটিন তৈরি করে দাও।',
    },
  ],
};

export function getCopy(language: LanguageMode): UiCopy {
  return language === 'bn' ? BN_COPY : EN_COPY;
}

export function generateChatTitle(text: string, fallback = 'New Chat'): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return fallback;
  if (clean.length <= 44) return clean;
  return `${clean.slice(0, 44).trimEnd()}…`;
}

export function formatRelativeTime(timestampMs: number, language: LanguageMode): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  const isBn = language === 'bn';

  if (diffSec < 60) {
    return isBn ? 'এইমাত্র' : 'Just now';
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return isBn ? `${diffMin} মিনিট আগে` : `${diffMin}m ago`;
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return isBn ? `${diffHours} ঘন্টা আগে` : `${diffHours}h ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return isBn ? `${diffDays} দিন আগে` : `${diffDays}d ago`;
  }
  return new Date(timestampMs).toLocaleDateString(isBn ? 'bn-BD' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function containsBengali(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}
