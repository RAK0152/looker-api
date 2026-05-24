import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ChatMessage } from '../types';

export type Conversation = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  explores: Array<{ model: string; explore: string }>;
  systemInstructions?: string;
  starred?: boolean;
  tokensIn?: number;
  tokensOut?: number;
};

type Ctx = {
  conversations: Conversation[];
  current: Conversation | null;
  currentId: string | null;
  newConversation: (seed?: Partial<Conversation>) => string;
  selectConversation: (id: string | null) => void;
  updateConversation: (id: string, patch: Partial<Conversation>) => void;
  appendMessage: (id: string, msg: ChatMessage) => void;
  replaceMessage: (id: string, msgId: string, patch: Partial<ChatMessage>) => void;
  deleteConversation: (id: string) => void;
  branch: (id: string, fromMsgId: string) => string;
  exportJson: (id: string) => string;
  exportTranscript: (id: string) => string;
};

const KEY = 'wipro-ca-conversations';
const KEY_CURRENT = 'wipro-ca-current-conv';

const ConversationsContext = createContext<Ctx | undefined>(undefined);

function load(): Conversation[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

function save(list: Conversation[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {}
}

const newId = () => `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

export function ConversationsProvider({ children }: { children: React.ReactNode }) {
  const [conversations, setConversations] = useState<Conversation[]>(load);
  const [currentId, setCurrentId] = useState<string | null>(
    () => localStorage.getItem(KEY_CURRENT) || null
  );

  useEffect(() => { save(conversations); }, [conversations]);
  useEffect(() => {
    if (currentId) localStorage.setItem(KEY_CURRENT, currentId);
    else localStorage.removeItem(KEY_CURRENT);
  }, [currentId]);

  const current = useMemo(
    () => conversations.find((c) => c.id === currentId) || null,
    [conversations, currentId]
  );

  const newConversation = useCallback((seed: Partial<Conversation> = {}) => {
    const now = Date.now();
    const c: Conversation = {
      id: newId(),
      title: seed.title || 'New conversation',
      createdAt: now,
      updatedAt: now,
      messages: seed.messages || [],
      explores: seed.explores || [],
      systemInstructions: seed.systemInstructions,
      starred: false,
    };
    setConversations((list) => [c, ...list]);
    setCurrentId(c.id);
    return c.id;
  }, []);

  const selectConversation = useCallback((id: string | null) => setCurrentId(id), []);

  const updateConversation = useCallback((id: string, patch: Partial<Conversation>) => {
    setConversations((list) => list.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: Date.now() } : c)));
  }, []);

  const appendMessage = useCallback((id: string, msg: ChatMessage) => {
    setConversations((list) => list.map((c) => {
      if (c.id !== id) return c;
      const messages = [...c.messages, msg];
      const title =
        c.title === 'New conversation' && msg.role === 'user' && msg.text
          ? msg.text.slice(0, 60)
          : c.title;
      return { ...c, messages, title, updatedAt: Date.now() };
    }));
  }, []);

  const replaceMessage = useCallback((id: string, msgId: string, patch: Partial<ChatMessage>) => {
    setConversations((list) => list.map((c) => {
      if (c.id !== id) return c;
      return {
        ...c,
        updatedAt: Date.now(),
        messages: c.messages.map((m) => (m.id === msgId ? { ...m, ...patch } : m)),
      };
    }));
  }, []);

  const deleteConversation = useCallback((id: string) => {
    setConversations((list) => list.filter((c) => c.id !== id));
    setCurrentId((cur) => (cur === id ? null : cur));
  }, []);

  const branch = useCallback((id: string, fromMsgId: string) => {
    const src = conversations.find((c) => c.id === id);
    if (!src) return id;
    const idx = src.messages.findIndex((m) => m.id === fromMsgId);
    const slice = idx === -1 ? src.messages : src.messages.slice(0, idx + 1);
    return newConversation({
      title: `${src.title} (branch)`,
      messages: slice,
      explores: src.explores,
      systemInstructions: src.systemInstructions,
    });
  }, [conversations, newConversation]);

  const exportJson = useCallback((id: string) => {
    const c = conversations.find((x) => x.id === id);
    return JSON.stringify(c ?? {}, null, 2);
  }, [conversations]);

  const exportTranscript = useCallback((id: string) => {
    const c = conversations.find((x) => x.id === id);
    if (!c) return '';
    return c.messages
      .map((m) => `[${m.role.toUpperCase()}]\n${m.text || ''}${m.sql ? `\n---SQL---\n${m.sql}` : ''}`)
      .join('\n\n');
  }, [conversations]);

  const value = useMemo<Ctx>(() => ({
    conversations, current, currentId, newConversation, selectConversation,
    updateConversation, appendMessage, replaceMessage, deleteConversation,
    branch, exportJson, exportTranscript,
  }), [conversations, current, currentId, newConversation, selectConversation,
       updateConversation, appendMessage, replaceMessage, deleteConversation,
       branch, exportJson, exportTranscript]);

  return <ConversationsContext.Provider value={value}>{children}</ConversationsContext.Provider>;
}

export function useConversations() {
  const ctx = useContext(ConversationsContext);
  if (!ctx) throw new Error('useConversations must be used within ConversationsProvider');
  return ctx;
}
