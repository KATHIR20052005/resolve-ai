import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';
import { auth, db, storage, handleFirestoreError, OperationType } from './firebase.js';
import { DEFAULT_ORG_ID, DEFAULT_ORG_NAME, DEFAULT_SLA_POLICIES, BOOTSTRAPPED_ADMIN_EMAIL } from '../constants/helpdesk.js';
import { calculateSlaDeadlineMs, getSlaTargetHours } from '../utils/sla.js';
import { formatTicketNumber, recommendAssignment } from '../utils/workflow.js';
import { safeId, truncate, validateAttachmentFile } from '../utils/validation.js';

function tsToMs(val) {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val.toMillis === 'function') return val.toMillis();
  if (typeof val.seconds === 'number') return val.seconds * 1000;
  return 0;
}

export function normalizeDoc(snap) {
  const data = snap.data();
  return {
    id: snap.id,
    ...data,
    createdAtMs: data.createdAtMs || tsToMs(data.createdAt),
    updatedAtMs: data.updatedAtMs || tsToMs(data.updatedAt),
  };
}

function cleanStringList(list, maxItems, maxItemLen = 300) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((s) => typeof s === 'string' && s.trim().length > 0)
    .map((s) => truncate(s, maxItemLen))
    .slice(0, maxItems);
}

function cleanInt(value, minVal, maxVal, fallback = minVal) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(minVal, Math.min(maxVal, Math.round(num)));
}

function requireSignedInUid(operationType, path) {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    handleFirestoreError(
      { code: 'unauthenticated', message: 'User must be signed in.' },
      operationType,
      path
    );
  }
  return uid;
}

