import { TICKET_CATEGORIES, PRIORITIES, IMPACTS, URGENCIES } from '../constants/helpdesk.js';
import { suggestPriorityByImpactUrgency } from './workflow.js';

const CATEGORY_RULES = [
  {
    category: 'Printer',
    team: 'Endpoint Support',
    patterns: [
      /\bprint(?:er|ing|ers|head)?\b/i,
      /\bspooler\b/i,
      /\btoner\b/i,
      /\bpaper\s*jam\b/i,
      /\bscanner\b/i,
      /\blaserjet\b/i,
      /\bdeskjet\b/i,
      /\bepson\b/i,
      /\bcanon\b/i,
      /\bbrother\s+printer\b/i,
    ],
  },
  {
    category: 'VPN',
    team: 'Network Support',
    patterns: [
      /\bvpn\b/i,
      /\bglobalprotect\b/i,
      /\banyconnect\b/i,
      /\bwireguard\b/i,
      /\bopenvpn\b/i,
      /\bforticlient\b/i,
      /\bcisco\s+secure\b/i,
      /\bremote\s+access\s+tunnel\b/i,
    ],
  },
  {
    category: 'Network and Wi-Fi',
    team: 'Network Support',
    patterns: [
      /\bwi[\s-]?fi\b/i,
      /\binternet\b/i,
      /\bnetwork\b/i,
      /\bdns\b/i,
      /\bdhcp\b/i,
      /\bethernet\b/i,
      /\bintranet\b/i,
      /\brouter\b/i,
      /\bssid\b/i,
      /\blan\b/i,
      /\bno\s+connection\b/i,
      /\bconnection\s+(?:failed|failure|lost|dropped|timeout)\b/i,
      /\boffline\s+(?:network|connection)\b/i,
      /\b169\.254\./i,
    ],
  },
  {
    category: 'Password reset',
    team: 'Identity & Access',
    patterns: [
      /\bforgot\s+(?:my\s+)?password\b/i,
      /\breset\s+(?:my\s+)?password\b/i,
      /\bpassword\s+(?:reset|expired|change|forgotten|locked)\b/i,
      /\blocked\s+out\b/i,
      /\bunlock\s+(?:my\s+)?account\b/i,
      /\bcan'?t\s+remember\s+(?:my\s+)?password\b/i,
    ],
  },
  {
    category: 'Email',
    team: 'Identity & Access',
    patterns: [
      /\boutlook\b/i,
      /\be-?mail\b/i,
      /\binbox\b/i,
      /\bmailbox\b/i,
      /\bexchange\b/i,
      /\bwebmail\b/i,
      /\bsmtp\b/i,
      /\bimap\b/i,
      /\bmail\s+client\b/i,
      /\bcalendar\s+sync\b/i,
      /\bstuck\s+in\s+outbox\b/i,
    ],
  },
  {
    category: 'Security incidents',
    team: 'Identity & Access',
    patterns: [
      /\bphish(?:ing)?\b/i,
      /\bmalware\b/i,
      /\bransomware\b/i,
      /\bvirus\b/i,
      /\btrojan\b/i,
      /\bcompromised\b/i,
      /\bdata\s+breach\b/i,
      /\bsuspicious\s+(?:email|link|login|file|activity)\b/i,
      /\bunauthorized\s+(?:access|login|sign[\s-]?in)\b/i,
    ],
  },
  {
    category: 'Login and authentication',
    team: 'Identity & Access',
    patterns: [
      /\bsso\b/i,
      /\bmfa\b/i,
      /\b2fa\b/i,
      /\btwo[\s-]?factor\b/i,
      /\bauthenticator\b/i,
      /\bmulti[\s-]?factor\b/i,
      /\bokta\b/i,
      /\bsign[\s-]?in\b/i,
      /\blog[\s-]?in\b/i,
      /\blogin\b/i,
      /\bauthentication\b/i,
      /\bauth\s+(?:loop|error|failed)\b/i,
    ],
  },
  {
    category: 'Access requests',
    team: 'Identity & Access',
    patterns: [
      /\baccess\s+request\b/i,
      /\brequest\s+access\b/i,
      /\bgrant\s+access\b/i,
      /\bpermission(?:s)?\s+(?:needed|request|denied|for)\b/i,
      /\brole\s+change\b/i,
      /\bonboard(?:ing)?\s+access\b/i,
      /\bshared\s+drive\s+access\b/i,
      /\brepo\s+access\b/i,
    ],
  },
  {
    category: 'Server and infrastructure',
    team: 'Network Support',
    patterns: [
      /\bserver\b/i,
      /\bproduction\s+outage\b/i,
      /\bdata\s*center\b/i,
      /\bvirtual\s+machine\b/i,
      /\bdatabase\s+down\b/i,
      /\binfrastructure\b/i,
      /\bkubernetes\b/i,
      /\bdowntime\b/i,
      /\b502\b|\b503\b|\b504\b/i,
    ],
  },
  {
    category: 'Application errors',
    team: 'Endpoint Support',
    patterns: [
      /\bcrash(?:es|ed|ing)?\b/i,
      /\bapplication\s+error\b/i,
      /\bapp\s+(?:error|crash|freezes|won'?t\s+open)\b/i,
      /\bexception\b/i,
      /\berror\s+code\b/i,
      /\bfreez(?:es|ing)\b/i,
      /\bnot\s+responding\b/i,
      /\bblank\s+screen\b/i,
      /\bblue\s+screen\b|\bbsod\b/i,
    ],
  },
  {
    category: 'Software',
    team: 'Endpoint Support',
    patterns: [
      /\binstall(?:ation|ing)?\b/i,
      /\bsoftware\b/i,
      /\blicense\b/i,
      /\bupdate\b/i,
      /\bupgrade\b/i,
      /\bteams\b/i,
      /\bslack\b/i,
      /\bzoom\b/i,
      /\bexcel\b/i,
      /\bword\b/i,
      /\boffice\s*365\b/i,
      /\badobe\b/i,
      /\bchrome\b/i,
      /\bbrowser\b/i,
    ],
  },
  {
    category: 'Hardware',
    team: 'Endpoint Support',
    patterns: [
      /\blaptop\b/i,
      /\bmonitor\b/i,
      /\bkeyboard\b/i,
      /\bmouse\b/i,
      /\bdock(?:ing)?\b/i,
      /\bbattery\b/i,
      /\bcharger\b/i,
      /\bheadset\b/i,
      /\bwebcam\b/i,
      /\btrackpad\b/i,
      /\boverheat(?:ing)?\b/i,
      /\bslow\s+(?:laptop|pc|mac|computer)\b/i,
      /\bhardware\b/i,
    ],
  },
];

export const DEFAULT_TEAM_BY_CATEGORY = {
  Printer: 'Endpoint Support',
  VPN: 'Network Support',
  'Network and Wi-Fi': 'Network Support',
  'Password reset': 'Identity & Access',
  Email: 'Identity & Access',
  'Security incidents': 'Identity & Access',
  'Login and authentication': 'Identity & Access',
  'Access requests': 'Identity & Access',
  'Server and infrastructure': 'Network Support',
  'Application errors': 'Endpoint Support',
  Software: 'Endpoint Support',
  Hardware: 'Endpoint Support',
  'Other technical issues': 'Endpoint Support',
};

function cleanSubject(rawText = '') {
  const firstLine = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find(Boolean) || '';
  const compact = firstLine
    .replace(/^(hi|hello|hey|please help|can you help me|i need help with|my)\s+/i, (match) =>
      match.toLowerCase().startsWith('my') ? 'My ' : ''
    )
    .replace(/[.!?]+$/, '')
    .trim();
  if (compact.length >= 3) {
    const capitalized = compact.charAt(0).toUpperCase() + compact.slice(1);
    return capitalized.slice(0, 95);
  }
  return 'IT Support Request';
}

/**
 * Deterministically infers ticket classification metadata from conversation or issue text.
 * Used as a reliable fallback when AI draft fields are absent or Gemini is unavailable.
 */
export function inferIssueClassification(text = '', options = {}) {
  const source = String(text || '').trim();
  let matchedCategory = '';
  let matchedTeam = '';
  let bestScore = 0;

  for (const rule of CATEGORY_RULES) {
    let score = 0;
    for (const pat of rule.patterns) {
      if (pat.test(source)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      matchedCategory = rule.category;
      matchedTeam = rule.team;
    }
  }

  const category = TICKET_CATEGORIES.includes(options.preferredCategory) && options.preferredCategory !== 'Other technical issues'
    ? options.preferredCategory
    : matchedCategory || options.preferredCategory || 'Other technical issues';

  const recommendedTeam = options.preferredTeam && String(options.preferredTeam).trim()
    ? String(options.preferredTeam).trim()
    : matchedTeam || DEFAULT_TEAM_BY_CATEGORY[category] || 'Endpoint Support';

  let impact = IMPACTS.includes(options.preferredImpact) ? options.preferredImpact : 'Medium';
  let urgency = URGENCIES.includes(options.preferredUrgency) ? options.preferredUrgency : 'Medium';

  if (!options.preferredImpact) {
    if (/\b(everyone|entire\s+(?:office|company|team|floor|org)|all\s+users|organization[\s-]?wide|multiple\s+people|widespread)\b/i.test(source)) {
      impact = 'Organization-wide';
    } else if (/\b(whole\s+team|several\s+(?:users|colleagues|laptops)|department|shared\s+printer|floor\s+\d+)\b/i.test(source)) {
      impact = 'High';
    } else if (category === 'Security incidents' || category === 'Server and infrastructure') {
      impact = 'High';
    } else if (/\b(minor|cosmetic|low\s+priority|when\s+possible|just\s+a\s+question)\b/i.test(source)) {
      impact = 'Low';
    }
  }

  if (!options.preferredUrgency) {
    if (category === 'Security incidents' || category === 'Server and infrastructure' || /\b(urgent|asap|immediately|blocked|outage|critical|cannot\s+work|stopped\s+working|down\s+completely)\b/i.test(source)) {
      urgency = category === 'Security incidents' || /\b(outage|critical|breach|ransomware)\b/i.test(source) ? 'Critical' : 'High';
    } else if (/\b(minor|no\s+rush|whenever|next\s+week)\b/i.test(source)) {
      urgency = 'Low';
    }
  }

  const derivedPriority = suggestPriorityByImpactUrgency(impact, urgency);
  const priority = PRIORITIES.includes(options.preferredPriority) ? options.preferredPriority : derivedPriority;

  return {
    category,
    impact,
    urgency,
    priority,
    recommendedTeam,
    confidence: bestScore > 0 ? 'high' : 'fallback',
  };
}

/**
 * Extracts a fully populated, editable ticket draft from a Resolve Assistant conversation.
 */
export function buildTicketDraftFromConversation({ draft = null, messages = [] }) {
  const userMessages = (Array.isArray(messages) ? messages : []).filter((m) => m.role === 'user' && m.text?.trim());
  const latestUserText = userMessages[userMessages.length - 1]?.text || '';
  const allUserText = userMessages.map((m) => m.text).join('\n');
  const fullText = [draft?.subject, draft?.description, allUserText].filter(Boolean).join('\n');

  const inferred = inferIssueClassification(fullText, {
    preferredCategory: draft?.category,
    preferredImpact: draft?.impact,
    preferredUrgency: draft?.urgency,
    preferredPriority: draft?.priority,
    preferredTeam: draft?.recommendedTeam,
  });

  const subject = (draft?.subject && draft.subject.trim().length >= 3)
    ? draft.subject.trim().slice(0, 200)
    : cleanSubject(latestUserText || allUserText);

  let description = draft?.description ? draft.description.trim() : '';
  if (description.length < 10) {
    const transcript = (Array.isArray(messages) ? messages : [])
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'Employee' : 'Resolve Assistant'}: ${String(m.text || '').trim()}`)
      .filter((line) => line.length > 10)
      .join('\n\n');
    description = transcript || latestUserText || 'Employee requested IT support via Resolve Assistant.';
  }

  return {
    subject,
    description: description.slice(0, 5000),
    category: inferred.category,
    impact: inferred.impact,
    urgency: inferred.urgency,
    priority: inferred.priority,
    recommendedTeam: inferred.recommendedTeam,
  };
}
