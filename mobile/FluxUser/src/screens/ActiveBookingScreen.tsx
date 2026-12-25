import React, {useState, useEffect, useRef, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Platform,
  ScrollView,
  Animated,
  useWindowDimensions,
} from 'react-native';
import MapView, {Marker, Polyline} from 'react-native-maps';
import ReliableMapView from '../components/ReliableMapView';
import {useRoute, useNavigation} from '@react-navigation/native';
import api from '../config/api';
import {showFluxAlert} from '../context/AlertContext';
import {getDrivingRoute} from '../services/directionsService';
import {
  Phone,
  MapPin,
  User,
  Clock,
  Navigation,
  Star,
  CheckCircle,
} from 'lucide-react-native';
import {normalizeVehicleId, ThemeColors} from '../theme';
import {useTheme, useThemedStyles} from '../context/ThemeContext';
import {ApproachingVehicleMarker, UserLocationMarker} from '../components/MapMarkers';
import CardGradient from '../components/CardGradient';
import {subscribeToBookingRealtime} from '../services/realtimeService';
import {DEFAULT_MAP_COORDINATE, toMapCoordinate} from '../utils/mapCoordinates';

interface Booking {
  id: number;
  pickupAddress: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropLatitude: number;
  dropLongitude: number;
  rider: {
    id: number;
    user: {
      fullName: string;
      mobileNumber: string;
    };
    averageRating: number;
    vehicleType: string;
    vehicleModel: string;
    vehicleRegistrationNumber: string;
    currentLatitude: number;
    currentLongitude: number;
  };
  status: string;
  estimatedFare: number;
  finalFare?: number;
}