export async function ensureUserWorkspace(firebaseUser, options = {}) {
  const uid = firebaseUser.uid;
  const email = (firebaseUser.email || '').toLowerCase();
  const isBootAdmin = email === BOOTSTRAPPED_ADMIN_EMAIL && Boolean(firebaseUser.emailVerified);
  const orgId = DEFAULT_ORG_ID;
  const preferredName = truncate(options.displayNameOverride || firebaseUser.displayName || email.split('@')[0] || 'User', 120) || 'User';

  // 1. Check / create private user profile
  const userRef = doc(db, 'users', uid);
  let profile = null;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      profile = normalizeDoc(snap);
    } else {
      const role = isBootAdmin ? 'admin' : 'employee';
      const payload = {
        uid,
        email: truncate(firebaseUser.email || '', 254),
        displayName: preferredName,
        role,
        orgId,
        department: isBootAdmin ? 'IT Support' : 'Operations',
        jobTitle: isBootAdmin ? 'IT Administrator' : 'Employee',
        photoURL: truncate(firebaseUser.photoURL || '', 1000),
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, payload);
      profile = { ...payload, createdAtMs: Date.now(), updatedAtMs: Date.now() };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }

  // 2. Ensure default organization exists (only bootstrapped admin creates it)
  const activeOrgId = profile?.orgId || orgId;
  const orgRef = doc(db, 'organizations', activeOrgId);
  if (isBootAdmin) {
    try {
      const orgSnap = await getDoc(orgRef);
      if (!orgSnap.exists()) {
        await setDoc(orgRef, {
          orgId: activeOrgId,
          name: DEFAULT_ORG_NAME,
          domain: email.split('@')[1] || 'enterprise.local',
          ownerId: uid,
          ticketCounter: 0,
          slaPauseOnWaiting: true,
          maxAttachmentMb: 10,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        // Seed default SLA policies & core teams once when org is first initialized
        const batch = writeBatch(db);
        for (const p of DEFAULT_SLA_POLICIES) {
          batch.set(doc(db, 'organizations', activeOrgId, 'slaPolicies', p.priority), {
            ...p,
            updatedBy: uid,
            updatedAt: serverTimestamp(),
          });
        }
        const initialTeams = [
          {
            teamId: 'team-network',
            name: 'Network Support',
            description: 'Wi-Fi, VPN, DNS, and infrastructure connectivity.',
            categories: ['Network and Wi-Fi', 'VPN', 'Server and infrastructure'],
            leadUid: uid,
            active: true,
          },
          {
            teamId: 'team-endpoint',
            name: 'Endpoint Support',
            description: 'Hardware, laptops, software, and printers.',
            categories: ['Hardware', 'Software', 'Printer', 'Application errors'],
            leadUid: uid,
            active: true,
          },
          {
            teamId: 'team-identity',
            name: 'Identity & Access',
            description: 'SSO, MFA, passwords, email, and security incidents.',
            categories: ['Login and authentication', 'Password reset', 'Email', 'Access requests', 'Security incidents'],
            leadUid: uid,
            active: true,
          },
        ];
        for (const team of initialTeams) {
          batch.set(doc(db, 'organizations', activeOrgId, 'teams', team.teamId), {
            ...team,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `organizations/${activeOrgId}`);
    }
  }

  // 3. Ensure member record exists
  const memberRef = doc(db, 'organizations', activeOrgId, 'members', uid);
  let member = null;
  try {
    const memberSnap = await getDoc(memberRef);
    if (memberSnap.exists()) {
      member = normalizeDoc(memberSnap);
      if (isBootAdmin && (member.role !== 'admin' || member.active !== true)) {
        await updateDoc(memberRef, { role: 'admin', active: true, updatedAt: serverTimestamp() });
        member = { ...member, role: 'admin', active: true };
      }
    } else {
      const role = isBootAdmin ? 'admin' : 'employee';
      const memberPayload = {
        uid,
        displayName: truncate(profile.displayName || 'User', 120),
        email: truncate(profile.email || '', 254),
        role,
        department: profile.department || 'Operations',
        jobTitle: profile.jobTitle || (role === 'admin' ? 'IT Administrator' : 'Employee'),
        teamId: role === 'admin' ? 'team-network' : '',
        availability: 'Available',
        expertise: role === 'admin' ? ['Network and Wi-Fi', 'VPN', 'Security incidents'] : [],
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(memberRef, memberPayload);
      member = { ...memberPayload, createdAtMs: Date.now(), updatedAtMs: Date.now() };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `organizations/${activeOrgId}/members/${uid}`);
  }

  return { profile, member, orgId: activeOrgId };
}

/**
 * Safely updates a user's own profile fields in both /users/{uid} and /organizations/{orgId}/members/{uid},
 * matching the exact affectedKeys permitted by Firestore security rules.
 */
export async function updateUserProfileAndMember({ orgId, uid, updates }) {
  const authedUid = requireSignedInUid(OperationType.UPDATE, `users/${uid}`);
  if (authedUid !== uid) {
    handleFirestoreError(
      { code: 'permission-denied', message: 'Cannot modify another user profile.' },
      OperationType.UPDATE,
      `users/${uid}`
    );
  }
  const cleanName = truncate(updates.displayName, 120);
  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }
  const department = truncate(updates.department || 'Operations', 100);
  const jobTitle = truncate(updates.jobTitle || '', 120);
  const availability = ['Available', 'Busy', 'Away', 'Offline'].includes(updates.availability)
    ? updates.availability
    : 'Available';

  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      department,
      jobTitle,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }

  try {
    await updateDoc(doc(db, 'organizations', orgId, 'members', uid), {
      displayName: cleanName,
      department,
      jobTitle,
      availability,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `organizations/${orgId}/members/${uid}`);
  }

  return { displayName: cleanName, department, jobTitle, availability };
}

export function subscribeTickets({ orgId, role, uid, onData, onError }) {
  const path = `organizations/${orgId}/tickets`;
  const q =
    role === 'employee'
      ? query(collection(db, path), where('employeeId', '==', uid), limit(100))
      : query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map(normalizeDoc).sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeNotifications({ orgId, uid, onData, onError }) {
  const path = `organizations/${orgId}/notifications`;
  const q = query(collection(db, path), where('recipientUid', '==', uid), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map(normalizeDoc).sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function fetchOrgReferenceData({ orgId, role }) {
  const safeGet = async (q, path) => {
    try {
      return await getDocs(q);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  };

  const [teamsSnap, membersSnap, policiesSnap, kbSnap] = await Promise.all([
    safeGet(query(collection(db, 'organizations', orgId, 'teams'), limit(30)), `organizations/${orgId}/teams`),
    safeGet(query(collection(db, 'organizations', orgId, 'members'), limit(100)), `organizations/${orgId}/members`),
    safeGet(query(collection(db, 'organizations', orgId, 'slaPolicies'), limit(10)), `organizations/${orgId}/slaPolicies`),
    safeGet(
      role === 'employee'
        ? query(collection(db, 'organizations', orgId, 'knowledgeBase'), where('status', '==', 'published'), limit(60))
        : query(collection(db, 'organizations', orgId, 'knowledgeBase'), limit(60)),
      `organizations/${orgId}/knowledgeBase`
    ),
  ]);

  let auditLogs = [];
  let invitations = [];
  if (role === 'admin') {
    const [logsSnap, invSnap] = await Promise.all([
      safeGet(query(collection(db, 'organizations', orgId, 'auditLogs'), orderBy('createdAt', 'desc'), limit(60)), `organizations/${orgId}/auditLogs`),
      safeGet(query(collection(db, 'organizations', orgId, 'invitations'), limit(40)), `organizations/${orgId}/invitations`),
    ]);
    auditLogs = logsSnap.docs.map(normalizeDoc);
    invitations = invSnap.docs.map(normalizeDoc);
  }

  return {
    teams: teamsSnap.docs.map(normalizeDoc),
    members: membersSnap.docs.map(normalizeDoc),
    slaPolicies: policiesSnap.docs.length
      ? policiesSnap.docs.map(normalizeDoc)
      : DEFAULT_SLA_POLICIES,
    knowledgeBase: kbSnap.docs.map(normalizeDoc).sort((a, b) => b.updatedAtMs - a.updatedAtMs),
    auditLogs,
    invitations,
  };
}

export async function createTicketRecord({
  orgId,
  user,
  form,
  aiAnalysis = null,
  teams = [],
  members = [],
  tickets = [],
  slaPolicies = DEFAULT_SLA_POLICIES,
}) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    handleFirestoreError(
      { code: 'unauthenticated', message: 'User must be signed in before creating a ticket.' },
      OperationType.CREATE,
      `organizations/${orgId}/tickets`
    );
  }

  const uid = currentUser.uid;
  const email = (currentUser.email || user?.email || '').toLowerCase();
  const isBootAdmin = email === BOOTSTRAPPED_ADMIN_EMAIL && Boolean(currentUser.emailVerified);
  const employeeName = truncate(user?.displayName || currentUser.displayName || email.split('@')[0] || 'Employee', 120) || 'Employee';

  const orgRef = doc(db, 'organizations', orgId);
  const priority = form.priority || aiAnalysis?.suggestedPriority || 'Medium';
  const category = form.category || aiAnalysis?.suggestedCategory || 'Other technical issues';
  const recommendation = recommendAssignment({
    category,
    recommendedTeam: aiAnalysis?.recommendedTeam,
    teams,
    members,
    tickets,
  });

  const nowMs = Date.now();
  const slaTargetHours = Math.max(1, Math.min(720, Math.round(Number(getSlaTargetHours(priority, slaPolicies)) || 24)));
  const slaDeadlineMs = Math.max(0, Math.round(Number(calculateSlaDeadlineMs(nowMs, priority, slaPolicies)) || nowMs + 24 * 3600_000));

  // Step 1: Allocate sequential ticket ID atomically on the org root (isolated error reporting)
  let ticketId = '';
  let counterOp = OperationType.GET;
  try {
    await runTransaction(db, async (tx) => {
      counterOp = OperationType.GET;
      const orgSnap = await tx.get(orgRef);
      const existingData = orgSnap.exists() ? orgSnap.data() : null;
      const rawCounter = Number(existingData?.ticketCounter);
      const nextCount = (Number.isFinite(rawCounter) && rawCounter >= 0 ? Math.floor(rawCounter) : 0) + 1;

      if (orgSnap.exists()) {
        ticketId = formatTicketNumber(nextCount);
        counterOp = OperationType.UPDATE;
        const hasValidCoreOrg =
          typeof existingData?.orgId === 'string' &&
          typeof existingData?.name === 'string' &&
          typeof existingData?.ownerId === 'string' &&
          typeof existingData?.slaPauseOnWaiting === 'boolean' &&
          existingData?.createdAt != null;
        if (hasValidCoreOrg) {
          tx.update(orgRef, { ticketCounter: nextCount, updatedAt: serverTimestamp() });
        } else if (isBootAdmin) {
          tx.set(orgRef, {
            orgId,
            name: DEFAULT_ORG_NAME,
            domain: email.split('@')[1] || 'enterprise.local',
            ownerId: existingData?.ownerId || uid,
            ticketCounter: nextCount,
            slaPauseOnWaiting: true,
            maxAttachmentMb: 10,
            createdAt: existingData?.createdAt || serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          // Non-admin cannot rewrite legacy org root; use collision-free ID
          const suffix = `${Date.now().toString().slice(-5)}${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
          ticketId = `IT-${new Date().getFullYear()}-${suffix}`;
        }
      } else if (isBootAdmin) {
        ticketId = formatTicketNumber(nextCount);
        counterOp = OperationType.CREATE;
        tx.set(orgRef, {
          orgId,
          name: DEFAULT_ORG_NAME,
          domain: email.split('@')[1] || 'enterprise.local',
          ownerId: uid,
          ticketCounter: nextCount,
          slaPauseOnWaiting: true,
          maxAttachmentMb: 10,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const suffix = `${Date.now().toString().slice(-5)}${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
        ticketId = `IT-${new Date().getFullYear()}-${suffix}`;
      }
    });
  } catch (err) {
    handleFirestoreError(err, counterOp, `organizations/${orgId}`);
  }

  // Step 2: Create the ticket document itself (isolated error reporting)
  const ticketPath = `organizations/${orgId}/tickets/${ticketId}`;
  const assignedEng = recommendation.engineer;
  const assignedTeam = recommendation.team;
  const possibleCauses = Array.isArray(aiAnalysis?.possibleCauses)
    ? aiAnalysis.possibleCauses.filter((s) => typeof s === 'string' && s.trim()).map((s) => truncate(s, 300)).slice(0, 5)
    : [];
  const recommendations = Array.isArray(aiAnalysis?.troubleshootingSteps)
    ? aiAnalysis.troubleshootingSteps.filter((s) => typeof s === 'string' && s.trim()).map((s) => truncate(s, 400)).slice(0, 6)
    : [];

  const ticketPayload = {
    ticketId,
    organizationId: orgId,
    subject: truncate(form.subject, 200),
    description: truncate(form.description, 5000),
    category: truncate(category, 80),
    department: truncate(form.department || user?.department || 'Operations', 100),
    priority,
    impact: form.impact || 'Medium',
    urgency: form.urgency || 'Medium',
    status: assignedEng ? 'Assigned' : 'Open',
    deviceType: truncate(form.deviceType || 'Laptop', 80),
    operatingSystem: truncate(form.operatingSystem || 'Windows 11', 80),
    contactPreference: truncate(form.contactPreference || 'In-app ticket thread', 60),
    employeeId: uid,
    employeeName,
    assignedEngineerId: truncate(assignedEng?.uid || '', 128),
    assignedEngineerName: truncate(assignedEng?.displayName || '', 120),
    assignedTeamId: truncate(assignedTeam?.teamId || '', 128),
    assignedTeamName: truncate(assignedTeam?.name || '', 120),
    aiSummary: truncate(aiAnalysis?.summary || '', 1200),
    aiSuggestedCategory: truncate(aiAnalysis?.suggestedCategory || '', 80),
    aiSuggestedPriority: truncate(aiAnalysis?.suggestedPriority || '', 40),
    aiRecommendedTeam: truncate(aiAnalysis?.recommendedTeam || '', 120),
    aiPossibleCauses: possibleCauses,
    aiRecommendations: recommendations,
    slaTargetHours,
    slaDeadlineMs,
    slaPausedMs: 0,
    resolutionDetails: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, ticketPath), ticketPayload);
  } catch (err) {
    if (import.meta.env.DEV) {
      console.error('Ticket create rule check summary:', {
        ticketIdValid: /^[a-zA-Z0-9_-]+$/.test(ticketId),
        orgIdValid: /^[a-zA-Z0-9_-]+$/.test(orgId),
        subjectLen: ticketPayload.subject.length,
        descriptionLen: ticketPayload.description.length,
        categoryLen: ticketPayload.category.length,
        employeeNameLen: ticketPayload.employeeName.length,
        priority: ticketPayload.priority,
        impact: ticketPayload.impact,
        urgency: ticketPayload.urgency,
        status: ticketPayload.status,
        slaTargetHours: ticketPayload.slaTargetHours,
        slaDeadlineMs: ticketPayload.slaDeadlineMs,
        slaDeadlineIsInt: Number.isInteger(ticketPayload.slaDeadlineMs),
        causesCount: ticketPayload.aiPossibleCauses.length,
        recsCount: ticketPayload.aiRecommendations.length,
        badKeys: Object.keys(ticketPayload).filter((k) => ticketPayload[k] === undefined),
        isBootAdminClient: isBootAdmin,
      });
    }
    handleFirestoreError(err, OperationType.CREATE, ticketPath);
  }

  // Step 3: Non-blocking side effects (activity, notification, audit log)
  const actor = { ...user, uid, displayName: employeeName };
  await addActivityEntry({
    orgId,
    ticketId,
    actor,
    action: 'Ticket created',
    detail: recommendation.engineer
      ? `Auto-assigned to ${recommendation.engineer.displayName} (${recommendation.team?.name || 'IT Support'})`
      : 'Added to unassigned queue',
  });

  await createNotification({
    orgId,
    recipientUid: uid,
    type: 'ticket_created',
    title: `Created ${ticketId}`,
    message: `${truncate(form.subject, 120)}`,
    ticketId,
  });

  if (recommendation.engineer && recommendation.engineer.uid !== uid) {
    await createNotification({
      orgId,
      recipientUid: recommendation.engineer.uid,
      type: 'ticket_assigned',
      title: `Assigned ${ticketId}`,
      message: `${truncate(form.subject, 120)}`,
      ticketId,
    });
  }

  await addAuditLog({
    orgId,
    actor,
    action: 'ticket.created',
    targetType: 'ticket',
    targetId: ticketId,
    details: `${category} · ${priority}`,
  });

  return ticketId;
}

export async function updateTicketFields({
  orgId,
  ticketId,
  updates,
  actor,
  actionLabel,
  detail,
  previousTicket = null,
  staffUids = [],
}) {
  const path = `organizations/${orgId}/tickets/${ticketId}`;
  const cleanUpdates = {};
  for (const [k, v] of Object.entries(updates || {})) {
    if (v !== undefined) cleanUpdates[k] = v;
  }

  const numBounds = {
    slaTargetHours: [1, 720],
    slaDeadlineMs: [0, 9999999999999],
    slaPausedMs: [0, 9999999999999],
    pausedAtMs: [0, 9999999999999],
    resolvedAtMs: [0, 9999999999999],
    closedAtMs: [0, 9999999999999],
    satisfactionRating: [1, 5],
  };
  for (const [key, [minVal, maxVal]] of Object.entries(numBounds)) {
    if (key in cleanUpdates && cleanUpdates[key] !== null) {
      cleanUpdates[key] = cleanInt(cleanUpdates[key], minVal, maxVal, minVal);
    }
  }

  const strBounds = {
    subject: 200,
    description: 5000,
    category: 80,
    department: 100,
    deviceType: 80,
    operatingSystem: 80,
    contactPreference: 60,
    employeeName: 120,
    assignedEngineerId: 128,
    assignedEngineerName: 120,
    assignedTeamId: 128,
    assignedTeamName: 120,
    aiSummary: 1200,
    aiSuggestedCategory: 80,
    aiSuggestedPriority: 40,
    aiRecommendedTeam: 120,
    resolutionDetails: 3000,
    satisfactionComment: 1000,
  };
  for (const [key, maxLen] of Object.entries(strBounds)) {
    if (typeof cleanUpdates[key] === 'string') {
      cleanUpdates[key] = truncate(cleanUpdates[key], maxLen);
    }
  }

  if ('aiPossibleCauses' in cleanUpdates) {
    cleanUpdates.aiPossibleCauses = cleanStringList(cleanUpdates.aiPossibleCauses, 10, 300);
  }
  if ('aiRecommendations' in cleanUpdates) {
    cleanUpdates.aiRecommendations = cleanStringList(cleanUpdates.aiRecommendations, 15, 400);
  }

  try {
    await updateDoc(doc(db, path), {
      ...cleanUpdates,
      updatedAt: serverTimestamp(),
    });
    if (actionLabel) {
      await addActivityEntry({ orgId, ticketId, actor, action: actionLabel, detail: detail || '' });
    }
    await addAuditLog({
      orgId,
      actor,
      action: `ticket.${(actionLabel || 'updated').toLowerCase().replace(/\s+/g, '_')}`,
      targetType: 'ticket',
      targetId: ticketId,
      details: detail || Object.keys(cleanUpdates).join(', '),
    });

    // Non-blocking lifecycle notifications
    if (previousTicket) {
      const actorUid = actor?.uid || auth.currentUser?.uid || '';
      const subjectLabel = truncate(cleanUpdates.subject || previousTicket.subject || ticketId, 110);
      const notifySet = new Set();
      const sendOnce = async (recipientUid, type, title, message) => {
        if (!recipientUid || recipientUid === actorUid) return;
        const key = `${recipientUid}:${type}`;
        if (notifySet.has(key)) return;
        notifySet.add(key);
        await createNotification({ orgId, recipientUid, type, title, message, ticketId });
      };

      const nextEng = cleanUpdates.assignedEngineerId;
      if (typeof nextEng === 'string' && nextEng && nextEng !== previousTicket.assignedEngineerId) {
        await sendOnce(nextEng, 'ticket_assigned', `Assigned ${ticketId}`, subjectLabel);
      }

      const nextStatus = cleanUpdates.status;
      if (nextStatus && nextStatus !== previousTicket.status) {
        if (nextStatus === 'Resolved') {
          await sendOnce(
            previousTicket.employeeId,
            'ticket_resolved',
            `Resolved ${ticketId}`,
            truncate(cleanUpdates.resolutionDetails || subjectLabel, 140)
          );
        } else if (nextStatus === 'Escalated') {
          const targets = Array.from(new Set([...(Array.isArray(staffUids) ? staffUids : []), previousTicket.assignedEngineerId].filter(Boolean)));
          await Promise.all(
            targets.slice(0, 8).map((uidTarget) =>
              sendOnce(uidTarget, 'ticket_escalated', `Escalated ${ticketId}`, `${subjectLabel}`)
            )
          );
        } else if (nextStatus === 'Reopened' || nextStatus === 'Closed') {
          const targetEng = nextEng || previousTicket.assignedEngineerId;
          await sendOnce(
            targetEng,
            nextStatus === 'Reopened' ? 'ticket_reopened' : 'ticket_closed',
            `${nextStatus} ${ticketId}`,
            `${actor?.displayName || 'User'}: ${subjectLabel}`
          );
        } else {
          await sendOnce(
            previousTicket.employeeId,
            'status_changed',
            `Status updated: ${ticketId}`,
            `Now ${nextStatus}`
          );
        }
      }
    }
  } catch (err) {
    if (import.meta.env.DEV) {
      console.error('Ticket update rule check summary:', {
        updateKeys: Object.keys(cleanUpdates),
        status: cleanUpdates.status,
        priority: cleanUpdates.priority,
        categoryLen: typeof cleanUpdates.category === 'string' ? cleanUpdates.category.length : undefined,
        resolutionLen: typeof cleanUpdates.resolutionDetails === 'string' ? cleanUpdates.resolutionDetails.length : undefined,
        causesCount: Array.isArray(cleanUpdates.aiPossibleCauses) ? cleanUpdates.aiPossibleCauses.length : undefined,
        recsCount: Array.isArray(cleanUpdates.aiRecommendations) ? cleanUpdates.aiRecommendations.length : undefined,
      });
    }
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeTicketSubcollections({ orgId, ticketId, isStaff, onComments, onNotes, onActivity, onAttachments }) {
  const unsubs = [];
  const commentsPath = `organizations/${orgId}/tickets/${ticketId}/comments`;
  unsubs.push(
    onSnapshot(
      query(collection(db, commentsPath), orderBy('createdAt', 'asc'), limit(100)),
      (snap) => onComments(snap.docs.map(normalizeDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, commentsPath)
    )
  );
  const activityPath = `organizations/${orgId}/tickets/${ticketId}/activity`;
  unsubs.push(
    onSnapshot(
      query(collection(db, activityPath), orderBy('createdAt', 'asc'), limit(100)),
      (snap) => onActivity(snap.docs.map(normalizeDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, activityPath)
    )
  );
  const attachPath = `organizations/${orgId}/tickets/${ticketId}/attachments`;
  unsubs.push(
    onSnapshot(
      query(collection(db, attachPath), orderBy('createdAt', 'desc'), limit(30)),
      (snap) => onAttachments(snap.docs.map(normalizeDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, attachPath)
    )
  );
  if (isStaff) {
    const notesPath = `organizations/${orgId}/tickets/${ticketId}/internalNotes`;
    unsubs.push(
      onSnapshot(
        query(collection(db, notesPath), orderBy('createdAt', 'asc'), limit(100)),
        (snap) => onNotes(snap.docs.map(normalizeDoc)),
        (err) => handleFirestoreError(err, OperationType.LIST, notesPath)
      )
    );
  } else {
    onNotes([]);
  }
  return () => unsubs.forEach((u) => u());
}

export async function addTicketComment({ orgId, ticketId, user, body, recipientUid }) {
  const path = `organizations/${orgId}/tickets/${ticketId}/comments`;
  const uid = requireSignedInUid(OperationType.CREATE, path);
  const cleanBody = truncate(body, 4000);
  if (!cleanBody) {
    throw new Error('Please enter a message before sending.');
  }
  const authorName = truncate(user?.displayName, 120) || 'User';
  const authorRole = ['employee', 'engineer', 'admin'].includes(user?.role) ? user.role : 'employee';
  try {
    const refDoc = doc(collection(db, path));
    await setDoc(refDoc, {
      authorId: uid,
      authorName,
      authorRole,
      body: cleanBody,
      createdAt: serverTimestamp(),
    });
    if (recipientUid && recipientUid !== uid) {
      await createNotification({
        orgId,
        recipientUid,
        type: 'reply',
        title: `New reply on ${ticketId}`,
        message: `${authorName}: ${truncate(cleanBody, 110)}`,
        ticketId,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function addInternalNote({ orgId, ticketId, user, body }) {
  const path = `organizations/${orgId}/tickets/${ticketId}/internalNotes`;
  const uid = requireSignedInUid(OperationType.CREATE, path);
  const cleanBody = truncate(body, 4000);
  if (!cleanBody) {
    throw new Error('Please enter an internal note before saving.');
  }
  try {
    const refDoc = doc(collection(db, path));
    await setDoc(refDoc, {
      authorId: uid,
      authorName: truncate(user?.displayName, 120) || 'Engineer',
      authorRole: user?.role === 'admin' ? 'admin' : 'engineer',
      body: cleanBody,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function addActivityEntry({ orgId, ticketId, actor, action, detail }) {
  const path = `organizations/${orgId}/tickets/${ticketId}/activity`;
  const uid = auth.currentUser?.uid || actor?.uid;
  if (!uid) return;
  try {
    await addDoc(collection(db, path), {
      actorId: uid,
      actorName: truncate(actor?.displayName, 120) || 'System',
      action: truncate(action, 120) || 'Updated',
      detail: truncate(detail, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    if (import.meta.env.DEV) console.warn('Activity log skipped:', err?.code || 'error');
  }
}

export async function createNotification({ orgId, recipientUid, type, title, message, ticketId = '' }) {
  if (!recipientUid) return;
  const path = `organizations/${orgId}/notifications`;
  try {
    await addDoc(collection(db, path), {
      organizationId: orgId,
      recipientUid,
      type: truncate(type, 60),
      title: truncate(title, 160),
      message: truncate(message, 500),
      ticketId: truncate(ticketId, 64),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Notification skipped:', err?.message);
  }
}

export async function markNotificationRead(orgId, notificationId) {
  const path = `organizations/${orgId}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, path), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(orgId, notifications) {
  const unread = notifications.filter((n) => !n.read);
  if (unread.length === 0) return;
  const path = `organizations/${orgId}/notifications`;
  try {
    const batch = writeBatch(db);
    unread.forEach((n) => {
      batch.update(doc(db, 'organizations', orgId, 'notifications', n.id), { read: true });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function addAuditLog({ orgId, actor, action, targetType, targetId, details }) {
  const path = `organizations/${orgId}/auditLogs`;
  try {
    await addDoc(collection(db, path), {
      organizationId: orgId,
      actorUid: actor.uid,
      actorName: truncate(actor.displayName || 'User', 120),
      actorRole: actor.role || 'employee',
      action: truncate(action, 120),
      targetType: truncate(targetType, 60),
      targetId: truncate(targetId, 128),
      details: truncate(details, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log skipped:', err?.message);
  }
}

export async function saveKnowledgeArticle({ orgId, user, article }) {
  const articleId = safeId(article.articleId || `kb_${Date.now()}`, 'kb');
  const path = `organizations/${orgId}/knowledgeBase/${articleId}`;
  const uid = requireSignedInUid(OperationType.WRITE, path);
  const title = truncate(article.title, 200);
  const content = truncate(article.content, 15000);
  if (title.length < 3 || content.length < 10) {
    throw new Error('Enter a title (at least 3 characters) and article content (at least 10 characters).');
  }
  const category = truncate(article.category, 80) || 'Frequently asked questions';
  const summary = truncate(article.summary || '', 600);
  const keywords = cleanStringList(article.keywords, 20, 60);
  const allowedAdminStatuses = ['draft', 'published', 'archived'];
  const desiredStatus = user?.role === 'admin' && allowedAdminStatuses.includes(article.status)
    ? article.status
    : 'draft';

  try {
    const docRef = doc(db, path);
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      if (user?.role === 'admin') {
        const existingData = existingSnap.data();
        const nextStatus = allowedAdminStatuses.includes(article.status) ? article.status : existingData.status;
        await updateDoc(docRef, {
          title,
          category,
          summary,
          content,
          keywords,
          status: nextStatus,
          approvedBy: nextStatus === 'published' ? uid : existingData.approvedBy || '',
          sourceTicketId: truncate(article.sourceTicketId ?? existingData.sourceTicketId ?? '', 64),
          updatedAt: serverTimestamp(),
        });
      } else {
        // Non-admin engineers may only update content fields per Firestore rules
        await updateDoc(docRef, {
          title,
          category,
          summary,
          content,
          keywords,
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      await setDoc(docRef, {
        articleId,
        organizationId: orgId,
        title,
        category,
        summary,
        content,
        keywords,
        status: desiredStatus,
        authorId: uid,
        authorName: truncate(user?.displayName, 120) || 'Engineer',
        approvedBy: desiredStatus === 'published' && user?.role === 'admin' ? uid : '',
        sourceTicketId: truncate(article.sourceTicketId || '', 64),
        helpfulCount: 0,
        notHelpfulCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return articleId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function voteKnowledgeArticle({ orgId, articleId, helpful }) {
  const path = `organizations/${orgId}/knowledgeBase/${articleId}`;
  try {
    const snap = await getDoc(doc(db, path));
    if (!snap.exists()) return;
    const d = snap.data();
    await updateDoc(doc(db, path), {
      helpfulCount: cleanInt((d.helpfulCount || 0) + (helpful ? 1 : 0), 0, 10000000, 0),
      notHelpfulCount: cleanInt((d.notHelpfulCount || 0) + (helpful ? 0 : 1), 0, 10000000, 0),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveSlaPolicy({ orgId, user, policy }) {
  const path = `organizations/${orgId}/slaPolicies/${policy.priority}`;
  const uid = requireSignedInUid(OperationType.WRITE, path);
  try {
    await setDoc(doc(db, path), {
      priority: policy.priority,
      targetHours: cleanInt(policy.targetHours, 1, 720, 24),
      warningThresholdPct: cleanInt(policy.warningThresholdPct, 10, 99, 75),
      pauseOnWaiting: Boolean(policy.pauseOnWaiting),
      updatedBy: uid || user?.uid || '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveSupportTeam({ orgId, team }) {
  const teamId = safeId(team.teamId || `team_${Date.now()}`, 'team');
  const path = `organizations/${orgId}/teams/${teamId}`;
  const name = truncate(team.name, 120);
  if (!name) {
    throw new Error('Please enter a valid team name.');
  }
  try {
    const docRef = doc(db, path);
    const existing = await getDoc(docRef);
    const payload = {
      teamId,
      name,
      description: truncate(team.description || '', 500),
      categories: cleanStringList(team.categories, 20, 80),
      leadUid: truncate(team.leadUid || '', 128),
      active: team.active !== false,
      updatedAt: serverTimestamp(),
    };
    if (!existing.exists()) payload.createdAt = serverTimestamp();
    await setDoc(docRef, payload, { merge: existing.exists() });
    return teamId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateMemberRoleOrStatus({ orgId, memberId, updates }) {
  const path = `organizations/${orgId}/members/${memberId}`;
  const cleanUpdates = {};
  for (const [k, v] of Object.entries(updates || {})) {
    if (v !== undefined) cleanUpdates[k] = v;
  }
  if ('displayName' in cleanUpdates) {
    const cleanName = truncate(cleanUpdates.displayName, 120);
    if (!cleanName) {
      throw new Error('Display name cannot be empty.');
    }
    cleanUpdates.displayName = cleanName;
  }
  if (typeof cleanUpdates.department === 'string') {
    cleanUpdates.department = truncate(cleanUpdates.department, 100);
  }
  if (typeof cleanUpdates.jobTitle === 'string') {
    cleanUpdates.jobTitle = truncate(cleanUpdates.jobTitle, 120);
  }
  if (typeof cleanUpdates.teamId === 'string') {
    cleanUpdates.teamId = truncate(cleanUpdates.teamId, 128);
  }
  if ('expertise' in cleanUpdates) {
    cleanUpdates.expertise = cleanStringList(cleanUpdates.expertise, 15, 80);
  }
  try {
    await updateDoc(doc(db, path), {
      ...cleanUpdates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createInvitation({ orgId, user, invitation }) {
  const path = `organizations/${orgId}/invitations`;
  const uid = requireSignedInUid(OperationType.CREATE, path);
  try {
    const docRef = await addDoc(collection(db, path), {
      organizationId: orgId,
      email: truncate(String(invitation.email || '').toLowerCase(), 254),
      role: ['employee', 'engineer', 'admin'].includes(invitation.role) ? invitation.role : 'employee',
      department: truncate(invitation.department || 'Operations', 100),
      teamId: truncate(invitation.teamId || '', 128),
      status: 'pending',
      invitedBy: uid || user?.uid || '',
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function uploadTicketAttachment({ orgId, ticketId, user, file, onProgress }) {
  const check = validateAttachmentFile(file);
  if (!check.valid) throw new Error(check.error);

  const metaPath = `organizations/${orgId}/tickets/${ticketId}/attachments`;
  const uid = requireSignedInUid(OperationType.CREATE, metaPath);
  const safeBase = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const dotIdx = safeBase.lastIndexOf('.');
  const normalizedName = dotIdx > 0
    ? `${safeBase.slice(0, dotIdx)}${safeBase.slice(dotIdx).toLowerCase()}`
    : safeBase.toLowerCase();
  const safeFileName = `${Date.now()}_${normalizedName}`.slice(0, 180);
  const storagePath = `organizations/${orgId}/tickets/${ticketId}/attachments/${safeFileName}`;
  const storageRef = ref(storage, storagePath);

  await new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, {
      contentType: file.type,
      customMetadata: {
        uploadedBy: uid,
        orgId,
        ticketId,
      },
    });
    task.on(
      'state_changed',
      (snap) => {
        if (onProgress) onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
      },
      reject,
      resolve
    );
  });

  try {
    const metaRef = await addDoc(collection(db, metaPath), {
      fileName: truncate(file.name, 200) || safeFileName,
      contentType: truncate(file.type || 'application/octet-stream', 100),
      sizeBytes: cleanInt(file.size, 1, 10485760, 1),
      storagePath: truncate(storagePath, 500),
      uploadedBy: uid || user?.uid || '',
      createdAt: serverTimestamp(),
    });
    return { id: metaRef.id, storagePath, fileName: file.name, contentType: file.type, sizeBytes: file.size };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, metaPath);
  }
}

export async function getAuthorizedAttachmentUrl(storagePath) {
  return await getDownloadURL(ref(storage, storagePath));
}

export async function removeTicketAttachment({ orgId, ticketId, attachment }) {
  const path = `organizations/${orgId}/tickets/${ticketId}/attachments/${attachment.id}`;
  await deleteObject(ref(storage, attachment.storagePath)).catch(() => {});
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- User-private Resolve Assistant conversations ---
export async function listUserConversations(uid) {
  const path = `users/${uid}/conversations`;
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('updatedAt', 'desc'), limit(40)));
    return snap.docs.map(normalizeDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createUserConversation({ uid, title, category = 'General' }) {
  const conversationId = `conv_${Date.now()}`;
  const path = `users/${uid}/conversations/${conversationId}`;
  const authedUid = requireSignedInUid(OperationType.CREATE, path);
  try {
    await setDoc(doc(db, path), {
      conversationId,
      ownerId: authedUid,
      title: truncate(title, 160) || 'New troubleshooting chat',
      category: truncate(category, 80) || 'General',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return conversationId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listConversationMessages(uid, conversationId) {
  const path = `users/${uid}/conversations/${conversationId}/messages`;
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('createdAt', 'asc'), limit(80)));
    return snap.docs.map(normalizeDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveConversationMessage({ uid, conversationId, role, text, suggestedQuestions = [], relatedArticleId = '', relatedArticleTitle = '' }) {
  const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `users/${uid}/conversations/${conversationId}/messages/${messageId}`;
  const authedUid = requireSignedInUid(OperationType.CREATE, path);
  const cleanText = truncate(text, 8000);
  if (!cleanText) return messageId;
  try {
    await setDoc(doc(db, path), {
      ownerId: authedUid,
      role: role === 'assistant' ? 'assistant' : 'user',
      text: cleanText,
      suggestedQuestions: cleanStringList(suggestedQuestions, 6, 300),
      relatedArticleId: truncate(relatedArticleId, 128),
      relatedArticleTitle: truncate(relatedArticleTitle, 200),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, `users/${uid}/conversations/${conversationId}`), {
      updatedAt: serverTimestamp(),
    });
    return messageId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

/**
 * Explicit user-triggered starter guide seeding (8 guides, skips existing docs so edits are never overwritten).
 * Never runs automatically on mount.
 */
export async function seedInitialKbAndSamples({ orgId, user }) {
  const path = `organizations/${orgId}/knowledgeBase`;
  const uid = requireSignedInUid(OperationType.WRITE, path);
  const sampleKb = [
    {
      articleId: 'kb-wifi-guide',
      title: 'Office Wi-Fi connected with no internet',
      category: 'Network troubleshooting',
      summary: 'Troubleshoot corporate SSID drops, renew DHCP lease, and flush DNS cache.',
      content: '1. Confirm Airplane Mode is off and toggle Wi-Fi off for 10 seconds.\n2. Forget and rejoin the corporate SSID using your enterprise credentials.\n3. Verify your device did not receive a self-assigned 169.254.x.x IP address; renew the DHCP lease if needed.\n4. Flush local DNS cache (Windows: ipconfig /flushdns; macOS: sudo dscacheutil -flushcache).\n5. If colleagues on the same floor are also offline, raise an IT ticket with the floor/wing name.',
      keywords: ['wifi', 'wi-fi', 'internet', 'network', 'dns', 'dhcp'],
    },
    {
      articleId: 'kb-vpn-guide',
      title: 'Fix corporate VPN stuck on Connecting',
      category: 'VPN setup',
      summary: 'Verify network extension permissions, check internet access, and refresh your SSO VPN session.',
      content: '1. Confirm regular websites load outside the VPN client.\n2. Ensure your VPN client is updated and its system network extension is allowed in OS security settings.\n3. Sign out of the VPN client, restart it, and reconnect with corporate SSO and MFA.\n4. Switch between available corporate gateways if the primary region times out.\n5. If connections still fail with a certificate or timeout error, submit a VPN ticket with the exact error code.',
      keywords: ['vpn', 'connecting', 'timeout', 'sso', 'remote'],
    },
    {
      articleId: 'kb-password-guide',
      title: 'Self-service password reset and MFA help',
      category: 'Account and login',
      summary: 'Reset corporate credentials safely and resolve common MFA sign-in prompts.',
      content: '1. Never share passwords, OTP codes, or recovery keys with anyone—including IT support.\n2. Open the corporate identity portal and select "Forgot password" to verify your identity.\n3. Create a unique passphrase of at least 12 characters not used on external services.\n4. After resetting, lock and unlock your workstation or sign out and back into Outlook/Teams.\n5. If locked out or your MFA device was replaced, submit a Password reset ticket.',
      keywords: ['password', 'reset', 'mfa', 'locked', 'sso', 'login'],
    },
    {
      articleId: 'kb-printer-guide',
      title: 'Fix office printer showing Offline or stuck jobs',
      category: 'Hardware guides',
      summary: 'Restore offline printers, restart print spooler, and clear jammed queues.',
      content: '1. Verify you are connected to the corporate office network (not Guest Wi-Fi).\n2. Check the printer LCD panel for paper jams, low toner, or open tray warnings.\n3. Clear stalled print jobs from the queue (Settings > Printers & scanners > Open queue).\n4. Restart the Print Spooler service on Windows or remove and re-add the shared printer on macOS.\n5. Include the printer asset ID and floor number if raising a ticket.',
      keywords: ['printer', 'offline', 'spooler', 'print', 'toner', 'paper jam'],
    },
    {
      articleId: 'kb-outlook-guide',
      title: 'Resolve Outlook email sync and send failures',
      category: 'Email issues',
      summary: 'Reconnect disconnected mailboxes, clear stuck Outbox items, and verify Outlook web access.',
      content: '1. Sign in to Outlook on the Web to confirm whether your mailbox works in a browser.\n2. Check the bottom status bar in desktop Outlook ("Working Offline" or "Needs Password").\n3. Toggle Work Offline off and sign back in when prompted by SSO/MFA.\n4. Clear oversized attachments stuck in the Outbox and verify internet connectivity.\n5. If Outlook keeps crashing or failing to sync, restart in Safe Mode and log an Email ticket.',
      keywords: ['outlook', 'email', 'mailbox', 'sync', 'outbox', 'exchange'],
    },
    {
      articleId: 'kb-software-guide',
      title: 'Approved software installation and updates',
      category: 'Software guides',
      summary: 'Request and install licensed enterprise apps safely through the self-service catalog.',
      content: '1. Open the company Software Center / Self-Service app portal to browse pre-approved tools.\n2. Always install updates for browsers, conferencing apps, and security agents when prompted.\n3. Avoid downloading installers from unverified third-party websites.\n4. If required software needs a paid license or administrator rights, open a Software ticket with business justification and manager approval.',
      keywords: ['software', 'install', 'installation', 'license', 'update', 'app'],
    },
    {
      articleId: 'kb-laptop-guide',
      title: 'Improve slow laptop performance',
      category: 'Hardware guides',
      summary: 'Resolve high CPU usage, low disk space, and overheating on work laptops.',
      content: '1. Restart your laptop completely (avoid Sleep) if uptime exceeds several days.\n2. Check Task Manager (Windows) or Activity Monitor (macOS) for runaway browser tabs or apps.\n3. Verify at least 15% free disk space is available for OS updates and swap memory.\n4. Ensure cooling vents are unobstructed and check for pending firmware or OS updates.\n5. Escalate with a Hardware ticket if battery swelling, thermal shutdowns, or disk errors occur.',
      keywords: ['laptop', 'slow', 'performance', 'cpu', 'memory', 'overheating'],
    },
    {
      articleId: 'kb-security-guide',
      title: 'IT security awareness and phishing reporting',
      category: 'Security guidelines',
      summary: 'Spot suspicious emails, protect MFA tokens, and escalate suspected incidents quickly.',
      content: '1. Verify sender addresses and hover over links before clicking—beware urgent requests for credentials, gift cards, or wire transfers.\n2. Never approve unexpected MFA push prompts; tap Deny and report them immediately.\n3. Lock your screen (Win+L / Ctrl+Cmd+Q) whenever stepping away from your desk.\n4. If you clicked a suspicious link or downloaded an unknown file, disconnect from Wi-Fi/Ethernet and raise a Security incidents ticket immediately.',
      keywords: ['security', 'phishing', 'malware', 'mfa', 'suspicious', 'breach'],
    },
  ];
  let createdCount = 0;
  try {
    const batch = writeBatch(db);
    for (const item of sampleKb) {
      const refDoc = doc(db, 'organizations', orgId, 'knowledgeBase', item.articleId);
      const existing = await getDoc(refDoc);
      if (existing.exists()) continue;
      createdCount += 1;
      batch.set(refDoc, {
        ...item,
        organizationId: orgId,
        status: user?.role === 'admin' ? 'published' : 'draft',
        authorId: uid,
        authorName: truncate(user?.displayName, 120) || 'Admin',
        approvedBy: user?.role === 'admin' ? uid : '',
        sourceTicketId: '',
        helpfulCount: 0,
        notHelpfulCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (createdCount > 0) {
      await batch.commit();
    }
    return createdCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
