import { verifyFirebaseIdToken } from '../../server/shared/verifyAuth.js';
import { checkRateLimit } from '../../server/shared/rateLimit.js';
import { generateKnowledgeBaseDraft } from '../../server/shared/gemini.js';

export async function handler(event) {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  const auth = await verifyFirebaseIdToken(event.headers.authorization || event.headers.Authorization);
  if (!auth.valid) return { statusCode: auth.status, body: JSON.stringify({ error: auth.error }) };
  const rate = checkRateLimit(auth.user.uid, 25, 60_000);
  if (!rate.allowed) return { statusCode: 429, body: JSON.stringify({ error: `Retry in ${rate.retryAfterSec}s.` }) };

  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch { return { statusCode: 400, body: JSON.stringify({ error: 'Invalid JSON.' }) }; }
  if (!body?.ticket?.subject) return { statusCode: 400, body: JSON.stringify({ error: 'Resolved ticket context is required.' }) };

  try {
    const draft = await generateKnowledgeBaseDraft({ ticket: body.ticket });
    return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ draft }) };
  } catch (err) {
    return { statusCode: err?.status || 502, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ error: err?.message || 'KB draft generation failed.' }) };
  }
}
