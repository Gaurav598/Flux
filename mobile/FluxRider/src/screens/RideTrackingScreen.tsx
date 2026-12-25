import React, {useState, useEffect, useRef, useCallback, useMemo} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  useWindowDimensions,
  Platform,
  Linking,
  ScrollView,
} from 'react-native';
import MapView, {Marker, Polyline} from 'react-native-maps';
import ReliableMapView from '../components/ReliableMapView';
import {useRoute, useNavigation} from '@react-navigation/native';
import api from '../config/api';
import {normalizeVehicleId, ThemeColors} from '../theme';
import {useTheme, useThemedStyles} from '../context/ThemeContext';
import {
  ApproachingVehicleMarker,
  UserLocationMarker,
} from '../components/MapMarkers';
import {getDrivingRoute} from '../services/directionsService';
import CardGradient from '../components/CardGradient';
import {AnimatedPressable, PulseDot} from '../components/MotionPrimitives';
import {showFluxAlert} from '../context/AlertContext';
import {
  clearLocationWatch,
  watchLocation,
  requestLocationPermission,
  getCurrentLocation,
} from '../services/locationService';
import {subscribeToBookingRealtime} from '../services/realtimeService';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {
  Navigation,
  Phone,
  MessageCircle,
  CheckCircle,
  MapPin,
  DollarSign,
  User,
  AlertCircle,
} from 'lucide-react-native';
import {
  DEFAULT_MAP_COORDINATE,
  toMapCoordinate,
} from '../utils/mapCoordinates';

interface Booking {
  id: number;
  pickupAddress: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropLatitude: number;
  dropLongitude: number;
  user: {
    fullName: string;
    mobileNumber: string;
  };
  verificationOtp: string;
  status: string;
  finalFare?: number;
  estimatedFare: number;
}

