import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, X, Loader2 } from 'lucide-react';

export type ActionModalTone = 'brand' | 'success' | 'danger' | 'warning';

interface ActionModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  tone?: ActionModalTone;
  requireReason?: boolean;
  reasonPlaceholder?: string;
  quickReasons?: string[];
  loading?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

const TONE_MAP: Record<
  ActionModalTone,
  { icon: typeof CheckCircle2; halo: string; button: string }
> = {
  brand: {
    icon: CheckCircle2,
    halo: 'bg-brand-400/15 text-brand-400 border-brand-400/30',
    button: 'bg-brand-400 hover:bg-brand-300 text-ink-950 shadow-glow',
  },
  success: {
    icon: CheckCircle2,
    halo: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    button: 'bg-emerald-400 hover:bg-emerald-300 text-ink-950',
  },
  warning: {
    icon: AlertTriangle,
    halo: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    button: 'bg-amber-400 hover:bg-amber-300 text-ink-950',
  },
  danger: {
    icon: ShieldAlert,
    halo: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    button: 'bg-rose-500 hover:bg-rose-400 text-white',
  },
};

export default function ActionModal({
  open,
  title,
  description,
  confirmLabel,
  tone = 'brand',
  requireReason = false,
  reasonPlaceholder = 'Add operational notes or reason…',
  quickReasons = [],
  loading = false,
  onClose,
  onConfirm,
}: ActionModalProps) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onClose]);

  if (!open) return null;

  const cfg = TONE_MAP[tone];
  const Icon = cfg.icon;
  const canSubmit = !loading && (!requireReason || reason.trim().length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      onClick={() => !loading && onClose()}
    >
      <div
        className="relative w-full max-w-md rounded-3xl border border-white/10 bg-gradient-to-b from-ink-850 to-ink-900 p-6 shadow-modal animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          disabled={loading}
          className="absolute top-5 right-5 p-2 rounded-xl text-zinc-500 hover:text-white hover:bg-white/5 transition-colors"
          aria-label="Close modal"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-4">
          <div className={`p-3 rounded-2xl border ${cfg.halo} shrink-0`}>
            <Icon className="w-5 h-5" strokeWidth={2.2} />
          </div>
          <div className="pr-6">
            <h3 className="text-lg font-bold text-white tracking-tight">{title}</h3>
            <p className="text-sm text-zinc-400 mt-1 leading-relaxed">{description}</p>
          </div>
        </div>

        {requireReason && (
          <div className="mt-5 space-y-3">
            {quickReasons.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {quickReasons.map((preset) => {
                  const selected = reason === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setReason(preset)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-all ${
                        selected
                          ? 'bg-brand-400/15 border-brand-400/50 text-brand-300'
                          : 'bg-ink-950/60 border-white/10 text-zinc-400 hover:text-white hover:border-white/20'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            )}
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder}
              className="w-full rounded-2xl bg-ink-950/80 border border-white/10 px-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-brand-400/60 focus:ring-2 focus:ring-brand-400/20 transition-all resize-none"
              autoFocus
            />
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-zinc-300 bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 transition-all"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => onConfirm(reason.trim())}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed ${cfg.button}`}
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
