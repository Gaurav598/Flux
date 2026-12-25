import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import ActionModal, { ActionModalTone } from '../components/ActionModal';
import {
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Ban,
  PlayCircle,
  Star,
  Car,
  Sparkles,
} from 'lucide-react';

type RiderActionType = 'approve' | 'reject' | 'suspend' | 'activate' | 'grantSub';

interface PendingAction {
  type: RiderActionType;
  riderId: number;
  riderName: string;
}

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'AVAILABLE', label: 'Online' },
  { value: 'ON_RIDE', label: 'On Ride' },
  { value: 'SUSPENDED', label: 'Suspended' },
];

export default function RidersPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: riders, isLoading } = useQuery({
    queryKey: ['riders', statusFilter, searchQuery],
    queryFn: () => adminApi.getRiders({ status: statusFilter, search: searchQuery }),
    refetchInterval: 4_000,
    refetchIntervalInBackground: false,
  });

  const handleError = (err: any, fallback: string) => {
    showToast({
      variant: 'error',
      title: 'Action failed',
      description: err?.response?.data?.message || err?.message || fallback,
    });
  };

  const approveMutation = useMutation({
    mutationFn: (id: number) => adminApi.approveRider(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['riders'] });
      showToast({
        variant: 'success',
        title: 'Captain approved',
        description: `${pendingAction?.riderName || 'Captain'} can now go online.`,
      });
      setPendingAction(null);
    },
    onError: (err) => handleError(err, 'Could not approve captain.'),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      adminApi.rejectRider(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['riders'] });
      showToast({
        variant: 'warning',
        title: 'Application rejected',
        description: `${pendingAction?.riderName || 'Captain'} application was rejected.`,
      });
      setPendingAction(null);
    },
    onError: (err) => handleError(err, 'Could not reject captain.'),
  });

  const suspendMutation = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      adminApi.suspendRider(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['riders'] });
      showToast({
        variant: 'warning',
        title: 'Captain suspended',
        description: `${pendingAction?.riderName || 'Captain'} has been suspended.`,
      });
      setPendingAction(null);
    },
    onError: (err) => handleError(err, 'Could not suspend captain.'),
  });

  const activateMutation = useMutation({
    mutationFn: (id: number) => adminApi.activateRider(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['riders'] });
      showToast({
        variant: 'success',
        title: 'Captain activated',
        description: `${pendingAction?.riderName || 'Captain'} is active again.`,
      });
      setPendingAction(null);
    },
    onError: (err) => handleError(err, 'Could not activate captain.'),
  });

  const grantSubMutation = useMutation({
    mutationFn: (id: number) => adminApi.grantRiderSubscription(id, 365),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['riders'] });
      showToast({
        variant: 'success',
        title: 'Subscription pass activated',
        description: `${pendingAction?.riderName || 'Captain'} now has an active captain pass and can go online.`,
      });
      setPendingAction(null);
    },
    onError: (err) => handleError(err, 'Could not activate subscription pass.'),
  });

  const isMutating =
    approveMutation.isPending ||
    rejectMutation.isPending ||
    suspendMutation.isPending ||
    activateMutation.isPending ||
    grantSubMutation.isPending;

  const confirmPendingAction = (reason: string) => {
    if (!pendingAction) return;
    if (pendingAction.type === 'approve') {
      approveMutation.mutate(pendingAction.riderId);
    } else if (pendingAction.type === 'reject') {
      rejectMutation.mutate({ id: pendingAction.riderId, reason });
    } else if (pendingAction.type === 'suspend') {
      suspendMutation.mutate({ id: pendingAction.riderId, reason });
    } else if (pendingAction.type === 'activate') {
      activateMutation.mutate(pendingAction.riderId);
    } else if (pendingAction.type === 'grantSub') {
      grantSubMutation.mutate(pendingAction.riderId);
    }
  };

  const getModalConfig = (): {
    title: string;
    description: string;
    confirmLabel: string;
    tone: ActionModalTone;
    requireReason: boolean;
    quickReasons: string[];
  } => {
    if (!pendingAction) {
      return {
        title: '',
        description: '',
        confirmLabel: '',
        tone: 'brand',
        requireReason: false,
        quickReasons: [],
      };
    }
    switch (pendingAction.type) {
      case 'approve':
        return {
          title: `Approve ${pendingAction.riderName}?`,
          description: 'This grants the captain permission to accept bookings on Flux.',
          confirmLabel: 'Approve Captain',
          tone: 'success',
          requireReason: false,
          quickReasons: [],
        };
      case 'activate':
        return {
          title: `Reactivate ${pendingAction.riderName}?`,
          description: 'Suspension will be lifted and the account restored to active status.',
          confirmLabel: 'Activate Captain',
          tone: 'brand',
          requireReason: false,
          quickReasons: [],
        };
      case 'reject':
        return {
          title: `Reject ${pendingAction.riderName}`,
          description: 'Specify why this captain application is being rejected.',
          confirmLabel: 'Reject Application',
          tone: 'danger',
          requireReason: true,
          quickReasons: [
            'Incomplete KYC documents',
            'Vehicle RC mismatch',
            'Expired driving license',
            'Unreadable document upload',
          ],
        };
      case 'suspend':
        return {
          title: `Suspend ${pendingAction.riderName}`,
          description: 'The captain will be blocked from accepting new rides until reactivated.',
          confirmLabel: 'Suspend Captain',
          tone: 'warning',
          requireReason: true,
          quickReasons: [
            'High cancellation rate',
            'Safety policy violation',
            'Document verification expired',
            'Customer complaint under review',
          ],
        };
      case 'grantSub':
        return {
          title: `Activate pass for ${pendingAction.riderName}?`,
          description: 'Grants an active 1-year captain pass so this approved captain can go online and accept rides.',
          confirmLabel: 'Activate Pass',
          tone: 'brand',
          requireReason: false,
          quickReasons: [],
        };
    }
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, { pill: string; dot: string }> = {
      PENDING: {
        pill: 'bg-brand-400/12 text-brand-300 border-brand-400/25',
        dot: 'bg-brand-400',
      },
      APPROVED: {
        pill: 'bg-sky-500/12 text-sky-300 border-sky-500/25',
        dot: 'bg-sky-400',
      },
      ACTIVE: {
        pill: 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25',
        dot: 'bg-emerald-400',
      },
      AVAILABLE: {
        pill: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
        dot: 'bg-emerald-400 animate-pulse',
      },
      ON_RIDE: {
        pill: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
        dot: 'bg-indigo-400 animate-pulse',
      },
      OFFLINE: {
        pill: 'bg-zinc-500/12 text-zinc-400 border-zinc-600/30',
        dot: 'bg-zinc-500',
      },
      INACTIVE: {
        pill: 'bg-zinc-500/12 text-zinc-400 border-zinc-600/30',
        dot: 'bg-zinc-500',
      },
      SUSPENDED: {
        pill: 'bg-rose-500/12 text-rose-300 border-rose-500/25',
        dot: 'bg-rose-400',
      },
      BANNED: {
        pill: 'bg-rose-600/20 text-rose-300 border-rose-500/40',
        dot: 'bg-rose-500',
      },
    };
    return (
      styles[status] || {
        pill: 'bg-zinc-800 text-zinc-400 border-zinc-700',
        dot: 'bg-zinc-500',
      }
    );
  };

  const rows: any[] = riders?.data || [];
  const filteredRows = searchQuery.trim()
    ? rows.filter((r) => {
        const q = searchQuery.trim().toLowerCase();
        return (
          String(r.user?.fullName || '').toLowerCase().includes(q) ||
          String(r.user?.mobileNumber || '').toLowerCase().includes(q) ||
          String(r.vehicleRegistrationNumber || '').toLowerCase().includes(q) ||
          String(r.vehicleType || '').toLowerCase().includes(q)
        );
      })
    : rows;

  const modalCfg = getModalConfig();
  const th =
    'px-6 py-4 text-left text-[10px] font-bold text-zinc-500 uppercase tracking-[0.14em]';

  return (
    <div className="p-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            Captain Fleet
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Review onboarding applications, live availability, and fleet compliance.
          </p>
        </div>
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.07] text-xs font-semibold text-zinc-300 tabular">
          <Car className="w-4 h-4 text-brand-400" />
          {filteredRows.length} captains shown
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.value || 'all'}
                onClick={() => setStatusFilter(tab.value)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                  active
                    ? 'bg-brand-400 text-ink-950 shadow-glow'
                    : 'bg-white/[0.04] text-zinc-400 hover:text-white hover:bg-white/[0.08] border border-white/[0.06]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex gap-3 flex-wrap">
          <div className="flex-1 min-w-[220px] relative group">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-brand-400 w-4 h-4 transition-colors" />
            <input
              type="text"
              placeholder="Search by name, phone, vehicle or plate…"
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
              <option value="">All Status</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="ACTIVE">Active</option>
              <option value="AVAILABLE">Available</option>
              <option value="ON_RIDE">On Ride</option>
              <option value="OFFLINE">Offline</option>
              <option value="INACTIVE">Inactive</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="BANNED">Banned</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-white/[0.02] border-b border-white/[0.06]">
              <tr>
                <th className={th}>Captain</th>
                <th className={th}>Vehicle</th>
                <th className={th}>Status</th>
                <th className={th}>Rating</th>
                <th className={th}>Rides</th>
                <th className={th}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {isLoading
                ? Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={idx}>
                      {Array.from({ length: 6 }).map((__, cellIdx) => (
                        <td key={cellIdx} className="px-6 py-4">
                          <div className="h-4 w-24 rounded-lg shimmer-bar animate-shimmer" />
                        </td>
                      ))}
                    </tr>
                  ))
                : filteredRows.length === 0
                  ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-16 text-center">
                          <div className="inline-flex p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.07] text-zinc-500 mb-3">
                            <Car className="w-6 h-6" />
                          </div>
                          <p className="text-sm font-semibold text-zinc-300">No captains found</p>
                          <p className="text-xs text-zinc-500 mt-1">
                            Try adjusting your status filter or search query.
                          </p>
                        </td>
                      </tr>
                    )
                  : filteredRows.map((rider: any) => {
                      const riderStatus = rider.status || rider.approvalStatus || 'UNKNOWN';
                      const badge = getStatusBadge(riderStatus);
                      const riderName = rider.user?.fullName || `Captain #${rider.id}`;
                      return (
                        <tr
                          key={rider.id}
                          className="hover:bg-white/[0.03] transition-colors"
                        >
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-brand-400/15 border border-brand-400/25 flex items-center justify-center text-brand-300 font-bold text-sm">
                                {riderName.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="text-sm font-semibold text-white">
                                  {riderName}
                                </div>
                                <div className="text-xs text-zinc-500 font-mono">
                                  {rider.user?.mobileNumber || '—'}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm font-medium text-zinc-200">
                              {rider.vehicleType || 'Unset'}
                              {rider.vehicleModel ? ` · ${rider.vehicleModel}` : ''}
                            </div>
                            <div className="text-xs text-zinc-500 font-mono">
                              {rider.vehicleRegistrationNumber || 'No plate'}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold rounded-full border ${badge.pill}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                              {riderStatus}
                            </span>
                            {!rider.subscriptionActive &&
                              (riderStatus === 'APPROVED' || riderStatus === 'ACTIVE') && (
                                <div className="text-[10px] font-semibold text-amber-400 mt-1">
                                  No active pass
                                </div>
                              )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 text-sm font-bold text-brand-300 tabular">
                              <Star className="w-3.5 h-3.5 fill-brand-400 text-brand-400" />
                              {rider.averageRating ? rider.averageRating.toFixed(1) : 'N/A'}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-zinc-200 tabular">
                            {rider.totalRides || 0}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              {riderStatus === 'PENDING' && (
                                <>
                                  <button
                                    onClick={() =>
                                      setPendingAction({
                                        type: 'approve',
                                        riderId: rider.id,
                                        riderName,
                                      })
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold transition-all"
                                    title="Approve"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Approve
                                  </button>
                                  <button
                                    onClick={() =>
                                      setPendingAction({
                                        type: 'reject',
                                        riderId: rider.id,
                                        riderName,
                                      })
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-bold transition-all"
                                    title="Reject"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    Reject
                                  </button>
                                </>
                              )}
                              {(riderStatus === 'ACTIVE' ||
                                riderStatus === 'AVAILABLE' ||
                                riderStatus === 'APPROVED') && (
                                <>
                                  {!rider.subscriptionActive && (
                                    <button
                                      onClick={() =>
                                        setPendingAction({
                                          type: 'grantSub',
                                          riderId: rider.id,
                                          riderName,
                                        })
                                      }
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-400/15 hover:bg-brand-400/25 border border-brand-400/35 text-brand-400 text-xs font-bold transition-all"
                                      title="Activate Captain Pass"
                                    >
                                      <Sparkles className="w-3.5 h-3.5" />
                                      Grant Pass
                                    </button>
                                  )}
                                  <button
                                    onClick={() =>
                                      setPendingAction({
                                        type: 'suspend',
                                        riderId: rider.id,
                                        riderName,
                                      })
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/12 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-bold transition-all"
                                    title="Suspend"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                    Suspend
                                  </button>
                                </>
                              )}
                              {(riderStatus === 'SUSPENDED' ||
                                riderStatus === 'INACTIVE' ||
                                riderStatus === 'BANNED') && (
                                <button
                                  onClick={() =>
                                    setPendingAction({
                                      type: 'activate',
                                      riderId: rider.id,
                                      riderName,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-bold transition-all"
                                  title="Activate"
                                >
                                  <PlayCircle className="w-3.5 h-3.5" />
                                  Activate
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
            </tbody>
          </table>
        </div>
      </div>

      <ActionModal
        open={!!pendingAction}
        title={modalCfg.title}
        description={modalCfg.description}
        confirmLabel={modalCfg.confirmLabel}
        tone={modalCfg.tone}
        requireReason={modalCfg.requireReason}
        quickReasons={modalCfg.quickReasons}
        loading={isMutating}
        onClose={() => setPendingAction(null)}
        onConfirm={confirmPendingAction}
      />
    </div>
  );
}
