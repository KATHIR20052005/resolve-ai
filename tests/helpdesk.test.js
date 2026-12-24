import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSlaDeadlineMs,
  evaluateTicketSla,
  computeSlaCompliance,
  formatDuration,
} from '../src/utils/sla.js';
import {
  formatTicketNumber,
  canTransitionStatus,
  recommendAssignment,
  computeTeamStats,
  findSimilarResolvedTickets,
  buildSevenDayVolumeSeries,
  computeDashboardStats,
  suggestPriorityByImpactUrgency,
} from '../src/utils/workflow.js';
import {
  inferIssueClassification,
  buildTicketDraftFromConversation,
} from '../src/utils/issueClassifier.js';
import { validateTicketInput, validateAttachmentFile, validateEmail } from '../src/utils/validation.js';
import { getFriendlyFirestoreMessage, getUserFriendlyError, looksLikeRawJsonOrSensitive } from '../src/utils/errors.js';
import {
  friendlyAuthError,
  validateAuthForm,
  getHomeRouteForRole,
  resolveTrustedRole,
} from '../src/utils/authErrors.js';

test('formatTicketNumber pads counter to 5 digits with year', () => {
  assert.equal(formatTicketNumber(1, 2026), 'IT-2026-00001');
  assert.equal(formatTicketNumber(142, 2026), 'IT-2026-00142');
  assert.equal(formatTicketNumber(99999, 2026), 'IT-2026-99999');
});

test('SLA deadline calculation uses configured hours per priority', () => {
  const start = 1_700_000_000_000;
  assert.equal(calculateSlaDeadlineMs(start, 'Critical') - start, 4 * 3600_000);
  assert.equal(calculateSlaDeadlineMs(start, 'High') - start, 8 * 3600_000);
  assert.equal(calculateSlaDeadlineMs(start, 'Medium') - start, 24 * 3600_000);
  assert.equal(calculateSlaDeadlineMs(start, 'Low') - start, 72 * 3600_000);
});

test('evaluateTicketSla handles on-track, at-risk, breached, paused, and met states', () => {
  const start = 1_000_000_000;
  const h = 3600_000;

  const onTrack = evaluateTicketSla(
    { priority: 'High', status: 'In Progress', createdAtMs: start, slaTargetHours: 8, slaDeadlineMs: start + 8 * h },
    start + 2 * h
  );
  assert.equal(onTrack.state, 'On Track');
  assert.equal(onTrack.breached, false);

  const atRisk = evaluateTicketSla(
    { priority: 'High', status: 'In Progress', createdAtMs: start, slaTargetHours: 8, slaDeadlineMs: start + 8 * h },
    start + 6.5 * h
  );
  assert.equal(atRisk.state, 'At Risk');
  assert.equal(atRisk.atRisk, true);

  const breached = evaluateTicketSla(
    { priority: 'Critical', status: 'Escalated', createdAtMs: start, slaTargetHours: 4, slaDeadlineMs: start + 4 * h },
    start + 5 * h
  );
  assert.equal(breached.state, 'Breached');
  assert.equal(breached.breached, true);

  const paused = evaluateTicketSla(
    { priority: 'High', status: 'Waiting for Employee', createdAtMs: start, slaTargetHours: 8, slaDeadlineMs: start + 8 * h, pausedAtMs: start + 2 * h },
    start + 20 * h
  );
  assert.equal(paused.state, 'Paused');
  assert.equal(paused.paused, true);
  assert.equal(paused.breached, false);

  const met = evaluateTicketSla(
    { priority: 'Medium', status: 'Resolved', createdAtMs: start, slaTargetHours: 24, slaDeadlineMs: start + 24 * h, resolvedAtMs: start + 10 * h },
    start + 50 * h
  );
  assert.equal(met.state, 'Met');
  assert.equal(met.breached, false);
});

test('computeSlaCompliance calculates accurate percentage and buckets', () => {
  const start = 1_000_000_000;
  const h = 3600_000;
  const result = computeSlaCompliance(
    [
      { priority: 'High', status: 'Open', createdAtMs: start, slaTargetHours: 8, slaDeadlineMs: start + 8 * h },
      { priority: 'Critical', status: 'Escalated', createdAtMs: start, slaTargetHours: 4, slaDeadlineMs: start + 4 * h },
    ],
    start + 5 * h
  );
  assert.equal(result.total, 2);
  assert.equal(result.withinSla, 1);
  assert.equal(result.breached, 1);
  assert.equal(result.compliancePct, 50);
  assert.equal(formatDuration(90 * 60_000), '1h 30m');
});

