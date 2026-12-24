import { RefreshCw, FileEdit, BookPlus, AlertCircle, Cpu } from 'lucide-react';

export function AIAnalysisPanel({
  ticket,
  canDraft = false,
  canAnalyze = false,
  analyzing = false,
  drafting = false,
  creatingKb = false,
  error = '',
  onRunAnalysis,
  onDraftReply,
  onCreateKbDraft,
  onCancel,
}) {
  const isBusy = analyzing || drafting || creatingKb;
  const hasAnalysis = Boolean(
    ticket.aiSuggestedCategory ||
      ticket.aiSummary ||
      (ticket.aiPossibleCauses && ticket.aiPossibleCauses.length > 0) ||
      (ticket.aiRecommendations && ticket.aiRecommendations.length > 0)
  );

  return (
    <div className="bg-[#E4F5F2] dark:bg-[#0B2D2E] border border-[#BDE5DE] dark:border-[#145355] rounded-xl p-5">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#087F83] text-white flex items-center justify-center shrink-0">
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-[16px] font-semibold text-[#17233D] dark:text-white">
              Resolve AI analysis
            </h2>
            <p className="text-[11px] text-[#087F83] dark:text-[#5EEAD4]">
              Suggested guidance — verify before acting
            </p>
          </div>
        </div>
        {canAnalyze && (
          <button
            type="button"
            onClick={onRunAnalysis}
            disabled={analyzing}
            aria-label="Run AI analysis"
            title="Run Gemini analysis"
            className="p-2 rounded-lg text-[#087F83] hover:bg-white/60 dark:text-[#5EEAD4] dark:hover:bg-white/10 disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${analyzing ? 'animate-spin' : ''}`} />
          </button>
        )}
      </div>

      {error && (
        <div className="mb-3 rounded-lg bg-[#FEE9E7] dark:bg-[#3D1816] border border-[#F8C8C4] dark:border-[#7F1D1D] px-3 py-2 text-xs text-[#B42318] dark:text-[#FCA5A5] flex items-start gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {isBusy && onCancel && (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-lg bg-white/75 dark:bg-[#103B3D] border border-[#BDE5DE] dark:border-[#1B6668] px-3 py-2 text-xs text-[#087F83] dark:text-[#5EEAD4]">
          <span>
            {analyzing ? 'Analyzing ticket...' : drafting ? 'Drafting reply...' : 'Generating KB draft...'}
          </span>
          <button
            type="button"
            onClick={onCancel}
            className="font-semibold text-[#B42318] dark:text-[#FCA5A5] hover:underline"
          >
            Cancel
          </button>
        </div>
      )}

      {!hasAnalysis ? (
        <div className="text-sm text-[#17233D]/80 dark:text-[#D5F2ED] py-2">
          <p>No AI triage has been run for this ticket yet.</p>
          {canAnalyze && (
            <button
              type="button"
              onClick={onRunAnalysis}
              disabled={analyzing}
              className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#087F83] hover:bg-[#06676A] text-white text-sm font-medium transition-colors disabled:opacity-50"
            >
              <Cpu className="w-4 h-4" />
              {analyzing ? 'Analyzing with Gemini...' : 'Run Resolve AI analysis'}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-white/75 dark:bg-[#103B3D] rounded-lg px-3 py-2">
              <div className="text-[11px] text-[#64748B] dark:text-[#9FDAD1]">Suggested category</div>
              <div className="font-semibold text-[#17233D] dark:text-white text-xs mt-0.5">
                {ticket.aiSuggestedCategory || ticket.category}
              </div>
            </div>
            <div className="bg-white/75 dark:bg-[#103B3D] rounded-lg px-3 py-2">
              <div className="text-[11px] text-[#64748B] dark:text-[#9FDAD1]">Suggested priority</div>
              <div className="font-semibold text-[#17233D] dark:text-white text-xs mt-0.5">
                {ticket.aiSuggestedPriority || ticket.priority}
              </div>
            </div>
          </div>

          {ticket.aiSummary && (
            <div>
              <div className="text-xs font-semibold text-[#087F83] dark:text-[#5EEAD4] mb-1">
                Summary
              </div>
              <p className="text-xs leading-relaxed text-[#17233D] dark:text-[#E6F7F4]">
                {ticket.aiSummary}
              </p>
            </div>
          )}

          {ticket.aiPossibleCauses?.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-[#087F83] dark:text-[#5EEAD4] mb-1">
                Possible cause (suggestion)
              </div>
              <ul className="list-disc pl-4 space-y-1 text-xs text-[#17233D] dark:text-[#E6F7F4]">
                {ticket.aiPossibleCauses.map((cause, idx) => (
                  <li key={idx}>{cause}</li>
                ))}
              </ul>
            </div>
          )}

          {ticket.aiRecommendations?.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-[#087F83] dark:text-[#5EEAD4] mb-1">
                Recommended troubleshooting steps
              </div>
              <ol className="list-decimal pl-4 space-y-1 text-xs text-[#17233D] dark:text-[#E6F7F4]">
                {ticket.aiRecommendations.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}

      {(canDraft || (ticket.status === 'Resolved' && onCreateKbDraft)) && (
        <div className="mt-4 pt-4 border-t border-[#BDE5DE] dark:border-[#1B6668] flex flex-col gap-2">
          {canDraft && (
            <button
              type="button"
              onClick={onDraftReply}
              disabled={drafting}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#087F83] hover:bg-[#06676A] disabled:opacity-50 text-white text-sm font-medium transition-colors"
            >
              <FileEdit className="w-4 h-4" />
              {drafting ? 'Drafting reply...' : 'Draft reply'}
            </button>
          )}
          {['Resolved', 'Closed'].includes(ticket.status) && onCreateKbDraft && (
            <button
              type="button"
              onClick={onCreateKbDraft}
              disabled={creatingKb}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-white/90 hover:bg-white dark:bg-[#103B3D] dark:hover:bg-[#144B4E] text-[#087F83] dark:text-[#5EEAD4] border border-[#087F83]/30 text-sm font-medium transition-colors disabled:opacity-50"
            >
              <BookPlus className="w-4 h-4" />
              {creatingKb ? 'Generating draft...' : 'Create KB draft'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
