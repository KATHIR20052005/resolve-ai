import { PRIORITIES } from '../constants/helpdesk.js';

export function formatTicketNumber(counter, year = new Date().getFullYear()) {
  const num = Math.max(1, Number(counter) || 1);
  return `IT-${year}-${String(num).padStart(5, '0')}`;
}

const TRANSITIONS = {
  employee: {
    Resolved: ['Closed', 'Reopened'],
  },
  engineer: {
    Open: ['Assigned', 'In Progress', 'Escalated', 'Waiting for Employee', 'Resolved'],
    Assigned: ['In Progress', 'Waiting for Employee', 'Escalated', 'Resolved'],
    'In Progress': ['Waiting for Employee', 'Escalated', 'Resolved', 'Assigned'],
    'Waiting for Employee': ['In Progress', 'Escalated', 'Resolved'],
    Escalated: ['In Progress', 'Waiting for Employee', 'Resolved', 'Assigned'],
    Reopened: ['Assigned', 'In Progress', 'Waiting for Employee', 'Escalated', 'Resolved'],
    Resolved: ['In Progress', 'Closed', 'Reopened'],
    Closed: ['Reopened'],
  },
  admin: {
    Open: ['Assigned', 'In Progress', 'Waiting for Employee', 'Escalated', 'Resolved', 'Closed'],
    Assigned: ['Open', 'In Progress', 'Waiting for Employee', 'Escalated', 'Resolved', 'Closed'],
    'In Progress': ['Open', 'Assigned', 'Waiting for Employee', 'Escalated', 'Resolved', 'Closed'],
    'Waiting for Employee': ['In Progress', 'Escalated', 'Resolved', 'Closed'],
    Escalated: ['Assigned', 'In Progress', 'Waiting for Employee', 'Resolved', 'Closed'],
    Resolved: ['In Progress', 'Closed', 'Reopened'],
    Closed: ['Reopened', 'In Progress'],
    Reopened: ['Assigned', 'In Progress', 'Waiting for Employee', 'Escalated', 'Resolved', 'Closed'],
  },
};

export function getAllowedNextStatuses(role, currentStatus) {
  const roleMap = TRANSITIONS[role] || {};
  return roleMap[currentStatus] || [];
}

export function canTransitionStatus(role, fromStatus, toStatus) {
  if (fromStatus === toStatus) return true;
  return getAllowedNextStatuses(role, fromStatus).includes(toStatus);
}

/**
 * Computes accurate per-team statistics strictly from actual membership and ticket records.
 */
export function computeTeamStats({ teams = [], members = [], tickets = [] }) {
  const openTicketsByTeam = new Map();
  const unassignedByTeam = new Map();
  const workloadByEngineer = new Map();

  for (const t of tickets) {
    if (!['Resolved', 'Closed'].includes(t.status)) {
      if (t.assignedTeamId) {
        openTicketsByTeam.set(t.assignedTeamId, (openTicketsByTeam.get(t.assignedTeamId) || 0) + 1);
        if (!t.assignedEngineerId) {
          unassignedByTeam.set(t.assignedTeamId, (unassignedByTeam.get(t.assignedTeamId) || 0) + 1);
        }
      }
      if (t.assignedEngineerId) {
        workloadByEngineer.set(t.assignedEngineerId, (workloadByEngineer.get(t.assignedEngineerId) || 0) + 1);
      }
    }
  }

  return teams.map((team) => {
    const teamRoster = members.filter((m) => m.teamId === team.teamId);
    const activeMembers = teamRoster.filter((m) => m.active !== false);
    const activeEngineers = activeMembers.filter((m) => m.role === 'engineer' || m.role === 'admin');
    const availableEngineers = activeEngineers.filter(
      (m) => (m.availability || 'Available') === 'Available'
    );
    const onlineEngineers = activeEngineers.filter(
      (m) => (m.availability || 'Available') !== 'Offline'
    );
    const inactiveMembers = teamRoster.filter((m) => m.active === false);
    const teamOpenTickets = openTicketsByTeam.get(team.teamId) || 0;
    const teamUnassigned = unassignedByTeam.get(team.teamId) || 0;
    const activeWorkload = activeEngineers.reduce(
      (sum, eng) => sum + (workloadByEngineer.get(eng.uid) || 0),
      0
    );

    return {
      teamId: team.teamId,
      activeMembersCount: activeMembers.length,
      activeEngineersCount: activeEngineers.length,
      availableEngineersCount: availableEngineers.length,
      onlineEngineersCount: onlineEngineers.length,
      inactiveMembersCount: inactiveMembers.length,
      openTicketsCount: teamOpenTickets,
      unassignedTicketsCount: teamUnassigned,
      engineerWorkloadCount: activeWorkload,
      engineers: activeEngineers.map((eng) => ({
        ...eng,
        openWorkload: workloadByEngineer.get(eng.uid) || 0,
      })),
    };
  });
}

