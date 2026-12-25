import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import {
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  RefreshCw,
  Building2,
  Smartphone,
  Percent,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';

interface WalletTx {
  id: number;
  type: 'credit' | 'debit';
  txType: 'CREDIT' | 'WITHDRAWAL';
  amount: number;
  grossFare?: number | null;
  bookingId?: number | null;
  payoutMethod?: string | null;
  payoutDestination?: string | null;
  referenceId: string;
  status: string;
  title: string;
  description: string;
  createdAt: string;
}

export default function WalletPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [filter, setFilter] = useState<'ALL' | 'CREDIT' | 'WITHDRAWAL'>('ALL');
  const [amount, setAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState<'UPI' | 'BANK'>('UPI');
  const [destination, setDestination] = useState('');

  const {
    data: response,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['admin-wallet'],
    queryFn: () => adminApi.getWallet(),
    staleTime: 4_000,
    refetchInterval: 5_000,
  });

  const withdrawMutation = useMutation({
    mutationFn: (payload: {
      amount: number;
      payoutMethod: 'UPI' | 'BANK';
      payoutDestination: string;
    }) => adminApi.withdrawWallet(payload),
    onSuccess: (res) => {
      const ref = res?.data?.withdrawal?.referenceId ?? '';
      showToast(
        `Withdrawal of ₹${Number(amount).toFixed(2)} processed (${ref})`,
        'success'
      );
      setAmount('');
      setDestination('');
      queryClient.invalidateQueries({ queryKey: ['admin-wallet'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err: any) => {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Withdrawal failed. Check details and available balance.';
      showToast(message, 'error');
    },
  });

  const wallet = response?.data || {};
  const availableBalance = Number(wallet.availableBalance ?? 0);
  const totalEarned = Number(wallet.totalEarned ?? 0);
  const totalWithdrawn = Number(wallet.totalWithdrawn ?? 0);
  const grossRideVolume = Number(wallet.grossRideVolume ?? 0);
  const commissionRate = Number(wallet.commissionRatePercent ?? 15);
  const riderShare = Number(wallet.riderSharePercent ?? 85);
  const transactions: WalletTx[] = Array.isArray(wallet.transactions)
    ? wallet.transactions
    : [];

  const filteredTxs = transactions.filter((tx) =>
    filter === 'ALL' ? true : tx.txType === filter
  );

  const handleWithdraw = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 1) {
      showToast('Enter a valid amount (minimum ₹1)', 'error');
      return;
    }
    if (numericAmount > availableBalance) {
      showToast(
        `Amount exceeds available balance (₹${availableBalance.toFixed(2)})`,
        'error'
      );
      return;
    }
    if (!destination.trim()) {
      showToast(
        payoutMethod === 'UPI'
          ? 'Enter a valid UPI ID (e.g. flux@upi)'
          : 'Enter bank account details',
        'error'
      );
      return;
    }
    withdrawMutation.mutate({
      amount: numericAmount,
      payoutMethod,
      payoutDestination: destination.trim(),
    });
  };

  if (isLoading) {
    return (
      <div className="p-8 space-y-6">
        <div className="h-8 w-48 rounded-xl shimmer-bar animate-shimmer" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="glass-card p-6 h-32 shimmer-bar animate-shimmer" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center h-[65vh] gap-4 px-6 text-center">
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400">
          <AlertCircle className="w-8 h-8" />
        </div>
        <p className="text-base font-bold text-white">Failed to load platform wallet</p>
        <button
          onClick={() => refetch()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-400 text-ink-950 font-bold text-sm"
        >
          <RefreshCw className="w-4 h-4" />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-brand-400/10 border border-brand-400/25 text-[10px] font-bold uppercase tracking-[0.16em] text-brand-300 mb-2">
            <Percent className="w-3 h-3" />
            Revenue Split Ledger · {riderShare}% / {commissionRate}%
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            Platform Wallet & Payouts
          </h1>
        </div>
        <button
          onClick={() => refetch()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-bold text-zinc-200 transition-all"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-brand-400 ${isFetching ? 'animate-spin' : ''}`}
          />
          Refresh Ledger
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="p-2.5 rounded-xl bg-brand-400/15 border border-brand-400/30 text-brand-400">
              <Wallet className="w-5 h-5" />
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
              Withdrawable
            </span>
          </div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-500">
            Available Balance
          </p>
          <p className="text-3xl font-extrabold text-brand-400 mt-1 tabular">
            ₹{availableBalance.toFixed(2)}
          </p>
        </div>

        <div className="glass-card p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-500 mb-1">
            Total Commission ({commissionRate}%)
          </p>
          <p className="text-3xl font-extrabold text-emerald-400 tabular">
            ₹{totalEarned.toFixed(2)}
          </p>
          <p className="text-[11px] text-zinc-500 mt-2">
            Credited automatically on ride completion
          </p>
        </div>

        <div className="glass-card p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-500 mb-1">
            Total Withdrawn
          </p>
          <p className="text-3xl font-extrabold text-white tabular">
            ₹{totalWithdrawn.toFixed(2)}
          </p>
          <p className="text-[11px] text-zinc-500 mt-2">
            Simulated/demo payout ledger
          </p>
        </div>

        <div className="glass-card p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-500 mb-1">
            Gross Ride Volume
          </p>
          <p className="text-3xl font-extrabold text-sky-400 tabular">
            ₹{grossRideVolume.toFixed(2)}
          </p>
          <div className="mt-3 h-2 w-full rounded-full bg-white/10 overflow-hidden flex">
            <div
              className="h-full bg-emerald-400"
              style={{ width: `${riderShare}%` }}
              title={`Captains ${riderShare}%`}
            />
            <div
              className="h-full bg-brand-400"
              style={{ width: `${commissionRate}%` }}
              title={`Platform ${commissionRate}%`}
            />
          </div>
          <div className="flex justify-between text-[10px] font-bold text-zinc-400 mt-1.5">
            <span>Captains {riderShare}%</span>
            <span>Platform {commissionRate}%</span>
          </div>
        </div>
      </div>

      {/* Withdraw Form + Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleWithdraw} className="glass-card p-6 space-y-5 h-fit">
          <div>
            <h2 className="text-base font-extrabold text-white">Withdraw Funds</h2>
            <p className="text-xs text-zinc-500 mt-1">
              Transfer accumulated platform commissions to UPI or bank account.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPayoutMethod('UPI')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                payoutMethod === 'UPI'
                  ? 'bg-brand-400 text-ink-950 border-brand-400'
                  : 'bg-white/[0.04] text-zinc-300 border-white/10 hover:bg-white/[0.08]'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              UPI
            </button>
            <button
              type="button"
              onClick={() => setPayoutMethod('BANK')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                payoutMethod === 'BANK'
                  ? 'bg-brand-400 text-ink-950 border-brand-400'
                  : 'bg-white/[0.04] text-zinc-300 border-white/10 hover:bg-white/[0.08]'
              }`}
            >
              <Building2 className="w-4 h-4" />
              Bank
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Amount (₹)
              </label>
              <button
                type="button"
                onClick={() => setAmount(availableBalance.toFixed(2))}
                className="text-[11px] font-bold text-brand-400 hover:underline"
              >
                Max ₹{availableBalance.toFixed(2)}
              </button>
            </div>
            <input
              type="number"
              step="0.01"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-white placeholder-zinc-500 text-sm font-bold focus:outline-none focus:border-brand-400"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              {payoutMethod === 'UPI' ? 'UPI ID' : 'Bank Account / IFSC'}
            </label>
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder={
                payoutMethod === 'UPI' ? 'company@upi' : 'Account No. / SBIN0001234'
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-white placeholder-zinc-500 text-sm font-medium focus:outline-none focus:border-brand-400"
            />
          </div>

          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-sky-500/10 border border-sky-500/20 text-[11px] text-sky-300 leading-relaxed">
            <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>
              Hypothetical demo settlement — balance and transaction ledger update immediately without real bank transfer.
            </span>
          </div>

          <button
            type="submit"
            disabled={withdrawMutation.isPending || availableBalance < 1}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-brand-400 hover:brightness-110 disabled:opacity-45 text-ink-950 font-extrabold text-sm shadow-glow transition-all"
          >
            <ArrowUpRight className="w-4 h-4" />
            {withdrawMutation.isPending ? 'Processing...' : 'Withdraw to Account'}
          </button>
        </form>

        <div className="glass-card p-6 lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-extrabold text-white">Transaction Ledger</h2>
            <div className="flex gap-1.5">
              {(['ALL', 'CREDIT', 'WITHDRAWAL'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setFilter(tab)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                    filter === tab
                      ? 'bg-brand-400 text-ink-950'
                      : 'bg-white/[0.05] text-zinc-400 hover:text-white'
                  }`}
                >
                  {tab === 'ALL'
                    ? 'All'
                    : tab === 'CREDIT'
                    ? 'Commissions'
                    : 'Withdrawals'}
                </button>
              ))}
            </div>
          </div>

          {filteredTxs.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-zinc-600 mx-auto" />
              <p className="text-sm font-bold text-zinc-400">No wallet transactions yet</p>
              <p className="text-xs text-zinc-500">
                Complete a ride to see the 15% commission split automatically credited here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    <th className="py-3 pr-4">Entry</th>
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 pl-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {filteredTxs.map((tx) => {
                    const isCredit = tx.type === 'credit';
                    return (
                      <tr key={tx.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3.5 pr-4">
                          <div className="flex items-center gap-3">
                            <span
                              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                                isCredit
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : 'bg-rose-500/15 text-rose-400'
                              }`}
                            >
                              {isCredit ? (
                                <ArrowDownLeft className="w-4 h-4" />
                              ) : (
                                <ArrowUpRight className="w-4 h-4" />
                              )}
                            </span>
                            <div>
                              <p className="text-sm font-bold text-white">{tx.title}</p>
                              <p className="text-[11px] text-zinc-500">{tx.description}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-mono text-zinc-400">
                          {tx.referenceId}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-zinc-400 whitespace-nowrap">
                          {new Date(tx.createdAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td
                          className={`py-3.5 pl-4 text-right text-sm font-extrabold tabular whitespace-nowrap ${
                            isCredit ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {isCredit ? '+' : '-'}₹{Number(tx.amount).toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