const ActiveBookingScreen = () => {
  const {colors, isDark} = useTheme();
  const styles = useThemedStyles(createStyles);
  const {height: windowHeight} = useWindowDimensions();
  const route = useRoute();
  const navigation = useNavigation();
  const bookingId = Number((route.params as any)?.bookingId);

  const mapRef = useRef<MapView>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const bookingRef = useRef<Booking | null>(null);
  const [userOtp, setUserOtp] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [locationRecordedAt, setLocationRecordedAt] = useState<string | null>(null);
  const [routeCoords, setRouteCoords] = useState<any[]>([]);
  const [estimatedArrivalMinutes, setEstimatedArrivalMinutes] = useState<number | null>(null);
  const animatedLatitude = useRef(new Animated.Value(0)).current;
  const animatedLongitude = useRef(new Animated.Value(0)).current;
  const cancelledHandled = useRef(false);
  const completedHandled = useRef(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastRouteRequestAt = useRef(0);
  const lastRouteStatus = useRef<string | null>(null);
  const lastFittedStatus = useRef<string | null>(null);

  const fetchBookingDetails = useCallback(async () => {
    if (!Number.isFinite(bookingId) || bookingId <= 0) {
      setLoading(false);
      return;
    }

    try {
      const response = await api.get(`/bookings/${bookingId}`);
      const payload = response.data || {};
      const currentBooking = bookingRef.current;
      const previousPickup =
        toMapCoordinate(
          currentBooking?.pickupLatitude,
          currentBooking?.pickupLongitude,
        ) || DEFAULT_MAP_COORDINATE;
      const pickup =
        toMapCoordinate(payload.pickupLatitude, payload.pickupLongitude) ||
        previousPickup;
      const drop =
        toMapCoordinate(payload.dropLatitude, payload.dropLongitude) ||
        toMapCoordinate(
          currentBooking?.dropLatitude,
          currentBooking?.dropLongitude,
        ) ||
        pickup;
      const riderCoordinate =
        toMapCoordinate(
          payload.rider?.currentLatitude,
          payload.rider?.currentLongitude,
        ) || pickup;

      const newBooking = {
        ...payload,
        pickupLatitude: pickup.latitude,
        pickupLongitude: pickup.longitude,
        dropLatitude: drop.latitude,
        dropLongitude: drop.longitude,
        rider: payload.rider
          ? {
              ...payload.rider,
              currentLatitude: riderCoordinate.latitude,
              currentLongitude: riderCoordinate.longitude,
            }
          : null,
      };

      if (currentBooking && newBooking.rider) {
        const newLat =
          newBooking.rider.currentLatitude ?? newBooking.pickupLatitude;
        const newLng =
          newBooking.rider.currentLongitude ?? newBooking.pickupLongitude;
        const oldLat =
          currentBooking.rider?.currentLatitude ?? currentBooking.pickupLatitude;
        const oldLng =
          currentBooking.rider?.currentLongitude ?? currentBooking.pickupLongitude;

        if (
          Math.abs(newLat - oldLat) > 0.0001 ||
          Math.abs(newLng - oldLng) > 0.0001
        ) {
          Animated.parallel([
            Animated.timing(animatedLatitude, {
              toValue: newLat,
              duration: 2000,
              useNativeDriver: false,
            }),
            Animated.timing(animatedLongitude, {
              toValue: newLng,
              duration: 2000,
              useNativeDriver: false,
            }),
          ]).start();
        }
      } else if (newBooking.rider) {
        animatedLatitude.setValue(
          newBooking.rider.currentLatitude ?? newBooking.pickupLatitude,
        );
        animatedLongitude.setValue(
          newBooking.rider.currentLongitude ?? newBooking.pickupLongitude,
        );
      }

      bookingRef.current = newBooking;
      setBooking(newBooking);
      if (payload.rider?.lastLocationUpdate) {
        setLocationRecordedAt(payload.rider.lastLocationUpdate);
      }

      if (newBooking.status === 'COMPLETED' && !completedHandled.current) {
        completedHandled.current = true;
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
        }
        showFluxAlert({
          title: 'Ride Completed',
          message: 'Thank you for riding with Flux!',
          variant: 'success',
          buttons: [
            {text: 'Back to Home', onPress: () => (navigation as any).replace('Home')},
          ],
        });
      } else if (
        newBooking.status === 'CANCELLED_BY_RIDER' &&
        !cancelledHandled.current
      ) {
        cancelledHandled.current = true;
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
        }
        showFluxAlert({
          title: 'Captain Cancelled',
          message:
            'Your captain cancelled this booking. You can create a new request from Home.',
          variant: 'warning',
          buttons: [
            {
              text: 'Back to Home',
              onPress: () => (navigation as any).replace('Home'),
            },
          ],
        });
      } else if (
        newBooking.status === 'CANCELLED_BY_USER' &&
        !cancelledHandled.current
      ) {
        cancelledHandled.current = true;
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
        }
        (navigation as any).replace('Home');
      }
    } catch (error) {
      console.log('Error fetching booking:', error);
    } finally {
      setLoading(false);
    }
  }, [animatedLatitude, animatedLongitude, bookingId, navigation]);

  const fetchUserOtp = useCallback(async () => {
    try {
      const response = await api.get(`/bookings/${bookingId}/verification-otp`);
      setUserOtp(String(response.data?.otp || ''));
    } catch (error) {
      console.log('Verification OTP is not available yet:', error);
      setUserOtp('');
    }
  }, [bookingId]);

  useEffect(() => {
    if (!Number.isFinite(bookingId) || bookingId <= 0) {
      setLoading(false);
      return;
    }

    fetchBookingDetails();
    intervalRef.current = setInterval(fetchBookingDetails, 30000);
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [bookingId, fetchBookingDetails, fetchUserOtp]);

  useEffect(() => {
    let unsubscribe: () => void = () => {};
    let mounted = true;
    if (!Number.isFinite(bookingId) || bookingId <= 0) return undefined;

    void subscribeToBookingRealtime(bookingId, {
      onConnected: fetchBookingDetails,
      onStatus: fetchBookingDetails,
      onConnectionChange: connected => mounted && setRealtimeConnected(connected),
      onLocation: event => {
        if (!mounted) return;
        const coordinate = toMapCoordinate(event.latitude, event.longitude);
        if (!coordinate) return;
        setLocationRecordedAt(event.recordedAt || null);
        setBooking(current => {
          const updated = current?.rider
            ? {
                ...current,
                rider: {
                  ...current.rider,
                  currentLatitude: coordinate.latitude,
                  currentLongitude: coordinate.longitude,
                },
              }
            : current;
          bookingRef.current = updated;
          return updated;
        });
      },
    }).then(cleanup => {
      if (mounted) unsubscribe = cleanup;
      else cleanup();
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [bookingId, fetchBookingDetails]);

  useEffect(() => {
    if (booking?.status === 'RIDER_ARRIVED') {
      fetchUserOtp();
    } else {
      setUserOtp('');
    }
  }, [booking?.status, fetchUserOtp]);

  useEffect(() => {
    if (
      booking &&
      booking.rider &&
      mapRef.current &&
      lastFittedStatus.current !== booking.status
    ) {
      const riderLocation =
        toMapCoordinate(
          booking.rider.currentLatitude,
          booking.rider.currentLongitude,
        ) || {latitude: booking.pickupLatitude, longitude: booking.pickupLongitude};
      const target =
        booking.status === 'IN_PROGRESS'
          ? {latitude: booking.dropLatitude, longitude: booking.dropLongitude}
          : {latitude: booking.pickupLatitude, longitude: booking.pickupLongitude};

      const coordinates = [
        riderLocation,
        target,
      ];

      mapRef.current.fitToCoordinates(coordinates, {
        edgePadding: {
          top: 100,
          right: 50,
          bottom: Math.round(windowHeight * 0.45),
          left: 50,
        },
        animated: true,
      });
      lastFittedStatus.current = booking.status;
    }
  }, [booking, windowHeight]);

  useEffect(() => {
    if (booking && booking.rider) {
      const now = Date.now();
      const statusChanged = lastRouteStatus.current !== booking.status;
      if (!statusChanged && now - lastRouteRequestAt.current < 15000) {
        return;
      }
      lastRouteRequestAt.current = now;
      lastRouteStatus.current = booking.status;
      const riderLocation =
        toMapCoordinate(
          booking.rider.currentLatitude,
          booking.rider.currentLongitude,
        ) || {latitude: booking.pickupLatitude, longitude: booking.pickupLongitude};
      const destination =
        booking.status === 'IN_PROGRESS'
          ? {
              latitude: booking.dropLatitude,
              longitude: booking.dropLongitude,
            }
          : {
              latitude: booking.pickupLatitude,
              longitude: booking.pickupLongitude,
            };

      getDrivingRoute(riderLocation, destination).then(res => {
        if (res && res.coordinates) {
          setRouteCoords(res.coordinates);
          const age = locationRecordedAt
            ? Date.now() - Date.parse(locationRecordedAt)
            : Number.POSITIVE_INFINITY;
          setEstimatedArrivalMinutes(
            age <= 30_000 ? Math.max(1, Math.round(res.durationMin)) : null,
          );
        } else {
          setEstimatedArrivalMinutes(null);
        }
      });
    }
  }, [
    booking?.status,
    booking?.rider?.currentLatitude,
    booking?.rider?.currentLongitude,
    booking?.pickupLatitude,
    booking?.pickupLongitude,
    booking?.dropLatitude,
    booking?.dropLongitude,
    booking,
    locationRecordedAt,
  ]);

  const handleCallRider = () => {
    if (booking?.rider?.user?.mobileNumber) {
      Linking.openURL(`tel:${booking.rider.user.mobileNumber}`);
    }
  };

  const handleCancelRide = () => {
    if (booking?.status === 'IN_PROGRESS') {
      showFluxAlert({
        title: 'Trip in Progress',
        message: 'You cannot cancel a ride that has already started.',
        variant: 'warning',
      });
      return;
    }
    showFluxAlert({
      title: 'Cancel Ride?',
      message: 'Are you sure you want to cancel this ride?',
      variant: 'confirm',
      buttons: [
        {text: 'Keep Ride', style: 'cancel'},
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.post(`/bookings/${bookingId}/cancel`, null, {
                params: {reason: 'User cancelled', byUser: true},
              });
              showFluxAlert({
                title: 'Ride Cancelled',
                message: 'Your ride has been cancelled.',
                variant: 'info',
                buttons: [
                  {
                    text: 'Back to Home',
                    onPress: () => (navigation as any).replace('Home'),
                  },
                ],
              });
            } catch {
              showFluxAlert({
                title: 'Cancel Failed',
                message: 'Failed to cancel. Please try again.',
                variant: 'error',
              });
            }
          },
        },
      ],
    });
  };

  const getStatusInfo = () => {
    switch (booking?.status) {
      case 'ACCEPTED':
        return {
          color: colors.info,
          bg: colors.surfaceAlt,
          text: 'Rider is on the way',
          icon: Navigation,
        };
      case 'RIDER_ARRIVED':
        return {
          color: colors.warning,
          bg: colors.surfaceAlt,
          text: 'Rider has arrived',
          icon: MapPin,
        };
      case 'IN_PROGRESS':
        return {
          color: colors.success,
          bg: colors.surfaceAlt,
          text: 'Ride in progress',
          icon: CheckCircle,
        };
      default:
        return {
          color: colors.textMute,
          bg: colors.surfaceAlt,
          text: 'Processing',
          icon: Clock,
        };
    }
  };

  if (!Number.isFinite(bookingId) || bookingId <= 0) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>
          Invalid booking. Please start a new ride request.
        </Text>
      </View>
    );
  }

  if (loading || !booking) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading ride details...</Text>
      </View>
    );
  }

  if (!booking.rider) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Waiting for rider information...</Text>
      </View>
    );
  }

  const statusInfo = getStatusInfo();
  const riderLocation =
    toMapCoordinate(
      booking.rider.currentLatitude,
      booking.rider.currentLongitude,
    ) || {latitude: booking.pickupLatitude, longitude: booking.pickupLongitude};
  const vehicleId = normalizeVehicleId(
    booking.rider?.vehicleType || (booking as any).serviceType,
  );
  const locationAgeSeconds = locationRecordedAt
    ? Math.max(
        0,
        Math.floor((Date.now() - new Date(locationRecordedAt).getTime()) / 1000),
      )
    : null;
  const locationIsFresh = locationAgeSeconds !== null && locationAgeSeconds <= 30;

  return (
    <View style={styles.container}>
      <ReliableMapView
        ref={mapRef}
        style={styles.map}
        initialRegion={{
          latitude: booking.pickupLatitude,
          longitude: booking.pickupLongitude,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        }}>
        <ApproachingVehicleMarker
          coordinate={riderLocation}
          vehicleId={vehicleId}
        />

        <UserLocationMarker
          coordinate={{
            latitude: booking.pickupLatitude,
            longitude: booking.pickupLongitude,
          }}
        />

        {booking.status !== 'ACCEPTED' &&
          booking.status !== 'RIDER_ARRIVED' && (
            <Marker
              coordinate={{
                latitude: booking.dropLatitude,
                longitude: booking.dropLongitude,
              }}
              title="Drop Location">
              <View style={styles.dropMarker}>
                <MapPin size={24} color="white" fill="#EF4444" />
              </View>
            </Marker>
          )}

        {routeCoords.length > 0 && (
          <Polyline
            coordinates={routeCoords}
            strokeWidth={4}
            strokeColor={colors.accent}
          />
        )}
      </ReliableMapView>

      <ScrollView
        style={[styles.bottomSheet, {maxHeight: windowHeight * 0.62}]}
        contentContainerStyle={styles.bottomSheetContent}
        showsVerticalScrollIndicator={false}>
        <View style={[styles.statusBadge, {backgroundColor: statusInfo.bg}]}>
          <statusInfo.icon size={16} color={statusInfo.color} />
          <Text style={[styles.statusText, {color: statusInfo.color}]}>
            {statusInfo.text}
          </Text>
        </View>
        <Text style={styles.connectionText}>
          {realtimeConnected ? 'Live updates connected' : 'Reconnecting · periodic sync active'}
          {locationAgeSeconds !== null
            ? ` · location ${locationIsFresh ? `${locationAgeSeconds}s ago` : `stale (${locationAgeSeconds}s)`}`
            : ''}
          {locationIsFresh && estimatedArrivalMinutes !== null
            ? ` · ETA ${estimatedArrivalMinutes} min`
            : ''}
        </Text>

        {booking.status === 'RIDER_ARRIVED' && userOtp !== '' && (
          <View style={styles.otpCard}>
            <Text style={styles.otpLabel}>Share this OTP with rider</Text>
            <Text style={styles.otpValue}>{userOtp}</Text>
            <Text style={styles.otpHint}>
              Rider will verify this to start the ride
            </Text>
          </View>
        )}

        <View style={styles.riderCard}>
          <CardGradient radius={20} />
          <View style={styles.riderAvatar}>
            <User size={24} color={colors.info} />
          </View>
          <View style={styles.riderInfo}>
            <Text style={styles.riderName}>{booking.rider.user.fullName}</Text>
            <View style={styles.ratingRow}>
              <Star size={14} color={colors.accent} fill={colors.accent} />
              <Text style={styles.ratingText}>
                {booking.rider.averageRating.toFixed(1)}
              </Text>
            </View>
            <Text style={styles.vehicleText}>
              {booking.rider.vehicleType} • {booking.rider.vehicleModel}
            </Text>
            <Text style={styles.vehicleNumber}>
              {booking.rider.vehicleRegistrationNumber}
            </Text>
          </View>
          <TouchableOpacity style={styles.callButton} onPress={handleCallRider}>
            <Phone size={20} color={colors.white} />
          </TouchableOpacity>
        </View>

        <View style={styles.locationCard}>
          <CardGradient radius={20} />
          <View style={styles.locationRow}>
            <View style={[styles.locationDot, {backgroundColor: '#10B981'}]} />
            <View style={styles.locationDetails}>
              <Text style={styles.locationLabel}>Pickup</Text>
              <Text style={styles.locationAddress}>
                {booking.pickupAddress}
              </Text>
            </View>
          </View>
          {booking.dropAddress && (
            <View style={styles.locationRow}>
              <View
                style={[styles.locationDot, {backgroundColor: '#EF4444'}]}
              />
              <View style={styles.locationDetails}>
                <Text style={styles.locationLabel}>Drop</Text>
                <Text style={styles.locationAddress}>
                  {booking.dropAddress}
                </Text>
              </View>
            </View>
          )}
        </View>

        <View style={styles.fareCard}>
          <CardGradient radius={16} />
          <Text style={styles.fareLabel}>Fare Amount</Text>
          <Text style={styles.fareAmount}>
            ₹{booking.finalFare || booking.estimatedFare}
          </Text>
        </View>

        {booking.status !== 'IN_PROGRESS' && booking.status !== 'COMPLETED' && (
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={handleCancelRide}>
            <Text style={styles.cancelButtonText}>Cancel Ride</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
};

const createStyles = (colors: ThemeColors, isDark: boolean) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.bg,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textSub,
  },
  map: {
    flex: 1,
  },
  vehicleMarkerWrap: {
    width: 70,
    height: 76,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  vehicleMarkerImg: {
    width: 68,
    height: 68,
  },
  vehicleMarkerShadow: {
    position: 'absolute',
    bottom: 0,
    width: 26,
    height: 7,
    borderRadius: 7,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  riderMarkerEmoji: {
    fontSize: 22,
  },
  riderMarker: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: colors.accent,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickupMarker: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  dropMarker: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: -4},
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  bottomSheetContent: {
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 16,
    gap: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  connectionText: {
    color: colors.textMute,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: -8,
    marginBottom: 14,
  },
  otpCard: {
    backgroundColor: colors.accentSoft,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: colors.accent,
  },
  otpLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: colors.accent,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  otpValue: {
    fontSize: 42,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: 8,
    marginBottom: 8,
  },
  otpHint: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSub,
  },
  riderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    overflow: 'hidden',
    padding: 16,
    borderRadius: 20,
    marginBottom: 16,
  },
  riderAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  riderInfo: {
    flex: 1,
  },
  riderName: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.text,
    marginBottom: 4,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSub,
  },
  vehicleText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSub,
    marginBottom: 2,
  },
  vehicleNumber: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMute,
  },
  callButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationCard: {
    backgroundColor: 'transparent',
    overflow: 'hidden',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  locationDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginTop: 4,
    marginRight: 12,
  },
  locationDetails: {
    flex: 1,
  },
  locationLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: colors.textMute,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  locationAddress: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    lineHeight: 20,
  },
  cancelButton: {
    marginTop: 12,
    marginBottom: 8,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.danger,
  },
  cancelButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.danger,
  },
  fareCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
    overflow: 'hidden',
    padding: 16,
    borderRadius: 16,
  },
  fareLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSub,
  },
  fareAmount: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.success,
  },
});;

export default ActiveBookingScreen;
