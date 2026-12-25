import { Monitor, Moon, Sun } from 'lucide-react';
import { ThemeMode, useTheme } from '../context/ThemeContext';

const OPTIONS: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: 'system', label: 'System', icon: Monitor },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
];

export default function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { mode, setMode } = useTheme();

  return (
    <div
      role="group"
      aria-label="Theme mode"
      className="theme-toggle inline-flex items-center p-1 rounded-full border border-white/[0.08] bg-white/[0.04] backdrop-blur-md"
    >
      {OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = mode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setMode(opt.id)}
            title={`${opt.label} theme`}
            aria-pressed={active}
            className={`inline-flex items-center gap-1.5 rounded-full text-[11px] font-bold transition-all ${
              compact ? 'p-1.5' : 'px-2.5 py-1'
            } ${
              active
                ? 'bg-brand-400 text-ink-950 shadow-sm'
                : 'theme-toggle-inactive text-zinc-400 hover:text-white'
            }`}
          >
            <Icon className="w-3.5 h-3.5" strokeWidth={2.2} />
            {!compact && <span>{opt.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
