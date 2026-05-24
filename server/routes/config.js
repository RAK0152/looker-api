import { Router } from 'express';
import { loadConfig, saveConfig, getConfigPath } from '../services/configStore.js';
import { pingAdc } from '../services/conversational.js';

const router = Router();

function redact(cfg) {
  return {
    ...cfg,
    looker: {
      ...cfg.looker,
      clientSecret: cfg.looker.clientSecret ? '••••••••' : '',
      embedSecret: cfg.looker.embedSecret ? '••••••••' : '',
    },
    _path: getConfigPath(),
  };
}

router.get('/', (_req, res) => {
  res.json(redact(loadConfig()));
});

router.put('/', (req, res) => {
  const body = req.body || {};
  const existing = loadConfig();
  if (body.looker?.clientSecret === '••••••••') body.looker.clientSecret = existing.looker.clientSecret;
  if (body.looker?.embedSecret === '••••••••') body.looker.embedSecret = existing.looker.embedSecret;
  const next = saveConfig(body);
  res.json(redact(next));
});

router.post('/test', async (_req, res) => {
  const cfg = loadConfig();
  const out = { adc: await pingAdc(), looker: { ok: false }, gcp: { ok: false } };

  out.gcp.ok = Boolean(cfg.gcp.projectId);
  if (!out.gcp.ok) out.gcp.error = 'project id missing';

  try {
    const { lookerWhoAmI } = await import('../services/looker.js');
    out.looker = await lookerWhoAmI();
  } catch (e) {
    out.looker = { ok: false, error: e.message };
  }
  res.json(out);
});

export default router;
