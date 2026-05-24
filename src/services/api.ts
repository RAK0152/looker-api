import type {
  AppConfig, ChatMessage, ChatPart, Dashboard, Explore, TestStatus,
  ExploreSchema, DataAgent,
} from '../types';

const BASE = '/api';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
    ...init,
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : ({} as any);
  if (!res.ok) {
    const err: any = new Error(body?.message || `Request failed: ${res.status}`);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body as T;
}

export type ChatTurnPayload = {
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  message: string;
  explores?: Array<{ model: string; explore: string }>;
  systemInstructions?: string;
  options?: { codeInterpreter?: boolean; charts?: boolean };
};

export type ChatTurnResult = {
  parts: ChatPart[];
  sources: Array<{ name: string; fields: Array<{ name: string; type: string }> }>;
  sql: string | null;
  chart: unknown;
  raw?: unknown;
};

export const api = {
  health: () => request<{ ok: boolean; service: string; ts: string }>('/health'),

  getConfig: () => request<AppConfig>('/config'),
  saveConfig: (cfg: Partial<AppConfig>) =>
    request<AppConfig>('/config', { method: 'PUT', body: JSON.stringify(cfg) }),
  testConfig: () => request<TestStatus>('/config/test', { method: 'POST' }),

  listDashboards: () => request<{ items: Dashboard[] }>('/looker/dashboards'),
  listExplores: () => request<{ items: Explore[] }>('/looker/explores'),
  exploreSchema: (model: string, explore: string) =>
    request<ExploreSchema>(`/looker/schema?model=${encodeURIComponent(model)}&explore=${encodeURIComponent(explore)}`),
  getHost: () => request<{ baseUrl: string }>('/looker/host'),
  embedUrl: (dashboardId: string, user: Record<string, unknown> = {}) =>
    request<{ url: string }>('/looker/embed-url', {
      method: 'POST',
      body: JSON.stringify({ dashboardId, type: 'dashboards', user }),
    }),

  chatTurn: (body: ChatTurnPayload) =>
    request<ChatTurnResult>('/chat/turn', { method: 'POST', body: JSON.stringify(body) }),

  // Streaming chat via SSE. Calls `onChunk` for each chunk and `onDone` at end.
  // Returns an abort handle.
  chatStream: (
    body: ChatTurnPayload,
    callbacks: {
      onChunk?: (c: ChatTurnResult) => void;
      onDone?: (final: ChatTurnResult) => void;
      onError?: (err: Error) => void;
    }
  ) => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(`${BASE}/chat/stream`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) throw new Error(`Stream failed: ${res.status}`);
        const reader = res.body.getReader();
        const dec = new TextDecoder('utf-8');
        let buf = '';
        let event: string | null = null;
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let idx;
          while ((idx = buf.indexOf('\n')) !== -1) {
            const line = buf.slice(0, idx);
            buf = buf.slice(idx + 1);
            if (!line.trim()) { event = null; continue; }
            if (line.startsWith('event:')) { event = line.slice(6).trim(); continue; }
            if (line.startsWith('data:')) {
              const payload = line.slice(5).trim();
              try {
                const data = JSON.parse(payload);
                if (event === 'error') throw new Error(data.message || 'stream error');
                if (event === 'done') callbacks.onDone?.(data);
                else callbacks.onChunk?.(data);
              } catch (e: any) {
                callbacks.onError?.(e);
              }
            }
          }
        }
      } catch (e: any) {
        if (e.name !== 'AbortError') callbacks.onError?.(e);
      }
    })();
    return { abort: () => controller.abort() };
  },

  listAgents: () => request<{ dataAgents?: DataAgent[] }>('/chat/agents'),
  createAgent: (a: {
    agentId: string; displayName: string; description?: string;
    systemInstructions?: string; explores: Array<{ model: string; explore: string }>;
  }) => request<DataAgent>('/chat/agents', { method: 'POST', body: JSON.stringify(a) }),
  deleteAgent: (agentId: string) =>
    request<{}>(`/chat/agents/${encodeURIComponent(agentId)}`, { method: 'DELETE' }),
};