/**
 * Deterministic intelligent ticket assignment using real org roster,
 * team category mapping, engineer expertise, availability, and open workload.
 */
export function recommendAssignment({ category, recommendedTeam, teams = [], members = [], tickets = [] }) {
  const activeTeams = teams.filter((t) => t.active !== false);
  const matchingTeam =
    activeTeams.find((t) => Array.isArray(t.categories) && t.categories.includes(category)) ||
    activeTeams.find(
      (t) => recommendedTeam && t.name.toLowerCase().includes(recommendedTeam.toLowerCase())
    ) ||
    activeTeams[0] ||
    null;

  const activeCounts = new Map();
  for (const t of tickets) {
    if (t.assignedEngineerId && !['Resolved', 'Closed'].includes(t.status)) {
      activeCounts.set(t.assignedEngineerId, (activeCounts.get(t.assignedEngineerId) || 0) + 1);
    }
  }

  const eligibleEngineers = members.filter(
    (m) =>
      m &&
      m.active !== false &&
      (m.role === 'engineer' || m.role === 'admin') &&
      (m.availability || 'Available') !== 'Offline'
  );

  if (eligibleEngineers.length === 0) {
    return { team: matchingTeam, engineer: null, workload: 0, reason: 'No active engineers available; kept in unassigned queue.' };
  }

  const teamEngineers = matchingTeam
    ? eligibleEngineers.filter((m) => m.teamId === matchingTeam.teamId)
    : [];
  const candidatePool = teamEngineers.length > 0 ? teamEngineers : eligibleEngineers;

  const scored = candidatePool.map((eng) => {
    let score = 0;
    const workload = activeCounts.get(eng.uid) || 0;
    if (matchingTeam && eng.teamId === matchingTeam.teamId) score += 60;
    if (Array.isArray(eng.expertise) && eng.expertise.includes(category)) score += 35;
    if ((eng.availability || 'Available') === 'Available') score += 25;
    else if (eng.availability === 'Busy') score += 5;
    else if (eng.availability === 'Away') score -= 10;
    score -= workload * 8;
    return { engineer: eng, score, workload };
  });

  scored.sort((a, b) => b.score - a.score || a.workload - b.workload);
  const best = scored[0];
  return {
    team: matchingTeam,
    engineer: best.engineer,
    workload: best.workload,
    reason: matchingTeam
      ? `Matched ${matchingTeam.name} (${best.engineer.availability || 'Available'}, ${best.workload} open)`
      : `Lowest open workload (${best.workload} open)`,
  };
}

const SIMILARITY_STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'cannot', 'cant', 'not', 'from', 'that', 'this', 'have', 'has',
  'when', 'after', 'into', 'your', 'our', 'their', 'was', 'were', 'are', 'but', 'all', 'any',
  'issue', 'issues', 'problem', 'problems', 'error', 'errors', 'working', 'work', 'works',
  'unable', 'help', 'please', 'need', 'laptop', 'computer', 'device', 'system', 'office',
  'company', 'corporate', 'getting', 'show', 'shows', 'showing', 'tried', 'trying', 'started',
  'today', 'check', 'still', 'using', 'user', 'users', 'app', 'apps', 'wont', 'dont', 'doesnt',
  'connect', 'connected', 'connecting', 'connection', 'failed', 'failure', 'failing', 'timeout',
  'stuck', 'down', 'broken', 'fix', 'support', 'ticket', 'team', 'account', 'access', 'able',
  'time', 'morning', 'home', 'just', 'like', 'also', 'even', 'only', 'very', 'more', 'some',
  'mode', 'floor', 'wing', 'open', 'load', 'loading', 'screen', 'keep', 'keeps',
]);

