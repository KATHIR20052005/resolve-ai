import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cpu } from 'lucide-react';
import { ChatSidebar } from '../components/ChatSidebar.jsx';
import { ChatMessage } from '../components/ChatMessage.jsx';
import { ChatInput } from '../components/ChatInput.jsx';
import { Modal } from '../components/Modal.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { TICKET_CATEGORIES, PRIORITIES, IMPACTS, URGENCIES } from '../constants/helpdesk.js';
import { sendAssistantMessage } from '../services/aiService.js';
import {
  listUserConversations,
  createUserConversation,
  listConversationMessages,
  saveConversationMessage,
} from '../services/helpdeskService.js';
import { getUserFriendlyError } from '../utils/errors.js';
import { buildTicketDraftFromConversation, DEFAULT_TEAM_BY_CATEGORY } from '../utils/issueClassifier.js';
import { suggestPriorityByImpactUrgency } from '../utils/workflow.js';

export function AssistantPage() {
  const { user, isDemoMode } = useAuth();
  const {
    tickets,
    teams,
    knowledgeBase,
    aiConfigured,
    demoConversations,
    setDemoConversations,
    demoMessages,
    setDemoMessages,
    createTicket,
  } = useAppData();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState('');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loadingReply, setLoadingReply] = useState(false);
  const [chatError, setChatError] = useState('');

  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [draftTicket, setDraftTicket] = useState({
    subject: '',
    description: '',
    category: 'Network and Wi-Fi',
    impact: 'Medium',
    urgency: 'Medium',
    priority: 'Medium',
    recommendedTeam: 'Network Support',
  });
  const [creatingTicket, setCreatingTicket] = useState(false);
  const endRef = useRef(null);
  const replyAbortRef = useRef(null);

  useEffect(() => {
    return () => {
      replyAbortRef.current?.abort();
    };
  }, []);

  // Load conversations
  useEffect(() => {
    if (!user) return;
    if (isDemoMode) {
      setConversations(demoConversations);
      if (!activeConvId && demoConversations.length > 0) {
        setActiveConvId(demoConversations[0].conversationId);
        setMessages(demoMessages[demoConversations[0].conversationId] || []);
      }
      return;
    }
    listUserConversations(user.uid)
      .then((list) => {
        setConversations(list);
        if (list.length > 0 && !activeConvId) {
          setActiveConvId(list[0].conversationId);
        }
      })
      .catch((err) => {
        setChatError(getUserFriendlyError(err, 'Unable to load conversation history right now.'));
      });
  }, [user?.uid, isDemoMode, demoConversations]);

  // Load messages for selected conversation
  useEffect(() => {
    if (!user || !activeConvId) {
      setMessages([]);
      return;
    }
    if (isDemoMode) {
      setMessages(demoMessages[activeConvId] || []);
      return;
    }
    listConversationMessages(user.uid, activeConvId)
      .then(setMessages)
      .catch((err) => {
        setMessages([]);
        setChatError(getUserFriendlyError(err, 'Unable to load messages for this conversation.'));
      });
  }, [user?.uid, activeConvId, isDemoMode, demoMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, loadingReply]);

  const handleNewChat = async () => {
    setChatError('');
    setInput('');
    if (isDemoMode) {
      const id = `conv_${Date.now()}`;
      const newConv = { conversationId: id, title: 'New troubleshooting chat', category: 'General', updatedAtMs: Date.now() };
      setDemoConversations((prev) => [newConv, ...prev]);
      setDemoMessages((prev) => ({ ...prev, [id]: [] }));
      setActiveConvId(id);
      return;
    }
    try {
      const id = await createUserConversation({ uid: user.uid, title: 'New troubleshooting chat' });
      const list = await listUserConversations(user.uid);
      setConversations(list);
      setActiveConvId(id);
      setMessages([]);
    } catch (err) {
      setChatError(getUserFriendlyError(err, 'Unable to start a new conversation.'));
    }
  };

  const handleCancelReply = () => {
    replyAbortRef.current?.abort();
    replyAbortRef.current = null;
    setLoadingReply(false);
    setChatError('Response canceled. You can refine your message or create a ticket manually.');
  };

  const handleSend = async (text) => {
    if (loadingReply) return;
    setChatError('');
    const trimmed = text.trim();
    if (!trimmed) return;

    let convId = activeConvId;
    if (!convId) {
      if (isDemoMode) {
        convId = `conv_${Date.now()}`;
        const newConv = { conversationId: convId, title: trimmed.slice(0, 48), category: 'General', updatedAtMs: Date.now() };
        setDemoConversations((prev) => [newConv, ...prev]);
        setDemoMessages((prev) => ({ ...prev, [convId]: [] }));
        setActiveConvId(convId);
      } else {
        try {
          convId = await createUserConversation({ uid: user.uid, title: trimmed.slice(0, 48) });
          setActiveConvId(convId);
          setConversations((prev) => [
            { conversationId: convId, title: trimmed.slice(0, 48), category: 'General', updatedAtMs: Date.now() },
            ...prev.filter((c) => c.conversationId !== convId),
          ]);
        } catch (err) {
          setChatError(getUserFriendlyError(err, 'Could not save conversation.'));
          return;
        }
      }
    }

    const userMsg = { id: `u_${Date.now()}`, role: 'user', text: trimmed, createdAtMs: Date.now() };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');

    if (isDemoMode) {
      setDemoMessages((prev) => ({ ...prev, [convId]: nextHistory }));
    } else {
      await saveConversationMessage({ uid: user.uid, conversationId: convId, role: 'user', text: trimmed }).catch(() => {});
    }

    replyAbortRef.current?.abort();
    const controller = new AbortController();
    replyAbortRef.current = controller;

    setLoadingReply(true);
    try {
      const res = await sendAssistantMessage(
        {
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          ticketContext: tickets.slice(0, 8).map((t) => ({
            ticketId: t.ticketId,
            subject: t.subject,
            status: t.status,
            priority: t.priority,
            category: t.category,
          })),
          kbContext: knowledgeBase
            .filter((a) => a.status === 'published')
            .slice(0, 6)
            .map((a) => ({
              articleId: a.articleId,
              title: a.title,
              category: a.category,
              summary: a.summary || '',
            })),
        },
        { signal: controller.signal }
      );

      const extractedDraft = buildTicketDraftFromConversation({
        draft: res.ticketDraft || null,
        messages: [...nextHistory, { role: 'assistant', text: res.reply }],
      });

      const assistantMsg = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        suggestedQuestions: res.suggestedQuestions || [],
        relatedArticleId: res.relatedArticleId || '',
        relatedArticleTitle: res.relatedArticleTitle || '',
        ticketDraft: extractedDraft,
        createdAtMs: Date.now(),
      };
      const updated = [...nextHistory, assistantMsg];
      setMessages(updated);

      if (isDemoMode) {
        setDemoMessages((prev) => ({ ...prev, [convId]: updated }));
      } else {
        await saveConversationMessage({
          uid: user.uid,
          conversationId: convId,
          role: 'assistant',
          text: assistantMsg.text,
          suggestedQuestions: assistantMsg.suggestedQuestions,
          relatedArticleId: assistantMsg.relatedArticleId,
          relatedArticleTitle: assistantMsg.relatedArticleTitle,
        }).catch(() => {});
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setChatError(
        getUserFriendlyError(
          err,
          'Resolve Assistant is currently unavailable. You can still create an IT ticket manually.'
        )
      );
    } finally {
      if (replyAbortRef.current === controller) {
        replyAbortRef.current = null;
      }
      setLoadingReply(false);
    }
  };

  const openTicketConfirm = (draft) => {
    const extracted = buildTicketDraftFromConversation({ draft, messages });
    setDraftTicket(extracted);
    setTicketModalOpen(true);
  };

  const handleConfirmTicket = async (e) => {
    e.preventDefault();
    if (draftTicket.subject.trim().length < 3 || draftTicket.description.trim().length < 5) {
      showToast('Please provide both subject and description.', 'error');
      return;
    }
    setCreatingTicket(true);
    try {
      const id = await createTicket({
        form: draftTicket,
        aiAnalysis: {
          suggestedCategory: draftTicket.category,
          suggestedPriority: draftTicket.priority,
          recommendedTeam: draftTicket.recommendedTeam,
        },
      });
      setTicketModalOpen(false);
      showToast(`Ticket ${id} created from conversation.`);
      navigate(`/tickets/${id}`);
    } catch (err) {
      showToast(err?.message || 'Could not create ticket.', 'error');
    } finally {
      setCreatingTicket(false);
    }
  };

  const lastAssistantIdx = messages.map((m) => m.role).lastIndexOf('assistant');

  return (
    <div className="space-y-5">
      {/* Page Heading (Exact Figma Screen 3) */}
      <div>
        <h1 className="text-[28px] font-bold tracking-tight text-[#17233D] dark:text-white leading-tight">
          Resolve Assistant
        </h1>
        <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-1">
          AI-powered troubleshooting for your workplace IT issues.
        </p>
      </div>

      {/* Two Main Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[600px]">
        <div className="lg:col-span-4 xl:col-span-3">
          <ChatSidebar
            conversations={conversations}
            activeId={activeConvId}
            onSelect={(id) => { setActiveConvId(id); setChatError(''); }}
            onNewChat={handleNewChat}
            onQuickPrompt={(cat) => handleSend(cat.prompt)}
          />
        </div>

        {/* Main Chat Workspace */}
        <div className="lg:col-span-8 xl:col-span-9 bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl flex flex-col min-h-[560px] max-h-[calc(100vh-220px)]">
          {/* Chat Header */}
          <div className="px-5 py-3.5 border-b border-[#E1E7EF] dark:border-[#293953] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#087F83] text-white flex items-center justify-center shrink-0">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[15px] font-semibold text-[#17233D] dark:text-white">
                  Resolve Assistant
                </div>
                <div className="text-xs text-[#64748B] dark:text-[#AAB7CE]">
                  {isDemoMode
                    ? 'Sign in to connect live Gemini responses'
                    : aiConfigured
                    ? 'Available · Gemini IT support assistant'
                    : 'Gemini API key required on server'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openTicketConfirm(null)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-xs font-medium text-[#17233D] dark:text-white hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]"
            >
              Create ticket manually
            </button>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-10 px-4">
                <div className="w-14 h-14 rounded-2xl bg-[#E4F5F2] dark:bg-[#0B2D2E] text-[#087F83] dark:text-[#5EEAD4] flex items-center justify-center mb-4">
                  <Cpu className="w-7 h-7" />
                </div>
                <h2 className="text-lg font-semibold text-[#17233D] dark:text-white">
                  How can I help with IT support today?
                </h2>
                <p className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-1.5 max-w-md">
                  Ask about corporate Wi-Fi, VPN setup, password reset procedures, email errors, or check the status of your existing tickets.
                </p>
              </div>
            ) : (
              messages.map((msg, idx) => (
                <ChatMessage
                  key={msg.id || idx}
                  message={msg}
                  isLastAssistant={idx === lastAssistantIdx}
                  onFollowUp={(q) => handleSend(q)}
                  onCreateTicket={openTicketConfirm}
                  onRegenerate={() => {
                    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
                    if (lastUser) handleSend(lastUser.text);
                  }}
                />
              ))
            )}

            {loadingReply && (
              <div className="flex justify-start">
                <div className="px-4 py-3 rounded-2xl bg-[#F4F7FB] dark:bg-[#0B1220] border border-[#E1E7EF] dark:border-[#293953] text-xs text-[#64748B] dark:text-[#AAB7CE]">
                  Analyzing your issue and checking knowledge base...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <ChatInput
            value={input}
            onChange={setInput}
            onSend={handleSend}
            onCancel={handleCancelReply}
            loading={loadingReply}
            error={chatError}
          />
        </div>
      </div>

      {/* Create Ticket Confirmation Modal */}
      <Modal
        open={ticketModalOpen}
        onClose={() => setTicketModalOpen(false)}
        title="Confirm IT support ticket"
        subtitle="Review and edit details before submitting to IT Support."
      >
        <form onSubmit={handleConfirmTicket} className="space-y-4">
          <div>
            <label htmlFor="ai-ticket-subject" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1">
              Subject
            </label>
            <input
              id="ai-ticket-subject"
              type="text"
              required
              value={draftTicket.subject}
              onChange={(e) => setDraftTicket((d) => ({ ...d, subject: e.target.value }))}
              className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div>
            <label htmlFor="ai-ticket-desc" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1">
              Description
            </label>
            <textarea
              id="ai-ticket-desc"
              rows={4}
              required
              value={draftTicket.description}
              onChange={(e) => setDraftTicket((d) => ({ ...d, description: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ai-ticket-cat" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1">
                Category
              </label>
              <select
                id="ai-ticket-cat"
                value={draftTicket.category}
                onChange={(e) => {
                  const nextCat = e.target.value;
                  setDraftTicket((d) => ({
                    ...d,
                    category: nextCat,
                    recommendedTeam: DEFAULT_TEAM_BY_CATEGORY[nextCat] || d.recommendedTeam,
                  }));
                }}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
              >
                {TICKET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="ai-ticket-team" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1">
                Recommended support team
              </label>
              <select
                id="ai-ticket-team"
                value={draftTicket.recommendedTeam}
                onChange={(e) => setDraftTicket((d) => ({ ...d, recommendedTeam: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
              >
                {Array.from(
                  new Set([
                    draftTicket.recommendedTeam,
                    ...teams.filter((t) => t.active !== false).map((t) => t.name),
                    'Network Support',
                    'Endpoint Support',
                    'Identity & Access',
                  ].filter(Boolean))
                ).map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="ai-ticket-impact" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1">
                Impact
              </label>
              <select
                id="ai-ticket-impact"
                value={draftTicket.impact}
                onChange={(e) => {
                  const nextImpact = e.target.value;
                  setDraftTicket((d) => ({
                    ...d,
                    impact: nextImpact,
                    priority: suggestPriorityByImpactUrgency(nextImpact, d.urgency),
                  }));
                }}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
              >
                {IMPACTS.map((i) => <option key={i} value={i}>{i}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="ai-ticket-urgency" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1">
                Urgency
              </label>
              <select
                id="ai-ticket-urgency"
                value={draftTicket.urgency}
                onChange={(e) => {
                  const nextUrgency = e.target.value;
                  setDraftTicket((d) => ({
                    ...d,
                    urgency: nextUrgency,
                    priority: suggestPriorityByImpactUrgency(d.impact, nextUrgency),
                  }));
                }}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
              >
                {URGENCIES.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="ai-ticket-prio" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1">
                Priority
              </label>
              <select
                id="ai-ticket-prio"
                value={draftTicket.priority}
                onChange={(e) => setDraftTicket((d) => ({ ...d, priority: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm"
              >
                {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTicketModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingTicket}
              className="px-4 py-2 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] text-white text-sm font-medium disabled:opacity-60"
            >
              {creatingTicket ? 'Creating...' : 'Confirm & create ticket'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
