import { isGeminiConfigured } from '../../server/shared/gemini.js';

export async function handler() {
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ configured: isGeminiConfigured(), provider: 'Gemini' }),
  };
}
