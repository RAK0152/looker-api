import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import configRoute from './routes/config.js';
import lookerRoute from './routes/looker.js';
import chatRoute from './routes/chat.js';

const app = express();
const PORT = process.env.PORT || 8787;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'looker-conversational-proxy',
    node: process.version,
    ts: new Date().toISOString(),
  });
});

app.use('/api/config', configRoute);
app.use('/api/looker', lookerRoute);
app.use('/api/chat', chatRoute);

app.use((err, _req, res, _next) => {
  console.error('[server-error]', err);
  res.status(err.status || 500).json({
    error: err.code || 'internal_error',
    message: err.message || 'Unexpected server error',
    details: err.details,
  });
});

app.listen(PORT, () => {
  console.log(`\n  Looker Conversational API proxy listening on http://localhost:${PORT}`);
  console.log('  Vite dev server proxies /api/* here.\n');
});
