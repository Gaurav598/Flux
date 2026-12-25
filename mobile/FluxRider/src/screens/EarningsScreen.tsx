import React, {useState, useEffect, useCallback} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  StyleSheet,
  Platform,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import api from '../config/api';
import {ThemeColors} from '../theme';
import {useTheme, useThemedStyles} from '../context/ThemeContext';
import CardGradient from '../components/CardGradient';
import {AnimatedPressable, FadeSlideIn} from '../components/MotionPrimitives';
import {showFluxAlert} from '../context/AlertContext';
import {
  ArrowLeft,
  Wallet,
  TrendingUp,
  Calendar,
  IndianRupee,
  ArrowUpRight,
  ArrowDownLeft,
  CreditCard,
  PieChart,
  X,
} from 'lucide-react-native';

const formatInr = (value: number) => {
  const num = Number(value) || 0;
  return Number.isInteger(num) ? `₹${num}` : `₹${num.toFixed(2)}`;
};

const EarningsScreen = ({navigation}: any) => {
  const {colors, isDark} = useTheme();
  const styles = useThemedStyles(createStyles);
  const [loading, setLoading] = useState(false);
  const [walletBalance, setWalletBalance] = useState(0);
  const [totalWithdrawn, setTotalWithdrawn] = useState(0);
  const [riderSharePercent, setRiderSharePercent] = useState(85);
  const [commissionRatePercent, setCommissionRatePercent] = useState(15);
  const [earnings, setEarnings] = useState({
    today: 0,
    week: 0,
    month: 0,
    trips: 0,
    rating: 0,
  });
  const [transactions, setTransactions] = useState<any[]>([]);

  const [withdrawVisible, setWithdrawVisible] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState<'UPI' | 'BANK'>('UPI');
  const [payoutDestination, setPayoutDestination] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);

  const fetchEarnings = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/rider/wallet');
      const data = response.data || {};
      setWalletBalance(Number(data.availableBalance ?? 0));
      setTotalWithdrawn(Number(data.totalWithdrawn ?? 0));
      setRiderSharePercent(Number(data.riderSharePercent ?? 85));
      setCommissionRatePercent(Number(data.commissionRatePercent ?? 15));
      setEarnings({
        today: Number(data.earningsToday ?? 0),
        week: Number(data.earningsWeek ?? 0),
        month: Number(data.earningsMonth ?? 0),
        trips: Number(data.totalRides ?? 0),
        rating: Number(data.averageRating ?? 0),
      });
      setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
    } catch (error) {
      console.log('Error fetching wallet:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchEarnings();
  }, [fetchEarnings]);

  useFocusEffect(
    useCallback(() => {
      void fetchEarnings();
    }, [fetchEarnings]),
  );

  const openWithdrawModal = () => {
    setWithdrawAmount(walletBalance >= 1 ? walletBalance.toFixed(2) : '');
    setWithdrawVisible(true);
  };

  const handleConfirmWithdraw = async () => {
    const amount = Number(withdrawAmount);
    if (!Number.isFinite(amount) || amount < 1) {
      showFluxAlert({
        title: 'Invalid Amount',
        message: 'Please enter a valid withdrawal amount (minimum ₹1).',
        variant: 'warning',
      });
      return;
    }
    if (amount > walletBalance) {
      showFluxAlert({
        title: 'Insufficient Balance',
        message: `You can withdraw up to ${formatInr(walletBalance)}.`,
        variant: 'warning',
      });
      return;
    }
    if (!payoutDestination.trim()) {
      showFluxAlert({
        title: 'Destination Required',
        message:
          payoutMethod === 'UPI'
            ? 'Enter a valid UPI ID (e.g. captain@upi).'
            : 'Enter your bank account details.',
        variant: 'warning',
      });
      return;
    }

    try {
      setWithdrawing(true);
      const response = await api.post('/rider/wallet/withdraw', {
        amount,
        payoutMethod,
        payoutDestination: payoutDestination.trim(),
      });
      const updatedWallet = response.data?.wallet;
      if (updatedWallet) {
        setWalletBalance(Number(updatedWallet.availableBalance ?? 0));
        setTotalWithdrawn(Number(updatedWallet.totalWithdrawn ?? 0));
        setTransactions(
          Array.isArray(updatedWallet.transactions)
            ? updatedWallet.transactions
            : [],
        );
      } else {
        await fetchEarnings();
      }
      setWithdrawVisible(false);
      setWithdrawAmount('');
      setPayoutDestination('');
      showFluxAlert({
        title: 'Withdrawal Complete',
        message: `${formatInr(amount)} deducted from wallet via ${payoutMethod} (demo payout ledger).`,
        variant: 'success',
      });
    } catch (error: any) {
      showFluxAlert({
        title: 'Withdrawal Failed',
        message:
          error?.response?.data?.message ||
          'Could not process withdrawal. Please try again.',
        variant: 'error',
      });
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() =>
            navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Home')
          }
          style={styles.backBtn}>
          <ArrowLeft size={24} color={colors.text} strokeWidth={2.5} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Wallet & Earnings</Text>
        <TouchableOpacity style={styles.payoutBtn} onPress={openWithdrawModal}>
          <IndianRupee size={18} color={colors.onAccent} strokeWidth={3} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={fetchEarnings}
            tintColor={colors.accent}
          />
        }>
        {/* Wallet Balance Card */}
        <FadeSlideIn delay={0} style={styles.balanceCard}>
          <CardGradient
            radius={32}
            from="#1D2234"
            to="#0D1018"
            glow={colors.accent}
            borderOpacity={0.36}
          />
          <View style={styles.balanceHeader}>
            <View style={styles.walletIcon}>
              <Wallet size={20} color={colors.accent} />
            </View>
            <View style={{flex: 1}}>
              <Text style={styles.balanceLabel}>Available Balance</Text>
              <Text style={styles.splitBadge}>
                {riderSharePercent}% captain share · {commissionRatePercent}% platform fee
              </Text>
            </View>
          </View>

          <Text style={styles.balanceAmount}>{formatInr(walletBalance)}</Text>

          <View style={styles.balanceFooter}>
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Withdrawn</Text>
              <Text style={styles.statValue}>{formatInr(totalWithdrawn)}</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Today</Text>
              <Text style={styles.statValue}>{formatInr(earnings.today)}</Text>
            </View>
            <AnimatedPressable
              style={styles.withdrawBtn}
              onPress={openWithdrawModal}>
              <Text style={styles.withdrawText}>Withdraw</Text>
              <ArrowUpRight size={16} color={colors.onAccent} strokeWidth={3} />
            </AnimatedPressable>
          </View>
        </FadeSlideIn>

        {/* Quick Stats */}
        <FadeSlideIn delay={80} style={styles.statsRow}>
          <View style={styles.statCard}>
            <CardGradient radius={24} />
            <View
              style={[
                styles.statIconContainer,
                {backgroundColor: '#3B82F615'},
              ]}>
              <Calendar size={18} color="#3B82F6" />
            </View>
            <Text style={styles.statCardLabel}>Weekly</Text>
            <Text style={styles.statCardValue}>{formatInr(earnings.week)}</Text>
            {earnings.week > 0 ? (
              <View style={styles.trendBadge}>
                <TrendingUp size={10} color="#10B981" />
                <Text style={styles.trendText}>Active</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.statCard}>
            <CardGradient radius={24} />
            <View
              style={[
                styles.statIconContainer,
                {backgroundColor: '#10B98115'},
              ]}>
              <PieChart size={18} color="#10B981" />
            </View>
            <Text style={styles.statCardLabel}>Monthly</Text>
            <Text style={styles.statCardValue}>{formatInr(earnings.month)}</Text>
            {earnings.trips > 0 ? (
              <View style={styles.trendBadge}>
                <Text style={styles.trendText}>{earnings.trips} trips</Text>
              </View>
            ) : null}
          </View>
        </FadeSlideIn>

        {/* Transactions */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Wallet Activity</Text>
        </View>

        {transactions.length > 0 ? (
          transactions.map((item: any, idx: number) => {
            const isCredit = item.type === 'credit';
            return (
              <View
                key={`${item.referenceId || item.id}-${idx}`}
                style={styles.transactionItem}>
                <CardGradient radius={24} />
                <View
                  style={[
                    styles.itemIcon,
                    {
                      backgroundColor: isCredit
                        ? colors.successSoft
                        : 'rgba(239,68,68,0.14)',
                    },
                  ]}>
                  {isCredit ? (
                    <ArrowDownLeft
                      size={20}
                      color={colors.success}
                      strokeWidth={2.5}
                    />
                  ) : (
                    <CreditCard
                      size={20}
                      color={colors.danger}
                      strokeWidth={2.5}
                    />
                  )}
                </View>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemTitle} numberOfLines={1}>
                    {item.title || item.description}
                  </Text>
                  <Text style={styles.itemSubtitle} numberOfLines={1}>
                    {item.description || item.subtitle}
                  </Text>
                </View>
                <View style={styles.itemRight}>
                  <Text
                    style={[
                      styles.itemAmount,
                      {color: isCredit ? colors.success : colors.danger},
                    ]}>
                    {isCredit ? '+' : '-'} {formatInr(Math.abs(item.amount))}
                  </Text>
                  <Text style={styles.itemTime}>
                    {new Date(item.createdAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
              </View>
            );
          })
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>
              Complete a ride to earn {riderSharePercent}% straight into your wallet
            </Text>
          </View>
        )}

        <View style={{height: Platform.OS === 'ios' ? 100 : 90}} />
      </ScrollView>

      {/* Withdraw Modal */}
      <Modal
        visible={withdrawVisible}
        transparent
        animationType="slide"
        onRequestClose={() => !withdrawing && setWithdrawVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Withdraw Funds</Text>
              <TouchableOpacity
                onPress={() => !withdrawing && setWithdrawVisible(false)}
                style={styles.modalCloseBtn}>
                <X size={20} color={colors.textSub} />
              </TouchableOpacity>
            </View>

            <View style={styles.methodRow}>
              {(['UPI', 'BANK'] as const).map(method => {
                const active = payoutMethod === method;
                return (
                  <TouchableOpacity
                    key={method}
                    onPress={() => setPayoutMethod(method)}
                    style={[
                      styles.methodBtn,
                      active && {
                        backgroundColor: colors.accent,
                        borderColor: colors.accent,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.methodText,
                        active && {color: colors.onAccent},
                      ]}>
                      {method === 'UPI' ? 'UPI' : 'Bank Account'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.inputLabelRow}>
              <Text style={styles.inputLabel}>Amount (₹)</Text>
              <TouchableOpacity
                onPress={() =>
                  setWithdrawAmount(
                    walletBalance >= 1 ? walletBalance.toFixed(2) : '',
                  )
                }>
                <Text style={styles.maxLink}>
                  Max {formatInr(walletBalance)}
                </Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.modalInput}
              value={withdrawAmount}
              onChangeText={setWithdrawAmount}
              placeholder="0.00"
              placeholderTextColor={colors.textMute}
              keyboardType="decimal-pad"
            />

            <Text style={[styles.inputLabel, {marginTop: 14, marginBottom: 6}]}>
              {payoutMethod === 'UPI' ? 'UPI ID' : 'Bank Account / IFSC'}
            </Text>
            <TextInput
              style={styles.modalInput}
              value={payoutDestination}
              onChangeText={setPayoutDestination}
              placeholder={
                payoutMethod === 'UPI'
                  ? 'captain@upi'
                  : 'Account No. / SBIN0001234'
              }
              placeholderTextColor={colors.textMute}
              autoCapitalize="none"
            />

            <Text style={styles.demoNote}>
              Hypothetical demo payout ledger — updates wallet balance immediately without a real bank transfer.
            </Text>

            <TouchableOpacity
              style={[
                styles.confirmWithdrawBtn,
                withdrawing && {opacity: 0.6},
              ]}
              onPress={handleConfirmWithdraw}
              disabled={withdrawing}>
              {withdrawing ? (
                <ActivityIndicator color={colors.onAccent} />
              ) : (
                <Text style={styles.confirmWithdrawText}>
                  Confirm Withdrawal
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingVertical: 15,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    backBtn: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: colors.surfaceAlt,
      justifyContent: 'center',
      alignItems: 'center',
    },
    headerTitle: {
      fontSize: 20,
      fontWeight: '900',
      color: colors.text,
    },
    payoutBtn: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: colors.accent,
      justifyContent: 'center',
      alignItems: 'center',
    },
    content: {
      flex: 1,
      padding: 20,
    },
    balanceCard: {
      backgroundColor: 'transparent',
      overflow: 'hidden',
      borderRadius: 32,
      padding: 26,
      marginBottom: 24,
      shadowColor: '#000',
      shadowOffset: {width: 0, height: 10},
      shadowOpacity: 0.4,
      shadowRadius: 20,
      elevation: 8,
    },
    balanceHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 14,
    },
    walletIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.1)',
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    balanceLabel: {
      fontSize: 12,
      fontWeight: '800',
      color: 'rgba(255,255,255,0.75)',
      textTransform: 'uppercase',
      letterSpacing: 1,
    },
    splitBadge: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.accent,
      marginTop: 2,
    },
    balanceAmount: {
      fontSize: 44,
      fontWeight: '900',
      color: colors.accent,
      marginBottom: 24,
    },
    balanceFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingTop: 18,
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.12)',
    },
    statItem: {
      flex: 1,
    },
    statLabel: {
      fontSize: 10,
      fontWeight: '700',
      color: 'rgba(255,255,255,0.5)',
      textTransform: 'uppercase',
      marginBottom: 4,
    },
    statValue: {
      fontSize: 16,
      fontWeight: '900',
      color: 'white',
    },
    withdrawBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.accent,
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderRadius: 16,
    },
    withdrawText: {
      fontSize: 13,
      fontWeight: '900',
      color: colors.onAccent,
      marginRight: 4,
    },
    statsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 26,
    },
    statCard: {
      width: '47%',
      backgroundColor: 'transparent',
      overflow: 'hidden',
      borderRadius: 24,
      padding: 20,
    },
    statIconContainer: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 15,
    },
    statCardLabel: {
      fontSize: 10,
      fontWeight: '800',
      color: colors.textMute,
      textTransform: 'uppercase',
      marginBottom: 4,
    },
    statCardValue: {
      fontSize: 20,
      fontWeight: '900',
      color: colors.text,
      marginBottom: 10,
    },
    trendBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.successSoft,
      alignSelf: 'flex-start',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    trendText: {
      fontSize: 10,
      fontWeight: '900',
      color: colors.success,
      marginLeft: 4,
    },
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    sectionTitle: {
      fontSize: 18,
      fontWeight: '900',
      color: colors.text,
    },
    transactionItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'transparent',
      overflow: 'hidden',
      borderRadius: 24,
      padding: 16,
      marginBottom: 12,
    },
    itemIcon: {
      width: 48,
      height: 48,
      borderRadius: 16,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 14,
    },
    itemInfo: {
      flex: 1,
      marginRight: 8,
    },
    itemTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.text,
    },
    itemSubtitle: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textMute,
      marginTop: 2,
    },
    itemRight: {
      alignItems: 'flex-end',
    },
    itemAmount: {
      fontSize: 15,
      fontWeight: '900',
    },
    itemTime: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.textMute,
      marginTop: 4,
    },
    emptyState: {
      paddingVertical: 32,
      paddingHorizontal: 20,
      alignItems: 'center',
    },
    emptyText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textMute,
      textAlign: 'center',
      lineHeight: 20,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.65)',
      justifyContent: 'flex-end',
    },
    modalCard: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      padding: 24,
      borderTopWidth: 1,
      borderColor: colors.borderStrong,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 18,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: '900',
      color: colors.text,
    },
    modalCloseBtn: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    methodRow: {
      flexDirection: 'row',
      gap: 10,
      marginBottom: 18,
    },
    methodBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
    },
    methodText: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.textSub,
    },
    inputLabelRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
    },
    inputLabel: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.textMute,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
    },
    maxLink: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.accent,
    },
    modalInput: {
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 13,
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    demoNote: {
      fontSize: 11.5,
      color: colors.textMute,
      marginTop: 12,
      marginBottom: 18,
      lineHeight: 16,
    },
    confirmWithdrawBtn: {
      backgroundColor: colors.accent,
      paddingVertical: 15,
      borderRadius: 16,
      alignItems: 'center',
    },
    confirmWithdrawText: {
      fontSize: 15,
      fontWeight: '900',
      color: colors.onAccent,
    },
  });

export default EarningsScreen;
