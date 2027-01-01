export type LanguageMode =
  | 'auto'
  | 'en'
  | 'bn'
  | 'hi'
  | 'ur'
  | 'ar'
  | 'es'
  | 'fr'
  | 'de'
  | 'pt'
  | 'it'
  | 'ru'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'id'
  | 'tr'
  | 'vi'
  | 'th';

export type MessageRole = 'user' | 'assistant';

export interface AttachedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
  name?: string;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  image?: {
    dataUrl: string;
    mimeType: string;
    name?: string;
  };
  createdAt: number;
  error?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  language: LanguageMode;
  messageCount: number;
  createdAt: number;
  updatedAt: number;
  messages?: ChatMessage[];
}

export interface AuthUserInfo {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
  emailVerified: boolean;
}
