import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const CONFIG_PATH = process.env.CONFIG_FILE
  || path.join(os.homedir(), '.looker-api-app', 'config.json');

function ensureDir(p) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
}

export function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('[configStore] failed to read config:', e.message);
  }
  return defaultsFromEnv();
}

export function saveConfig(next) {
  ensureDir(CONFIG_PATH);
  const merged = { ...loadConfig(), ...next, updatedAt: new Date().toISOString() };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}

export function getConfigPath() {
  return CONFIG_PATH;
}

export function defaultsFromEnv() {
  return {
    gcp: {
      projectId: process.env.GCP_PROJECT_ID || '',
      location: process.env.GCP_LOCATION || 'us-central1',
      adcPath: process.env.GOOGLE_APPLICATION_CREDENTIALS || '',
    },
    looker: {
      baseUrl: process.env.LOOKERSDK_BASE_URL || '',
      clientId: process.env.LOOKERSDK_CLIENT_ID || '',
      clientSecret: process.env.LOOKERSDK_CLIENT_SECRET || '',
      apiVersion: process.env.LOOKERSDK_API_VERSION || '4.0',
      verifySsl: process.env.LOOKERSDK_VERIFY_SSL !== 'false',
      embedSecret: process.env.LOOKER_EMBED_SECRET || '',
    },
    bigquery: {
      dataset: process.env.BQ_DEFAULT_DATASET || '',
      table: process.env.BQ_DEFAULT_TABLE || '',
    },
    conversational: {
      apiHost: process.env.CA_API_HOST || 'https://geminidataanalytics.googleapis.com',
      explores: [],
      systemInstructions:
        'You are a trusted BI analyst. Always cite which Explore and fields you used.',
    },
    updatedAt: null,
  };
}
