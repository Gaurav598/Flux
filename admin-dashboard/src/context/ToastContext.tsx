import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const VARIANT_STYLES: Record<
  ToastVariant,
  {
    icon: typeof CheckCircle2;
    iconBg: string;
    iconColor: string;
    barColor: string;
    border: string;
  }
> = {
  success: {
    icon: CheckCircle2,
    iconBg: 'bg-emerald-500/15',
    iconColor: 'text-emerald-400',
    barColor: 'bg-emerald-400',
    border: 'border-emerald-500/30',
  },
  error: {
    icon: XCircle,
    iconBg: 'bg-rose-500/15',
    iconColor: 'text-rose-400',
    barColor: 'bg-rose-400',
    border: 'border-rose-500/30',
  },
  warning: {
    icon: AlertTriangle,
    iconBg: 'bg-amber-500/15',
    iconColor: 'text-brand-400',
    barColor: 'bg-brand-400',
    border: 'border-brand-400/30',
  },
  info: {
    icon: Info,
    iconBg: 'bg-sky-500/15',
    iconColor: 'text-sky-400',
    barColor: 'bg-sky-400',
    border: 'border-sky-500/30',
  },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed top-5 right-5 z-[100] flex flex-col gap-3 w-full max-w-sm pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((toast) => {
          const cfg = VARIANT_STYLES[toast.variant];
          const Icon = cfg.icon;
          return (
            <div
              key={toast.id}
              className={`pointer-events-auto relative overflow-hidden rounded-2xl border ${cfg.border} bg-ink-900/95 backdrop-blur-2xl shadow-modal animate-toast-in`}
            >
              <div className="flex items-start gap-3 p-4">
                <div className={`p-2 rounded-xl shrink-0 ${cfg.iconBg} ${cfg.iconColor}`}>
                  <Icon className="w-4 h-4" strokeWidth={2.4} />
                </div>
                <div className="flex-1 min-w-0 pt-0.5">
                  <p className="text-sm font-semibold text-white leading-snug">{toast.title}</p>
                  {toast.description && (
                    <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                      {toast.description}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => dismissToast(toast.id)}
                  className="p-1 rounded-lg text-zinc-500 hover:text-white hover:bg-white/5 transition-colors"
                  aria-label="Dismiss notification"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="h-[2px] w-full bg-white/5 overflow-hidden">
                <div
                  className={`h-full w-full origin-left ${cfg.barColor} animate-toast-progress`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
