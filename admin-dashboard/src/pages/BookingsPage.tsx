import { useState, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../lib/api';
import { Search, Filter, MapPin, Calendar, RefreshCw, FileText } from 'lucide-react';
import { format } from 'date-fns';

const ALL_STATUSES = [
  { value: '', label: 'All Status' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'BIDDING', label: 'Bidding' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'RIDER_EN_ROUTE', label: 'Rider En Route' },
  { value: 'RIDER_ARRIVED', label: 'Rider Arrived' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED_BY_USER', label: 'Cancelled by User' },
  { value: 'CANCELLED_BY_RIDER', label: 'Cancelled by Rider' },
  { value: 'NO_RIDERS_AVAILABLE', label: 'No Riders' },
];

export default function BookingsPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());

  const { data: bookings, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['bookings', statusFilter, searchQuery],
    queryFn: () => adminApi.getBookings({ status: statusFilter, search: searchQuery }),
    staleTime: 3_000,
    refetchInterval: 4_000,
  });

  const handleRefetch = useCallback(() => {
    refetch();
    setLastRefreshed(new Date());
  }, [refetch]);

  useEffect(() => {
    const interval = setInterval(handleRefetch, 30_000);
    return () => clearInterval(interval);
  }, [handleRefetch]);

  const getStatusBadge = (status: string) => {
    const styles: Record<string, { pill: string; dot: string }> = {
      PENDING: {
        pill: 'bg-brand-400/12 text-brand-300 border-brand-400/25',
        dot: 'bg-brand-400',
      },
      BIDDING: {
        pill: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
        dot: 'bg-amber-400 animate-pulse',
      },
      ACCEPTED: {
        pill: 'bg-sky-500/12 text-sky-300 border-sky-500/25',
        dot: 'bg-sky-400',
      },
      RIDER_EN_ROUTE: {
        pill: 'bg-blue-500/15 text-blue-300 border-blue-400/30',
        dot: 'bg-blue-400 animate-pulse',
      },
      RIDER_ARRIVED: {
        pill: 'bg-violet-500/15 text-violet-300 border-violet-400/30',
        dot: 'bg-violet-400',
      },
      IN_PROGRESS: {
        pill: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
        dot: 'bg-indigo-400 animate-pulse',
      },
      COMPLETED: {
        pill: 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25',
        dot: 'bg-emerald-400',
      },
      CANCELLED_BY_USER: {
        pill: 'bg-rose-500/12 text-rose-300 border-rose-500/25',
        dot: 'bg-rose-400',
      },
      CANCELLED_BY_RIDER: {
        pill: 'bg-rose-500/12 text-rose-300 border-rose-500/25',
        dot: 'bg-rose-400',
      },
      NO_RIDERS_AVAILABLE: {
        pill: 'bg-zinc-500/12 text-zinc-400 border-zinc-600/30',
        dot: 'bg-zinc-500',
      },
    };
    return (
      styles[status] || {
        pill: 'bg-zinc-800 text-zinc-400 border-zinc-700',
        dot: 'bg-zinc-500',
      }
    );
  };

  const rawRows: any[] = bookings?.data || [];
  const filteredRows = searchQuery.trim()
    ? rawRows.filter((b) => {
        const q = searchQuery.trim().toLowerCase();
        return (
          String(b.id).includes(q) ||
          String(b.user?.fullName || '').toLowerCase().includes(q) ||
          String(b.user?.mobileNumber || '').toLowerCase().includes(q) ||
          String(b.rider?.user?.fullName || '').toLowerCase().includes(q) ||
          String(b.pickupAddress || '').toLowerCase().includes(q)
        );
      })
    : rawRows;

  const th =
    'px-6 py-4 text-left text-[10px] font-bold text-zinc-500 uppercase tracking-[0.14em]';

  return (
    <div className="p-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            Booking Ledger
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Live trip lifecycle monitor with auto-refresh every 30 seconds.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-zinc-500 font-mono">
            Updated {format(lastRefreshed, 'HH:mm:ss')}
          </span>
          <button
            onClick={handleRefetch}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-bold text-zinc-200 transition-all"
            title="Refresh now"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-brand-400 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <div className="glass-card p-4">
        <div className="flex gap-3 flex-wrap">
          <div className="flex-1 min-w-[220px] relative group">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-brand-400 w-4 h-4 transition-colors" />
            <input
              type="text"
              placeholder="Search by booking ID, passenger, captain, or address…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-ink-950/80 border border-white/10 rounded-xl text-sm text-zinc-100 placeholder-zinc-500 focus:ring-2 focus:ring-brand-400/25 focus:border-brand-400/60 outline-none transition-all"
            />
          </div>
          <div className="relative">
            <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500 w-4 h-4 pointer-events-none" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="pl-10 pr-8 py-2.5 bg-ink-950/80 border border-white/10 rounded-xl text-sm text-zinc-100 focus:ring-2 focus:ring-brand-400/25 focus:border-brand-400/60 outline-none appearance-none cursor-pointer"
            >
              {ALL_STATUSES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-white/[0.02] border-b border-white/[0.06]">
              <tr>
                <th className={th}>Booking ID</th>
                <th className={th}>Passenger</th>
                <th className={th}>Captain</th>
                <th className={th}>Route</th>
                <th className={th}>Fare</th>
                <th className={th}>Status</th>
                <th className={th}>Operational note</th>
                <th className={th}>Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    {Array.from({ length: 8 }).map((__, cellIdx) => (
                      <td key={cellIdx} className="px-6 py-4">
                        <div className="h-4 w-20 rounded-lg shimmer-bar animate-shimmer" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center">
                    <div className="inline-flex p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.07] text-zinc-500 mb-3">
                      <FileText className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-semibold text-zinc-300">No bookings found</p>
                    <p className="text-xs text-zinc-500 mt-1">
                      Bookings will stream here as passengers create ride requests.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRows.map((booking: any) => {
                  const badge = getStatusBadge(booking.status);
                  return (
                    <tr
                      key={booking.id}
                      className="hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-bold font-mono text-brand-300">
                        #{booking.id}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-semibold text-white">
                          {booking.user?.fullName || '—'}
                        </div>
                        <div className="text-xs text-zinc-500 font-mono">
                          {booking.user?.mobileNumber || ''}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {booking.rider ? (
                          <div>
                            <div className="text-sm font-semibold text-zinc-100">
                              {booking.rider?.user?.fullName}
                            </div>
                            <div className="text-xs text-zinc-500 font-mono">
                              {booking.rider?.vehicleRegistrationNumber || '—'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs font-medium text-zinc-500 italic">
                            Awaiting bid
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-start gap-2 max-w-xs">
                          <MapPin className="w-4 h-4 text-brand-400 mt-0.5 flex-shrink-0" />
                          <div className="text-xs text-zinc-200 space-y-0.5 min-w-0">
                            <div className="truncate font-medium" title={booking.pickupAddress}>
                              {booking.pickupAddress?.substring(0, 34) || '—'}
                            </div>
                            <div
                              className="truncate text-zinc-500"
                              title={booking.dropAddress || booking.dropoffAddress}
                            >
                              → {(booking.dropAddress || booking.dropoffAddress)?.substring(0, 34) || '—'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-extrabold text-white tabular">
                        ₹{booking.finalFare || booking.estimatedFare || 0}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold rounded-full border ${badge.pill}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                          {booking.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs text-zinc-400 max-w-xs">
                        {booking.cancellationReason ||
                          (booking.status === 'NO_RIDERS_AVAILABLE'
                            ? 'Bidding window ended without assignment'
                            : '—')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center text-xs text-zinc-400 font-mono">
                          <Calendar className="w-3.5 h-3.5 mr-2 text-zinc-500" />
                          {booking.createdAt
                            ? format(new Date(booking.createdAt), 'MMM dd, yyyy')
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
