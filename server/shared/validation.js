export const TICKET_CATEGORIES = [
  'Login and authentication',
  'Password reset',
  'Network and Wi-Fi',
  'Hardware',
  'Software',
  'Email',
  'VPN',
  'Printer',
  'Application errors',
  'Access requests',
  'Server and infrastructure',
  'Security incidents',
  'Other technical issues',
];

export const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
export const IMPACTS = ['Low', 'Medium', 'High', 'Organization-wide'];

export function sanitizeText(value, maxLength = 2000) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

export function normalizeEnum(value, allowed, fallback) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  const exact = allowed.find((item) => item.toLowerCase() === trimmed.toLowerCase());
  return exact || fallback;
}

export function validateClassifyPayload(body) {
  const subject = sanitizeText(body?.subject, 200);
  const description = sanitizeText(body?.description, 5000);
  const impact = normalizeEnum(body?.impact, IMPACTS, 'Medium');
  const urgency = normalizeEnum(body?.urgency, PRIORITIES, 'Medium');
  if (subject.length < 3 || description.length < 5) {
    return { ok: false, error: 'Subject (min 3 chars) and description (min 5 chars) are required.' };
  }
  return { ok: true, data: { subject, description, impact, urgency } };
}

export function validateChatPayload(body) {
  const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
  const messages = rawMessages
    .slice(-12)
    .map((m) => ({
      role: m?.role === 'assistant' ? 'assistant' : 'user',
      text: sanitizeText(m?.text, 3000),
    }))
    .filter((m) => m.text.length > 0);
  if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
    return { ok: false, error: 'Please enter a message for Resolve Assistant.' };
  }
  const ticketContext = Array.isArray(body?.ticketContext)
    ? body.ticketContext.slice(0, 10).map((t) => ({
        ticketId: sanitizeText(t?.ticketId, 40),
        subject: sanitizeText(t?.subject, 120),
        status: sanitizeText(t?.status, 40),
        priority: sanitizeText(t?.priority, 20),
        category: sanitizeText(t?.category, 60),
      }))
    : [];
  const kbContext = Array.isArray(body?.kbContext)
    ? body.kbContext.slice(0, 6).map((a) => ({
        articleId: sanitizeText(a?.articleId, 80),
        title: sanitizeText(a?.title, 160),
        category: sanitizeText(a?.category, 60),
        summary: sanitizeText(a?.summary, 300),
      }))
    : [];
  return { ok: true, data: { messages, ticketContext, kbContext } };
}

export function validateClassificationResult(raw) {
  const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  return {
    suggestedCategory: normalizeEnum(parsed?.suggestedCategory, TICKET_CATEGORIES, 'Other technical issues'),
    suggestedPriority: normalizeEnum(parsed?.suggestedPriority, PRIORITIES, 'Medium'),
    suggestedUrgency: normalizeEnum(parsed?.suggestedUrgency, PRIORITIES, 'Medium'),
    suggestedImpact: normalizeEnum(parsed?.suggestedImpact, IMPACTS, 'Medium'),
    recommendedTeam: sanitizeText(parsed?.recommendedTeam || 'Service Desk', 80),
    summary: sanitizeText(parsed?.summary || '', 600),
    possibleCauses: Array.isArray(parsed?.possibleCauses)
      ? parsed.possibleCauses.slice(0, 5).map((c) => sanitizeText(String(c), 240)).filter(Boolean)
      : [],
    troubleshootingSteps: Array.isArray(parsed?.troubleshootingSteps)
      ? parsed.troubleshootingSteps.slice(0, 6).map((s) => sanitizeText(String(s), 300)).filter(Boolean)
      : [],
  };
}
