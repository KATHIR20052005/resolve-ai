import { ALLOWED_ATTACHMENT_TYPES, MAX_ATTACHMENT_BYTES, TICKET_CATEGORIES, PRIORITIES, IMPACTS, URGENCIES } from '../constants/helpdesk.js';

export const BLUEPRINT_LIMITS = {
  subjectMin: 3,
  subjectMax: 200,
  descriptionMin: 5,
  descriptionMax: 5000,
  commentMax: 4000,
  articleTitleMax: 200,
  articleContentMax: 15000,
  displayNameMax: 120,
  idPattern: /^[a-zA-Z0-9_-]+$/,
};

export function truncate(str, max) {
  if (typeof str !== 'string') return '';
  return str.trim().slice(0, max);
}

export function validateTicketInput(input) {
  const errors = {};
  const subject = truncate(input.subject, BLUEPRINT_LIMITS.subjectMax);
  const description = truncate(input.description, BLUEPRINT_LIMITS.descriptionMax);

  if (subject.length < BLUEPRINT_LIMITS.subjectMin) {
    errors.subject = 'Please enter a subject (at least 3 characters).';
  }
  if (description.length < BLUEPRINT_LIMITS.descriptionMin) {
    errors.description = 'Please describe the issue (at least 5 characters).';
  }
  if (!TICKET_CATEGORIES.includes(input.category)) {
    errors.category = 'Select a valid IT category.';
  }
  if (!PRIORITIES.includes(input.priority)) {
    errors.priority = 'Select a valid priority.';
  }
  if (input.impact && !IMPACTS.includes(input.impact)) {
    errors.impact = 'Select a valid impact level.';
  }
  if (input.urgency && !URGENCIES.includes(input.urgency)) {
    errors.urgency = 'Select a valid urgency level.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      subject,
      description,
      category: input.category || 'Other technical issues',
      priority: input.priority || 'Medium',
      impact: input.impact || 'Medium',
      urgency: input.urgency || 'Medium',
      department: truncate(input.department || 'Operations', 100),
      deviceType: truncate(input.deviceType || 'Laptop', 80),
      operatingSystem: truncate(input.operatingSystem || 'Windows 11', 80),
      contactPreference: truncate(input.contactPreference || 'In-app ticket thread', 60),
    },
  };
}

const ALLOWED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.pdf', '.txt'];
const BLOCKED_EXTENSION_PATTERN = /\.(exe|msi|bat|cmd|sh|js|mjs|cjs|ts|html|htm|svg|php|py|rb|dll|scr|ps1|vbs)$/i;

export function validateAttachmentFile(file, maxBytes = MAX_ATTACHMENT_BYTES) {
  if (!file) return { valid: false, error: 'No file selected.' };
  const name = String(file.name || '').toLowerCase();
  if (name) {
    const lastDot = name.lastIndexOf('.');
    const ext = lastDot >= 0 ? name.slice(lastDot) : '';
    if (!ALLOWED_EXTENSIONS.includes(ext) || BLOCKED_EXTENSION_PATTERN.test(name)) {
      return { valid: false, error: 'Only PNG, JPG, WEBP, PDF, and TXT files are permitted.' };
    }
  }
  if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
    return { valid: false, error: 'Only PNG, JPG, WEBP, PDF, and TXT files are permitted.' };
  }
  if (file.size <= 0 || file.size > maxBytes) {
    return { valid: false, error: `File must be smaller than ${Math.round(maxBytes / (1024 * 1024))} MB.` };
  }
  return { valid: true };
}

export function validateEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function safeId(raw, fallbackPrefix = 'item') {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}
