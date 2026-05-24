import { GoogleAuth } from 'google-auth-library';
import { loadConfig } from './configStore.js';

const SCOPES = ['https://www.googleapis.com/auth/cloud-platform'];

let _auth = null;
function getAuth() {
  if (_auth) return _auth;
  const cfg = loadConfig();
  if (cfg.gcp.adcPath) {
    process.env.GOOGLE_APPLICATION_CREDENTIALS = cfg.gcp.adcPath;
  }
  _auth = new GoogleAuth({ scopes: SCOPES });
  return _auth;
}

async function authedFetch(url, init = {}) {
  const client = await getAuth().getClient();
  const token = await client.getAccessToken();
  const headers = {
    ...(init.headers || {}),
    Authorization: `Bearer ${token.token || token}`,
    'Content-Type': 'application/json',
  };
  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  let body;
  try { body = text ? JSON.parse(text) : {}; } catch { body = { raw: text }; }
  if (!res.ok) {
    const err = new Error(body?.error?.message || `Upstream ${res.status}`);
    err.status = res.status;
    err.code = body?.error?.status || 'upstream_error';
    err.details = body;
    throw err;
  }
  return body;
}

function locationBase() {
  const cfg = loadConfig();
  const project = cfg.gcp.projectId;
  const location = cfg.gcp.location || 'us-central1';
  const host = cfg.conversational.apiHost || 'https://geminidataanalytics.googleapis.com';
  if (!project) {
    const err = new Error('GCP project id is not configured.');
    err.status = 400;
    err.code = 'gcp_not_configured';
    throw err;
  }
  return { host, project, location, parent: `projects/${project}/locations/${location}` };
}

function buildChatBody({ history, message, explores, systemInstructions, options }) {
  const cfg = loadConfig();
  const inlineContext = {
    system_instruction: systemInstructions || cfg.conversational.systemInstructions || '',
    datasource_references: {
      looker: {
        explore_references: (explores || cfg.conversational.explores || []).map((e) => ({
          looker_instance_uri: cfg.looker.baseUrl,
          lookml_model: e.model,
          explore: e.explore,
        })),
      },
    },
    options: {
      analysis: { python: { enabled: options?.codeInterpreter !== false } },
      chart: { image: { enabled: options?.charts !== false } },
    },
  };

  const { parent } = locationBase();
  return {
    parent,
    messages: [
      ...(history || []).map((h) => ({
        user_message: h.role === 'user' ? { text: h.text } : undefined,
        system_message: h.role === 'assistant' ? { text: h.text } : undefined,
      })).filter((m) => m.user_message || m.system_message),
      { user_message: { text: message } },
    ],
    inline_context: inlineContext,
  };
}

// Synchronous (non-streaming) chat turn.
export async function chatTurn({ history, message, explores, systemInstructions, options }) {
  const { host, parent } = locationBase();
  const body = buildChatBody({ history, message, explores, systemInstructions, options });
  const url = `${host}/v1beta/${parent}:chat`;
  return authedFetch(url, { method: 'POST', body: JSON.stringify(body) });
}

// Streaming chat turn (SSE). Returns an async iterator of parsed JSON chunks.
export async function* chatTurnStream({ history, message, explores, systemInstructions, options }) {
  const { host, parent } = locationBase();
  const body = buildChatBody({ history, message, explores, systemInstructions, options });
  const url = `${host}/v1beta/${parent}:chat?alt=sse`;

  const client = await getAuth().getClient();
  const token = await client.getAccessToken();
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token.token || token}`,
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => '');
    const err = new Error(`Upstream ${res.status}: ${text.slice(0, 400)}`);
    err.status = res.status;
    throw err;
  }

  const reader = res.body.getReader();
  const dec = new TextDecoder('utf-8');
  let buf = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line || line.startsWith(':')) continue;
      if (line.startsWith('data:')) {
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') return;
        try { yield JSON.parse(payload); } catch { yield { raw: payload }; }
      }
    }
  }
}

export async function listDataAgents() {
  const { host, parent } = locationBase();
  const url = `${host}/v1beta/${parent}/dataAgents`;
  return authedFetch(url, { method: 'GET' });
}

export async function createDataAgent({ agentId, displayName, description, systemInstructions, explores }) {
  const { host, parent } = locationBase();
  const cfg = loadConfig();
  const url = `${host}/v1beta/${parent}/dataAgents?dataAgentId=${encodeURIComponent(agentId)}`;
  const body = {
    name: `${parent}/dataAgents/${agentId}`,
    description: description || '',
    display_name: displayName || agentId,
    data_analytics_agent: {
      published_context: {
        system_instruction: systemInstructions || cfg.conversational.systemInstructions || '',
        datasource_references: {
          looker: {
            explore_references: (explores || []).map((e) => ({
              looker_instance_uri: cfg.looker.baseUrl,
              lookml_model: e.model,
              explore: e.explore,
            })),
          },
        },
      },
    },
  };
  return authedFetch(url, { method: 'POST', body: JSON.stringify(body) });
}

export async function deleteDataAgent(agentId) {
  const { host, parent } = locationBase();
  const url = `${host}/v1beta/${parent}/dataAgents/${encodeURIComponent(agentId)}`;
  return authedFetch(url, { method: 'DELETE' });
}

export async function pingAdc() {
  try {
    const auth = getAuth();
    const client = await auth.getClient();
    const projectId = await auth.getProjectId().catch(() => null);
    const token = await client.getAccessToken();
    return {
      ok: true,
      projectId,
      hasToken: Boolean(token?.token || token),
      credentialType: client.constructor?.name,
    };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}
