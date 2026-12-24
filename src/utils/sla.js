import { DEFAULT_SLA_POLICIES } from '../constants/helpdesk.js';

export function getSlaTargetHours(priority, policies = DEFAULT_SLA_POLICIES) {
  const match = policies.find((p) => p.priority === priority);
  if (match && Number.isFinite(match.targetHours) && match.targetHours > 0) {
    return match.targetHours;
  }
  const fallback = DEFAULT_SLA_POLICIES.find((p) => p.priority === priority);
  return fallback ? fallback.targetHours : 24;
}

export function getSlaWarningThreshold(priority, policies = DEFAULT_SLA_POLICIES) {
  const match = policies.find((p) => p.priority === priority);
  return match && Number.isFinite(match.warningThresholdPct) ? match.warningThresholdPct : 75;
}

export function calculateSlaDeadlineMs(createdMs, priority, policies = DEFAULT_SLA_POLICIES) {
  const hours = getSlaTargetHours(priority, policies);
  return createdMs + hours * 3600 * 1000;
}

export function formatDuration(ms) {
  const abs = Math.abs(ms);
  const totalMinutes = Math.floor(abs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(1, minutes)}m`;
}

/**
 * Evaluates SLA state for a single ticket using server/epoch ms timestamps.
 * Never claims continuous background escalation; computed live on view.
 */
export function evaluateTicketSla(ticket, nowMs = Date.now(), policies = DEFAULT_SLA_POLICIES) {
  const createdMs = ticket.createdAtMs || nowMs;
  const targetHours = ticket.slaTargetHours || getSlaTargetHours(ticket.priority, policies);
  const totalWindowMs = targetHours * 3600 * 1000;
  const pausedMs = ticket.slaPausedMs || 0;
  const baseDeadlineMs = ticket.slaDeadlineMs || createdMs + totalWindowMs;
  const warningPct = getSlaWarningThreshold(ticket.priority, policies);

  if (ticket.status === 'Resolved' || ticket.status === 'Closed') {
    const finishedMs = ticket.resolvedAtMs || ticket.closedAtMs || nowMs;
    const breached = finishedMs > baseDeadlineMs + pausedMs;
    return {
      state: breached ? 'Breached' : 'Met',
      label: breached ? 'Resolved late' : 'Within SLA',
      remainingMs: baseDeadlineMs + pausedMs - finishedMs,
      deadlineMs: baseDeadlineMs + pausedMs,
      breached,
      atRisk: false,
      paused: false,
    };
  }

  const policy = policies.find((p) => p.priority === ticket.priority);
  const pauseOnWaiting = policy ? policy.pauseOnWaiting !== false : true;
  if (ticket.status === 'Waiting for Employee' && pauseOnWaiting) {
    const effectiveNow = ticket.pausedAtMs || nowMs;
    const remainingMs = baseDeadlineMs + pausedMs - effectiveNow;
    return {
      state: 'Paused',
      label: `Paused · ${formatDuration(remainingMs)} left`,
      remainingMs,
      deadlineMs: baseDeadlineMs + pausedMs,
      breached: remainingMs < 0,
      atRisk: false,
      paused: true,
    };
  }

  const effectiveDeadlineMs = baseDeadlineMs + pausedMs;
  const remainingMs = effectiveDeadlineMs - nowMs;
  const elapsedMs = totalWindowMs - remainingMs;
  const elapsedPct = totalWindowMs > 0 ? (elapsedMs / totalWindowMs) * 100 : 100;

  if (remainingMs < 0) {
    return {
      state: 'Breached',
      label: `${formatDuration(remainingMs)} overdue`,
      remainingMs,
      deadlineMs: effectiveDeadlineMs,
      breached: true,
      atRisk: false,
      paused: false,
    };
  }

  if (elapsedPct >= warningPct) {
    return {
      state: 'At Risk',
      label: `${formatDuration(remainingMs)} left`,
      remainingMs,
      deadlineMs: effectiveDeadlineMs,
      breached: false,
      atRisk: true,
      paused: false,
    };
  }

  return {
    state: 'On Track',
    label: `${formatDuration(remainingMs)} left`,
    remainingMs,
    deadlineMs: effectiveDeadlineMs,
    breached: false,
    atRisk: false,
    paused: false,
  };
}

export function computeSlaCompliance(tickets = [], nowMs = Date.now(), policies = DEFAULT_SLA_POLICIES) {
  if (tickets.length === 0) {
    return {
      compliancePct: 100,
      withinSla: 0,
      breached: 0,
      attention: 0,
      paused: 0,
      total: 0,
    };
  }
  let withinSla = 0;
  let breached = 0;
  let attention = 0;
  let paused = 0;

  for (const ticket of tickets) {
    const sla = evaluateTicketSla(ticket, nowMs, policies);
    if (sla.breached) {
      breached += 1;
    } else {
      withinSla += 1;
      if (sla.atRisk) attention += 1;
      if (sla.paused) paused += 1;
    }
  }

  const compliancePct = Math.round((withinSla / tickets.length) * 100);
  return {
    compliancePct,
    withinSla,
    breached,
    attention,
    paused,
    total: tickets.length,
  };
}
