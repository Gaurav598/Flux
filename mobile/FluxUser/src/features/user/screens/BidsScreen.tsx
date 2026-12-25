import React, {useState, useEffect, useRef, useCallback} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Animated,
  ActivityIndicator,
} from 'react-native';
import {useRoute, useNavigation, RouteProp} from '@react-navigation/native';
import {getRideBids, acceptBid, cancelRide, getRideDetails} from '../../../services/rideService';
import {subscribeToBookingRealtime} from '../../../services/realtimeService';
import {useTheme} from '../../../context/ThemeContext';
import CardGradient from '../../../components/CardGradient';
import {
  AnimatedPressable,
  PulseDot,
} from '../../../components/MotionPrimitives';
import {showFluxAlert} from '../../../context/AlertContext';
import {safeErrorMessage} from '../../../utils/safeErrorMessage';
import {
  ChevronLeft,
  Star,
  Clock,
  Shield,
  ArrowRight,
  User,
  XCircle,
} from 'lucide-react-native';

type RootStackParamList = {
  UserBids: {
    rideId: string;
    from: string;
    to: string;
    maxFare: number;
    vehicleType: string;
    distanceKm: number;
    biddingEndTime?: string | null;
  };
  UserTracking: {
    rideId: string;
    rider: any;
    from: string;
    to: string;
    maxFare: number;
  };
};

const parseServerTimeMs = (value?: string | null): number | null => {
  if (!value) {
    return null;
  }
  const trimmed = String(value).trim();
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(trimmed);
  const parsed = Date.parse(hasZone ? trimmed : `${trimmed}Z`);
  return Number.isFinite(parsed) ? parsed : null;
};

