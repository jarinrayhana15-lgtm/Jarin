import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { VALID_LANGUAGE_IDS } from '../constants/translations';
import { ChatMessage, Conversation, LanguageMode } from '../types/chat';
import { db, handleFirestoreError, OperationType } from './firebase';

const LOCAL_STORAGE_KEY = 'aivanta_guest_conversations_v1';
const LOCAL_LANG_KEY = 'aivanta_language_pref_v1';
const MAX_TITLE_LEN = 120;
const MAX_CONTENT_LEN = 16000;
const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;

function makeSafeId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12);
  const candidate = `${prefix}_${Date.now().toString(36)}_${randomPart}`;
  return VALID_ID_RE.test(candidate) ? candidate.slice(0, 64) : `${prefix}_${Date.now()}`;
}

export function createClientId(prefix = 'id'): string {
  return makeSafeId(prefix);
}

function clampTitle(title: string): string {
  const clean = title.trim();
  if (!clean) return 'New Chat';
  return clean.slice(0, MAX_TITLE_LEN);
}

function clampContent(content: string): string {
  const clean = content.trim();
  return clean.slice(0, MAX_CONTENT_LEN);
}

// Keep Firestore conversation doc language compliant with deployed rules (auto | en | bn)
function toFirestoreLanguage(language: LanguageMode): 'auto' | 'en' | 'bn' {
  return language === 'en' || language === 'bn' ? language : 'auto';
}

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  return Date.now();
}

/* ---------- Language preference ---------- */
export function loadSavedLanguage(): LanguageMode {
  try {
    const val = localStorage.getItem(LOCAL_LANG_KEY);
    if (val && VALID_LANGUAGE_IDS.has(val)) return val as LanguageMode;
  } catch {
    // ignore storage restrictions
  }
  return 'auto';
}

export function saveLanguagePref(lang: LanguageMode): void {
  try {
    localStorage.setItem(LOCAL_LANG_KEY, lang);
  } catch {
    // ignore storage restrictions
  }
}

/* ---------- Guest localStorage history ---------- */
export function loadGuestConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Conversation => Boolean(item && typeof item.id === 'string'))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, 50);
  } catch {
    return [];
  }
}

export function saveGuestConversations(conversations: Conversation[]): void {
  try {
    // Strip large inline image blobs from localStorage copies to prevent quota errors
    const compact = conversations.slice(0, 50).map((conv) => ({
      ...conv,
      messages: conv.messages?.map((msg) =>
        msg.image
          ? {
              ...msg,
              content: msg.content || '[Photo attached]',
              image: undefined,
            }
          : msg
      ),
    }));
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // ignore quota errors gracefully
  }
}

/* ---------- Firestore Cloud History ---------- */
export async function listCloudConversations(uid: string): Promise<Conversation[]> {
  const path = `users/${uid}/conversations`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const items: Conversation[] = snap.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        title: typeof data.title === 'string' ? data.title : 'New Chat',
        language:
          typeof data.language === 'string' && VALID_LANGUAGE_IDS.has(data.language)
            ? (data.language as LanguageMode)
            : 'auto',
        messageCount: typeof data.messageCount === 'number' ? data.messageCount : 0,
        createdAt: toMillis(data.createdAt),
        updatedAt: toMillis(data.updatedAt),
      };
    });
    return items.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createCloudConversation(
  uid: string,
  conversationId: string,
  title: string,
  language: LanguageMode
): Promise<Conversation> {
  const path = `users/${uid}/conversations/${conversationId}`;
  const safeTitle = clampTitle(title);
  try {
    await setDoc(doc(db, 'users', uid, 'conversations', conversationId), {
      ownerId: uid,
      title: safeTitle,
      language: toFirestoreLanguage(language),
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      id: conversationId,
      title: safeTitle,
      language,
      messageCount: 0,
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function loadCloudMessages(
  uid: string,
  conversationId: string
): Promise<ChatMessage[]> {
  const path = `users/${uid}/conversations/${conversationId}/messages`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(200));
    const snap = await getDocs(q);
    const msgs: ChatMessage[] = snap.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        role: data.role === 'assistant' ? 'assistant' : 'user',
        content: typeof data.content === 'string' ? data.content : '',
        createdAt: toMillis(data.createdAt),
      };
    });
    return msgs.sort((a, b) => a.createdAt - b.createdAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function appendCloudMessage(
  uid: string,
  conversationId: string,
  message: ChatMessage,
  nextCount: number,
  updatedTitle?: string
): Promise<void> {
  const msgPath = `users/${uid}/conversations/${conversationId}/messages/${message.id}`;
  // Store lightweight text note instead of raw base64 images inside Firestore documents
  const rawContent = message.image
    ? `📷 ${message.content}`.trim()
    : message.content;
  const safeContent = clampContent(rawContent);
  if (!safeContent) return;

  try {
    await setDoc(doc(db, 'users', uid, 'conversations', conversationId, 'messages', message.id), {
      ownerId: uid,
      role: message.role,
      content: safeContent,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, msgPath);
  }

  const convPath = `users/${uid}/conversations/${conversationId}`;
  try {
    const updatePayload: Record<string, unknown> = {
      messageCount: Math.min(500, Math.max(0, Math.floor(nextCount))),
      updatedAt: serverTimestamp(),
    };
    if (updatedTitle) {
      updatePayload.title = clampTitle(updatedTitle);
    }
    await updateDoc(doc(db, 'users', uid, 'conversations', conversationId), updatePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, convPath);
  }
}

export async function clearCloudConversationMessages(
  uid: string,
  conversationId: string,
  resetTitle: string
): Promise<void> {
  const msgPath = `users/${uid}/conversations/${conversationId}/messages`;
  try {
    const q = query(collection(db, msgPath), where('ownerId', '==', uid), limit(200));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const batch = writeBatch(db);
      snap.docs.forEach((docSnap) => {
        batch.delete(docSnap.ref);
      });
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, msgPath);
  }

  const convPath = `users/${uid}/conversations/${conversationId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'conversations', conversationId), {
      title: clampTitle(resetTitle),
      messageCount: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, convPath);
  }
}

export async function deleteCloudConversation(
  uid: string,
  conversationId: string
): Promise<void> {
  const msgPath = `users/${uid}/conversations/${conversationId}/messages`;
  try {
    const q = query(collection(db, msgPath), where('ownerId', '==', uid), limit(200));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const batch = writeBatch(db);
      snap.docs.forEach((docSnap) => {
        batch.delete(docSnap.ref);
      });
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, msgPath);
  }

  const convPath = `users/${uid}/conversations/${conversationId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'conversations', conversationId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, convPath);
  }
}

export async function deleteCloudMessagesByIds(
  uid: string,
  conversationId: string,
  messageIds: string[]
): Promise<void> {
  if (messageIds.length === 0) return;
  const msgPath = `users/${uid}/conversations/${conversationId}/messages`;
  try {
    const batch = writeBatch(db);
    for (const id of messageIds) {
      if (VALID_ID_RE.test(id)) {
        batch.delete(doc(db, 'users', uid, 'conversations', conversationId, 'messages', id));
      }
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, msgPath);
  }
}
