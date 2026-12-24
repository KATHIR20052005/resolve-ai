import { BookOpen, Copy, RotateCcw, TicketPlus, Check } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

export function ChatMessage({ message, onFollowUp, onCreateTicket, onRegenerate, isLastAssistant = false }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopy = () => {
    navigator.clipboard?.writeText(message.text || '').catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[82%] rounded-2xl rounded-br-sm bg-[#4D54D6] text-white px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">
          {message.text}
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-start">
      <div className="max-w-[88%] space-y-2.5">
        <div className="rounded-2xl rounded-bl-sm bg-[#F4F7FB] dark:bg-[#0B1220] border border-[#E1E7EF] dark:border-[#293953] text-[#17233D] dark:text-[#E2E8F0] px-4 py-3.5 text-sm leading-relaxed whitespace-pre-wrap">
          {message.text}
        </div>

        {/* Actions below AI message */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-[#64748B] hover:text-[#17233D] hover:bg-[#F4F7FB] dark:text-[#AAB7CE] dark:hover:text-white dark:hover:bg-[#1E2C47]"
          >
            {copied ? <Check className="w-3 h-3 text-[#087F83]" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>

          {isLastAssistant && onRegenerate && (
            <button
              type="button"
              onClick={onRegenerate}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-[#64748B] hover:text-[#17233D] hover:bg-[#F4F7FB] dark:text-[#AAB7CE] dark:hover:text-white dark:hover:bg-[#1E2C47]"
            >
              <RotateCcw className="w-3 h-3" />
              Regenerate
            </button>
          )}

          {onCreateTicket && (
            <button
              type="button"
              onClick={() => onCreateTicket(message.ticketDraft || null)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#E4F5F2] dark:bg-[#0B2D2E] text-[#087F83] dark:text-[#5EEAD4] text-[11px] font-semibold hover:opacity-90 transition-opacity"
            >
              <TicketPlus className="w-3.5 h-3.5" />
              Create IT ticket
            </button>
          )}
        </div>

        {/* Related Knowledge Base Article */}
        {message.relatedArticleTitle && (
          <Link
            to={`/knowledge-base${message.relatedArticleId ? `?article=${encodeURIComponent(message.relatedArticleId)}` : ''}`}
            className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] hover:border-[#4D54D6]/50 transition-colors"
          >
            <BookOpen className="w-4 h-4 text-[#087F83] shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] text-[#64748B] dark:text-[#AAB7CE]">Related knowledge base article</div>
              <div className="text-xs font-semibold text-[#17233D] dark:text-white truncate">
                {message.relatedArticleTitle}
              </div>
            </div>
          </Link>
        )}

        {/* Suggested Follow-up Questions */}
        {message.suggestedQuestions?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {message.suggestedQuestions.map((q, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onFollowUp(q)}
                className="px-3 py-1.5 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-white dark:bg-[#131E36] text-xs text-[#17233D] dark:text-[#E2E8F0] hover:border-[#4D54D6] hover:text-[#4D54D6] dark:hover:text-[#93A3FF] transition-colors"
              >
                {q}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
