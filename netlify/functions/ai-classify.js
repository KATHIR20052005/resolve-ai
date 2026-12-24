import { verifyFirebaseIdToken } from '../../server/shared/verifyAuth.js';
import { checkRateLimit } from '../../server/shared/rateLimit.js';
import { validateClassifyPayload } from '../../server/shared/validation.js';
import { classifyTicket } from '../../server/shared/gemini.js';

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }
  const auth = await verifyFirebaseIdToken(event.headers.authorization || event.headers.Authorization);
  if (!auth.valid) return { statusCode: auth.status, body: JSON.stringify({ error: auth.error }) };

  const rate = checkRateLimit(auth.user.uid, 25, 60_000);
  if (!rate.allowed) return { statusCode: 429, body: JSON.stringify({ error: `Retry in ${rate.retryAfterSec}s.` }) };

  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch { return { statusCode: 400, body: JSON.stringify({ error: 'Invalid JSON.' }) }; }
  const validated = validateClassifyPayload(body);
  if (!validated.ok) return { statusCode: 400, body: JSON.stringify({ error: validated.error }) };

  try {
    const analysis = await classifyTicket(validated.data);
    return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ analysis }) };
  } catch (err) {
    return { statusCode: err?.status || 502, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ error: err?.message || 'AI classification failed.' }) };
  }
}
