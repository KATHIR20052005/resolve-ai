import { Send, ShieldAlert, AlertCircle, X } from 'lucide-react';

export function ChatInput({ value, onChange, onSend, onCancel, loading = false, error = '' }) {
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!value.trim() || loading) return;
    onSend(value.trim());
  };

  return (
    <div className="border-t border-[#E1E7EF] dark:border-[#293953] p-4 bg-white dark:bg-[#131E36] rounded-b-xl">
      {error && (
        <div className="mb-3 flex items-start gap-2 rounded-lg bg-[#FEE9E7] dark:bg-[#3D1816] border border-[#F8C8C4] dark:border-[#7F1D1D] px-3 py-2 text-xs text-[#B42318] dark:text-[#FCA5A5]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-end gap-2.5">
        <label htmlFor="assistant-chat-input" className="sr-only">
          Describe your IT issue
        </label>
        <input
          id="assistant-chat-input"
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Ask about Wi-Fi, VPN, passwords, email, or ticket status..."
          disabled={loading}
          className="flex-1 h-11 px-4 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white placeholder:text-[#64748B] disabled:opacity-60"
        />
        {loading && onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel response"
            className="h-11 px-4 inline-flex items-center gap-2 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-white dark:bg-[#0B1220] hover:bg-[#FEE9E7] dark:hover:bg-[#3D1816] text-[#B42318] dark:text-[#FCA5A5] text-sm font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">Cancel</span>
          </button>
        ) : (
          <button
            type="submit"
            disabled={loading || !value.trim()}
            aria-label="Send message"
            className="h-11 px-4 inline-flex items-center gap-2 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] disabled:opacity-50 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{loading ? 'Thinking...' : 'Send'}</span>
          </button>
        )}
      </form>

      <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#AAB7CE]">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-[#087F83]" />
        <span>
          AI safety note: Never enter passwords, OTP codes, MFA tokens, or private keys.
        </span>
      </div>
    </div>
  );
}
