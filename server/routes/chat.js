import { Router } from 'express';
import {
  chatTurn, chatTurnStream, listDataAgents,
  createDataAgent, deleteDataAgent,
} from '../services/conversational.js';

const router = Router();

router.post('/turn', async (req, res, next) => {
  try {
    const { history = [], message, explores, systemInstructions, options } = req.body || {};
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'bad_request', message: 'message is required' });
    }
    const result = await chatTurn({ history, message, explores, systemInstructions, options });
    res.json(normalizeChatResult(result));
  } catch (e) { next(e); }
});

// Server-Sent Events streaming endpoint.
router.post('/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const write = (event, data) => {
    if (event) res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const { history = [], message, explores, systemInstructions, options } = req.body || {};
    if (!message) { write('error', { message: 'message is required' }); return res.end(); }

    const aggregate = { parts: [], sources: [], sql: null, chart: null };

    for await (const chunk of chatTurnStream({ history, message, explores, systemInstructions, options })) {
      const norm = normalizeChatResult(chunk);
      norm.parts?.forEach((p) => aggregate.parts.push(p));
      norm.sources?.forEach((s) => aggregate.sources.push(s));
      if (norm.sql) aggregate.sql = norm.sql;
      if (norm.chart) aggregate.chart = norm.chart;
      write('chunk', norm);
    }
    write('done', aggregate);
    res.end();
  } catch (e) {
    write('error', { message: e.message, status: e.status || 500 });
    res.end();
  }
});

router.get('/agents', async (_req, res, next) => {
  try { res.json(await listDataAgents()); }
  catch (e) { next(e); }
});

router.post('/agents', async (req, res, next) => {
  try {
    const { agentId, displayName, description, systemInstructions, explores } = req.body || {};
    if (!agentId) return res.status(400).json({ error: 'bad_request', message: 'agentId required' });
    const r = await createDataAgent({ agentId, displayName, description, systemInstructions, explores });
    res.json(r);
  } catch (e) { next(e); }
});

router.delete('/agents/:agentId', async (req, res, next) => {
  try { res.json(await deleteDataAgent(req.params.agentId)); }
  catch (e) { next(e); }
});

function normalizeChatResult(raw) {
  const parts = [];
  const sources = [];
  let sql = null;
  let chart = null;

  const walk = (msg) => {
    if (!msg) return;
    if (msg.text) parts.push({ kind: 'text', text: msg.text });
    if (msg.systemMessage) walk(msg.systemMessage);
    if (msg.userMessage) walk(msg.userMessage);
    if (msg.chart?.result?.vegaConfig) chart = msg.chart.result.vegaConfig;
    if (msg.data?.result?.schema) {
      parts.push({ kind: 'data', schema: msg.data.result.schema, rows: msg.data.result.data });
    }
    if (msg.schema?.result?.datasources) {
      for (const ds of msg.schema.result.datasources) {
        sources.push({ name: ds.name, fields: ds.schema?.fields || [] });
      }
    }
    if (msg.sql) sql = msg.sql;
    if (msg.analysis?.event?.message) parts.push({ kind: 'analysis', text: msg.analysis.event.message });
  };

  const items = raw?.messages || raw?.systemMessages || [];
  for (const m of items) walk(m);
  if (!items.length && raw?.systemMessage) walk(raw.systemMessage);
  if (!items.length && raw?.text) parts.push({ kind: 'text', text: raw.text });

  return { parts, sources, sql, chart, raw };
}

export default router;