test('canTransitionStatus enforces role-based lifecycle transitions', () => {
  assert.equal(canTransitionStatus('employee', 'Resolved', 'Closed'), true);
  assert.equal(canTransitionStatus('employee', 'Resolved', 'Reopened'), true);
  assert.equal(canTransitionStatus('employee', 'Open', 'Closed'), false);
  assert.equal(canTransitionStatus('engineer', 'Open', 'In Progress'), true);
  assert.equal(canTransitionStatus('admin', 'Open', 'Closed'), true);
});

test('recommendAssignment picks matching team and lowest-workload available engineer', () => {
  const teams = [
    { teamId: 't-net', name: 'Network Support', categories: ['VPN', 'Network and Wi-Fi'], active: true },
    { teamId: 't-end', name: 'Endpoint Support', categories: ['Printer'], active: true },
  ];
  const members = [
    { uid: 'e1', displayName: 'Busy Net', role: 'engineer', teamId: 't-net', expertise: ['VPN'], availability: 'Available', active: true },
    { uid: 'e2', displayName: 'Free Net', role: 'engineer', teamId: 't-net', expertise: ['VPN'], availability: 'Available', active: true },
    { uid: 'e3', displayName: 'Offline Net', role: 'engineer', teamId: 't-net', expertise: ['VPN'], availability: 'Offline', active: true },
  ];
  const tickets = [
    { assignedEngineerId: 'e1', status: 'In Progress' },
    { assignedEngineerId: 'e1', status: 'Assigned' },
  ];
  const rec = recommendAssignment({ category: 'VPN', recommendedTeam: 'Network Support', teams, members, tickets });
  assert.equal(rec.team.teamId, 't-net');
  assert.equal(rec.engineer.uid, 'e2');
});

test('findSimilarResolvedTickets ranks matching category and keywords', () => {
  const target = { ticketId: 'T-NEW', category: 'VPN', subject: 'VPN client timeout', description: 'Cannot connect to office VPN after update' };
  const pool = [
    { ticketId: 'T-1', category: 'Printer', status: 'Resolved', subject: 'Paper jam floor 2', description: 'Printer error' },
    { ticketId: 'T-2', category: 'VPN', status: 'Resolved', subject: 'VPN handshake timeout', description: 'Fixed VPN profile after update', resolutionDetails: 'Reset profile' },
    { ticketId: 'T-3', category: 'VPN', status: 'Open', subject: 'VPN open ticket', description: 'Still open' },
  ];
  const similar = findSimilarResolvedTickets(target, pool);
  assert.equal(similar.length, 1);
  assert.equal(similar[0].ticketId, 'T-2');
});

test('buildSevenDayVolumeSeries and computeDashboardStats aggregate accurately', () => {
  const now = Date.now();
  const tickets = [
    { status: 'Open', priority: 'High', createdAtMs: now - 1000 },
    { status: 'In Progress', priority: 'Critical', createdAtMs: now - 2000 },
    { status: 'Resolved', priority: 'Medium', createdAtMs: now - 4 * 3600_000, resolvedAtMs: now - 1000, satisfactionRating: 5 },
  ];
  const series = buildSevenDayVolumeSeries(tickets, now);
  assert.equal(series.length, 7);
  assert.equal(series[6].created, 3);
  assert.equal(series[6].resolved, 1);

  const stats = computeDashboardStats(tickets);
  assert.equal(stats.total, 3);
  assert.equal(stats.open, 1);
  assert.equal(stats.inProgress, 1);
  assert.equal(stats.resolved, 1);
  assert.equal(stats.critical, 1);
  assert.equal(stats.avgSatisfaction, 5);
});

test('validation helpers enforce blueprint bounds and safe attachments', () => {
  const bad = validateTicketInput({ subject: 'hi', description: 'no', category: 'Invalid', priority: 'Nope' });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.subject);
  assert.ok(bad.errors.description);

  const good = validateTicketInput({
    subject: 'Cannot connect to office Wi-Fi',
    description: 'Connected to SSID but no intranet access.',
    category: 'Network and Wi-Fi',
    priority: 'Medium',
    impact: 'Medium',
    urgency: 'Medium',
  });
  assert.equal(good.valid, true);
  assert.equal(suggestPriorityByImpactUrgency('Organization-wide', 'High'), 'Critical');
  assert.equal(validateEmail('eng@company.com'), true);
  assert.equal(validateEmail('bad-email'), false);
  assert.equal(validateAttachmentFile({ type: 'application/x-msdownload', size: 100 }).valid, false);
  assert.equal(validateAttachmentFile({ type: 'image/png', size: 11 * 1024 * 1024 }).valid, false);
  assert.equal(validateAttachmentFile({ type: 'image/png', size: 2048 }).valid, true);
});