const RideTrackingScreen = () => {
  const {colors, isDark} = useTheme();
  const styles = useThemedStyles(createStyles);
  const {height: windowHeight} = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const route = useRoute();
  const navigation = useNavigation();
  const params = (route.params || {}) as {bookingId?: number; booking?: Booking};
  const resolvedBookingId = params.bookingId ?? params.booking?.id;

  const mapRef = useRef<MapView>(null);
  const watchIdRef = useRef<number | null>(null);
  const [booking, setBooking] = useState<Booking | null>(
    params.booking || null,
  );
  const [currentLocation, setCurrentLocation] = useState(DEFAULT_MAP_COORDINATE);
  const [otp, setOtp] = useState('');
  const [rideStatus, setRideStatus] = useState<
    'ACCEPTED' | 'RIDER_EN_ROUTE' | 'RIDER_ARRIVED' | 'IN_PROGRESS' | 'COMPLETED'
  >('ACCEPTED');
  const [loading, setLoading] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [routeCoords, setRouteCoords] = useState<any[]>([]);
  const terminalHandled = useRef(false);
  const lastFittedStatusRef = useRef<string | null>(null);
  const lastRouteRequestRef = useRef(0);
  const lastRouteStatusRef = useRef<string | null>(null);

  const stopLocationTracking = useCallback(() => {
    if (watchIdRef.current !== null) {
      clearLocationWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const fetchBookingDetails = useCallback(async () => {
    if (!resolvedBookingId) {
      return;
    }
    try {
      const response = await api.get(`/bookings/${resolvedBookingId}`);
      const authoritativeStatus = String(response.data?.status || '').toUpperCase();
      if (
        authoritativeStatus === 'CANCELLED_BY_USER' ||
        authoritativeStatus === 'CANCELLED_BY_RIDER' ||
        authoritativeStatus === 'NO_RIDERS_AVAILABLE' ||
        authoritativeStatus === 'COMPLETED'
      ) {
        stopLocationTracking();
        if (!terminalHandled.current) {
          terminalHandled.current = true;
          showFluxAlert({
            title:
              authoritativeStatus === 'COMPLETED'
                ? 'Ride Completed'
                : 'Booking Cancelled',
            message:
              authoritativeStatus === 'COMPLETED'
                ? 'This trip is complete and earnings have been recorded.'
                : 'This booking is no longer active.',
            variant: authoritativeStatus === 'COMPLETED' ? 'success' : 'warning',
            buttons: [
              {text: 'Back to Home', onPress: () => (navigation as any).replace('Home')},
            ],
          });
        }
        return;
      }
      setBooking(response.data);
      const status = response.data?.status;
      if (status === 'CANCELLED_BY_USER' || status === 'CANCELLED') {
        showFluxAlert({
          title: 'Passenger Cancelled',
          message: 'The passenger has cancelled this ride.',
          variant: 'warning',
        });
        (navigation as any).replace('Home');
        return;
      }

      const nextStatus = String(status || 'ACCEPTED') as
        | 'ACCEPTED'
        | 'RIDER_EN_ROUTE'
        | 'RIDER_ARRIVED'
        | 'IN_PROGRESS'
        | 'COMPLETED';
      setRideStatus(nextStatus);
    } catch (error) {
      console.log('Error fetching booking:', error);
    }
  }, [navigation, resolvedBookingId, stopLocationTracking]);

  const startLocationTracking = useCallback(async () => {
    if (watchIdRef.current !== null) {
      return;
    }

    const hasPermission = await requestLocationPermission();
    if (!hasPermission) {
      return;
    }

    try {
      const initial = await getCurrentLocation();
      setCurrentLocation(initial);
      await api.patch('/rider/location', null, {
        params: {latitude: initial.latitude, longitude: initial.longitude},
      });
    } catch (error) {
      console.log('Initial location error:', error);
    }

    watchIdRef.current = watchLocation(
      ({latitude, longitude}) => {
        setCurrentLocation({latitude, longitude});
        api
          .patch('/rider/location', null, {
            params: {latitude, longitude},
          })
          .catch(console.log);
      },
      error => console.log('Location error:', error),
    );
  }, []);

  useEffect(() => {
    if (!resolvedBookingId && !params.booking) {
      showFluxAlert({
        title: 'Ride Not Found',
        message: 'Unable to load active ride details.',
        variant: 'error',
        buttons: [
          {text: 'Back to Home', onPress: () => (navigation as any).replace('Home')},
        ],
      });
      return;
    }
    fetchBookingDetails();
    startLocationTracking();
    const interval = setInterval(fetchBookingDetails, 30000);
    return () => {
      clearInterval(interval);
      stopLocationTracking();
    };
  }, [
    fetchBookingDetails,
    navigation,
    params.booking,
    resolvedBookingId,
    startLocationTracking,
    stopLocationTracking,
  ]);

  useEffect(() => {
    let unsubscribe: () => void = () => {};
    let mounted = true;
    if (!resolvedBookingId) return undefined;
    void subscribeToBookingRealtime(Number(resolvedBookingId), {
      onConnected: fetchBookingDetails,
      onStatus: fetchBookingDetails,
      onConnectionChange: connected => mounted && setRealtimeConnected(connected),
    }).then(cleanup => {
      if (mounted) unsubscribe = cleanup;
      else cleanup();
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [fetchBookingDetails, resolvedBookingId]);

  useEffect(() => {
    if (booking && mapRef.current && lastFittedStatusRef.current !== rideStatus) {
      const target =
        rideStatus === 'ACCEPTED' ||
        rideStatus === 'RIDER_EN_ROUTE' ||
        rideStatus === 'RIDER_ARRIVED'
          ? toMapCoordinate(booking.pickupLatitude, booking.pickupLongitude)
          : toMapCoordinate(booking.dropLatitude, booking.dropLongitude);
      if (!target) return;
      const coordinates = [
        currentLocation,
        target,
      ];

      mapRef.current.fitToCoordinates(coordinates, {
        edgePadding: {
          top: 100,
          right: 50,
          bottom: Math.round(windowHeight * 0.42),
          left: 50,
        },
        animated: true,
      });
      lastFittedStatusRef.current = rideStatus;
    }
  }, [booking, currentLocation, rideStatus, windowHeight]);

  const destination = useMemo(() => {
    if (!booking) {
      return null;
    }
    return rideStatus === 'ACCEPTED' ||
      rideStatus === 'RIDER_EN_ROUTE' ||
      rideStatus === 'RIDER_ARRIVED'
      ? toMapCoordinate(booking.pickupLatitude, booking.pickupLongitude)
      : toMapCoordinate(booking.dropLatitude, booking.dropLongitude);
  }, [booking, rideStatus]);

  const canRenderDirections =
    !!destination &&
    !!toMapCoordinate(currentLocation.latitude, currentLocation.longitude);

  useEffect(() => {
    if (!canRenderDirections || !destination) {
      setRouteCoords([]);
      return;
    }
    const now = Date.now();
    const statusChanged = lastRouteStatusRef.current !== rideStatus;
    if (!statusChanged && now - lastRouteRequestRef.current < 15_000) return;
    lastRouteRequestRef.current = now;
    lastRouteStatusRef.current = rideStatus;
    getDrivingRoute(currentLocation, destination).then(res => {
      setRouteCoords(res?.coordinates || []);
    });
  }, [currentLocation, destination, canRenderDirections, rideStatus]);

  const handleOpenNavigation = async () => {
    const dest =
      rideStatus === 'IN_PROGRESS'
        ? {
            lat: booking?.dropLatitude,
            lng: booking?.dropLongitude,
            label: booking?.dropAddress,
          }
        : {
            lat: booking?.pickupLatitude,
            lng: booking?.pickupLongitude,
            label: booking?.pickupAddress,
          };
    if (!toMapCoordinate(dest.lat, dest.lng)) {
      return;
    }
    if (rideStatus === 'ACCEPTED') {
      try {
        setLoading(true);
        const response = await api.post(
          `/bookings/${resolvedBookingId}/en-route`,
        );
        setBooking(response.data);
        setRideStatus('RIDER_EN_ROUTE');
      } catch (error) {
        showFluxAlert({
          title: 'Navigation Error',
          message:
            'We could not update the ride status. Check your connection and try again.',
          variant: 'error',
        });
        return;
      } finally {
        setLoading(false);
      }
    }
    const url =
      Platform.OS === 'ios'
        ? `maps://?daddr=${dest.lat},${dest.lng}&dirflg=d`
        : `google.navigation:q=${dest.lat},${dest.lng}&mode=d`;
    Linking.openURL(url).catch(() =>
      Linking.openURL(
        `https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}&travelmode=driving`,
      ),
    );
  };

  const handleCancelRide = () => {
    if (rideStatus === 'IN_PROGRESS') {
      showFluxAlert({
        title: 'Trip In Progress',
        message: 'Cannot cancel a ride that has already started.',
        variant: 'warning',
      });
      return;
    }
    showFluxAlert({
      title: 'Cancel Ride?',
      message: 'Are you sure you want to cancel this passenger pickup?',
      variant: 'confirm',
      buttons: [
        {text: 'Keep Ride', style: 'cancel'},
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.post(`/bookings/${resolvedBookingId}/cancel`, null, {
                params: {reason: 'Rider cancelled', byUser: false},
              });
              stopLocationTracking();
              showFluxAlert({
                title: 'Ride Cancelled',
                message: 'The passenger has been notified.',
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
                message: 'Failed to cancel ride. Please try again.',
                variant: 'error',
              });
            }
          },
        },
      ],
    });
  };

  const handleArrived = async () => {
    try {
      setLoading(true);
      const response = await api.post(
        `/bookings/${resolvedBookingId}/rider-reached`,
      );
      setRideStatus('RIDER_ARRIVED');
      setBooking(response.data);
      showFluxAlert({
        title: 'Arrival Confirmed',
        message: 'Passenger has been notified. Ask them for the 4-digit OTP.',
        variant: 'success',
      });
    } catch (error: any) {
      showFluxAlert({
        title: 'Update Failed',
        message: error.response?.data?.message || 'Failed to mark arrival',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length !== 4) {
      showFluxAlert({
        title: 'Invalid OTP',
        message: 'Please enter the 4-digit boarding OTP from the passenger.',
        variant: 'warning',
      });
      return;
    }

    try {
      setLoading(true);
      const response = await api.post(
        `/bookings/${resolvedBookingId}/verify-otp`,
        null,
        {
          params: {otp},
        },
      );
      setRideStatus('IN_PROGRESS');
      setBooking(response.data);
      setOtp('');
      showFluxAlert({
        title: 'Trip Started',
        message: 'OTP verified. Navigate safely to the drop location.',
        variant: 'success',
      });
    } catch (error: any) {
      showFluxAlert({
        title: 'Incorrect OTP',
        message:
          error.response?.data?.message || 'Please check the OTP and try again',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteRide = async () => {
    showFluxAlert({
      title: 'Complete Ride?',
      message: 'Confirm that you have dropped the passenger at their destination.',
      variant: 'confirm',
      buttons: [
        {text: 'Not Yet', style: 'cancel'},
        {
          text: 'Complete Trip',
          onPress: async () => {
            try {
              setLoading(true);
              await api.post(`/bookings/${resolvedBookingId}/complete`);
              stopLocationTracking();
              showFluxAlert({
                title: 'Trip Completed!',
                message: 'Awesome work! Fare has been added to your earnings.',
                variant: 'success',
                buttons: [
                  {
                    text: 'Back to Home',
                    onPress: () => (navigation as any).replace('Home'),
                  },
                ],
              });
            } catch (error: any) {
              showFluxAlert({
                title: 'Completion Failed',
                message:
                  error.response?.data?.message || 'Failed to complete ride',
                variant: 'error',
              });
            } finally {
              setLoading(false);
            }
          },
        },
      ],
    });
  };

  const handleCallUser = () => {
    if (booking?.user?.mobileNumber) {
      Linking.openURL(`tel:${booking.user.mobileNumber}`);
    }
  };

  if (!booking) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>
          {resolvedBookingId ? 'Loading booking details...' : 'Ride details unavailable'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ReliableMapView
        ref={mapRef}
        style={styles.map}
        initialRegion={{
          ...currentLocation,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        }}
        showsMyLocationButton={false}>
        <ApproachingVehicleMarker
          coordinate={currentLocation}
          vehicleId={normalizeVehicleId(
            (booking as any).rider?.vehicleType || (booking as any).serviceType,
          )}
        />

        {(rideStatus === 'ACCEPTED' ||
          rideStatus === 'RIDER_EN_ROUTE' ||
          rideStatus === 'RIDER_ARRIVED') && (
          <UserLocationMarker
            coordinate={{
              ...(toMapCoordinate(
                booking.pickupLatitude,
                booking.pickupLongitude,
              ) || currentLocation),
            }}
          />
        )}

        {rideStatus === 'IN_PROGRESS' && (
          <Marker
            coordinate={{
              ...(toMapCoordinate(
                booking.dropLatitude,
                booking.dropLongitude,
              ) || currentLocation),
            }}
            title="Drop Location">
            <View style={styles.dropMarker}>
              <MapPin size={24} color="white" fill="#EF4444" />
            </View>
          </Marker>
        )}

        {canRenderDirections && routeCoords.length > 0 && (
          <Polyline
            coordinates={routeCoords}
            strokeWidth={4}
            strokeColor={colors.accent}
          />
        )}
      </ReliableMapView>

      <ScrollView
        style={[styles.bottomSheet, {maxHeight: windowHeight * 0.64}]}
        contentContainerStyle={[
          styles.bottomSheetContent,
          {paddingBottom: Math.max(insets.bottom + 20, 28)},
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.statusBadge}>
          <PulseDot
            color={getStatusColor()}
            size={8}
            style={{marginRight: 9}}
          />
          <Text style={styles.statusText}>{getStatusText()}</Text>
        </View>
        <Text style={styles.connectionText}>
          {realtimeConnected ? 'Live updates connected' : 'Reconnecting · periodic sync active'}
        </Text>

        <View style={styles.userCard}>
          <CardGradient radius={20} />
          <View style={styles.userAvatar}>
            <User size={24} color={colors.accent} />
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>
              {booking.user?.fullName || 'User'}
            </Text>
            <Text style={styles.userPhone}>
              {booking.user?.mobileNumber || 'Phone not available'}
            </Text>
          </View>
          <View style={styles.userActions}>
            <TouchableOpacity
              style={[
                styles.callBtn,
                !booking.user?.mobileNumber && styles.callBtnDisabled,
              ]}
              onPress={handleCallUser}
              disabled={!booking.user?.mobileNumber}>
              <Phone size={20} color="white" />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.callBtn, styles.secondaryActionBtn, {backgroundColor: colors.surfaceHigh}]}
              onPress={() =>
                (navigation as any).navigate('Chat', {
                  bookingId: String(booking.id),
                  userName: booking.user?.fullName || 'User',
                })
              }>
              <MessageCircle size={20} color="white" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.locationCard}>
          <CardGradient radius={20} />
          <View style={styles.locationRow}>
            <View style={styles.locationDot} />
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
                style={[styles.locationDot, {backgroundColor: colors.danger}]}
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

        {/* 3D Navigation Button */}
        <AnimatedPressable
          style={styles.navBtn}
          onPress={handleOpenNavigation}
          disabled={loading}>
          <Navigation size={18} color={colors.onAccent} />
          <Text style={styles.navBtnText}>Open Navigation</Text>
        </AnimatedPressable>

        {(rideStatus === 'ACCEPTED' || rideStatus === 'RIDER_EN_ROUTE') && (
          <AnimatedPressable
            style={[styles.actionBtn, {backgroundColor: colors.success}]}
            onPress={handleArrived}
            disabled={loading}>
            <CheckCircle size={20} color="white" />
            <Text style={styles.actionBtnText}>I've Arrived</Text>
          </AnimatedPressable>
        )}

        {rideStatus === 'RIDER_ARRIVED' && (
          <View style={styles.otpContainer}>
            <Text style={styles.otpLabel}>Enter OTP from User</Text>
            <View style={styles.otpInputRow}>
              <TextInput
                style={styles.otpInput}
                value={otp}
                onChangeText={setOtp}
                keyboardType="number-pad"
                maxLength={4}
                placeholder="0000"
                placeholderTextColor={colors.textMute}
              />
              <TouchableOpacity
                style={styles.verifyBtn}
                onPress={handleVerifyOtp}
                disabled={loading || otp.length !== 4}>
                <Text style={styles.verifyBtnText}>Verify & Start</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.otpHint}>
              <AlertCircle size={14} color={colors.textSub} />
              <Text style={styles.otpHintText}>
                Ask the user for the 4-digit OTP
              </Text>
            </View>
          </View>
        )}

        {rideStatus === 'IN_PROGRESS' && (
          <TouchableOpacity
            style={[styles.actionBtn, {backgroundColor: '#EF4444'}]}
            onPress={handleCompleteRide}
            disabled={loading}>
            <CheckCircle size={20} color="white" />
            <Text style={styles.actionBtnText}>Complete Ride</Text>
          </TouchableOpacity>
        )}

        <View style={styles.fareCard}>
          <DollarSign size={18} color="#10B981" />
          <Text style={styles.fareLabel}>Fare Amount</Text>
          <Text style={styles.fareAmount}>
            ₹{booking.finalFare || booking.estimatedFare}
          </Text>
        </View>

        {rideStatus !== 'IN_PROGRESS' && rideStatus !== 'COMPLETED' && (
          <TouchableOpacity style={styles.cancelBtn} onPress={handleCancelRide}>
            <Text style={styles.cancelBtnText}>Cancel Ride</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );

  function getStatusColor() {
    switch (rideStatus) {
      case 'ACCEPTED':
      case 'RIDER_EN_ROUTE':
        return '#3B82F6';
      case 'RIDER_ARRIVED':
        return '#F59E0B';
      case 'IN_PROGRESS':
        return '#10B981';
      case 'COMPLETED':
        return '#6B7280';
      default:
        return '#6B7280';
    }
  }

  function getStatusText() {
    switch (rideStatus) {
      case 'ACCEPTED':
        return 'Navigate to Pickup';
      case 'RIDER_ARRIVED':
        return 'Waiting for User';
      case 'RIDER_EN_ROUTE':
        return 'Navigate to Pickup';
      case 'IN_PROGRESS':
        return 'Ride in Progress';
      case 'COMPLETED':
        return 'Ride Completed';
      default:
        return 'Unknown';
    }
  }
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
  riderMarker: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#10B981',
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
    borderTopWidth: 1,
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
    backgroundColor: colors.surfaceAlt,
    marginBottom: 16,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '900',
    color: colors.text,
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
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    overflow: 'hidden',
    padding: 16,
    borderRadius: 20,
    marginBottom: 16,
  },
  userAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  userInfo: {
    flex: 1,
  },
  userActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  secondaryActionBtn: {
    marginLeft: 10,
  },
  userName: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.text,
    marginBottom: 4,
  },
  userPhone: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSub,
  },
  callBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  callBtnDisabled: {
    backgroundColor: colors.textMute,
    opacity: 0.6,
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
    backgroundColor: '#3B82F6',
    marginTop: 4,
    marginRight: 12,
  },
  locationDetails: {
    flex: 1,
  },
  locationLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: colors.textSub,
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
  otpContainer: {
    marginBottom: 16,
  },
  otpLabel: {
    fontSize: 14,
    fontWeight: '900',
    color: colors.text,
    marginBottom: 12,
  },
  otpInputRow: {
    flexDirection: 'row',
    gap: 12,
  },
  otpInput: {
    flex: 1,
    height: 56,
    backgroundColor: colors.surfaceHigh,
    borderRadius: 16,
    paddingHorizontal: 20,
    fontSize: 24,
    fontWeight: '900',
    color: colors.text,
    textAlign: 'center',
    letterSpacing: 8,
  },
  verifyBtn: {
    paddingHorizontal: 24,
    height: 56,
    backgroundColor: '#10B981',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#fff',
  },
  otpHint: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 6,
  },
  otpHintText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSub,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    borderRadius: 16,
    marginBottom: 16,
    gap: 8,
  },
  actionBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#fff',
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.accent,
    paddingVertical: 12,
    borderRadius: 14,
    marginBottom: 10,
  },
  navBtnText: {
    color: colors.onAccent,
    fontWeight: '700',
    fontSize: 14,
  },
  cancelBtn: {
    marginTop: 8,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.danger,
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.danger,
  },
  fareCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.successSoft,
    padding: 16,
    borderRadius: 16,
    gap: 8,
  },
  fareLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.success,
  },
  fareAmount: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.success,
  },
});;

export default RideTrackingScreen;
