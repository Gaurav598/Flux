import React, {useState, useEffect, useCallback, useRef} from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import api from '../config/api';
import {ThemeColors} from '../theme';
import {useTheme, useThemedStyles} from '../context/ThemeContext';
import CardGradient from '../components/CardGradient';
import {
  Calendar,
  ChevronRight,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react-native';

const MyBookingsScreen = ({navigation}: any) => {
  const {colors, isDark} = useTheme();
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const hasMoreRef = useRef(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [timelines, setTimelines] = useState<Record<number, any[]>>({});

  const fetchBookings = useCallback(async (nextPage = 0) => {
    if (nextPage > 0 && !hasMoreRef.current) return;
    setLoading(true);
    try {
      const response = await api.get('/bookings/user/history', {
        params: {page: nextPage, size: 20},
      });
      const content = response.data?.content || [];
      setBookings(current => (nextPage === 0 ? content : [...current, ...content]));
      setPage(nextPage);
      const moreAvailable = !response.data?.last;
      hasMoreRef.current = moreAvailable;
      setHasMore(moreAvailable);
    } catch (error) {
      console.log('Error fetching bookings:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchBookings(0);
  }, [fetchBookings]);

  const openBooking = async (item: any) => {
    if (item.status === 'BIDDING') {
      const endRaw = item.biddingEndTimeUtc ?? item.biddingEndTime;
      const endMs = endRaw
        ? Date.parse(/([zZ]|[+-]\d{2}:?\d{2})$/.test(String(endRaw)) ? String(endRaw) : `${endRaw}Z`)
        : null;
      if (endMs === null || endMs > Date.now()) {
        navigation.navigate('UserBids', {
          rideId: String(item.id),
          from: item.pickupAddress || '',
          to: item.dropAddress || '',
          maxFare: Number(item.userEnteredAmount || item.estimatedFare || 0),
          vehicleType: item.vehicleType || 'Bike',
          distanceKm: Number(item.estimatedDistance || 0),
          biddingEndTime: endRaw ?? null,
        });
        return;
      }
    }
    if (['ACCEPTED', 'RIDER_EN_ROUTE', 'RIDER_ARRIVED', 'IN_PROGRESS'].includes(item.status)) {
      navigation.navigate('UserTracking', {
        rideId: String(item.id),
        rider: item.rider,
        from: item.pickupAddress,
        to: item.dropAddress,
        maxFare: item.finalFare || item.userEnteredAmount || item.estimatedFare,
      });
      return;
    }
    setExpandedId(current => (current === item.id ? null : item.id));
    if (!timelines[item.id]) {
      const response = await api.get(`/bookings/${item.id}/timeline`);
      setTimelines(current => ({...current, [item.id]: response.data || []}));
    }
  };

  const getStatusInfo = (status: string) => {
    switch (status) {
      case 'PENDING':
        return {color: '#F59E0B', icon: Clock, label: 'Pending'};
      case 'BIDDING':
        return {color: '#3B82F6', icon: AlertCircle, label: 'Bidding'};
      case 'ACCEPTED':
        return {color: '#10B981', icon: CheckCircle2, label: 'Accepted'};
      case 'RIDER_EN_ROUTE':
        return {color: '#3B82F6', icon: Clock, label: 'Rider en route'};
      case 'RIDER_ARRIVED':
        return {color: '#8B5CF6', icon: CheckCircle2, label: 'Rider arrived'};
      case 'IN_PROGRESS':
        return {color: '#8B5CF6', icon: CheckCircle2, label: 'En Route'};
      case 'COMPLETED':
        return {color: '#059669', icon: CheckCircle2, label: 'Completed'};
      case 'CANCELLED':
      case 'CANCELLED_BY_USER':
      case 'CANCELLED_BY_RIDER':
        return {color: '#EF4444', icon: XCircle, label: 'Cancelled'};
      default:
        return {color: '#6B7280', icon: AlertCircle, label: status};
    }
  };

  const renderBooking = ({item}: any) => {
    const status = getStatusInfo(item.status);
    return (
      <TouchableOpacity
        activeOpacity={0.7}
        className="rounded-[32px] p-6 mb-4 shadow-sm shadow-black/5 overflow-hidden"
        style={{backgroundColor: 'transparent'}}
        onPress={() => void openBooking(item)}>
        <CardGradient radius={32} />
        <View className="flex-row items-center justify-between mb-4">
          <View className="flex-row items-center">
            <View className="px-3 py-1 rounded-xl" style={{backgroundColor: colors.accentSoft}}>
              <Text
                className="text-[10px] font-black uppercase tracking-tighter"
                style={{color: colors.accent}}>
                {item.serviceType || 'RIDE'}
              </Text>
            </View>
            <View className="flex-row items-center ml-3">
              <Calendar size={12} color={colors.textMute} />
              <Text
                className="text-[10px] font-black uppercase tracking-widest ml-1"
                style={{color: colors.textMute}}>
                {new Date(item.createdAt).toLocaleDateString(undefined, {
                  day: '2-digit',
                  month: 'short',
                })}
              </Text>
            </View>
          </View>
          <View
            className="flex-row items-center"
            style={{
              backgroundColor: `${status.color}15`,
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 10,
            }}>
            <status.icon size={12} color={status.color} />
            <Text
              className="text-[10px] font-black uppercase tracking-widest ml-1"
              style={{color: status.color}}>
              {status.label}
            </Text>
          </View>
        </View>

        <View className="mb-4">
          <View className="flex-row items-center">
            <View
              className="w-2 h-2 rounded-full mr-3"
              style={{backgroundColor: colors.success}}
            />
            <Text
              className="flex-1 text-sm font-bold truncate"
              style={{color: colors.textSub}}
              numberOfLines={1}>
              {item.pickupAddress}
            </Text>
          </View>
          <View className="w-[1px] h-3 ml-1 my-1" style={{backgroundColor: colors.border}} />
          <View className="flex-row items-center">
            <View
              className="w-2 h-2 rounded-full mr-3"
              style={{backgroundColor: colors.danger}}
            />
            <Text
              className="flex-1 text-sm font-bold truncate"
              style={{color: colors.textSub}}
              numberOfLines={1}>
              {item.dropAddress}
            </Text>
          </View>
        </View>

        <View
          className="flex-row items-center justify-between pt-4 border-t"
          style={{borderColor: colors.border}}>
          <View>
            <Text
              className="text-[10px] font-black uppercase tracking-widest"
              style={{color: colors.textMute}}>
              Total Fare
            </Text>
            <Text className="text-xl font-black" style={{color: colors.accent}}>
              ₹{item.finalFare || item.estimatedFare}
            </Text>
          </View>
          <ChevronRight size={20} color={colors.textMute} strokeWidth={3} />
        </View>
        {item.cancellationReason && (
          <Text style={{color: colors.danger, marginTop: 12, fontWeight: '700'}}>
            Cancellation: {item.cancellationReason}
          </Text>
        )}
        {expandedId === item.id && (
          <View style={{marginTop: 16, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12}}>
            <Text style={{color: colors.text, fontWeight: '900', marginBottom: 8}}>Ride timeline</Text>
            {(timelines[item.id] || []).map((event: any, index: number) => (
              <View key={`${event.type}-${event.occurredAt}`} style={{flexDirection: 'row', marginBottom: 8}}>
                <Text style={{color: index === (timelines[item.id] || []).length - 1 ? colors.accent : colors.textMute, marginRight: 8}}>●</Text>
                <View>
                  <Text style={{color: colors.textSub, fontWeight: '700'}}>{event.label}</Text>
                  <Text style={{color: colors.textMute, fontSize: 11}}>
                    {new Date(event.occurredAt).toLocaleString()}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView className="flex-1" style={{backgroundColor: colors.bg}}>
      {/* Header */}
      <View className="px-6 pt-4 pb-6 flex-row items-center">
        <TouchableOpacity
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Home'))}
          className="p-2.5 rounded-xl border mr-4"
          style={{backgroundColor: colors.surfaceAlt, borderColor: colors.border}}>
          <ArrowLeft size={24} color={colors.text} strokeWidth={2.5} />
        </TouchableOpacity>
        <Text className="text-2xl font-black" style={{color: colors.text}}>My Bookings</Text>
      </View>

      <FlatList
        data={bookings}
        renderItem={renderBooking}
        keyExtractor={(item: any) => item.id.toString()}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => void fetchBookings(0)}
            tintColor={colors.accent}
          />
        }
        ListEmptyComponent={
          <View className="flex-1 items-center justify-center py-20 px-10">
            <View className="p-10 rounded-[50px] mb-6" style={{backgroundColor: colors.surfaceAlt}}>
              <Clock size={64} color={colors.textMute} strokeWidth={1.5} />
            </View>
            <Text className="text-xl font-black mb-2" style={{color: colors.text}}>
              No Bookings Yet
            </Text>
            <Text className="text-center font-bold leading-5" style={{color: colors.textMute}}>
              Your ride history will appear here once you take your first trip.
            </Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('UserHome')}
              className="mt-8 px-8 py-4 rounded-3xl shadow-xl shadow-yellow-400/20"
              style={{backgroundColor: colors.accent}}>
              <Text
                className="font-black uppercase tracking-widest"
                style={{color: colors.onAccent}}>
                Book Now
              </Text>
            </TouchableOpacity>
          </View>
        }
        contentContainerStyle={{padding: 24}}
        onEndReached={() => !loading && hasMore && void fetchBookings(page + 1)}
        onEndReachedThreshold={0.4}
        className="flex-1"
      />
    </SafeAreaView>
  );
};

export default MyBookingsScreen;