const formatRemaining = (ms: number): string => {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

type BidsScreenRouteProp = RouteProp<RootStackParamList, 'UserBids'>;
type BidsScreenNavigationProp = any;

interface BidItemProps {
  item: any;
  onAccept: (item: any) => void;
  isNew: boolean;
  disabled?: boolean;
}

const BidItem: React.FC<BidItemProps> = ({item, onAccept, isNew, disabled}) => {
  const {colors} = useTheme();
  const fade = useRef(new Animated.Value(isNew ? 0 : 1)).current;
  const slide = useRef(new Animated.Value(isNew ? 20 : 0)).current;

  useEffect(() => {
    if (isNew) {
      Animated.parallel([
        Animated.timing(fade, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.spring(slide, {
          toValue: 0,
          tension: 50,
          friction: 7,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isNew, fade, slide]);

  const riderName =
    item.rider?.user?.fullName || item.riderName || item.name || 'Rider';
  const rating = item.rider?.averageRating || item.rating || 4.8;
  const totalRides = item.rider?.totalRides || item.totalRides || 0;
  const vehicle =
    item.rider?.vehicleType || item.vehicleType || item.vehicle || 'Auto';

  return (
    <Animated.View style={{opacity: fade, transform: [{translateY: slide}]}}>
      <AnimatedPressable
        onPress={() => onAccept(item)}
        disabled={disabled}
        style={{
          borderRadius: 28,
          padding: 18,
          marginBottom: 14,
          overflow: 'hidden',
          backgroundColor: 'transparent',
        }}>
        <CardGradient radius={28} from="#1B2030" to="#0E111A" glow={colors.accent} borderOpacity={0.28} />
        <View className="flex-row items-center">
          <View className="relative">
            <View
              className="w-16 h-16 rounded-2xl items-center justify-center shadow-sm"
              style={{backgroundColor: colors.surfaceAlt}}>
              <User size={32} color={colors.textMute} />
            </View>
            <View
              className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2"
              style={{backgroundColor: colors.success, borderColor: colors.surface}}
            />
          </View>

          <View className="flex-1 ml-4">
            <View className="flex-row items-center justify-between mb-1">
              <Text className="text-lg font-black" style={{color: colors.text}}>
                {riderName}
              </Text>
              <Text className="text-2xl font-black" style={{color: colors.accent}}>
                ₹{item.bidAmount}
              </Text>
            </View>

            <View className="flex-row items-center space-x-3">
              <View
                className="flex-row items-center px-2 py-1 rounded-lg"
                style={{backgroundColor: colors.accentSoft}}>
                <Star size={12} color={colors.accent} fill={colors.accent} />
                <Text className="text-xs font-black ml-1" style={{color: colors.accent}}>
                  {typeof rating === 'number' ? rating.toFixed(1) : rating}
                </Text>
              </View>
              <View
                className="flex-row items-center px-2 py-1 rounded-lg ml-2"
                style={{backgroundColor: colors.surfaceAlt}}>
                <Clock size={12} color={colors.textSub} />
                <Text className="text-xs font-black ml-1" style={{color: colors.textSub}}>
                  5 min
                </Text>
              </View>
              <View
                className="flex-row items-center px-2 py-1 rounded-lg ml-2"
                style={{backgroundColor: 'rgba(59,130,246,0.16)'}}>
                <Shield size={12} color={colors.info} />
                <Text className="text-xs font-black ml-1" style={{color: colors.info}}>
                  {totalRides} rides
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View
          className="mt-4 pt-4 border-t flex-row items-center justify-between"
          style={{borderColor: colors.border}}>
          <View className="flex-row items-center">
            <Text
              className="text-xs font-bold uppercase tracking-widest"
              style={{color: colors.textMute}}>
              Vehicle:{' '}
            </Text>
            <Text className="text-xs font-black uppercase" style={{color: colors.textSub}}>
              {vehicle}
            </Text>
          </View>
          <View className="flex-row items-center">
            <Text className="text-sm font-black mr-2" style={{color: colors.success}}>
              Accept Offer
            </Text>
            <View className="rounded-full p-1" style={{backgroundColor: colors.success}}>
              <ArrowRight size={14} color={colors.onAccent} strokeWidth={3} />
            </View>
          </View>
        </View>
      </AnimatedPressable>
    </Animated.View>
  );
};

export default function BidsScreen() {
  const {colors} = useTheme();
  const route = useRoute<BidsScreenRouteProp>();
  const navigation = useNavigation<BidsScreenNavigationProp>();
  const rideId = route.params?.rideId ?? '';
  const from = route.params?.from ?? '';
  const to = route.params?.to ?? '';
  const maxFare = route.params?.maxFare ?? 0;
  const distanceKm = route.params?.distanceKm ?? 0;

  const [bids, setBids] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [newBidIds, setNewBidIds] = useState<Set<string>>(new Set());
  const [biddingEndTime, setBiddingEndTime] = useState<string | null>(
    route.params?.biddingEndTime ?? null,
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const terminalHandledRef = useRef(false);

  const handleBookingTransition = useCallback(
    (details: any) => {
      if (!details || terminalHandledRef.current) {
        return false;
      }
      const endTime = details.biddingEndTimeUtc ?? details.biddingEndTime;
      if (endTime) {
        setBiddingEndTime(endTime);
      }
      const status = String(details.status || '').toUpperCase();
      if (
        ['ACCEPTED', 'RIDER_EN_ROUTE', 'RIDER_ARRIVED', 'IN_PROGRESS'].includes(
          status,
        )
      ) {
        terminalHandledRef.current = true;
        navigation.replace('UserTracking', {
          rideId,
          rider: details.rider || null,
          from: details.pickupAddress || from,
          to: details.dropAddress || to,
          maxFare: Number(
            details.finalFare ||
              details.userEnteredAmount ||
              details.estimatedFare ||
              maxFare,
          ),
        });
        return true;
      }
      if (status === 'NO_RIDERS_AVAILABLE') {
        terminalHandledRef.current = true;
        showFluxAlert({
          title: 'No Captains Available',
          message:
            'No captain accepted before the bidding window expired. You can request a new ride anytime.',
          variant: 'warning',
          buttons: [
            {text: 'Back to Home', onPress: () => navigation.replace('UserHome')},
          ],
        });
        return true;
      }
      if (status === 'CANCELLED_BY_USER' || status === 'CANCELLED_BY_RIDER') {
        terminalHandledRef.current = true;
        showFluxAlert({
          title: 'Booking Cancelled',
          message: 'This ride request is no longer active.',
          variant: 'info',
          buttons: [
            {text: 'Back to Home', onPress: () => navigation.replace('UserHome')},
          ],
        });
        return true;
      }
      return false;
    },
    [from, maxFare, navigation, rideId, to],
  );

  const loadBids = useCallback(async () => {
    if (!rideId || terminalHandledRef.current) {
      return;
    }
    try {
      const [detailsResult, bidsResult] = await Promise.allSettled([
        getRideDetails(rideId),
        getRideBids(rideId),
      ]);

      if (detailsResult.status === 'fulfilled' && detailsResult.value) {
        if (handleBookingTransition(detailsResult.value)) {
          return;
        }
      }

      const fetchedBids =
        bidsResult.status === 'fulfilled' ? bidsResult.value : [];
      const normalizedBids = (Array.isArray(fetchedBids) ? fetchedBids : [])
        .filter((bid: any) => bid && bid.id != null)
        .map((bid: any) => ({...bid, id: String(bid.id)}));

      setBids(prevBids => {
        const previousIds = new Set(prevBids.map((bid: any) => String(bid?.id)));
        const incomingIds = normalizedBids
          .map((bid: any) => String(bid.id))
          .filter(id => !previousIds.has(id));

        if (incomingIds.length > 0) {
          setNewBidIds(current => {
            const next = new Set(current);
            incomingIds.forEach(id => next.add(id));
            return next;
          });

          setTimeout(() => {
            setNewBidIds(current => {
              const next = new Set(current);
              incomingIds.forEach(id => next.delete(id));
              return next;
            });
          }, 1200);
        }

        return normalizedBids;
      });
    } catch (error: any) {
      console.error('Error loading bids:', error);
    } finally {
      setLoading(false);
    }
  }, [handleBookingTransition, rideId]);

  useEffect(() => {
    if (!rideId) {
      console.error('BidsScreen opened without rideId:', route.params);
      return;
    }

    void loadBids();
    const pollInterval = setInterval(() => void loadBids(), 3000);
    const clockInterval = setInterval(() => setNowMs(Date.now()), 1000);

    let unsubscribe: (() => void) | undefined;
    let disposed = false;
    const numericRideId = Number(rideId);
    if (Number.isFinite(numericRideId)) {
      void subscribeToBookingRealtime(numericRideId, {
        onStatus: () => void loadBids(),
        onConnected: () => void loadBids(),
      }).then(cleanup => {
        if (disposed) cleanup();
        else unsubscribe = cleanup;
      });
    }

    return () => {
      disposed = true;
      clearInterval(pollInterval);
      clearInterval(clockInterval);
      unsubscribe?.();
    };
  }, [rideId, loadBids, route.params]);

  const endTimeMs = parseServerTimeMs(biddingEndTime);
  const remainingMs = endTimeMs !== null ? Math.max(0, endTimeMs - nowMs) : null;

  // Show error state if no rideId
  if (!rideId) {
    return (
      <View className="flex-1 items-center justify-center" style={{backgroundColor: colors.bg}}>
        <Text className="text-lg font-semibold mb-4" style={{color: colors.textSub}}>
          Invalid booking
        </Text>
        <TouchableOpacity
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('UserHome'))}
          className="px-6 py-3 rounded-xl"
          style={{backgroundColor: colors.accent}}>
          <Text className="font-bold" style={{color: colors.onAccent}}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleAcceptBid = async (bid: any) => {
    if (!bid?.id) {
      showFluxAlert({
        title: 'Invalid Bid',
        message: 'This bid is no longer valid. Please wait for the list to refresh.',
        variant: 'warning',
      });
      return;
    }

    try {
      setAccepting(true);
      const acceptedBooking: any = await acceptBid(rideId, String(bid.id));

      terminalHandledRef.current = true;
      navigation.replace('UserTracking', {
        rideId,
        rider: acceptedBooking?.rider || bid?.rider || bid,
        from: acceptedBooking?.pickupAddress || from,
        to: acceptedBooking?.dropAddress || to,
        maxFare: Number(
          acceptedBooking?.finalFare ||
            acceptedBooking?.estimatedFare ||
            bid?.bidAmount ||
            maxFare,
        ),
      });
    } catch (error: any) {
      showFluxAlert({
        title: 'Unable to Accept',
        message: safeErrorMessage(error, 'Failed to accept bid'),
        variant: 'error',
      });
    } finally {
      setAccepting(false);
    }
  };

  const handleCancelRide = () => {
    if (cancelling || accepting) {
      return;
    }
    showFluxAlert({
      title: 'Cancel Booking?',
      message: 'Riders who placed bids on your trip will be notified immediately.',
      variant: 'confirm',
      buttons: [
        {text: 'Keep Waiting', style: 'cancel'},
        {
          text: 'Cancel Ride',
          style: 'destructive',
          onPress: async () => {
            try {
              setCancelling(true);
              await cancelRide(rideId, 'User cancelled while waiting for bids');
              showFluxAlert({
                title: 'Booking Cancelled',
                message: 'Your ride request has been cancelled.',
                variant: 'info',
                buttons: [
                  {
                    text: 'Back to Home',
                    onPress: () => (navigation as any).replace('UserHome'),
                  },
                ],
              });
            } catch (err: any) {
              showFluxAlert({
                title: 'Cancellation Failed',
                message: safeErrorMessage(
                  err,
                  'Failed to cancel. Please try again.',
                ),
                variant: 'error',
              });
            } finally {
              setCancelling(false);
            }
          },
        },
      ],
    });
  };

  return (
    <View className="flex-1" style={{backgroundColor: colors.bg}}>
      {/* Header */}
      <View
        className="pt-14 pb-6 px-6 shadow-sm shadow-black/5 z-10"
        style={{backgroundColor: colors.surface}}>
        <View className="flex-row items-center justify-between">
          <TouchableOpacity
            onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('UserHome'))}
            className="p-2.5 rounded-xl border"
            style={{backgroundColor: colors.surfaceAlt, borderColor: colors.border}}>
            <ChevronLeft size={24} color={colors.text} strokeWidth={2.5} />
          </TouchableOpacity>
          <View className="items-center">
            <Text className="text-xl font-black" style={{color: colors.text}}>Bids Arriving</Text>
            <View className="flex-row items-center mt-1">
              <PulseDot color={colors.success} size={7} style={{marginRight: 8}} />
              <Text
                className="text-[10px] font-black uppercase tracking-widest"
                style={{color: colors.textSub}}>
                Searching nearby captains
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={handleCancelRide}
            disabled={cancelling || accepting}
            className="p-2.5 rounded-xl border"
            style={{backgroundColor: colors.surfaceAlt, borderColor: colors.border, opacity: (cancelling || accepting) ? 0.5 : 1}}>
            <XCircle size={24} color={colors.danger} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>
      </View>

      <View className="flex-1 px-6 pt-4" style={{backgroundColor: colors.bg}}>
        {/* Ride Info Summary */}
        <View
          className="rounded-3xl p-6 mb-6 shadow-xl shadow-black/20 overflow-hidden"
          style={{backgroundColor: 'transparent'}}>
          <CardGradient radius={24} />
          <View className="flex-row items-center justify-between mb-4">
            <View className="px-3 py-1.5 rounded-xl" style={{backgroundColor: colors.accent}}>
              <Text
                className="text-[10px] font-black uppercase tracking-tighter"
                style={{color: colors.onAccent}}>
                Your Max Price
              </Text>
              <Text className="text-lg font-black" style={{color: colors.onAccent}}>₹{maxFare}</Text>
            </View>
            <View className="items-end">
              {remainingMs !== null ? (
                <View
                  className="px-2.5 py-1 rounded-lg mb-2 flex-row items-center"
                  style={{
                    backgroundColor:
                      remainingMs <= 30_000
                        ? 'rgba(239,68,68,0.18)'
                        : colors.surfaceAlt,
                  }}>
                  <Clock
                    size={12}
                    color={remainingMs <= 30_000 ? colors.danger : colors.accent}
                  />
                  <Text
                    className="text-xs font-black ml-1"
                    style={{
                      color:
                        remainingMs <= 30_000 ? colors.danger : colors.accent,
                    }}>
                    {formatRemaining(remainingMs)}
                  </Text>
                </View>
              ) : null}
              <Text
                className="text-[10px] font-black uppercase tracking-widest"
                style={{color: colors.textMute}}>
                Distance
              </Text>
              <Text className="text-lg font-black" style={{color: colors.text}}>
                {typeof distanceKm === 'number'
                  ? distanceKm.toFixed(1)
                  : distanceKm}{' '}
                km
              </Text>
            </View>
          </View>

          <View className="flex-row items-center">
            <View className="flex-1">
              <Text
                className="text-xs font-bold uppercase"
                style={{color: colors.textSub}}
                numberOfLines={1}>
                From: {from}
              </Text>
              <Text
                className="text-xs font-bold uppercase mt-1"
                style={{color: colors.textSub}}
                numberOfLines={1}>
                To: {to}
              </Text>
            </View>
          </View>
        </View>

        <View className="flex-row items-center justify-between mb-4 px-1">
          <Text
            className="text-xs font-black uppercase tracking-widest"
            style={{color: colors.textMute}}>
            Available Offers ({bids.length})
          </Text>
        </View>

        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          {loading && bids.length === 0 ? (
            <View className="py-20 items-center">
              <ActivityIndicator size="large" color={colors.accent} />
              <Text
                className="mt-6 font-black uppercase tracking-widest text-xs"
                style={{color: colors.textMute}}>
                Finding best offers...
              </Text>
            </View>
          ) : bids.length === 0 ? (
            <View className="py-20 items-center">
              <View
                className="p-8 rounded-[40px] shadow-sm mb-6 overflow-hidden"
                style={{backgroundColor: 'transparent'}}>
                <CardGradient radius={40} />
                <Clock size={48} color={colors.accent} strokeWidth={1.5} />
              </View>
              <Text className="text-xl font-black mb-2" style={{color: colors.text}}>
                Almost there!
              </Text>
              <Text
                className="text-center px-10 font-bold leading-5"
                style={{color: colors.textMute}}>
                Waiting for nearby riders to bid on your request...
              </Text>
            </View>
          ) : (
            <View className="pb-10">
              {bids.map((item, index) => (
                <BidItem
                  key={item?.id ? String(item.id) : `${rideId}-${index}`}
                  item={item}
                  onAccept={handleAcceptBid}
                  isNew={item?.id ? newBidIds.has(String(item.id)) : false}
                  disabled={accepting}
                />
              ))}
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );
}
