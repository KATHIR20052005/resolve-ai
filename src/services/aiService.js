import { auth } from './firebase.js';

const DEFAULT_TIMEOUT_MS = 22_000;
const inFlightRequests = new Map();

async function getAuthHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  const user = auth.currentUser;
  if (user) {
    const token = await user.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    const id = setTimeout(resolve, ms);
    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(id);
          reject(Object.assign(new Error('Request cancelled.'), { name: 'AbortError', status: 499 }));
        },
        { once: true }
      );
    }
  });
}

async function postAi(endpoint, payload, options = {}) {
  const { signal: externalSignal, timeoutMs = DEFAULT_TIMEOUT_MS, maxRetries = 1 } = options;
  const dedupeKey = `${endpoint}:${JSON.stringify(payload)}`;

  if (!externalSignal && inFlightRequests.has(dedupeKey)) {
    return inFlightRequests.get(dedupeKey);
  }

  const run = async () => {
    const headers = await getAuthHeaders();
    let attempt = 0;

    while (attempt <= maxRetries) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);

      const onExternalAbort = () => controller.abort();
      if (externalSignal) {
        if (externalSignal.aborted) {
          clearTimeout(timer);
          throw Object.assign(new Error('Request cancelled.'), { name: 'AbortError', status: 499 });
        }
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }

      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const isRetryable = res.status === 503 || res.status === 502;
          if (isRetryable && attempt < maxRetries) {
            attempt += 1;
            await sleep(600 * attempt, externalSignal);
            continue;
          }
          const err = new Error(
            res.status === 429
              ? data.error || 'Gemini rate limit or quota reached. Please wait a moment and try again.'
              : data.error || `Request failed (${res.status}).`
          );
          err.status = res.status;
          throw err;
        }
        return data;
      } catch (err) {
        if (timedOut) {
          if (attempt < maxRetries) {
            attempt += 1;
            continue;
          }
          const timeoutErr = new Error('AI request timed out. You can retry or continue manually.');
          timeoutErr.status = 408;
          timeoutErr.name = 'TimeoutError';
          throw timeoutErr;
        }
        if (err?.name === 'AbortError' || externalSignal?.aborted) {
          throw Object.assign(new Error('Request cancelled.'), { name: 'AbortError', status: 499 });
        }
        if (!err?.status && attempt < maxRetries) {
          attempt += 1;
          await sleep(500 * attempt, externalSignal);
          continue;
        }
        throw err;
      } finally {
        clearTimeout(timer);
        if (externalSignal) {
          externalSignal.removeEventListener('abort', onExternalAbort);
        }
      }
    }
    throw new Error('AI request failed after retrying.');
  };

  const promise = run().finally(() => {
    inFlightRequests.delete(dedupeKey);
  });
  if (!externalSignal) {
    inFlightRequests.set(dedupeKey, promise);
  }
  return promise;
}

export async function checkAiStatus() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('/api/ai/status', { signal: controller.signal }).finally(() => clearTimeout(timer));
    if (!res.ok) return { configured: false };
    return await res.json();
  } catch {
    return { configured: false };
  }
}

export async function classifyTicketWithAi({ subject, description, impact, urgency }, options = {}) {
  const data = await postAi('/api/ai/classify', { subject, description, impact, urgency }, options);
  return data.analysis;
}

export async function sendAssistantMessage({ messages, ticketContext, kbContext }, options = {}) {
  return await postAi('/api/ai/chat', { messages, ticketContext, kbContext }, options);
}

export async function draftReplyWithAi({ ticket, messages }, options = {}) {
  const data = await postAi('/api/ai/draft-reply', { ticket, messages }, options);
  return data.draft;
}

export async function summarizeTicketWithAi({ ticket, messages }, options = {}) {
  const data = await postAi('/api/ai/summarize', { ticket, messages }, options);
  return data.summary;
}

export async function generateKbDraftWithAi({ ticket }, options = {}) {
  const data = await postAi('/api/ai/kb-draft', { ticket }, options);
  return data.draft;
}
