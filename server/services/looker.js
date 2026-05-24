import crypto from 'node:crypto';
import { Agent } from 'undici';
import { loadConfig } from './configStore.js';

// Direct REST client for the Looker API. We avoid `@looker/sdk-node` because
// (a) it's a separate package not currently installed and (b) its session
// machinery hides the real network/TLS error codes behind generic wrappers.
// Node 18+ has built-in fetch; we use undici's Agent to control TLS verify
// without touching the global NODE_TLS_REJECT_UNAUTHORIZED.

let tokenCache = { token: null, expiresAt: 0, key: '' };
let insecureAgent = null;

function insecureDispatcher() {
  if (!insecureAgent) {
    insecureAgent = new Agent({ connect: { rejectUnauthorized: false } });
  }
  return insecureAgent;
}

function dispatcherFor(cfg) {
  return cfg.looker.verifySsl === false ? insecureDispatcher() : undefined;
}

function apiBase(cfg) {
  const root = (cfg.looker.baseUrl || '').replace(/\/+$/, '');
  const ver = cfg.looker.apiVersion || '4.0';
  return `${root}/api/${ver}`;
}

function cacheKey(cfg) {
  return `${cfg.looker.baseUrl}|${cfg.looker.clientId}|${cfg.looker.apiVersion}|${cfg.looker.verifySsl}`;
}

function assertCreds(cfg) {
  if (!cfg.looker.baseUrl || !cfg.looker.clientId || !cfg.looker.clientSecret) {
    const err = new Error('Looker credentials are not configured.');
    err.status = 400;
    err.code = 'looker_not_configured';
    throw err;
  }
}

// Unwrap node-fetch / undici errors so the UI can show a real cause.
export function explainLookerError(e) {
  const root = e?.cause || e;
  const code = root?.code || root?.errno || e?.code;
  const where = root?.address ? `${root.address}${root.port ? ':' + root.port : ''}` : null;
  const hints = [];
  if (code === 'ENOTFOUND') hints.push('DNS lookup failed. Check the Base URL host — typo, wrong subdomain, or VPN not connected.');
  if (code === 'ECONNREFUSED') hints.push('Connection refused at that host/port. Try adding :19999 for self-hosted Looker, or :443 for Looker-hosted.');
  if (code === 'ETIMEDOUT') hints.push('Connection timed out. Likely a firewall / VPN issue — your machine cannot reach the Looker host.');
  if (code === 'EHOSTUNREACH') hints.push('Host unreachable. Check VPN / network.');
  if (code === 'CERT_HAS_EXPIRED' || code === 'DEPTH_ZERO_SELF_SIGNED_CERT' || code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' || code === 'SELF_SIGNED_CERT_IN_CHAIN') {
    hints.push('TLS verification failed. If this is a self-hosted Looker with a self-signed certificate, turn off "Verify SSL" in Configure.');
  }
  if (code === 'EPROTO') hints.push('TLS handshake error. Check that the URL uses https:// and the port serves TLS.');
  if (e?.status === 401) hints.push('Looker rejected the credentials. Re-check Client ID and Client Secret in Admin → Users → Edit Keys.');
  if (e?.status === 404 && !code) hints.push('Endpoint not found. Check the Base URL is correct (no /login or other path appended).');
  return {
    code: code || (e?.status ? `http_${e.status}` : 'unknown'),
    message: root?.message || e?.message || String(e),
    where,
    hints,
  };
}

async function getToken() {
  const cfg = loadConfig();
  assertCreds(cfg);
  const key = cacheKey(cfg);
  const now = Date.now();
  if (tokenCache.token && tokenCache.key === key && tokenCache.expiresAt > now + 60_000) {
    return tokenCache.token;
  }

  const url = `${apiBase(cfg)}/login`;
  const form = new URLSearchParams({
    client_id: cfg.looker.clientId,
    client_secret: cfg.looker.clientSecret,
  });

  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: form,
      dispatcher: dispatcherFor(cfg),
    });
  } catch (e) {
    // Network-level failure (DNS, TCP, TLS). Surface the real cause.
    const wrapped = new Error(`Could not reach Looker at ${url}: ${e.cause?.message || e.message}`);
    wrapped.cause = e.cause || e;
    wrapped.code = 'looker_unreachable';
    throw wrapped;
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const err = new Error(`Looker login failed (${res.status}): ${text.slice(0, 300) || res.statusText}`);
    err.status = res.status;
    err.code = res.status === 401 ? 'looker_bad_credentials' : 'looker_login_failed';
    throw err;
  }

  const body = await res.json();
  if (!body.access_token) {
    const err = new Error('Looker login returned no access_token.');
    err.code = 'looker_login_no_token';
    throw err;
  }
  tokenCache = {
    token: body.access_token,
    expiresAt: now + (Number(body.expires_in) || 3600) * 1000,
    key,
  };
  return tokenCache.token;
}

