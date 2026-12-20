import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  notify: (title: string, variant?: ToastVariant, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue>({
  notify: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, variant: ToastVariant = 'info', description?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-4), { id, title, description, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const styles: Record<ToastVariant, { border: string; icon: React.ReactNode; titleColor: string }> = {
    success: {
      border: 'border-emerald-500/40 bg-slate-900/95',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />,
      titleColor: 'text-emerald-200',
    },
    error: {
      border: 'border-rose-500/40 bg-slate-900/95',
      icon: <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />,
      titleColor: 'text-rose-200',
    },
    warning: {
      border: 'border-amber-500/40 bg-slate-900/95',
      icon: <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />,
      titleColor: 'text-amber-200',
    },
    info: {
      border: 'border-brand-500/40 bg-slate-900/95',
      icon: <Info className="w-4 h-4 text-brand-400 shrink-0 mt-0.5" />,
      titleColor: 'text-brand-200',
    },
  };

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        data-testid="toast-container"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)] pointer-events-none"
      >
        {toasts.map((t) => {
          const st = styles[t.variant];
          return (
            <div
              key={t.id}
              data-testid={`toast-${t.variant}`}
              className={`pointer-events-auto flex items-start gap-2.5 p-3 rounded-xl border shadow-xl shadow-black/40 backdrop-blur ${st.border}`}
            >
              {st.icon}
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-semibold leading-snug ${st.titleColor}`}>{t.title}</p>
                {t.description && (
                  <p className="text-[11px] text-slate-400 mt-0.5 leading-snug break-words">
                    {t.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="text-slate-500 hover:text-slate-200 p-0.5 rounded"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};
