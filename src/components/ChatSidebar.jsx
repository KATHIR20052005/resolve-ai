import { Plus, MessageSquare, Wifi, KeyRound, AppWindow, Printer } from 'lucide-react';
import { QUICK_HELP_CATEGORIES } from '../constants/helpdesk.js';
import { formatRelativeTime } from '../utils/workflow.js';

const CATEGORY_ICONS = {
  network: Wifi,
  account: KeyRound,
  software: AppWindow,
  printer: Printer,
};

export function ChatSidebar({
  conversations = [],
  activeId,
  onSelect,
  onNewChat,
  onQuickPrompt,
}) {
  return (
    <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-4 flex flex-col gap-5 h-full">
      <button
        type="button"
        onClick={onNewChat}
        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] text-white text-sm font-medium transition-colors"
      >
        <Plus className="w-4 h-4" />
        New conversation
      </button>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:text-[#AAB7CE] mb-2 px-1">
          Conversation history
        </h3>
        {conversations.length === 0 ? (
          <p className="text-xs text-[#64748B] dark:text-[#AAB7CE] px-1 py-2">
            Start a new conversation to get IT troubleshooting help.
          </p>
        ) : (
          <div className="space-y-1">
            {conversations.map((conv) => {
              const selected = conv.conversationId === activeId;
              return (
                <button
                  key={conv.conversationId}
                  type="button"
                  onClick={() => onSelect(conv.conversationId)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors flex items-start gap-2.5 ${
                    selected
                      ? 'bg-[#EEEDFF] dark:bg-[#23265A] text-[#4D54D6] dark:text-[#C7CBFF]'
                      : 'text-[#17233D] dark:text-[#E2E8F0] hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47]'
                  }`}
                >
                  <MessageSquare className="w-4 h-4 shrink-0 mt-0.5 opacity-80" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium truncate">{conv.title}</div>
                    <div className="text-[11px] text-[#64748B] dark:text-[#AAB7CE] mt-0.5 tabular-nums">
                      {formatRelativeTime(conv.updatedAtMs)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-[#E1E7EF] dark:border-[#293953]">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:text-[#AAB7CE] mb-2.5 px-1">
          Quick help
        </h3>
        <div className="grid grid-cols-1 gap-1.5">
          {QUICK_HELP_CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.id] || Wifi;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onQuickPrompt(cat)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] text-left text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47] transition-colors"
              >
                <Icon className="w-4 h-4 text-[#087F83] dark:text-[#5EEAD4] shrink-0" />
                <span className="truncate">{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