test('error sanitization hides raw JSON, auth metadata, UIDs, and emails', () => {
  const rawJson = JSON.stringify({
    error: 'Missing or insufficient permissions.',
    authInfo: { userId: 'abc123UID', email: 'secret@company.com', emailVerified: true },
    operationType: 'create',
    path: 'organizations/resolve-enterprise/tickets',
  });
  assert.equal(looksLikeRawJsonOrSensitive(rawJson), true);

  const sanitized = getUserFriendlyError(rawJson);
  assert.ok(!sanitized.includes('{'));
  assert.ok(!sanitized.includes('abc123UID'));
  assert.ok(!sanitized.includes('secret@company.com'));
  assert.ok(!sanitized.includes('authInfo'));
  assert.match(sanitized, /permission/i);

  assert.match(getFriendlyFirestoreMessage({ code: 'permission-denied' }, 'create'), /create this record/i);
  assert.match(getFriendlyFirestoreMessage({ code: 'unauthenticated' }), /sign in again/i);
  assert.match(getFriendlyFirestoreMessage({ code: 'unavailable' }), /internet connection/i);
  assert.match(getFriendlyFirestoreMessage({ code: 'resource-exhausted' }), /quota/i);
  assert.equal(getUserFriendlyError('Ticket created successfully.'), 'Ticket created successfully.');

  const rawPermString = getUserFriendlyError(new Error('Missing or insufficient permissions.'));
  assert.ok(!/missing or insufficient permissions/i.test(rawPermString));
  assert.match(rawPermString, /do not have permission/i);
  const rawPermCode = getUserFriendlyError({ code: 'permission-denied', message: 'permission-denied: refused' });
  assert.ok(!/permission-denied/i.test(rawPermCode));
  assert.match(rawPermCode, /permission/i);
});

