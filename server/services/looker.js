import { loadConfig } from './configStore.js';

// Lazily import the Looker SDK so the app can boot without the credentials
// being set yet (Configure page can still render).
let sdkCache = null;
let sdkSig = '';

export async function getLookerSDK() {
  const cfg = loadConfig();
  const sig = `${cfg.looker.baseUrl}|${cfg.looker.clientId}|${cfg.looker.apiVersion}`;
  if (sdkCache && sdkSig === sig) return sdkCache;

  if (!cfg.looker.baseUrl || !cfg.looker.clientId || !cfg.looker.clientSecret) {
    const err = new Error('Looker credentials are not configured.');
    err.status = 400;
    err.code = 'looker_not_configured';
    throw err;
  }

  const { NodeSettingsIniFile, NodeSession, Looker40SDK } = await import('@looker/sdk-node')
    .catch(async () => await import('@looker/sdk'));

  // Build settings from in-memory config (avoid reading looker.ini files).
  const settings = {
    base_url: cfg.looker.baseUrl,
    client_id: cfg.looker.clientId,
    client_secret: cfg.looker.clientSecret,
    api_version: cfg.looker.apiVersion || '4.0',
    verify_ssl: true,
    isConfigured: () => true,
    readConfig: () => ({
      base_url: cfg.looker.baseUrl,
      client_id: cfg.looker.clientId,
      client_secret: cfg.looker.clientSecret,
    }),
  };

  const session = new NodeSession(settings);
  sdkCache = new Looker40SDK(session);
  sdkSig = sig;
  return sdkCache;
}

export async function listDashboards({ limit = 50 } = {}) {
  const sdk = await getLookerSDK();
  const res = await sdk.ok(sdk.all_dashboards('id,title,description,folder,user_id'));
  return res.slice(0, limit).map((d) => ({
    id: d.id,
    title: d.title,
    description: d.description ?? '',
    folder: d.folder?.name ?? '',
  }));
}

export async function listExplores() {
  const sdk = await getLookerSDK();
  const models = await sdk.ok(sdk.all_lookml_models());
  const out = [];
  for (const m of models) {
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
  const sdk = await getLookerSDK();
  const data = await sdk.ok(sdk.lookml_model_explore(model, explore));
  return {
    name: data.name,
    label: data.label,
    description: data.description,
    fields: {
      dimensions: (data.fields?.dimensions || []).map((d) => ({
        name: d.name, label: d.label, type: d.type, description: d.description, tags: d.tags,
      })),
      measures: (data.fields?.measures || []).map((d) => ({
        name: d.name, label: d.label, type: d.type, description: d.description,
      })),
    },
    joins: (data.joins || []).map((j) => ({ name: j.name, type: j.type, relationship: j.relationship })),
  };
}

// Build a signed embed URL for a dashboard (uses LOOKER_EMBED_SECRET).
// Implementation note: this is a minimal HMAC-SHA1 signer to avoid bundling
// the full looker-embed-sdk on the server. For production use prefer
// `@looker/embed-sdk` or the official server-side signer.
import crypto from 'node:crypto';

export function signEmbedUrl({ targetPath, user }) {
  const cfg = loadConfig();
  const host = (cfg.looker.baseUrl || '').replace(/^https?:\/\//, '');
  const secret = cfg.looker.embedSecret;
  if (!host || !secret) {
    const err = new Error('Embed host / secret not configured.');
    err.status = 400;
    err.code = 'embed_not_configured';
    throw err;
  }

  const nonce = crypto.randomBytes(8).toString('hex');
  const time = Math.floor(Date.now() / 1000);
  const sessionLength = 60 * 60; // 1 hour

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
