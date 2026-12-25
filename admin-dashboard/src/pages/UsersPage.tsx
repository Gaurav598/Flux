import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../lib/api';
import { Search, Mail, Phone, Calendar, Users as UsersIcon } from 'lucide-react';
import { format } from 'date-fns';

export default function UsersPage() {
  const [searchQuery, setSearchQuery] = useState('');

  const { data: users, isLoading } = useQuery({
    queryKey: ['users', searchQuery],
    queryFn: () => adminApi.getUsers({ search: searchQuery }),
    refetchInterval: 8_000,
  });

  const rows: any[] = users?.data || [];
  const filteredRows = searchQuery.trim()
    ? rows.filter((u) => {
        const q = searchQuery.trim().toLowerCase();
        return (
          String(u.fullName || '').toLowerCase().includes(q) ||
          String(u.mobileNumber || '').toLowerCase().includes(q) ||
          String(u.role || '').toLowerCase().includes(q)
        );
      })
    : rows;

  const th =
    'px-6 py-4 text-left text-[10px] font-bold text-zinc-500 uppercase tracking-[0.14em]';

  return (
    <div className="p-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            Passenger Directory
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Registered accounts, roles, ride counts, and account health.
          </p>
        </div>
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.07] text-xs font-semibold text-zinc-300 tabular">
          <UsersIcon className="w-4 h-4 text-sky-400" />
          {filteredRows.length} accounts
        </div>
      </div>

      <div className="glass-card p-4">
        <div className="relative group">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-brand-400 w-4 h-4 transition-colors" />
          <input
            type="text"
            placeholder="Search by name, mobile number, or role…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-ink-950/80 border border-white/10 rounded-xl text-sm text-zinc-100 placeholder-zinc-500 focus:ring-2 focus:ring-brand-400/25 focus:border-brand-400/60 outline-none transition-all"
          />
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-white/[0.02] border-b border-white/[0.06]">
              <tr>
                <th className={th}>Account</th>
                <th className={th}>Contact</th>
                <th className={th}>Role</th>
                <th className={th}>Total Rides</th>
                <th className={th}>Status</th>
                <th className={th}>Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    {Array.from({ length: 6 }).map((__, cellIdx) => (
                      <td key={cellIdx} className="px-6 py-4">
                        <div className="h-4 w-24 rounded-lg shimmer-bar animate-shimmer" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center">
                    <div className="inline-flex p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.07] text-zinc-500 mb-3">
                      <UsersIcon className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-semibold text-zinc-300">No users found</p>
                  </td>
                </tr>
              ) : (
                filteredRows.map((user: any) => {
                  const status = user.status || user.accountStatus || 'UNKNOWN';
                  const isActive = status === 'ACTIVE';
                  return (
                    <tr
                      key={user.id}
                      className="hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3.5">
                          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-brand-300 to-brand-500 flex items-center justify-center text-ink-950 font-extrabold text-sm shadow-glow">
                            {user.fullName?.charAt(0)?.toUpperCase() || 'U'}
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-white">
                              {user.fullName || 'Unnamed'}
                            </div>
                            <div className="text-xs text-zinc-500 font-mono">
                              ID #{user.id}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center text-xs font-mono text-zinc-200 mb-1">
                          <Phone className="w-3.5 h-3.5 mr-2 text-zinc-500" />
                          {user.mobileNumber}
                        </div>
                        {user.email && (
                          <div className="flex items-center text-xs text-zinc-500">
                            <Mail className="w-3.5 h-3.5 mr-2 text-zinc-500" />
                            {user.email}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 inline-flex text-[11px] font-bold rounded-full border ${
                            user.role === 'ADMIN'
                              ? 'bg-violet-500/15 text-violet-300 border-violet-400/30'
                              : user.role === 'RIDER'
                                ? 'bg-brand-400/15 text-brand-300 border-brand-400/30'
                                : 'bg-sky-500/12 text-sky-300 border-sky-500/25'
                          }`}
                        >
                          {user.role}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-zinc-200 tabular">
                        {user.totalBookings ?? user.totalRides ?? 0}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold rounded-full border ${
                            isActive
                              ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25'
                              : 'bg-rose-500/12 text-rose-300 border-rose-500/25'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isActive ? 'bg-emerald-400' : 'bg-rose-400'
                            }`}
                          />
                          {status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center text-xs text-zinc-400 font-mono">
                          <Calendar className="w-3.5 h-3.5 mr-2 text-zinc-500" />
                          {user.createdAt
                            ? format(new Date(user.createdAt), 'MMM dd, yyyy')
                            : 'N/A'}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