function normalizeToken(token) {
  let t = token.toLowerCase();
  if (t === 'wifi') return 'wi-fi';
  if (t === 'emails' || t === 'mailbox' || t === 'outlook') return 'email';
  if (t === 'printing' || t === 'printers' || t === 'printed') return 'printer';
  if (t === 'passwords') return 'password';
  if (t.length > 5 && t.endsWith('ing')) t = t.slice(0, -3);
  else if (t.length > 4 && t.endsWith('ed')) t = t.slice(0, -2);
  else if (t.length > 4 && t.endsWith('es')) t = t.slice(0, -2);
  else if (t.length > 4 && t.endsWith('s')) t = t.slice(0, -1);
  return t;
}

function tokenizeRelevant(str) {
  return (str || '')
    .toLowerCase()
    .replace(/wi[\s-]fi/g, 'wifi')
    .replace(/[^a-z0-9-\s]/g, ' ')
    .split(/\s+/)
    .map(normalizeToken)
    .filter((w) => w.length > 2 && !SIMILARITY_STOP_WORDS.has(w));
}

/**
 * Finds genuinely similar resolved tickets within the same authorized dataset.
 * Prevents unrelated cross-category matches (e.g. Wi-Fi matching Login) and strips internal notes.
 */
export function findSimilarResolvedTickets(targetTicket, allTickets = [], limitCount = 4, options = {}) {
  if (!targetTicket) return [];
  const { organizationId, role = 'employee', uid = '' } = options;

  const targetSubjectTokens = new Set(tokenizeRelevant(targetTicket.subject));
  const targetAllTokens = new Set(tokenizeRelevant(`${targetTicket.subject} ${targetTicket.description}`));

  return allTickets
    .filter((t) => {
      if (!t || t.ticketId === targetTicket.ticketId) return false;
      if (!['Resolved', 'Closed'].includes(t.status)) return false;
      if (organizationId && t.organizationId && t.organizationId !== organizationId) return false;
      if (role === 'employee' && uid && t.employeeId !== uid) return false;
      return true;
    })
    .map((t) => {
      const sameCategory =
        Boolean(t.category && targetTicket.category) &&
        t.category.toLowerCase() === targetTicket.category.toLowerCase();

      const candSubjectTokens = new Set(tokenizeRelevant(t.subject));
      const candAllTokens = new Set(tokenizeRelevant(`${t.subject} ${t.description} ${t.resolutionDetails || ''}`));

      let sharedAll = 0;
      let sharedSubject = 0;
      for (const tok of targetAllTokens) {
        if (candAllTokens.has(tok)) sharedAll += 1;
      }
      for (const tok of targetSubjectTokens) {
        if (candSubjectTokens.has(tok)) sharedSubject += 1;
      }

      const unionSize = new Set([...targetAllTokens, ...candAllTokens]).size || 1;
      const jaccard = sharedAll / unionSize;

      // Strictly prevent unrelated cross-category matches (e.g., Wi-Fi vs Login)
      if (!sameCategory && (sharedAll < 2 || jaccard < 0.18)) {
        return { ticket: t, score: 0 };
      }

      let score = 0;
      if (sameCategory) score += 4;
      score += sharedSubject * 3;
      score += sharedAll * 1.5;
      score += jaccard * 6;

      // Same-category tickets require either meaningful keyword overlap or a non-generic category
      const isGenericCategory = targetTicket.category === 'Other technical issues';
      if (sameCategory && isGenericCategory && sharedAll < 2) {
        return { ticket: t, score: 0 };
      }
      if (!sameCategory && score < 6) {
        return { ticket: t, score: 0 };
      }

      return { ticket: t, score, jaccard, sameCategory };
    })
    .filter((entry) => entry.score >= 4)
    .sort((a, b) => b.score - a.score || b.jaccard - a.jaccard)
    .slice(0, limitCount)
    .map(({ ticket: t }) => ({
      ticketId: t.ticketId,
      subject: t.subject,
      category: t.category,
      priority: t.priority,
      status: t.status,
      resolutionDetails: role === 'employee' ? (t.resolutionDetails || '').slice(0, 500) : t.resolutionDetails || '',
      resolvedAtMs: t.resolvedAtMs || 0,
    }));
}