async function lookerCall(method, path, { query, body } = {}) {
  const cfg = loadConfig();
  assertCreds(cfg);
  const token = await getToken();
  let url = `${apiBase(cfg)}${path}`;
  if (query) {
    const qs = new URLSearchParams(query).toString();
    if (qs) url += `?${qs}`;
  }

  let res;
  try {
    res = await fetch(url, {
      method,
      headers: {
        Authorization: `token ${token}`,
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      dispatcher: dispatcherFor(cfg),
    });
  } catch (e) {
    const wrapped = new Error(`Looker request failed: ${e.cause?.message || e.message}`);
    wrapped.cause = e.cause || e;
    wrapped.code = 'looker_unreachable';
    throw wrapped;
  }

  // Auto-retry once on 401 (token expired or rotated).
  if (res.status === 401) {
    tokenCache = { token: null, expiresAt: 0, key: '' };
    const fresh = await getToken();
    res = await fetch(url, {
      method,
      headers: {
        Authorization: `token ${fresh}`,
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      dispatcher: dispatcherFor(cfg),
    });
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const err = new Error(`Looker ${res.status} on ${method} ${path}: ${text.slice(0, 300) || res.statusText}`);
    err.status = res.status;
    err.code = `looker_http_${res.status}`;
    throw err;
  }

  if (res.status === 204) return null;
  return res.json();
}

// ---- Public surface ----------------------------------------------------

export async function lookerWhoAmI() {
  try {
    const me = await lookerCall('GET', '/user');
    return {
      ok: true,
      user: {
        id: String(me.id),
        email: me.email,
        name: me.display_name,
      },
    };
  } catch (e) {
    return { ok: false, error: e.message, details: explainLookerError(e) };
  }
}

export async function listDashboards({ limit = 50 } = {}) {
  const items = await lookerCall('GET', '/dashboards', {
    query: { fields: 'id,title,description,folder' },
  });
  return (items || []).slice(0, limit).map((d) => ({
    id: String(d.id),
    title: d.title,
    description: d.description ?? '',
    folder: d.folder?.name ?? '',
  }));
}

export async function listExplores() {
  const models = await lookerCall('GET', '/lookml_models', {
    query: { fields: 'name,label,explores' },
  });
  const out = [];
  for (const m of models || []) {
    for (const e of m.explores || []) {
      out.push({
        model: m.name,
        explore: e.name,
        label: e.label || e.name,
        description: e.description || '',
      });
    }
  }
  return out;
}

export async function exploreSchema({ model, explore }) {
  const data = await lookerCall(
    'GET',
    `/lookml_models/${encodeURIComponent(model)}/explores/${encodeURIComponent(explore)}`
  );
  return {
    name: data.name,
    label: data.label,
    description: data.description,
    fields: {
      dimensions: (data.fields?.dimensions || []).map((d) => ({
        name: d.name,
        label: d.label,
        type: d.type,
        description: d.description,
        tags: d.tags,
      })),
      measures: (data.fields?.measures || []).map((d) => ({
        name: d.name,
        label: d.label,
        type: d.type,
        description: d.description,
      })),
    },
    joins: (data.joins || []).map((j) => ({
      name: j.name,
      type: j.type,
      relationship: j.relationship,
    })),
  };
}

// HMAC-SHA1 signed embed URL builder for the Looker SSO embed flow.
export function signEmbedUrl({ targetPath, user }) {
  const cfg = loadConfig();
  const host = (cfg.looker.baseUrl || '').replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const secret = cfg.looker.embedSecret;
  if (!host || !secret) {
    const err = new Error('Embed host / secret not configured.');
    err.status = 400;
    err.code = 'embed_not_configured';
    throw err;
  }

  const nonce = crypto.randomBytes(8).toString('hex');
  const time = Math.floor(Date.now() / 1000);
  const sessionLength = 60 * 60;

  const params = {
    nonce: JSON.stringify(nonce),
    time: JSON.stringify(time),
    session_length: JSON.stringify(sessionLength),
    external_user_id: JSON.stringify(user.externalUserId || 'embed-user'),
    permissions: JSON.stringify(user.permissions || ['access_data', 'see_lookml_dashboards', 'see_user_dashboards']),
    models: JSON.stringify(user.models || ['*']),
    group_ids: JSON.stringify(user.groupIds || []),
    external_group_id: JSON.stringify(user.externalGroupId || ''),
    user_attributes: JSON.stringify(user.attributes || {}),
    access_filters: JSON.stringify({}),
    first_name: JSON.stringify(user.firstName || 'Embed'),
    last_name: JSON.stringify(user.lastName || 'User'),
    force_logout_login: JSON.stringify(true),
  };

  const stringToSign = [
    host,
    targetPath,
    params.nonce,
    params.time,
    params.session_length,
    params.external_user_id,
    params.permissions,
    params.models,
    params.group_ids,
    params.external_group_id,
    params.user_attributes,
    params.access_filters,
  ].join('\n');

  const signature = crypto
    .createHmac('sha1', secret)
    .update(stringToSign)
    .digest('base64')
    .trim();

  const query = new URLSearchParams({
    nonce,
    time: String(time),
    session_length: String(sessionLength),
    external_user_id: user.externalUserId || 'embed-user',
    permissions: JSON.stringify(user.permissions || ['access_data', 'see_lookml_dashboards', 'see_user_dashboards']),
    models: JSON.stringify(user.models || ['*']),
    group_ids: JSON.stringify(user.groupIds || []),
    external_group_id: user.externalGroupId || '',
    user_attributes: JSON.stringify(user.attributes || {}),
    access_filters: JSON.stringify({}),
    first_name: user.firstName || 'Embed',
    last_name: user.lastName || 'User',
    force_logout_login: 'true',
    signature,
  });

  return `https://${host}${targetPath}?${query.toString()}`;
}
