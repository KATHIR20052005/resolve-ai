import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext.jsx';
import { DEFAULT_SLA_POLICIES } from '../constants/helpdesk.js';
import { createDemoState } from '../utils/demoData.js';
import { calculateSlaDeadlineMs, getSlaTargetHours } from '../utils/sla.js';
import { formatTicketNumber, recommendAssignment } from '../utils/workflow.js';
import {
  subscribeTickets,
  subscribeNotifications,
  fetchOrgReferenceData,
  createTicketRecord,
  updateTicketFields,
  addTicketComment,
  addInternalNote,
  markNotificationRead,
  markAllNotificationsRead,
  createNotification,
  saveKnowledgeArticle,
  voteKnowledgeArticle,
  saveSlaPolicy,
  saveSupportTeam,
  updateMemberRoleOrStatus,
  createInvitation,
  seedInitialKbAndSamples,
} from '../services/helpdeskService.js';
import { checkAiStatus } from '../services/aiService.js';

const AppDataContext = createContext(null);

export function AppDataProvider({ children }) {
  const { user, orgId, isDemoMode, authReady } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [aiConfigured, setAiConfigured] = useState(false);

  const [tickets, setTickets] = useState([]);
  const [teams, setTeams] = useState([]);
  const [members, setMembers] = useState([]);
  const [knowledgeBase, setKnowledgeBase] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [slaPolicies, setSlaPolicies] = useState(DEFAULT_SLA_POLICIES);
  const [auditLogs, setAuditLogs] = useState([]);
  const [invitations, setInvitations] = useState([]);

  // Demo-only subcollection state
  const [demoComments, setDemoComments] = useState({});
  const [demoNotes, setDemoNotes] = useState({});
  const [demoActivity, setDemoActivity] = useState({});
  const [demoConversations, setDemoConversations] = useState([]);
  const [demoMessages, setDemoMessages] = useState({});
  const demoInitializedRef = useRef(false);

  useEffect(() => {
    checkAiStatus()
      .then((res) => setAiConfigured(Boolean(res?.configured)))
      .catch(() => setAiConfigured(false));
  }, []);

  const refreshReferenceData = useCallback(async () => {
    if (!user?.uid || isDemoMode) return;
    try {
      const ref = await fetchOrgReferenceData({ orgId, role: user.role });
      setTeams(ref.teams);
      setMembers(ref.members);
      setSlaPolicies(ref.slaPolicies);
      setKnowledgeBase(ref.knowledgeBase);
      setAuditLogs(ref.auditLogs);
      setInvitations(ref.invitations);
    } catch (err) {
      if (import.meta.env.DEV) console.error('Failed loading org data:', err?.code || err?.name || 'error');
      setError('Could not load some organization settings. Verify your permissions.');
    }
  }, [orgId, user?.uid, user?.role, isDemoMode]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      demoInitializedRef.current = false;
      setTickets([]);
      setNotifications([]);
      setLoading(false);
      return;
    }

    if (isDemoMode) {
      if (!demoInitializedRef.current) {
        demoInitializedRef.current = true;
        const d = createDemoState();
        setTickets(d.tickets);
        setTeams(d.teams);
        setMembers(d.members);
        setKnowledgeBase(d.knowledgeBase);
        setNotifications(d.notifications);
        setSlaPolicies(d.slaPolicies);
        setAuditLogs(d.auditLogs);
        setInvitations(d.invitations);
        setDemoComments(d.commentsByTicket);
        setDemoNotes(d.internalNotesByTicket);
        setDemoActivity(d.activityByTicket);
        setDemoConversations(d.conversations);
        setDemoMessages(d.messagesByConv);
      }
      setError('');
      setLoading(false);
      return;
    }

    demoInitializedRef.current = false;

    setLoading(true);
    setError('');
    const unsubTickets = subscribeTickets({
      orgId,
      role: user.role,
      uid: user.uid,
      onData: (items) => {
        setTickets(items);
        setLoading(false);
      },
      onError: () => {
        setError('Unable to load tickets from Firestore.');
        setLoading(false);
      },
    });
    const unsubNotifs = subscribeNotifications({
      orgId,
      uid: user.uid,
      onData: setNotifications,
      onError: () => setNotifications([]),
    });
    refreshReferenceData();

    return () => {
      unsubTickets();
      unsubNotifs();
    };
  }, [authReady, user?.uid, user?.role, orgId, isDemoMode, refreshReferenceData]);

  // --- Actions (automatically route to Firestore OR isolated demo state) ---
  const createTicket = useCallback(
    async ({ form, aiAnalysis = null }) => {
      if (isDemoMode) {
        const nextNum = 143 + tickets.length;
        const ticketId = formatTicketNumber(nextNum);
        const nowMs = Date.now();
        const priority = form.priority || aiAnalysis?.suggestedPriority || 'Medium';
        const category = form.category || aiAnalysis?.suggestedCategory || 'Other technical issues';
        const rec = recommendAssignment({ category, recommendedTeam: aiAnalysis?.recommendedTeam, teams, members, tickets });
        const newTicket = {
          ticketId,
          organizationId: 'demo-org',
          subject: form.subject,
          description: form.description,
          category,
          department: form.department || user.department || 'Operations',
          priority,
          impact: form.impact || 'Medium',
          urgency: form.urgency || 'Medium',
          status: rec.engineer ? 'Assigned' : 'Open',
          deviceType: form.deviceType || 'Laptop',
          operatingSystem: form.operatingSystem || 'Windows 11',
          contactPreference: form.contactPreference || 'In-app ticket thread',
          employeeId: user.uid,
          employeeName: user.displayName,
          assignedEngineerId: rec.engineer?.uid || '',
          assignedEngineerName: rec.engineer?.displayName || '',
          assignedTeamId: rec.team?.teamId || '',
          assignedTeamName: rec.team?.name || '',
          aiSummary: aiAnalysis?.summary || '',
          aiSuggestedCategory: aiAnalysis?.suggestedCategory || '',
          aiSuggestedPriority: aiAnalysis?.suggestedPriority || '',
          aiRecommendedTeam: aiAnalysis?.recommendedTeam || '',
          aiPossibleCauses: aiAnalysis?.possibleCauses || [],
          aiRecommendations: aiAnalysis?.troubleshootingSteps || [],
          slaTargetHours: getSlaTargetHours(priority, slaPolicies),
          slaDeadlineMs: calculateSlaDeadlineMs(nowMs, priority, slaPolicies),
          slaPausedMs: 0,
          createdAtMs: nowMs,
          updatedAtMs: nowMs,
          resolutionDetails: '',
        };
        setTickets((prev) => [newTicket, ...prev]);
        setDemoActivity((prev) => ({
          ...prev,
          [ticketId]: [{ id: `a_${nowMs}`, actorName: user.displayName, action: 'Ticket created', detail: rec.reason, createdAtMs: nowMs }],
        }));
        setNotifications((prev) => [
          {
            id: `n_${nowMs}`,
            recipientUid: user.uid,
            type: 'ticket_created',
            title: `Created ${ticketId}`,
            message: form.subject,
            ticketId,
            read: false,
            createdAtMs: nowMs,
          },
          ...prev,
        ]);
        return ticketId;
      }
      return await createTicketRecord({ orgId, user, form, aiAnalysis, teams, members, tickets, slaPolicies });
    },
    [isDemoMode, orgId, user, teams, members, tickets, slaPolicies]
  );

  const updateTicket = useCallback(
    async ({ ticketId, updates, actionLabel, detail }) => {
      const previousTicket = tickets.find((t) => t.ticketId === ticketId) || null;
      const staffUids = members
        .filter((m) => m.active !== false && (m.role === 'engineer' || m.role === 'admin'))
        .map((m) => m.uid);

      if (isDemoMode) {
        const nowMs = Date.now();
        setTickets((prev) =>
          prev.map((t) => (t.ticketId === ticketId ? { ...t, ...updates, updatedAtMs: nowMs } : t))
        );
        if (actionLabel) {
          setDemoActivity((prev) => ({
            ...prev,
            [ticketId]: [
              ...(prev[ticketId] || []),
              { id: `a_${nowMs}`, actorName: user.displayName, action: actionLabel, detail: detail || '', createdAtMs: nowMs },
            ],
          }));
        }
        if (previousTicket && updates.status && updates.status !== previousTicket.status) {
          setNotifications((prev) => [
            {
              id: `n_${nowMs}`,
              recipientUid: user.uid,
              type: updates.status === 'Resolved' ? 'ticket_resolved' : 'status_changed',
              title: `${updates.status}: ${ticketId}`,
              message: previousTicket.subject,
              ticketId,
              read: false,
              createdAtMs: nowMs,
            },
            ...prev,
          ]);
        }
        setAuditLogs((prev) => [
          {
            id: `log_${nowMs}`,
            actorName: user.displayName,
            actorRole: user.role,
            action: `ticket.${(actionLabel || 'updated').toLowerCase().replace(/\s+/g, '_')}`,
            targetType: 'ticket',
            targetId: ticketId,
            details: detail || '',
            createdAtMs: nowMs,
          },
          ...prev,
        ]);
        return;
      }
      await updateTicketFields({
        orgId,
        ticketId,
        updates,
        actor: user,
        actionLabel,
        detail,
        previousTicket,
        staffUids,
      });
    },
    [isDemoMode, orgId, user, tickets, members]
  );

  const notifySlaBreach = useCallback(
    async (ticket) => {
      if (!ticket || !user || (user.role !== 'admin' && user.role !== 'engineer')) return;
      const cacheKey = `resolveiq_sla_alert_${orgId}_${ticket.ticketId}`;
      try {
        if (typeof window !== 'undefined' && window.sessionStorage?.getItem(cacheKey)) {
          return;
        }
        if (typeof window !== 'undefined') {
          window.sessionStorage?.setItem(cacheKey, '1');
        }
      } catch {
        // Ignore storage access errors in restricted iframes
      }

      if (isDemoMode) {
        setNotifications((prev) => {
          if (prev.some((n) => n.type === 'sla_breach' && n.ticketId === ticket.ticketId)) return prev;
          return [
            {
              id: `sla_${ticket.ticketId}_${Date.now()}`,
              recipientUid: user.uid,
              type: 'sla_breach',
              title: `SLA breached: ${ticket.ticketId}`,
              message: ticket.subject,
              ticketId: ticket.ticketId,
              read: false,
              createdAtMs: Date.now(),
            },
            ...prev,
          ];
        });
        return;
      }

      const targets = new Set([user.uid]);
      if (ticket.assignedEngineerId) targets.add(ticket.assignedEngineerId);
      await Promise.all(
        Array.from(targets).map((recipientUid) =>
          createNotification({
            orgId,
            recipientUid,
            type: 'sla_breach',
            title: `SLA breached: ${ticket.ticketId}`,
            message: `${ticket.subject}`,
            ticketId: ticket.ticketId,
          })
        )
      );
    },
    [isDemoMode, orgId, user]
  );

  const postComment = useCallback(
    async ({ ticketId, body, recipientUid }) => {
      if (isDemoMode) {
        const nowMs = Date.now();
        setDemoComments((prev) => ({
          ...prev,
          [ticketId]: [
            ...(prev[ticketId] || []),
            {
              id: `c_${nowMs}`,
              authorId: user.uid,
              authorName: user.displayName,
              authorRole: user.role,
              body,
              createdAtMs: nowMs,
            },
          ],
        }));
        setTickets((prev) =>
          prev.map((t) => (t.ticketId === ticketId ? { ...t, updatedAtMs: nowMs } : t))
        );
        return;
      }
      await addTicketComment({ orgId, ticketId, user, body, recipientUid });
    },
    [isDemoMode, orgId, user]
  );

  const postInternalNote = useCallback(
    async ({ ticketId, body }) => {
      if (isDemoMode) {
        const nowMs = Date.now();
        setDemoNotes((prev) => ({
          ...prev,
          [ticketId]: [
            ...(prev[ticketId] || []),
            {
              id: `n_${nowMs}`,
              authorId: user.uid,
              authorName: user.displayName,
              authorRole: user.role === 'admin' ? 'admin' : 'engineer',
              body,
              createdAtMs: nowMs,
            },
          ],
        }));
        return;
      }
      await addInternalNote({ orgId, ticketId, user, body });
    },
    [isDemoMode, orgId, user]
  );

  const markRead = useCallback(
    async (id) => {
      if (isDemoMode) {
        setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
        return;
      }
      await markNotificationRead(orgId, id);
    },
    [isDemoMode, orgId]
  );

  const markAllRead = useCallback(async () => {
    if (isDemoMode) {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      return;
    }
    await markAllNotificationsRead(orgId, notifications);
  }, [isDemoMode, orgId, notifications]);

  const upsertArticle = useCallback(
    async (article) => {
      if (isDemoMode) {
        const nowMs = Date.now();
        const articleId = article.articleId || `kb_${nowMs}`;
        setKnowledgeBase((prev) => {
          const exists = prev.some((a) => a.articleId === articleId);
          const next = {
            ...article,
            articleId,
            authorId: article.authorId || user.uid,
            authorName: article.authorName || user.displayName,
            helpfulCount: article.helpfulCount || 0,
            notHelpfulCount: article.notHelpfulCount || 0,
            updatedAtMs: nowMs,
          };
          return exists ? prev.map((a) => (a.articleId === articleId ? next : a)) : [next, ...prev];
        });
        return articleId;
      }
      const id = await saveKnowledgeArticle({ orgId, user, article });
      await refreshReferenceData();
      return id;
    },
    [isDemoMode, orgId, user, refreshReferenceData]
  );

  const voteArticle = useCallback(
    async (articleId, helpful) => {
      if (isDemoMode) {
        setKnowledgeBase((prev) =>
          prev.map((a) =>
            a.articleId === articleId
              ? {
                  ...a,
                  helpfulCount: (a.helpfulCount || 0) + (helpful ? 1 : 0),
                  notHelpfulCount: (a.notHelpfulCount || 0) + (helpful ? 0 : 1),
                }
              : a
          )
        );
        return;
      }
      await voteKnowledgeArticle({ orgId, articleId, helpful });
      await refreshReferenceData();
    },
    [isDemoMode, orgId, refreshReferenceData]
  );

  const upsertSlaPolicy = useCallback(
    async (policy) => {
      if (isDemoMode) {
        setSlaPolicies((prev) => prev.map((p) => (p.priority === policy.priority ? { ...p, ...policy } : p)));
        return;
      }
      await saveSlaPolicy({ orgId, user, policy });
      await refreshReferenceData();
    },
    [isDemoMode, orgId, user, refreshReferenceData]
  );

  const upsertTeam = useCallback(
    async (team) => {
      if (isDemoMode) {
        const teamId = team.teamId || `team_${Date.now()}`;
        setTeams((prev) => {
          const exists = prev.some((t) => t.teamId === teamId);
          return exists ? prev.map((t) => (t.teamId === teamId ? { ...t, ...team, teamId } : t)) : [...prev, { ...team, teamId, active: true }];
        });
        return;
      }
      await saveSupportTeam({ orgId, team });
      await refreshReferenceData();
    },
    [isDemoMode, orgId, refreshReferenceData]
  );

  const updateMember = useCallback(
    async (memberId, updates) => {
      if (isDemoMode) {
        setMembers((prev) => prev.map((m) => (m.uid === memberId ? { ...m, ...updates } : m)));
        return;
      }
      await updateMemberRoleOrStatus({ orgId, memberId, updates });
      await refreshReferenceData();
    },
    [isDemoMode, orgId, refreshReferenceData]
  );

  const sendInvitation = useCallback(
    async (invitation) => {
      if (isDemoMode) {
        setInvitations((prev) => [
          { id: `inv_${Date.now()}`, ...invitation, status: 'pending', createdAtMs: Date.now() },
          ...prev,
        ]);
        return;
      }
      await createInvitation({ orgId, user, invitation });
      await refreshReferenceData();
    },
    [isDemoMode, orgId, user, refreshReferenceData]
  );

  const seedSamples = useCallback(async () => {
    if (isDemoMode || !user) return 0;
    const count = await seedInitialKbAndSamples({ orgId, user });
    await refreshReferenceData();
    return count;
  }, [isDemoMode, orgId, user, refreshReferenceData]);

  // Visible tickets follow RBAC even in Demo Preview
  const visibleTickets =
    user?.role === 'employee'
      ? tickets.filter((t) => t.employeeId === user.uid)
      : tickets;

  const visibleKnowledgeBase =
    user?.role === 'employee'
      ? knowledgeBase.filter((a) => a.status === 'published')
      : knowledgeBase;

  return (
    <AppDataContext.Provider
      value={{
        loading,
        error,
        aiConfigured,
        tickets: visibleTickets,
        allTicketsCount: tickets.length,
        teams,
        members,
        knowledgeBase: visibleKnowledgeBase,
        notifications,
        slaPolicies,
        auditLogs,
        invitations,
        demoComments,
        demoNotes,
        demoActivity,
        demoConversations,
        setDemoConversations,
        demoMessages,
        setDemoMessages,
        createTicket,
        updateTicket,
        postComment,
        postInternalNote,
        markRead,
        markAllRead,
        notifySlaBreach,
        upsertArticle,
        voteArticle,
        upsertSlaPolicy,
        upsertTeam,
        updateMember,
        sendInvitation,
        seedSamples,
        refreshReferenceData,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData() {
  return useContext(AppDataContext);
}