/**
 * Computes real 7-day Created vs Resolved series for the grouped bar chart.
 */
export function buildSevenDayVolumeSeries(tickets = [], nowMs = Date.now()) {
  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(nowMs - i * 86400_000);
    d.setHours(0, 0, 0, 0);
    const startMs = d.getTime();
    const endMs = startMs + 86400_000;
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    let created = 0;
    let resolved = 0;
    for (const t of tickets) {
      if (t.createdAtMs >= startMs && t.createdAtMs < endMs) created += 1;
      if (t.resolvedAtMs && t.resolvedAtMs >= startMs && t.resolvedAtMs < endMs) resolved += 1;
    }
    days.push({ label, created, resolved, dateKey: d.toISOString().slice(0, 10) });
  }
  return days;
}

export function computeDashboardStats(tickets = []) {
  const total = tickets.length;
  const open = tickets.filter((t) => t.status === 'Open' || t.status === 'Reopened').length;
  const inProgress = tickets.filter((t) =>
    ['Assigned', 'In Progress', 'Waiting for Employee', 'Escalated'].includes(t.status)
  ).length;
  const resolved = tickets.filter((t) => t.status === 'Resolved' || t.status === 'Closed').length;
  const critical = tickets.filter((t) => t.priority === 'Critical' && !['Resolved', 'Closed'].includes(t.status)).length;
  const unassigned = tickets.filter((t) => !t.assignedEngineerId && !['Resolved', 'Closed'].includes(t.status)).length;

  const resolvedWithDuration = tickets.filter((t) => t.resolvedAtMs && t.createdAtMs && t.resolvedAtMs >= t.createdAtMs);
  const avgResolutionHours = resolvedWithDuration.length
    ? Number(
        (
          resolvedWithDuration.reduce((sum, t) => sum + (t.resolvedAtMs - t.createdAtMs) / 3600_000, 0) /
          resolvedWithDuration.length
        ).toFixed(1)
      )
    : 0;

  const rated = tickets.filter((t) => typeof t.satisfactionRating === 'number' && t.satisfactionRating >= 1);
  const avgSatisfaction = rated.length
    ? Number((rated.reduce((s, t) => s + t.satisfactionRating, 0) / rated.length).toFixed(1))
    : 0;

  return {
    total,
    open,
    inProgress,
    resolved,
    critical,
    unassigned,
    avgResolutionHours,
    avgSatisfaction,
    ratedCount: rated.length,
  };
}

export function buildBreakdownByField(tickets = [], field = 'category') {
  const map = new Map();
  for (const t of tickets) {
    const key = t[field] || 'Unspecified';
    map.set(key, (map.get(key) || 0) + 1);
  }
  return Array.from(map.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

export function buildPriorityDistribution(tickets = []) {
  return PRIORITIES.map((priority) => ({
    name: priority,
    count: tickets.filter((t) => t.priority === priority).length,
  }));
}

export function formatRelativeTime(ms, nowMs = Date.now()) {
  if (!ms) return '—';
  const diffSec = Math.floor((nowMs - ms) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatTimestamp(ms) {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function suggestPriorityByImpactUrgency(impact, urgency) {
  if (impact === 'Organization-wide' || (impact === 'High' && urgency === 'Critical')) return 'Critical';
  if (impact === 'High' || urgency === 'Critical') return 'High';
  if (impact === 'Low' && urgency === 'Low') return 'Low';
  return 'Medium';
}