test('authErrors helpers sanitize codes, validate forms, and enforce safe roles', () => {
  assert.match(friendlyAuthError({ code: 'auth/invalid-credential' }), /incorrect email or password/i);
  assert.match(friendlyAuthError({ code: 'auth/email-already-in-use' }), /already exists/i);
  assert.match(friendlyAuthError({ code: 'auth/weak-password' }), /6 characters/i);
  assert.match(friendlyAuthError({ code: 'auth/user-disabled' }), /disabled/i);
  assert.match(friendlyAuthError({ code: 'auth/network-request-failed' }), /network error/i);
  assert.match(friendlyAuthError({ code: 'auth/expired-action-code' }), /expired/i);
  assert.match(friendlyAuthError({ code: 'auth/user-token-expired' }), /session has expired/i);
  assert.match(friendlyAuthError({ code: 'auth/unauthorized-domain' }), /authorized domains/i);
  assert.match(friendlyAuthError({ code: 'auth/unauthorized-continue-uri' }), /redirect url/i);
  assert.match(friendlyAuthError({ code: 'auth/operation-not-allowed' }), /email\/password/i);
  assert.match(friendlyAuthError({ code: 'auth/configuration-not-found' }), /not fully configured/i);
  assert.match(friendlyAuthError({ code: 'auth/missing-password' }), /enter your password/i);
  assert.match(friendlyAuthError({ code: 'auth/web-storage-unsupported' }), /storage/i);
  assert.match(friendlyAuthError({ code: 'permission-denied' }), /membership/i);

  assert.equal(friendlyAuthError({ code: 'auth/unknown', message: 'UID:12345 secret@x.com' }).includes('12345'), false);

  const emptyLogin = validateAuthForm({ mode: 'login', email: '', password: '' });
  assert.equal(emptyLogin.valid, false);
  assert.match(emptyLogin.fieldErrors.email, /required/i);
  assert.match(emptyLogin.fieldErrors.password, /required/i);

  const invalidLogin = validateAuthForm({ mode: 'login', email: 'bad', password: '123' });
  assert.equal(invalidLogin.valid, false);
  assert.match(invalidLogin.fieldErrors.email, /valid/i);
  assert.match(invalidLogin.fieldErrors.password, /6 characters/i);

  assert.equal(validateAuthForm({ mode: 'login', email: 'bad', password: 'password1' }).valid, false);
  assert.equal(validateAuthForm({ mode: 'login', email: 'a@b.com', password: '123' }).valid, false);
  assert.equal(validateAuthForm({ mode: 'login', email: 'a@b.com', password: 'password1' }).valid, true);

  const emptyRegister = validateAuthForm({ mode: 'register', name: '', email: '', password: '', confirmPassword: '' });
  assert.equal(emptyRegister.valid, false);
  assert.match(emptyRegister.fieldErrors.name, /required/i);
  assert.match(emptyRegister.fieldErrors.email, /required/i);
  assert.match(emptyRegister.fieldErrors.password, /required/i);
  assert.match(emptyRegister.fieldErrors.confirmPassword, /confirm/i);

  const shortRegister = validateAuthForm({ mode: 'register', name: 'A', email: 'a@b.com', password: '123', confirmPassword: '456' });
  assert.equal(shortRegister.valid, false);
  assert.match(shortRegister.fieldErrors.name, /2 characters/i);
  assert.match(shortRegister.fieldErrors.password, /6 characters/i);
  assert.match(shortRegister.fieldErrors.confirmPassword, /do not match/i);

  assert.equal(validateAuthForm({ mode: 'register', name: 'A', email: 'a@b.com', password: 'password1', confirmPassword: 'password1' }).valid, false);
  assert.equal(validateAuthForm({ mode: 'register', name: 'Alex Morgan', email: 'a@b.com', password: 'password1', confirmPassword: 'password2' }).valid, false);
  assert.equal(validateAuthForm({ mode: 'register', name: 'Alex Morgan', email: 'a@b.com', password: 'password1', confirmPassword: 'password1' }).valid, true);

  const emptyReset = validateAuthForm({ mode: 'reset', email: '   ' });
  assert.equal(emptyReset.valid, false);
  assert.match(emptyReset.fieldErrors.email, /required/i);
  assert.equal(validateAuthForm({ mode: 'reset', email: 'bad' }).valid, false);
  assert.equal(validateAuthForm({ mode: 'reset', email: 'a@b.com' }).valid, true);

  assert.equal(getHomeRouteForRole('employee'), '/dashboard');
  assert.equal(getHomeRouteForRole('engineer'), '/dashboard');
  assert.equal(getHomeRouteForRole('admin'), '/dashboard');
  assert.equal(getHomeRouteForRole('superadmin'), '/dashboard');

  assert.equal(resolveTrustedRole({ memberRole: 'engineer', claimRole: undefined }), 'engineer');
  assert.equal(resolveTrustedRole({ memberRole: undefined, claimRole: 'admin' }), 'admin');
  assert.equal(resolveTrustedRole({ memberRole: 'superadmin', claimRole: 'owner' }), 'employee');
  assert.equal(resolveTrustedRole({ memberRole: undefined, claimRole: undefined }), 'employee');
});

test('inferIssueClassification and buildTicketDraftFromConversation accurately classify core IT issues', () => {
  assert.equal(inferIssueClassification('Floor 3 printer offline and showing error').category, 'Printer');
  assert.equal(inferIssueClassification('Internet connection failure on office Wi-Fi').category, 'Network and Wi-Fi');
  assert.equal(inferIssueClassification('VPN connection failure with timeout').category, 'VPN');
  assert.equal(inferIssueClassification('I forgot my password and am locked out').category, 'Password reset');
  assert.equal(inferIssueClassification('Outlook not working and emails stuck in outbox').category, 'Email');

  const wifiDraft = buildTicketDraftFromConversation({
    draft: { category: 'Other technical issues' },
    messages: [{ role: 'user', text: 'My office Wi-Fi has no internet connection for our entire floor.' }],
  });
  assert.equal(wifiDraft.category, 'Network and Wi-Fi');
  assert.equal(wifiDraft.recommendedTeam, 'Network Support');
  assert.equal(wifiDraft.impact, 'Organization-wide');
  assert.equal(wifiDraft.priority, 'Critical');
  assert.ok(wifiDraft.subject.length >= 3);
  assert.ok(wifiDraft.description.length >= 10);

  const printerDraft = buildTicketDraftFromConversation({
    draft: null,
    messages: [{ role: 'user', text: 'Printer offline near reception' }],
  });
  assert.equal(printerDraft.category, 'Printer');
  assert.equal(printerDraft.recommendedTeam, 'Endpoint Support');
});

