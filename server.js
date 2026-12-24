import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { verifyFirebaseIdToken } from './server/shared/verifyAuth.js';
import { checkRateLimit } from './server/shared/rateLimit.js';
import { validateClassifyPayload, validateChatPayload } from './server/shared/validation.js';
import {
  isGeminiConfigured,
  classifyTicket,
  runAssistantChat,
  draftEngineerReply,
  summarizeTicket,
  generateKnowledgeBaseDraft,
} from './server/shared/gemini.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

async function requireAuthAndQuota(req, res, next) {
  const authResult = await verifyFirebaseIdToken(req.headers.authorization);
  if (!authResult.valid) {
    return res.status(authResult.status).json({ error: authResult.error });
  }
  const rate = checkRateLimit(authResult.user.uid, 25, 60_000);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Too many AI requests. Please retry in ${rate.retryAfterSec}s.`,
    });
  }
  req.authUser = authResult.user;
  next();
}

app.get('/api/ai/status', (_req, res) => {
  res.json({ configured: isGeminiConfigured(), provider: 'Gemini' });
});

app.post('/api/ai/classify', requireAuthAndQuota, async (req, res) => {
  const validated = validateClassifyPayload(req.body);
  if (!validated.ok) return res.status(400).json({ error: validated.error });
  try {
    const analysis = await classifyTicket(validated.data);
    res.json({ analysis });
  } catch (err) {
    res.status(err?.status || 502).json({ error: err?.message || 'AI classification failed.' });
  }
});

app.post('/api/ai/chat', requireAuthAndQuota, async (req, res) => {
  const validated = validateChatPayload(req.body);
  if (!validated.ok) return res.status(400).json({ error: validated.error });
  try {
    const result = await runAssistantChat(validated.data);
    res.json(result);
  } catch (err) {
    res.status(err?.status || 502).json({ error: err?.message || 'Assistant response failed.' });
  }
});

app.post('/api/ai/draft-reply', requireAuthAndQuota, async (req, res) => {
  if (!req.body?.ticket?.subject) {
    return res.status(400).json({ error: 'Ticket context is required.' });
  }
  try {
    const result = await draftEngineerReply({
      ticket: req.body.ticket,
      messages: req.body.messages,
    });
    res.json(result);
  } catch (err) {
    res.status(err?.status || 502).json({ error: err?.message || 'Draft reply failed.' });
  }
});

app.post('/api/ai/summarize', requireAuthAndQuota, async (req, res) => {
  if (!req.body?.ticket?.subject) {
    return res.status(400).json({ error: 'Ticket context is required.' });
  }
  try {
    const result = await summarizeTicket({
      ticket: req.body.ticket,
      messages: req.body.messages,
    });
    res.json(result);
  } catch (err) {
    res.status(err?.status || 502).json({ error: err?.message || 'Summarization failed.' });
  }
});

app.post('/api/ai/kb-draft', requireAuthAndQuota, async (req, res) => {
  if (!req.body?.ticket?.subject) {
    return res.status(400).json({ error: 'Resolved ticket context is required.' });
  }
  try {
    const result = await generateKnowledgeBaseDraft({ ticket: req.body.ticket });
    res.json({ draft: result });
  } catch (err) {
    res.status(err?.status || 502).json({ error: err?.message || 'Knowledge base draft generation failed.' });
  }
});

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function start() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get(/^(?!\/api).*/, (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Resolve AI server listening on http://localhost:${PORT}`);
  });
}

start();
