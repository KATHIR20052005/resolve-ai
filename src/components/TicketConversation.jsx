import { useState } from 'react';
import { Send, Lock, MessageSquare } from 'lucide-react';
import { formatTimestamp } from '../utils/workflow.js';

export function TicketConversation({
  comments = [],
  internalNotes = [],
  isStaff = false,
  composerText,
  onComposerChange,
  onSendPublic,
  onSendInternal,
  sending = false,
}) {
  const [tab, setTab] = useState('public');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = composerText.trim();
    if (!trimmed) return;
    if (tab === 'internal' && isStaff) {
      await onSendInternal(trimmed);
    } else {
      await onSendPublic(trimmed);
    }
  };

  const activeList = tab === 'internal' ? internalNotes : comments;

  return (
    <div className="mt-6 pt-6 border-t border-[#E1E7EF] dark:border-[#293953]">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
        <h3 className="text-[16px] font-semibold text-[#17233D] dark:text-white">
          Conversation history
        </h3>

        {isStaff && (
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F4F7FB] dark:bg-[#0B1220] border border-[#E1E7EF] dark:border-[#293953]">
            <button
              type="button"
              onClick={() => setTab('public')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'public'
                  ? 'bg-white dark:bg-[#131E36] text-[#17233D] dark:text-white shadow-xs'
                  : 'text-[#64748B] dark:text-[#AAB7CE]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Public reply ({comments.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('internal')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'internal'
                  ? 'bg-[#FFF3E1] dark:bg-[#3A280A] text-[#B45309] dark:text-[#FCD34D]'
                  : 'text-[#64748B] dark:text-[#AAB7CE]'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              Internal note ({internalNotes.length})
            </button>
          </div>
        )}
      </div>

      <div className="space-y-3 mb-5">
        {activeList.length === 0 ? (
          <div className="text-sm text-[#64748B] dark:text-[#AAB7CE] bg-[#F4F7FB] dark:bg-[#0B1220] border border-[#E1E7EF] dark:border-[#293953] rounded-lg px-4 py-6 text-center">
            {tab === 'internal'
              ? 'No internal technical notes yet. Only engineers and admins can view these.'
              : 'No replies yet. Send a message to update this ticket.'}
          </div>
        ) : (
          activeList.map((msg) => {
            const isEngineer = msg.authorRole === 'engineer' || msg.authorRole === 'admin';
            const cardStyle =
              tab === 'internal'
                ? 'bg-[#FFF3E1] border-[#F8DFB4] dark:bg-[#3A280A]/60 dark:border-[#78350F]'
                : isEngineer
                ? 'bg-[#EEEDFF] border-[#DBD9FF] dark:bg-[#23265A]/70 dark:border-[#3A3E82]'
                : 'bg-[#F4F7FB] border-[#E1E7EF] dark:bg-[#0B1220] dark:border-[#293953]';

            return (
              <div key={msg.id} className={`rounded-xl border px-4 py-3.5 ${cardStyle}`}>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-[#17233D] dark:text-white">
                      {msg.authorName}
                    </span>
                    <span className="text-[#64748B] dark:text-[#AAB7CE]">
                      {tab === 'internal' ? 'Internal note' : isEngineer ? 'IT Support' : 'Employee'}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#64748B] dark:text-[#AAB7CE] tabular-nums">
                    {formatTimestamp(msg.createdAtMs)}
                  </span>
                </div>
                <p className="text-sm text-[#17233D] dark:text-[#E2E8F0] whitespace-pre-wrap leading-relaxed">
                  {msg.body}
                </p>
              </div>
            );
          })
        )}
      </div>

      {/* Reply Composer */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <label htmlFor="ticket-reply-composer" className="block text-xs font-medium text-[#64748B] dark:text-[#AAB7CE]">
          {tab === 'internal' ? 'Add internal technical note (hidden from employee)' : 'Reply composer'}
        </label>
        <textarea
          id="ticket-reply-composer"
          rows={3}
          value={composerText}
          onChange={(e) => onComposerChange(e.target.value)}
          placeholder={
            tab === 'internal'
              ? 'Record diagnostic findings or handoff context for IT staff...'
              : 'Write a clear update or troubleshooting instruction...'
          }
          className="w-full rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-white dark:bg-[#0B1220] px-3.5 py-2.5 text-sm text-[#17233D] dark:text-white placeholder:text-[#64748B] resize-y"
        />
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span className="text-[11px] text-[#64748B] dark:text-[#AAB7CE]">
            Never request passwords, OTP codes, or private keys.
          </span>
          <button
            type="submit"
            disabled={sending || !composerText.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] disabled:opacity-50 text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            {sending ? 'Sending...' : tab === 'internal' ? 'Save internal note' : 'Send reply'}
          </button>
        </div>
      </form>
    </div>
  );
}