test('findSimilarResolvedTickets rejects unrelated cross-category matches and strips confidential notes', () => {
  const wifiTicket = {
    ticketId: 'IT-NEW',
    organizationId: 'org-1',
    category: 'Network and Wi-Fi',
    subject: 'Office Wi-Fi connection failure',
    description: 'Cannot connect laptop to corporate office Wi-Fi today, issue started this morning',
  };
  const pool = [
    {
      ticketId: 'IT-LOGIN',
      organizationId: 'org-1',
      category: 'Login and authentication',
      status: 'Resolved',
      subject: 'Corporate login issue on laptop today',
      description: 'Connection failed with SSO error in office morning',
      internalNotes: 'Secret token debug info',
      resolutionDetails: 'Reset MFA device',
    },
    {
      ticketId: 'IT-WIFI',
      organizationId: 'org-1',
      category: 'Network and Wi-Fi',
      status: 'Resolved',
      subject: 'Wi-Fi DNS lease failure',
      description: 'Corporate Wi-Fi had no internet access after sleep',
      internalNotes: 'Internal switch port detail',
      resolutionDetails: 'Renewed DHCP lease and flushed DNS',
      employeeId: 'emp-2',
    },
  ];
  const staffMatches = findSimilarResolvedTickets(wifiTicket, pool, 4, {
    organizationId: 'org-1',
    role: 'engineer',
    uid: 'eng-1',
  });
  assert.equal(staffMatches.length, 1);
  assert.equal(staffMatches[0].ticketId, 'IT-WIFI');
  assert.equal('internalNotes' in staffMatches[0], false);

  const empMatches = findSimilarResolvedTickets(wifiTicket, pool, 4, {
    organizationId: 'org-1',
    role: 'employee',
    uid: 'emp-1',
  });
  assert.equal(empMatches.length, 0);
});

test('computeTeamStats counts only active engineers and excludes inactive members and employees', () => {
  const teams = [{ teamId: 't-net', name: 'Network Support', categories: ['VPN'], active: true }];
  const members = [
    { uid: 'e1', role: 'engineer', teamId: 't-net', availability: 'Available', active: true },
    { uid: 'e2', role: 'admin', teamId: 't-net', availability: 'Busy', active: true },
    { uid: 'e3', role: 'engineer', teamId: 't-net', availability: 'Available', active: false },
    { uid: 'u1', role: 'employee', teamId: 't-net', availability: 'Available', active: true },
  ];
  const tickets = [
    { assignedTeamId: 't-net', assignedEngineerId: 'e1', status: 'In Progress' },
    { assignedTeamId: 't-net', assignedEngineerId: '', status: 'Open' },
    { assignedTeamId: 't-net', assignedEngineerId: 'e1', status: 'Resolved' },
  ];
  const [stat] = computeTeamStats({ teams, members, tickets });
  assert.equal(stat.activeEngineersCount, 2);
  assert.equal(stat.availableEngineersCount, 1);
  assert.equal(stat.inactiveMembersCount, 1);
  assert.equal(stat.openTicketsCount, 2);
  assert.equal(stat.unassignedTicketsCount, 1);
  assert.equal(stat.engineerWorkloadCount, 1);

  const rec = recommendAssignment({
    category: 'VPN',
    teams,
    members: [
      { uid: 'inactive', role: 'engineer', teamId: 't-net', availability: 'Available', active: false },
      { uid: 'emp', role: 'employee', teamId: 't-net', availability: 'Available', active: true },
      { uid: 'offline', role: 'engineer', teamId: 't-net', availability: 'Offline', active: true },
    ],
    tickets: [],
  });
  assert.equal(rec.engineer, null);
});

test('validateAttachmentFile blocks unsafe extensions even with spoofed MIME types', () => {
  assert.equal(validateAttachmentFile({ name: 'script.exe', type: 'image/png', size: 100 }).valid, false);
  assert.equal(validateAttachmentFile({ name: 'xss.svg', type: 'image/png', size: 100 }).valid, false);
  assert.equal(validateAttachmentFile({ name: 'page.html', type: 'text/plain', size: 100 }).valid, false);
  assert.equal(validateAttachmentFile({ name: 'error-log.txt', type: 'text/plain', size: 100 }).valid, true);
  assert.equal(validateAttachmentFile({ name: 'screenshot.webp', type: 'image/webp', size: 5000 }).valid, true);
  assert.equal(validateAttachmentFile({ name: 'invoice.pdf', type: 'application/pdf', size: 5000 }).valid, true);
});

