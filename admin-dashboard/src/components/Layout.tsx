import { Outlet, Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Car,
  FileText,
  Wallet,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { logoutAdmin } from '../lib/api';
import FluxLogo from './FluxLogo';
import ThemeToggle from './ThemeToggle';

export default function Layout() {
  const location = useLocation();

  const navItems = [
    { path: '/dashboard', label: 'Overview', icon: LayoutDashboard, badge: 'Live' },
    { path: '/riders', label: 'Captains', icon: Car },
    { path: '/bookings', label: 'Bookings', icon: FileText },
    { path: '/users', label: 'Passengers', icon: Users },
    { path: '/wallet', label: 'Wallet', icon: Wallet, badge: '15%' },
  ];

  const active = navItems.find((i) => location.pathname === i.path);

  return (
    <div className="flex h-screen bg-ink-950 text-zinc-200 overflow-hidden relative">
      {/* Subtle ambient backdrop glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-40 left-60 w-[520px] h-[340px] rounded-full bg-brand-400/[0.045] blur-[120px]" />
        <div className="absolute bottom-0 right-0 w-[440px] h-[320px] rounded-full bg-sky-500/[0.04] blur-[120px]" />
      </div>

      {/* Sidebar */}
      <aside className="relative z-10 w-64 flex-shrink-0 flex flex-col bg-ink-900/90 backdrop-blur-2xl border-r border-white/[0.07]">
        <div className="px-6 py-6 border-b border-white/[0.06]">
          <div className="flex items-center gap-3.5">
            <div className="relative rounded-2xl shadow-glow">
              <FluxLogo size={40} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold text-white tracking-tight leading-none">
                  FLUX
                </h1>
                <span className="px-1.5 py-0.5 rounded-md bg-brand-400/15 border border-brand-400/30 text-[9px] font-bold uppercase tracking-widest text-brand-300">
                  OS
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 mt-1 font-medium tracking-wide">
                Command Center
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3.5 space-y-1.5">
          <p className="px-3 pt-1 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-600">
            Operations
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`group relative flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition-all duration-200 ${
                  isActive
                    ? 'bg-brand-400 text-ink-950 font-bold shadow-glow'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.05] font-medium'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`w-[18px] h-[18px] transition-transform duration-200 ${
                      isActive ? 'text-ink-950' : 'text-zinc-500 group-hover:text-zinc-200 group-hover:scale-105'
                    }`}
                    strokeWidth={isActive ? 2.4 : 2}
                  />
                  {item.label}
                </span>
                {item.badge && (
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      isActive
                        ? 'bg-ink-950/15 text-ink-950'
                        : 'bg-emerald-500/15 text-emerald-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-white/[0.06] space-y-2">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.05]">
            <div className="w-8 h-8 rounded-xl bg-brand-400/15 border border-brand-400/30 flex items-center justify-center text-brand-300">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">Administrator</p>
              <p className="text-[10px] text-zinc-500 truncate">Full platform access</p>
            </div>
          </div>
          <button
            onClick={logoutAdmin}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 transition-all"
          >
            <LogOut className="w-[17px] h-[17px]" strokeWidth={2} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="relative z-10 flex-1 overflow-auto bg-transparent">
        <header className="sticky top-0 z-20 flex items-center justify-between px-8 h-16 border-b border-white/[0.06] bg-ink-950/75 backdrop-blur-2xl">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-widest text-zinc-500">
              Flux
            </span>
            <span className="text-zinc-700">/</span>
            <h2 className="text-sm font-bold text-white tracking-tight">
              {active?.label || 'Overview'}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-xs font-semibold text-emerald-300">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              Realtime Connected
            </div>
          </div>
        </header>
        <div key={location.pathname} className="animate-fade-up">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
