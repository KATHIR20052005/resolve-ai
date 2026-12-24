import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  UserPlus,
  CheckCircle2,
  Paperclip,
  Download,
  Trash2,
  Star,
  Clock,
  ArrowLeft,
  RotateCcw,
} from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { PriorityBadge } from '../components/PriorityBadge.jsx';
import { TicketConversation } from '../components/TicketConversation.jsx';
import { TicketProperties } from '../components/TicketProperties.jsx';
import { AIAnalysisPanel } from '../components/AIAnalysisPanel.jsx';
import { Modal } from '../components/Modal.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatTimestamp, findSimilarResolvedTickets, getAllowedNextStatuses } from '../utils/workflow.js';
import {
  subscribeTicketSubcollections,
  uploadTicketAttachment,
  getAuthorizedAttachmentUrl,
  removeTicketAttachment,
} from '../services/helpdeskService.js';
import { classifyTicketWithAi, draftReplyWithAi, generateKbDraftWithAi } from '../services/aiService.js';
import { validateAttachmentFile } from '../utils/validation.js';
import { getUserFriendlyError } from '../utils/errors.js';

export function TicketWorkspacePage() {
  const { ticketId } = useParams();
  const navigate = useNavigate();
  const { user, orgId, isDemoMode } = useAuth();
  const {
    tickets,
    members,
    teams,
    slaPolicies,
    demoComments,
    demoNotes,
    demoActivity,
    updateTicket,
    postComment,
    postInternalNote,
    upsertArticle,
  } = useAppData();
  const { showToast } = useToast();

  const ticket = tickets.find((t) => t.ticketId === ticketId);
  const isStaff = user?.role === 'engineer' || user?.role === 'admin';

  const [comments, setComments] = useState([]);
  const [internalNotes, setInternalNotes] = useState([]);
  const [activity, setActivity] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [composerText, setComposerText] = useState('');
  const [sending, setSending] = useState(false);

  const [aiError, setAiError] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [creatingKb, setCreatingKb] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const aiAbortRef = useRef(null);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedEngId, setSelectedEngId] = useState('');
  const [resolveModalOpen, setResolveModalOpen] = useState(false);
  const [resolutionText, setResolutionText] = useState('');
  const [rating, setRating] = useState(5);
  const [ratingComment, setRatingComment] = useState('');

  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!ticket) return;
    if (isDemoMode) {
      setComments(demoComments[ticketId] || []);
      setInternalNotes(isStaff ? demoNotes[ticketId] || [] : []);
      setActivity(demoActivity[ticketId] || []);
      setAttachments([]);
      return;
    }
    const unsub = subscribeTicketSubcollections({
      orgId,
      ticketId,
      isStaff,
      onComments: setComments,
      onNotes: setInternalNotes,
      onActivity: setActivity,
      onAttachments: setAttachments,
    });
    return unsub;
  }, [orgId, ticketId, isDemoMode, isStaff, ticket?.ticketId, demoComments, demoNotes, demoActivity]);

  const similarTickets = useMemo(
    () =>
      findSimilarResolvedTickets(ticket, tickets, 3, {
        organizationId: orgId,
        role: user?.role || 'employee',
        uid: user?.uid || '',
      }),
    [ticket, tickets, orgId, user?.role, user?.uid]
  );
  const engineers = members.filter((m) => (m.role === 'engineer' || m.role === 'admin') && m.active !== false);
  const engineerWorkload = useMemo(() => {
    const map = new Map();
    for (const t of tickets) {
      if (t.assignedEngineerId && !['Resolved', 'Closed'].includes(t.status)) {
        map.set(t.assignedEngineerId, (map.get(t.assignedEngineerId) || 0) + 1);
      }
    }
    return map;
  }, [tickets]);

  if (!ticket) {
    return (
      <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-8">
        <EmptyState
          icon={Clock}
          title="Ticket not found"
          description={`We could not find ${ticketId} in your authorized workspace.`}
          action={
            <button
              type="button"
              onClick={() => navigate('/tickets')}
              className="px-4 py-2 rounded-lg bg-[#4D54D6] text-white text-sm font-medium"
            >
              Back to tickets
            </button>
          }
        />
      </div>
    );
  }

  const handlePropertyUpdate = async (updates, actionLabel, detail) => {
    try {
      await updateTicket({ ticketId: ticket.ticketId, updates, actionLabel, detail });
      showToast(`${actionLabel}.`);
    } catch (err) {
      showToast(err?.message || 'Unable to update ticket.', 'error');
    }
  };

  const handleSendPublic = async (body) => {
    setSending(true);
    try {
      const recipientUid = user.role === 'employee' ? ticket.assignedEngineerId : ticket.employeeId;
      await postComment({ ticketId: ticket.ticketId, body, recipientUid });
      setComposerText('');
      showToast('Reply sent.');
    } catch (err) {
      showToast(err?.message || 'Could not send reply.', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleSendInternal = async (body) => {
    setSending(true);
    try {
      await postInternalNote({ ticketId: ticket.ticketId, body });
      setComposerText('');
      showToast('Internal note saved.');
    } catch (err) {
      showToast(err?.message || 'Could not save internal note.', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleCancelAi = () => {
    aiAbortRef.current?.abort();
    aiAbortRef.current = null;
    setAnalyzing(false);
    setDrafting(false);
    setCreatingKb(false);
    setAiError('AI request canceled.');
  };

  const handleRunAnalysis = async () => {
    if (analyzing) return;
    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;
    setAiError('');
    setAnalyzing(true);
    try {
      const res = await classifyTicketWithAi(
        {
          subject: ticket.subject,
          description: ticket.description,
          impact: ticket.impact || 'Medium',
          urgency: ticket.urgency || 'Medium',
        },
        { signal: controller.signal }
      );
      await updateTicket({
        ticketId: ticket.ticketId,
        updates: {
          aiSummary: res.summary,
          aiSuggestedCategory: res.suggestedCategory,
          aiSuggestedPriority: res.suggestedPriority,
          aiRecommendedTeam: res.recommendedTeam,
          aiPossibleCauses: res.possibleCauses,
          aiRecommendations: res.troubleshootingSteps,
        },
        actionLabel: 'AI analysis updated',
        detail: `Suggested ${res.suggestedCategory} · ${res.suggestedPriority}`,
      });
      showToast('Resolve AI analysis refreshed.', 'info');
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setAiError(getUserFriendlyError(err, 'AI analysis failed.'));
    } finally {
      if (aiAbortRef.current === controller) aiAbortRef.current = null;
      setAnalyzing(false);
    }
  };

  const handleDraftReply = async () => {
    if (drafting) return;
    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;
    setAiError('');
    setDrafting(true);
    try {
      const draft = await draftReplyWithAi({ ticket, messages: comments }, { signal: controller.signal });
      setComposerText(draft);
      showToast('AI draft inserted into reply composer. Review and edit before sending.', 'info');
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setAiError(getUserFriendlyError(err, 'Could not draft reply.'));
    } finally {
      if (aiAbortRef.current === controller) aiAbortRef.current = null;
      setDrafting(false);
    }
  };

  const handleCreateKbDraft = async () => {
    if (creatingKb) return;
    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;
    setAiError('');
    setCreatingKb(true);
    try {
      const draft = await generateKbDraftWithAi({ ticket }, { signal: controller.signal });
      await upsertArticle({ ...draft, status: 'draft', sourceTicketId: ticket.ticketId });
      showToast('Knowledge base draft created for admin review.');
      navigate('/knowledge-base');
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setAiError(getUserFriendlyError(err, 'Could not generate KB draft.'));
    } finally {
      if (aiAbortRef.current === controller) aiAbortRef.current = null;
      setCreatingKb(false);
    }
  };

  const handleAssignSubmit = async () => {
    const eng = engineers.find((e) => e.uid === selectedEngId);
    await handlePropertyUpdate(
      {
        assignedEngineerId: eng ? eng.uid : '',
        assignedEngineerName: eng ? eng.displayName : '',
        status: eng && ticket.status === 'Open' ? 'Assigned' : ticket.status,
      },
      'Assigned',
      eng ? `Assigned to ${eng.displayName}` : 'Unassigned'
    );
    setAssignModalOpen(false);
  };

  const handleResolveSubmit = async (e) => {
    e.preventDefault();
    if (resolutionText.trim().length < 5) {
      showToast('Please enter brief resolution details.', 'error');
      return;
    }
    await handlePropertyUpdate(
      {
        status: 'Resolved',
        resolvedAtMs: Date.now(),
        resolutionDetails: resolutionText.trim(),
      },
      'Resolved',
      resolutionText.trim().slice(0, 120)
    );
    setResolveModalOpen(false);
    setResolutionText('');
  };

  const handleUploadAttachment = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const check = validateAttachmentFile(file);
    if (!check.valid) {
      showToast(check.error, 'error');
      return;
    }
    if (isDemoMode) {
      showToast('Attachment upload requires live Firebase Storage sign-in.', 'info');
      return;
    }
    setUploadProgress({ fileName: file.name, percent: 0 });
    try {
      await uploadTicketAttachment({
        orgId,
        ticketId: ticket.ticketId,
        user,
        file,
        onProgress: (percent) => setUploadProgress({ fileName: file.name, percent }),
      });
      showToast(`${file.name} uploaded.`);
    } catch (err) {
      showToast(err?.message || 'Upload failed.', 'error');
    } finally {
      setUploadProgress(null);
    }
  };

  const nextStatuses = getAllowedNextStatuses(user?.role, ticket.status);

  return (
    <div className="space-y-6">
      {/* Top Header (Exact Figma Screen 2) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => navigate('/tickets')}
            aria-label="Back to all tickets"
            className="mt-1 p-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-white dark:bg-[#131E36] text-[#64748B] hover:text-[#17233D] dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="text-xs text-[#64748B] dark:text-[#AAB7CE]">
              All tickets / <span className="font-mono text-[#4D54D6] dark:text-[#93A3FF]">{ticket.ticketId}</span>
            </div>
            <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight text-[#17233D] dark:text-white font-mono leading-tight mt-0.5 tabular-nums">
              {ticket.ticketId}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isStaff && (
            <>
              <button
                type="button"
                onClick={() => {
                  setSelectedEngId(ticket.assignedEngineerId || '');
                  setAssignModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-white dark:bg-[#131E36] hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47] text-sm font-medium text-[#17233D] dark:text-white whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                Assign
              </button>
              {!['Resolved', 'Closed'].includes(ticket.status) && (
                <button
                  type="button"
                  onClick={() => setResolveModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] text-white text-sm font-medium whitespace-nowrap"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Resolve ticket
                </button>
              )}
              {nextStatuses.length > 0 && (
                <select
                  aria-label="Update ticket status"
                  value={ticket.status}
                  onChange={(e) => {
                    const next = e.target.value;
                    if (next === 'Resolved') {
                      setResolveModalOpen(true);
                      return;
                    }
                    const updates = { status: next };
                    if (next === 'Waiting for Employee') updates.pausedAtMs = Date.now();
                    if (ticket.status === 'Waiting for Employee' && ticket.pausedAtMs) {
                      updates.slaPausedMs = (ticket.slaPausedMs || 0) + (Date.now() - ticket.pausedAtMs);
                      updates.pausedAtMs = null;
                    }
                    handlePropertyUpdate(updates, 'Status changed', `${ticket.status} → ${next}`);
                  }}
                  className="h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-white dark:bg-[#131E36] text-sm text-[#17233D] dark:text-white"
                >
                  <option value={ticket.status}>{ticket.status}</option>
                  {nextStatuses.map((s) => (
                    <option key={s} value={s}>Set: {s}</option>
                  ))}
                </select>
              )}
            </>
          )}
        </div>
      </div>

      {/* Two-column Ticket Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-6">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
            </div>

            <h2 className="text-xl font-bold text-[#17233D] dark:text-white leading-snug">
              {ticket.subject}
            </h2>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B] dark:text-[#AAB7CE]">
              <span className="font-medium text-[#17233D] dark:text-[#E2E8F0]">{ticket.employeeName}</span>
              <span aria-hidden="true">·</span>
              <span>{ticket.department || 'Operations'}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Reported {formatTimestamp(ticket.createdAtMs)}</span>
            </div>

            <div className="mt-5 p-4 rounded-xl bg-[#F4F7FB] dark:bg-[#0B1220] border border-[#E1E7EF] dark:border-[#293953] text-sm text-[#17233D] dark:text-[#E2E8F0] leading-relaxed whitespace-pre-wrap">
              {ticket.description}
            </div>

            {ticket.resolutionDetails && (
              <div className="mt-4 p-4 rounded-xl bg-[#E7F6EC] dark:bg-[#0F2F1D] border border-[#BFE6CB] dark:border-[#1E5631] text-sm text-[#14532D] dark:text-[#BBF7D0]">
                <div className="font-semibold text-xs mb-1">Resolution summary</div>
                <p className="whitespace-pre-wrap">{ticket.resolutionDetails}</p>
              </div>
            )}

            {/* Employee confirmation & satisfaction rating */}
            {user?.role === 'employee' && ticket.status === 'Resolved' && (
              <div className="mt-4 p-4 rounded-xl bg-[#EEEDFF] dark:bg-[#23265A] border border-[#D7D5FF] dark:border-[#3A3E82] space-y-3">
                <div className="text-sm font-semibold text-[#17233D] dark:text-white">
                  Is your issue resolved?
                </div>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      aria-label={`Rate ${n} stars`}
                      className="p-1"
                    >
                      <Star className={`w-5 h-5 ${n <= rating ? 'fill-[#D97706] text-[#D97706]' : 'text-[#94A3B8]'}`} />
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                  placeholder="Optional feedback comment..."
                  className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#0B1220] border border-[#E1E7EF] dark:border-[#293953] text-sm"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handlePropertyUpdate(
                        {
                          status: 'Closed',
                          closedAtMs: Date.now(),
                          satisfactionRating: rating,
                          satisfactionComment: ratingComment.trim(),
                        },
                        'Confirmed resolved',
                        `Employee rated ${rating}/5`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4D54D6] text-white text-xs font-medium"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirm & close ticket
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handlePropertyUpdate({ status: 'Reopened' }, 'Reopened', 'Employee requested follow-up')
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E1E7EF] bg-white dark:bg-[#131E36] text-xs font-medium text-[#17233D] dark:text-white"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reopen ticket
                  </button>
                </div>
              </div>
            )}

            {/* Attachments Section */}
            <div className="mt-6 pt-5 border-t border-[#E1E7EF] dark:border-[#293953]">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-semibold text-[#17233D] dark:text-white flex items-center gap-2">
                  <Paperclip className="w-4 h-4 text-[#64748B]" />
                  Attachments ({attachments.length})
                </h3>
                <label className="cursor-pointer px-3 py-1.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-xs font-medium text-[#17233D] dark:text-white hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]">
                  Upload file
                  <input type="file" accept=".png,.jpg,.jpeg,.webp,.pdf,.txt" onChange={handleUploadAttachment} className="hidden" />
                </label>
              </div>
              {uploadProgress && (
                <div className="mb-3 space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#AAB7CE]">
                    <span className="truncate">Uploading {uploadProgress.fileName}...</span>
                    <span className="tabular-nums font-medium">{uploadProgress.percent}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#E1E7EF] dark:bg-[#293953] overflow-hidden">
                    <div
                      className="h-full bg-[#4D54D6] transition-all duration-150"
                      style={{ width: `${uploadProgress.percent}%` }}
                    />
                  </div>
                </div>
              )}
              {attachments.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-[#AAB7CE]">
                  No files attached to this ticket.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-xs"
                    >
                      <span className="truncate font-medium text-[#17233D] dark:text-white">{att.fileName}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const url = await getAuthorizedAttachmentUrl(att.storagePath);
                              const a = document.createElement('a');
                              a.href = url;
                              a.target = '_blank';
                              a.rel = 'noopener noreferrer';
                              a.download = att.fileName;
                              a.click();
                            } catch (err) {
                              showToast(err?.message || 'Unable to download attachment.', 'error');
                            }
                          }}
                          aria-label={`Download ${att.fileName}`}
                          className="p-1 text-[#4D54D6] hover:bg-white rounded"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        {(user?.role === 'admin' || att.uploadedBy === user?.uid) && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await removeTicketAttachment({ orgId, ticketId: ticket.ticketId, attachment: att });
                                showToast('Attachment removed.');
                              } catch (err) {
                                showToast(err, 'error');
                              }
                            }}
                            aria-label={`Remove ${att.fileName}`}
                            className="p-1 text-[#B42318] hover:bg-white rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Conversation History + Composer */}
            <TicketConversation
              comments={comments}
              internalNotes={internalNotes}
              isStaff={isStaff}
              composerText={composerText}
              onComposerChange={setComposerText}
              onSendPublic={handleSendPublic}
              onSendInternal={handleSendInternal}
              sending={sending}
            />
          </div>

          {/* Activity Timeline */}
          {activity.length > 0 && (
            <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-5">
              <h3 className="text-sm font-semibold text-[#17233D] dark:text-white mb-3">
                Activity history
              </h3>
              <div className="space-y-2.5">
                {activity.map((ev) => (
                  <div key={ev.id} className="flex items-start justify-between gap-3 text-xs">
                    <div>
                      <span className="font-semibold text-[#17233D] dark:text-white">{ev.actorName || 'System'}</span>{' '}
                      <span className="text-[#64748B] dark:text-[#AAB7CE]">{ev.action}</span>
                      {ev.detail && <span className="text-[#17233D] dark:text-[#E2E8F0]"> — {ev.detail}</span>}
                    </div>
                    <span className="text-[#64748B] dark:text-[#AAB7CE] whitespace-nowrap tabular-nums">
                      {formatTimestamp(ev.createdAtMs)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-4 space-y-5">
          <AIAnalysisPanel
            ticket={ticket}
            canAnalyze={isStaff}
            canDraft={isStaff}
            analyzing={analyzing}
            drafting={drafting}
            creatingKb={creatingKb}
            error={aiError}
            onRunAnalysis={handleRunAnalysis}
            onDraftReply={handleDraftReply}
            onCreateKbDraft={isStaff ? handleCreateKbDraft : null}
            onCancel={handleCancelAi}
          />

          <TicketProperties
            ticket={ticket}
            members={members}
            teams={teams}
            tickets={tickets}
            slaPolicies={slaPolicies}
            canEdit={isStaff}
            onUpdate={handlePropertyUpdate}
          />

          {isStaff && (
            <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-5">
              <h3 className="text-sm font-semibold text-[#17233D] dark:text-white mb-3">
                Similar resolved tickets
              </h3>
              {similarTickets.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-[#AAB7CE]">
                  No closely matching resolved tickets found yet for this category and issue.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {similarTickets.map((st) => (
                    <Link
                      key={st.ticketId}
                      to={`/tickets/${st.ticketId}`}
                      className="block p-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47] transition-colors"
                    >
                      <div className="text-[11px] font-mono text-[#4D54D6] dark:text-[#93A3FF]">{st.ticketId}</div>
                      <div className="text-xs font-medium text-[#17233D] dark:text-white line-clamp-1 mt-0.5">{st.subject}</div>
                      {st.resolutionDetails && (
                        <div className="text-[11px] text-[#64748B] dark:text-[#AAB7CE] line-clamp-2 mt-1">
                          Fix: {st.resolutionDetails}
                        </div>
                      )}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Assign Modal */}
      <Modal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title="Assign ticket"
        subtitle={`Choose an IT support engineer for ${ticket.ticketId}`}
      >
        <div className="space-y-4">
          <label htmlFor="modal-assign-select" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0]">
            Engineer
          </label>
          <select
            id="modal-assign-select"
            value={selectedEngId}
            onChange={(e) => setSelectedEngId(e.target.value)}
            className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
          >
            <option value="">Unassigned queue</option>
            {engineers.map((eng) => (
              <option key={eng.uid} value={eng.uid}>
                {eng.displayName} — {eng.availability || 'Available'} ({engineerWorkload.get(eng.uid) || 0} open)
              </option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAssignModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAssignSubmit}
              className="px-4 py-2 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] text-white text-sm font-medium"
            >
              Save assignment
            </button>
          </div>
        </div>
      </Modal>

      {/* Resolve Ticket Modal */}
      <Modal
        open={resolveModalOpen}
        onClose={() => setResolveModalOpen(false)}
        title="Resolve ticket"
        subtitle="Record the resolution summary so the employee can confirm the fix."
      >
        <form onSubmit={handleResolveSubmit} className="space-y-4">
          <div>
            <label htmlFor="resolution-details" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1.5">
              Resolution details *
            </label>
            <textarea
              id="resolution-details"
              rows={4}
              required
              value={resolutionText}
              onChange={(e) => setResolutionText(e.target.value)}
              placeholder="Explain root cause and steps taken to resolve the issue..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResolveModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] text-white text-sm font-medium"
            >
              Mark as resolved
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
