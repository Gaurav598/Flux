import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../lib/api';
import { useTheme } from '../context/ThemeContext';
import {
  Users,
  Car,
  FileText,
  Activity,
  TrendingUp,
  AlertCircle,
  Zap,
  RefreshCw,
  Radio,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

export default function Dashboard() {
  const { isDark } = useTheme();
  const {
    data: analytics,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['analytics'],
    queryFn: () => adminApi.getAnalytics(),
    staleTime: 4_000,
    refetchInterval: 5_000,
    retry: 1,
  });

  if (isLoading) {
    return (
      <div className="p-8 space-y-6">
        <div className="h-8 w-56 rounded-xl shimmer-bar animate-shimmer" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="glass-card p-6 h-32">
              <div className="h-10 w-10 rounded-xl shimmer-bar animate-shimmer mb-4" />
              <div className="h-6 w-24 rounded-lg shimmer-bar animate-shimmer" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="glass-card p-6 h-80 shimmer-bar animate-shimmer" />
          <div className="glass-card p-6 h-80 shimmer-bar animate-shimmer" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] gap-4 px-6 text-center">
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400">
          <AlertCircle className="w-8 h-8" />
        </div>
        <div>
          <p className="text-base font-bold text-white">Failed to load analytics</p>
          <p className="text-sm text-zinc-500 mt-1">
            Check backend connectivity and try refreshing.
          </p>
        </div>
        <button
          onClick={() => refetch()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-400 text-ink-950 font-bold text-sm shadow-glow hover:brightness-110 transition-all"
        >
          <RefreshCw className="w-4 h-4" />
          Retry
        </button>
      </div>
    );
  }

  const stats = analytics?.data || {};

  const statCards = [
    {
      title: 'Total Passengers',
      value: (stats.totalUsers ?? 0).toLocaleString(),
      icon: Users,
      tint: 'text-sky-400 bg-sky-500/15 border-sky-400/25',
      accent: 'from-sky-400/20 to-transparent',
    },
    {
      title: 'Registered Captains',
      value: (stats.totalRiders ?? 0).toLocaleString(),
      icon: Car,
      tint: 'text-emerald-400 bg-emerald-500/15 border-emerald-400/25',
      accent: 'from-emerald-400/20 to-transparent',
    },
    {
      title: 'All-time Bookings',
      value: (stats.totalBookings ?? 0).toLocaleString(),
      icon: FileText,
      tint: 'text-violet-400 bg-violet-500/15 border-violet-400/25',
      accent: 'from-violet-400/20 to-transparent',
    },
    {
      title: "Today's Bookings",
      value: (stats.todayBookings ?? 0).toLocaleString(),
      icon: Activity,
      tint: 'text-brand-400 bg-brand-400/15 border-brand-400/30',
      accent: 'from-brand-400/25 to-transparent',
    },
  ];

  const chartData = Array.isArray(stats.dailyBookings)
    ? stats.dailyBookings.map((item: { date: string; bookings: number }) => ({
        name: new Date(`${item.date}T00:00:00`).toLocaleDateString(undefined, {
          weekday: 'short',
        }),
        bookings: item.bookings,
      }))
    : [];

  return (
    <div className="p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-brand-400/10 border border-brand-400/25 text-[10px] font-bold uppercase tracking-[0.16em] text-brand-300 mb-2">
            <Zap className="w-3 h-3 fill-brand-400 text-brand-400" />
            Live Operations
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            Platform Overview
          </h1>
        </div>

        <button
          onClick={() => refetch()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-bold text-zinc-200 transition-all"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-brand-400 ${isFetching ? 'animate-spin' : ''}`}
          />
          Sync Metrics
        </button>
      </div>

      {/* Hero KPI cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.title}
              style={{ animationDelay: `${idx * 65}ms` }}
              className="glass-card glass-card-hover p-5 animate-fade-up"
            >
              <div
                className={`pointer-events-none absolute -top-12 -right-12 w-32 h-32 rounded-full bg-gradient-to-br ${stat.accent} blur-2xl`}
              />
              <div className="flex items-center justify-between mb-4">
                <div className={`p-2.5 rounded-xl border ${stat.tint}`}>
                  <Icon className="w-5 h-5" strokeWidth={2.2} />
                </div>
                <TrendingUp className="w-4 h-4 text-zinc-600" />
              </div>
              <h3 className="text-zinc-500 text-[11px] font-bold uppercase tracking-[0.14em] mb-1">
                {stat.title}
              </h3>
              <p className="text-3xl font-extrabold text-white tracking-tight tabular">
                {stat.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Secondary Pulse Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="glass-card p-4">
          <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.14em]">
            Active Captains
          </p>
          <p className="text-2xl font-extrabold text-emerald-400 mt-1.5 tabular">
            {stats.activeRiders ?? 0}
          </p>
        </div>
        <div className="glass-card p-4">
          <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.14em]">
            Pending Approvals
          </p>
          <p className="text-2xl font-extrabold text-brand-400 mt-1.5 tabular">
            {stats.pendingRiders ?? 0}
          </p>
        </div>
        <div className="glass-card p-4">
          <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.14em]">
            Commission Revenue (15%)
          </p>
          <p className="text-2xl font-extrabold text-white mt-1.5 tabular">
            ₹{(stats.todayRevenue ?? 0).toLocaleString()}
          </p>
          <p className="text-[10px] text-zinc-500 mt-1">
            Wallet ₹{(stats.adminWalletBalance ?? 0).toLocaleString()} · {stats.riderSharePercent ?? 85}% captain / {stats.commissionRatePercent ?? 15}% platform
          </p>
        </div>
        <div className="glass-card p-4">
          <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.14em]">
            Active Bookings
          </p>
          <p className="text-2xl font-extrabold text-sky-400 mt-1.5 tabular">
            {stats.activeBookings ?? 0}
          </p>
        </div>
      </div>

      {/* Charts + Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="glass-card p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
            <div>
              <h2 className="text-sm font-bold text-white">Weekly Booking Volume</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Live backend records · trailing 7 days
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-brand-400/10 border border-brand-400/25 text-[10px] font-bold uppercase tracking-wider text-brand-300">
              7D Telemetry
            </span>
          </div>
          <ResponsiveContainer width="100%" height={270}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="fluxVoltArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F5B700" stopOpacity={0.42} />
                  <stop offset="95%" stopColor="#F5B700" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)'}
                vertical={false}
              />
              <XAxis
                dataKey="name"
                stroke={isDark ? '#64748b' : '#64748b'}
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke={isDark ? '#64748b' : '#64748b'}
                fontSize={12}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{
                  background: isDark ? '#0E1017' : '#FFFFFF',
                  border: isDark
                    ? '1px solid rgba(245, 183, 0, 0.35)'
                    : '1px solid rgba(217, 155, 0, 0.45)',
                  borderRadius: 14,
                  color: isDark ? '#ffffff' : '#0f172a',
                  fontSize: 12,
                  boxShadow: isDark
                    ? '0 14px 40px rgba(0,0,0,0.6)'
                    : '0 12px 32px rgba(15,23,42,0.12)',
                }}
                cursor={{ stroke: 'rgba(245, 183, 0, 0.35)', strokeWidth: 1 }}
              />
              <Area
                type="monotone"
                dataKey="bookings"
                stroke={isDark ? '#F5B700' : '#D99B00'}
                strokeWidth={2.8}
                fillOpacity={1}
                fill="url(#fluxVoltArea)"
                activeDot={{
                  r: 6,
                  fill: '#F5B700',
                  stroke: isDark ? '#07080C' : '#FFFFFF',
                  strokeWidth: 3,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-card p-6">
          <h2 className="text-sm font-bold text-white mb-5">Platform Snapshot</h2>
          <div className="space-y-3">
            {[
              { label: 'Total Passengers', value: stats.totalUsers ?? 0, color: 'text-sky-400' },
              { label: 'Total Captains', value: stats.totalRiders ?? 0, color: 'text-emerald-400' },
              { label: 'Active Captains', value: stats.activeRiders ?? 0, color: 'text-emerald-300' },
              { label: 'Pending Approvals', value: stats.pendingRiders ?? 0, color: 'text-brand-400' },
              { label: 'All-time Bookings', value: stats.totalBookings ?? 0, color: 'text-violet-400' },
              { label: "Today's Bookings", value: stats.todayBookings ?? 0, color: 'text-amber-300' },
            ].map(({ label, value, color }) => (
              <div
                key={label}
                className="flex items-center justify-between py-2.5 border-b border-white/[0.06] last:border-0"
              >
                <span className="text-xs font-medium text-zinc-400">{label}</span>
                <span className={`text-sm font-extrabold tabular ${color}`}>
                  {value.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Operational Visibility */}
      <div className="glass-card p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-400/25 text-brand-400">
              <Radio className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Operational Visibility</h2>
              <p className="text-xs text-zinc-500">
                Real-time dispatch health & cancellation telemetry
              </p>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            ['Failed bookings', stats.failedBookings ?? 0, 'text-rose-400', 'border-rose-500/20'],
            ['User cancellations', stats.cancelledByUsers ?? 0, 'text-amber-400', 'border-amber-500/20'],
            ['Captain cancellations', stats.cancelledByRiders ?? 0, 'text-brand-300', 'border-brand-400/20'],
            ['Available captains', stats.availableRiders ?? 0, 'text-emerald-400', 'border-emerald-500/20'],
            ['Stale GPS pings', stats.staleAvailableRiders ?? 0, 'text-violet-400', 'border-violet-500/20'],
          ].map(([label, value, color, border]) => (
            <div
              key={String(label)}
              className={`rounded-2xl bg-ink-950/65 border ${border} p-4 transition-colors hover:bg-ink-950`}
            >
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500">
                {label}
              </p>
              <p className={`mt-2 text-2xl font-extrabold tabular ${color}`}>
                {Number(value).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
