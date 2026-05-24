import { Router } from 'express';
import { listDashboards, listExplores, exploreSchema, signEmbedUrl } from '../services/looker.js';
import { loadConfig } from '../services/configStore.js';

const router = Router();

router.get('/schema', async (req, res, next) => {
  try {
    const { model, explore } = req.query;
    if (!model || !explore) {
      return res.status(400).json({ error: 'bad_request', message: 'model and explore required' });
    }
    res.json(await exploreSchema({ model, explore }));
  } catch (e) { next(e); }
});

router.get('/dashboards', async (req, res, next) => {
  try {
    const limit = Number(req.query.limit) || 50;
    const items = await listDashboards({ limit });
    res.json({ items });
  } catch (e) { next(e); }
});

router.get('/explores', async (_req, res, next) => {
  try {
    const items = await listExplores();
    res.json({ items });
  } catch (e) { next(e); }
});

router.post('/embed-url', (req, res, next) => {
  try {
    const { dashboardId, type = 'dashboards', user = {} } = req.body || {};
    if (!dashboardId) {
      return res.status(400).json({ error: 'bad_request', message: 'dashboardId required' });
    }
    const targetPath = `/embed/${type}/${dashboardId}`;
    const url = signEmbedUrl({ targetPath, user });
    res.json({ url });
  } catch (e) { next(e); }
});

router.get('/host', (_req, res) => {
  const cfg = loadConfig();
  res.json({ baseUrl: cfg.looker.baseUrl || '' });
});

export default router;
