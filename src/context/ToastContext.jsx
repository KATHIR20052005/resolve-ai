import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { getUserFriendlyError } from '../utils/errors.js';

const ToastContext = createContext({ showToast: () => {} });

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, variant = 'success') => {
    const safeMessage =
      variant === 'error'
        ? getUserFriendlyError(message)
        : typeof message === 'string'
        ? message
        : 'Action completed.';
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message: safeMessage, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        role="status"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-lg border text-sm shadow-sm ${
              t.variant === 'error'
                ? 'bg-[#FEE9E7] text-[#B42318] border-[#F8C8C4] dark:bg-[#3A1614] dark:text-[#FCA5A5] dark:border-[#7F1D1D]'
                : t.variant === 'info'
                ? 'bg-[#E4F5F2] text-[#087F83] border-[#BBE5DD] dark:bg-[#0B2D2E] dark:text-[#5EEAD4] dark:border-[#115E59]'
                : 'bg-white text-[#17233D] border-[#E1E7EF] dark:bg-[#131E36] dark:text-[#F1F5F9] dark:border-[#293953]'
            }`}
          >
            {t.variant === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : t.variant === 'info' ? (
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#087F83]" />
            )}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              aria-label="Dismiss notification"
              className="opacity-60 hover:opacity-100 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
