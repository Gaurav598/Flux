import React, {useState, useEffect, useRef, useCallback} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  StyleSheet,
  useWindowDimensions,
  Animated,
  PanResponder,
  Modal,
} from 'react-native';
import MapView, {
  Marker,
  Circle,
  Region,
} from 'react-native-maps';
import ReliableMapView from '../../../components/ReliableMapView';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {getMapVehicle, getVehicleImage, normalizeVehicleId, ThemeColors} from '../../../theme';
import {useTheme, useThemedStyles} from '../../../context/ThemeContext';
import CardGradient from '../../../components/CardGradient';
import {
  AnimatedPressable,
  PulseDot,
} from '../../../components/MotionPrimitives';
import {showFluxAlert} from '../../../context/AlertContext';
import {VEHICLE_TYPES} from '../../../data/mockData';
import {useSelector} from 'react-redux';
import {RootState} from '../../../store';
import api from '../../../config/api';
import {
  getCurrentLocation,
  reverseGeocode,
  requestLocationPermission,
  watchLocation,
  clearLocationWatch,
} from '../../../services/locationService';
import {
  DEFAULT_LOCATION_LABEL,
  DEFAULT_MAP_COORDINATE,
  isInsideIndiaServiceArea,
  toMapCoordinate,
} from '../../../utils/mapCoordinates';
import {
  searchPlaces,
  getNearbyPlaces,
  PlaceResult,
} from '../../../services/placesService';
import {
  User,
  MapPin,
  Search,
  Clock,
  X,
  Crosshair,
  LocateFixed,
  Route,
  ArrowRight,
} from 'lucide-react-native';

const FALLBACK_LOCATION = DEFAULT_LOCATION_LABEL;
const INITIAL_SHEET_VISIBLE_RATIO = 0.4;
const EXPANDED_SHEET_VISIBLE_RATIO = 0.75;
const COLLAPSED_SHEET_VISIBLE_RATIO = 0.4;

const HOME_RIDE_VEHICLE_TYPES = VEHICLE_TYPES.filter(v =>
  ['bike', 'auto', 'cab'].includes(v.id),
);

const HOME_VEHICLE_TYPES = HOME_RIDE_VEHICLE_TYPES;

type NearbyRider = {
  id?: number | string;
  vehicleType?: string;
  currentLatitude?: number;
  currentLongitude?: number;
};

const HomeScreen = ({navigation}: any) => {
  const {colors, isDark} = useTheme();
  const styles = useThemedStyles(createStyles);
  const {width, height} = useWindowDimensions();
  const maxSheetHeight = height * EXPANDED_SHEET_VISIBLE_RATIO;
  const initialSheetOffset =
    maxSheetHeight - height * INITIAL_SHEET_VISIBLE_RATIO;
  const collapsedSheetOffset =
    maxSheetHeight - height * COLLAPSED_SHEET_VISIBLE_RATIO;
  const {user} = useSelector((s: RootState) => s.auth);
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const watchIdRef = useRef<number | null>(null);
  const geocodeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sheetTranslateY = useRef(
    new Animated.Value(initialSheetOffset),
  ).current;
  const sheetOffsetRef = useRef(initialSheetOffset);

  const [searchText, setSearchText] = useState('');
  const [pickupSearchText, setPickupSearchText] = useState(FALLBACK_LOCATION);
  const [activeSearchField, setActiveSearchField] = useState<'pickup' | 'drop'>('drop');
  const [showSearch, setShowSearch] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(FALLBACK_LOCATION);
  const [currentCoords, setCurrentCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(DEFAULT_MAP_COORDINATE);
  const [heading, setHeading] = useState<number>(0);
  const [popularPlaces, setPopularPlaces] = useState<PlaceResult[]>([]);
  const [searchResults, setSearchResults] = useState<PlaceResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [activeBooking, setActiveBooking] = useState<any | null>(null);
  const [nearbyRiders, setNearbyRiders] = useState<NearbyRider[]>([]);
  const [sheetExpanded, setSheetExpanded] = useState(false);

  // Pickup mode: 'current' = use GPS location, 'pin' = user picks on map
  const [pickupMode, setPickupMode] = useState<'current' | 'pin'>('current');
  const [pinCoords, setPinCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [pinAddress, setPinAddress] = useState('');
  const [pinGeocoding, setPinGeocoding] = useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState('bike');
  const [quickPlace, setQuickPlace] = useState<PlaceResult | null>(null);

  const initializeLocation = useCallback(async () => {
    try {
      setLoading(true);
      const hasPermission = await requestLocationPermission();
      if (!hasPermission) {
        showFluxAlert({
          title: 'Using Default Location',
          message:
            'Location permission is off, so pickup defaults to Indira Gandhi International Airport. You can change it anytime in Search.',
          variant: 'info',
        });
        setCurrentCoords(DEFAULT_MAP_COORDINATE);
        setCurrentLocation(DEFAULT_LOCATION_LABEL);
        setLoading(false);
        return;
      }
      const rawCoords = await getCurrentLocation();
      const inIndia = isInsideIndiaServiceArea(
        rawCoords.latitude,
        rawCoords.longitude,
      );
      const coords = inIndia
        ? rawCoords
        : {...DEFAULT_MAP_COORDINATE, heading: 0};
      setCurrentCoords({
        latitude: coords.latitude,
        longitude: coords.longitude,
      });
      if (coords.heading != null && !isNaN(coords.heading)) {
        setHeading(coords.heading);
      }
      animateToCoords(coords);
      setCurrentLocation(
        inIndia
          ? `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`
          : DEFAULT_LOCATION_LABEL,
      );
      setLoading(false);

      // Resolve address + nearby suggestions in the background so UI never blocks.
      void (async () => {
        if (!inIndia) {
          const nearbyResult = await Promise.allSettled([
            getNearbyPlaces(coords.latitude, coords.longitude),
          ]);
          if (nearbyResult[0].status === 'fulfilled') {
            setPopularPlaces(nearbyResult[0].value);
          }
          return;
        }
        const [addressResult, nearbyResult] = await Promise.allSettled([
          reverseGeocode(coords.latitude, coords.longitude),
          getNearbyPlaces(coords.latitude, coords.longitude),
        ]);

        if (addressResult.status === 'fulfilled' && addressResult.value) {
          setCurrentLocation(addressResult.value);
        }
        if (nearbyResult.status === 'fulfilled') {
          setPopularPlaces(nearbyResult.value);
        }
      })();

      watchIdRef.current = watchLocation(
        loc => {
          if (!isInsideIndiaServiceArea(loc.latitude, loc.longitude)) {
            return;
          }
          setCurrentCoords({latitude: loc.latitude, longitude: loc.longitude});
          if (loc.heading != null && !isNaN(loc.heading) && loc.heading >= 0) {
            setHeading(loc.heading);
          }
        },
        () => {},
      );
    } catch (error) {
      console.log('Location init failed:', error);
      setCurrentCoords(DEFAULT_MAP_COORDINATE);
      setCurrentLocation(DEFAULT_LOCATION_LABEL);
      setLoading(false);
    } finally {
      setLoading(false);
    }
  }, []);

  const activeQuery =
    activeSearchField === 'pickup' ? pickupSearchText : searchText;

  const searchPlacesDebounced = useCallback(async () => {
    try {
      setSearchLoading(true);
      const results = await searchPlaces(
        activeQuery,
        currentCoords || DEFAULT_MAP_COORDINATE,
      );
      setSearchResults(results);
    } catch (e) {
      console.warn('Error searching places:', e);
    } finally {
      setSearchLoading(false);
    }
  }, [activeQuery, currentCoords]);

  useEffect(() => {
    initializeLocation();
    return () => {
      if (watchIdRef.current !== null) {
        clearLocationWatch(watchIdRef.current);
      }
    };
  }, [initializeLocation]);

  const loadActiveBooking = useCallback(async () => {
    try {
      const response = await api.get('/bookings/user/active');
      setActiveBooking(response.data || null);
    } catch {
      setActiveBooking(null);
    }
  }, []);

  useEffect(() => {
    loadActiveBooking();
    const interval = setInterval(loadActiveBooking, 5000);
    return () => clearInterval(interval);
  }, [loadActiveBooking]);

  useFocusEffect(
    useCallback(() => {
      void loadActiveBooking();
    }, [loadActiveBooking]),
  );

  const loadNearbyRiders = useCallback(async () => {
    if (!currentCoords) {
      setNearbyRiders([]);
      return;
    }

    try {
      const response = await api.get('/rider/nearby', {
        params: {
          latitude: currentCoords.latitude,
          longitude: currentCoords.longitude,
          radius: 5,
        },
      });
      const riders = Array.isArray(response.data) ? response.data : [];
      setNearbyRiders(
        riders.filter(
          rider =>
            !!toMapCoordinate(
              rider.currentLatitude,
              rider.currentLongitude,
            ) &&
            (selectedVehicleId === 'parcel' ||
              normalizeVehicleId(rider.vehicleType) === selectedVehicleId),
        ),
      );
    } catch (error) {
      console.log('Unable to load nearby riders:', error);
    }
  }, [currentCoords, selectedVehicleId]);

  useEffect(() => {
    void loadNearbyRiders();
    const interval = setInterval(loadNearbyRiders, 8000);
    return () => clearInterval(interval);
  }, [loadNearbyRiders]);

  useEffect(() => {
    if (!showSearch) {
      return;
    }
    if (activeQuery.trim().length >= 2) {
      const t = setTimeout(searchPlacesDebounced, 400);
      return () => clearTimeout(t);
    } else {
      setSearchResults([]);
    }
  }, [activeQuery, searchPlacesDebounced, showSearch]);

  const snapSheetTo = useCallback(
    (offset: number) => {
      const nextOffset = Math.max(0, Math.min(collapsedSheetOffset, offset));
      sheetOffsetRef.current = nextOffset;
      setSheetExpanded(nextOffset <= collapsedSheetOffset * 0.5);
      Animated.spring(sheetTranslateY, {
        toValue: nextOffset,
        useNativeDriver: true,
        damping: 24,
        stiffness: 180,
        mass: 0.8,
      }).start();
    },
    [collapsedSheetOffset, sheetTranslateY],
  );

  useEffect(() => {
    snapSheetTo(initialSheetOffset);
  }, [initialSheetOffset, snapSheetTo]);

  const sheetPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) =>
        Math.abs(gestureState.dy) > Math.abs(gestureState.dx) &&
        Math.abs(gestureState.dy) > 4,
      onPanResponderMove: (_, gestureState) => {
        const nextOffset = Math.max(
          0,
          Math.min(
            collapsedSheetOffset,
            sheetOffsetRef.current + gestureState.dy,
          ),
        );
        sheetTranslateY.setValue(nextOffset);
      },
      onPanResponderRelease: (_, gestureState) => {
        const projectedOffset = sheetOffsetRef.current + gestureState.dy;
        const target =
          gestureState.dy < -40 || gestureState.vy < -0.25
            ? 0
            : projectedOffset < collapsedSheetOffset * 0.5
            ? 0
            : collapsedSheetOffset;
        snapSheetTo(target);
      },
    }),
  ).current;

  const animateToCoords = (coords: {latitude: number; longitude: number}) => {
    const validCoordinate = toMapCoordinate(coords.latitude, coords.longitude);
    if (!validCoordinate) return;
    mapRef.current?.animateToRegion(
      {
        ...validCoordinate,
        latitudeDelta: 0.015,
        longitudeDelta: 0.015,
      },
      800,
    );
  };

  const handleRecenter = async () => {
    if (pickupMode === 'pin' && currentCoords) {
      // Switch back to current location mode
      setPickupMode('current');
      animateToCoords(currentCoords);
    } else if (currentCoords) {
      animateToCoords(currentCoords);
    } else {
      await initializeLocation();
    }
  };

  const handleTogglePickupMode = () => {
    if (pickupMode === 'current') {
      setPickupMode('pin');
      if (currentCoords) {
        setPinCoords(currentCoords);
        setPinAddress(currentLocation);
      }
    } else {
      setPickupMode('current');
      if (currentCoords) {
        animateToCoords(currentCoords);
      }
    }
  };

  const handleMapRegionChangeComplete = useCallback(
    (region: Region) => {
      if (pickupMode !== 'pin') {
        return;
      }
      const newCoords = {
        latitude: region.latitude,
        longitude: region.longitude,
      };
      setPinCoords(newCoords);
      // Debounced reverse geocode
      if (geocodeTimer.current) {
        clearTimeout(geocodeTimer.current);
      }
      geocodeTimer.current = setTimeout(async () => {
        try {
          setPinGeocoding(true);
          const addr = await reverseGeocode(
            newCoords.latitude,
            newCoords.longitude,
          );
          setPinAddress(addr);
        } catch {
          setPinAddress(
            `${newCoords.latitude.toFixed(4)}, ${newCoords.longitude.toFixed(
              4,
            )}`,
          );
        } finally {
          setPinGeocoding(false);
        }
      }, 400);
    },
    [pickupMode],
  );

  const calculateDistance = (
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ) => {
    const R = 6371,
      dLat = ((lat2 - lat1) * Math.PI) / 180,
      dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  // Get effective pickup info based on mode
  const getPickupInfo = () => {
    if (pickupMode === 'pin' && pinCoords) {
      return {coords: pinCoords, address: pinAddress || 'Selected location'};
    }
    return {coords: currentCoords, address: currentLocation};
  };

  const handleVehicleScrollEnd = (event: any) => {
    const cardWidth = width - 40;
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / cardWidth);
    const nextVehicle = HOME_VEHICLE_TYPES[nextIndex];
    if (nextVehicle) {
      setSelectedVehicleId(nextVehicle.id);
    }
  };

  const getNavigationPayload = (place: PlaceResult, vehicle: any) => {
    const pickup = getPickupInfo();
    if (!pickup.coords) {
      showFluxAlert({
        title: 'Locating Pickup',
        message: 'Unable to determine your pickup location yet. Please wait a moment or recenter.',
        variant: 'warning',
      });
      return null;
    }
    const distance = calculateDistance(
      pickup.coords.latitude,
      pickup.coords.longitude,
      place.latitude,
      place.longitude,
    );
    const baseMin = Number(vehicle?.baseMin) || 100;
    const baseFare = Math.max(Math.round((baseMin / 18) * distance), 30);
    return {
      pickup: pickup.address,
      pickupCoords: pickup.coords,
      drop: place.address,
      dropCoords: {latitude: place.latitude, longitude: place.longitude},
      distanceKm: Math.round(distance * 10) / 10,
      vehicle,
      maxFare: baseFare + 80,
    };
  };

  const handleQuickVehicleSelect = (vehicle: any) => {
    if (!quickPlace) {
      return;
    }
    const payload = getNavigationPayload(quickPlace, vehicle);
    if (!payload) {
      return;
    }
    setQuickPlace(null);
    setSelectedVehicleId(vehicle.id);
    navigation.navigate('SetPrice', payload);
  };

  const handleSelectPlace = (place: PlaceResult) => {
    const selectedVehicle =
      HOME_VEHICLE_TYPES.find(v => v.id === selectedVehicleId) ||
      HOME_VEHICLE_TYPES[0];
    const payload = getNavigationPayload(place, selectedVehicle);
    if (!payload) {
      return;
    }
    navigation.navigate('SelectRide', payload);
  };

  const pickupInfo = getPickupInfo();
  const selectedVehicleIndex = Math.max(
    0,
    HOME_VEHICLE_TYPES.findIndex(v => v.id === selectedVehicleId),
  );
  const canSwipeToMoreVehicles =
    selectedVehicleIndex < HOME_VEHICLE_TYPES.length - 1;

  return (
    <View style={styles.container}>
      <View style={styles.mapContainer}>
        <ReliableMapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          initialRegion={{
            latitude: currentCoords?.latitude ?? 28.6139,
            longitude: currentCoords?.longitude ?? 77.209,
            latitudeDelta: 0.015,
            longitudeDelta: 0.015,
          }}
          showsUserLocation={false}
          showsMyLocationButton={false}
          showsCompass={false}
          onRegionChangeComplete={handleMapRegionChangeComplete}>
          {/* User location - Google Maps style blue dot with direction cone */}
          {nearbyRiders.map((rider, index) => {
            const coordinate = toMapCoordinate(
              rider.currentLatitude,
              rider.currentLongitude,
            );
            if (!coordinate) return null;
            const mapVehicle = getMapVehicle(
              normalizeVehicleId(rider.vehicleType),
            );
            return (
              <Marker
                key={`${rider.id || 'nearby'}-${index}`}
                coordinate={coordinate}
                anchor={{x: 0.5, y: 0.5}}
                flat
                tracksViewChanges={false}>
                <Image
                  source={mapVehicle.source}
                  style={styles.nearbyVehicleMarker}
                  resizeMode="contain"
                />
              </Marker>
            );
          })}
          {currentCoords && (
            <>
              {/* Direction cone - light blue fan showing heading */}
              <Marker
                coordinate={currentCoords}
                anchor={{x: 0.5, y: 0.5}}
                flat
                rotation={heading}
                tracksViewChanges={true}>
                <View style={styles.directionContainer}>
                  <View style={styles.directionCone} />
                </View>
              </Marker>
              {/* Accuracy circle */}
              <Circle
                center={currentCoords}
                radius={40}
                fillColor="rgba(66,133,244,0.1)"
                strokeColor="rgba(66,133,244,0.25)"
                strokeWidth={1}
              />
              {/* Blue dot */}
              <Marker
                coordinate={currentCoords}
                anchor={{x: 0.5, y: 0.5}}
                flat
                tracksViewChanges={false}>
                <View style={styles.blueDotOuter}>
                  <View style={styles.blueDotInner} />
                </View>
              </Marker>
            </>
          )}
        </ReliableMapView>

        {/* Fixed center pin for pickup (Rapido style) - only in pin mode */}
        {pickupMode === 'pin' && (
          <View
            style={[
              styles.fixedPinContainer,
              {top: height / 2 - 48, left: width / 2 - 16},
            ]}
            pointerEvents="none">
            <View style={styles.fixedPinShadow} />
            <View style={styles.fixedPin}>
              <View style={styles.fixedPinHead} />
              <View style={styles.fixedPinStick} />
            </View>
          </View>
        )}

        {/* Pin address badge - shows when in pin mode */}
        {pickupMode === 'pin' && (
          <View style={[styles.pinAddressBadge, {top: height / 2 + 12}]}>
            <View style={styles.pinAddressDot} />
            <Text style={styles.pinAddressText} numberOfLines={1}>
              {pinGeocoding
                ? 'Getting address...'
                : pinAddress || 'Move map to set pickup'}
            </Text>
          </View>
        )}

        {/* Header overlay on map */}
        <View style={[styles.headerOverlay, { top: Math.max(insets.top + 10, 40) }]}>
          <TouchableOpacity
            style={styles.profileBtn}
            onPress={() => navigation.navigate('Profile')}>
            {user?.profilePhoto ? (
              <View style={styles.profilePhotoCircle} />
            ) : (
              <User size={22} color={colors.text} />
            )}
          </TouchableOpacity>
          <View style={styles.locationBadge}>
            <View
              style={[
                styles.locationDot,
                pickupMode === 'pin' && {backgroundColor: '#3B82F6'},
              ]}
            />
            <Text style={styles.locationText} numberOfLines={1}>
              {loading ? 'Locating...' : pickupInfo.address}
            </Text>
          </View>
        </View>

        {activeBooking?.id ? (
          <AnimatedPressable
            style={[styles.ongoingRideBtn, { top: Math.max(insets.top + 10, 40) + 64 }]}
            onPress={() => {
              const status = String(activeBooking.status || '').toUpperCase();
              if (status === 'BIDDING' || status === 'PENDING') {
                navigation.navigate('UserBids', {
                  rideId: String(activeBooking.id),
                  from: activeBooking.pickupAddress || '',
                  to: activeBooking.dropAddress || '',
                  maxFare: Number(
                    activeBooking.userEnteredAmount ||
                      activeBooking.estimatedFare ||
                      0,
                  ),
                  vehicleType: activeBooking.vehicleType || 'Bike',
                  distanceKm: Number(activeBooking.estimatedDistance || 0),
                  biddingEndTime:
                    activeBooking.biddingEndTimeUtc ??
                    activeBooking.biddingEndTime ??
                    null,
                });
                return;
              }
              navigation.navigate('UserTracking', {
                rideId: String(activeBooking.id),
                from: activeBooking.pickupAddress || '',
                to: activeBooking.dropAddress || '',
                maxFare: Number(
                  activeBooking.finalFare ||
                    activeBooking.userEnteredAmount ||
                    activeBooking.estimatedFare ||
                    0,
                ),
              });
            }}>
            <PulseDot color={colors.onAccent} size={8} />
            <Route size={15} color={colors.onAccent} strokeWidth={2.8} style={{marginLeft: 8}} />
            <Text style={styles.ongoingRideText}>
              {['BIDDING', 'PENDING'].includes(
                String(activeBooking.status || '').toUpperCase(),
              )
                ? 'Finding Captain'
                : 'Live Ride'}
            </Text>
          </AnimatedPressable>
        ) : null}

        {/* Map action buttons — bottom right */}
        <View style={[styles.mapActions, { bottom: Math.max(insets.bottom + 16, 16) }]}>
          {/* Toggle pickup mode button */}
          <TouchableOpacity
            style={[
              styles.mapActionBtn,
              pickupMode === 'pin' && styles.mapActionBtnActive,
            ]}
            onPress={handleTogglePickupMode}>
            <MapPin
              size={20}
              color={pickupMode === 'pin' ? '#000' : colors.text}
              strokeWidth={2.5}
            />
          </TouchableOpacity>
          {/* Recenter button */}
          <TouchableOpacity
            style={[styles.mapActionBtn, {marginTop: 10}]}
            onPress={handleRecenter}>
            {pickupMode === 'pin' ? (
              <LocateFixed size={20} color="#3B82F6" strokeWidth={2.5} />
            ) : (
              <Crosshair size={20} color={colors.text} strokeWidth={2.5} />
            )}
          </TouchableOpacity>
        </View>

        {loading && (
          <View style={styles.mapLoader}>
            <ActivityIndicator size="small" color={colors.accent} />
          </View>
        )}
      </View>

      <Animated.View
        style={[
          styles.sheet,
          {
            height: maxSheetHeight, 
            transform: [{translateY: sheetTranslateY}],
            paddingBottom: Math.max(insets.bottom, 16)
          },
        ]}>
        <CardGradient radius={32} />
        <View {...sheetPanResponder.panHandlers} style={styles.sheetDragZone}>
          <View style={styles.sheetHandle} />
        </View>
        <Text style={styles.sheetEyebrow}>Select service</Text>
        <Text style={styles.sheetTitle}>Choose your Flux</Text>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          style={styles.vehicleCarouselScroll}
          contentContainerStyle={styles.vehicleCarousel}
          snapToInterval={width - 40}
          decelerationRate="fast"
          onMomentumScrollEnd={handleVehicleScrollEnd}>
          {HOME_VEHICLE_TYPES.map(vehicle => {
            const active = selectedVehicleId === vehicle.id;
            return (
              <TouchableOpacity
                key={vehicle.id}
                activeOpacity={0.9}
                onPress={() => {
                  setSelectedVehicleId(vehicle.id);
                  setShowSearch(true);
                }}
                style={[
                  styles.vehicleHeroCard,
                  {width: width - 40},
                  active && styles.vehicleHeroCardActive,
                ]}>
                <View style={styles.vehicleGlow} />
                <Image
                  source={getVehicleImage(vehicle.id)}
                  style={styles.vehicleHeroImage}
                  resizeMode="contain"
                />
                <View style={styles.vehicleHeroTextWrap}>
                  <Text style={styles.vehicleHeroTitle}>{vehicle.label}</Text>
                  <Text style={styles.vehicleHeroSubtitle}>
                    {vehicle.desc} · {vehicle.etaMin} min away
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        {canSwipeToMoreVehicles && (
          <View style={styles.vehicleSwipeHint}>
            <Text style={styles.vehicleSwipeHintText}>
              Swipe right for more vehicles
            </Text>
            <ArrowRight size={16} color={colors.textMute} />
          </View>
        )}
        <AnimatedPressable
          style={styles.searchBar}
          onPress={() => setShowSearch(true)}>
          <View style={styles.searchIconPill}>
            <Search size={17} color={colors.onAccent} strokeWidth={2.8} />
          </View>
          <Text style={styles.searchPlaceholder}>Where are we heading?</Text>
          <ArrowRight size={18} color={colors.accent} strokeWidth={2.5} />
        </AnimatedPressable>
        {sheetExpanded && popularPlaces.length > 0 && (
          <View style={styles.nearbySection}>
            <View style={styles.nearbyHeader}>
              <Text style={styles.nearbyTitle}>Popular nearby</Text>
              <Text style={styles.nearbyHint}>
                Tap place, then choose vehicle
              </Text>
            </View>
            <ScrollView
              style={styles.nearbyList}
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled>
              {popularPlaces.slice(0, 5).map(place => (
                <TouchableOpacity
                  key={place.id}
                  activeOpacity={0.85}
                  style={styles.nearbyItem}
                  onPress={() => setQuickPlace(place)}>
                  <View style={styles.nearbyIcon}>
                    <MapPin size={16} color={colors.onAccent} />
                  </View>
                  <View style={styles.nearbyTextWrap}>
                    <Text style={styles.nearbyName} numberOfLines={1}>
                      {place.name}
                    </Text>
                    <Text style={styles.nearbyAddress} numberOfLines={1}>
                      {place.address}
                    </Text>
                  </View>
                  <ArrowRight size={16} color={colors.textMute} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </Animated.View>

      <Modal
        visible={!!quickPlace}
        transparent
        animationType="fade"
        onRequestClose={() => setQuickPlace(null)}>
        <View style={styles.quickModalBackdrop}>
          <View style={styles.quickModalCard}>
            <Text style={styles.quickModalTitle}>Choose vehicle</Text>
            <Text style={styles.quickModalSubtitle} numberOfLines={2}>
              {quickPlace?.name}
            </Text>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickVehicleCarousel}
              snapToInterval={width - 40}
              decelerationRate="fast">
              {HOME_RIDE_VEHICLE_TYPES.map(vehicle => (
                <TouchableOpacity
                  key={vehicle.id}
                  activeOpacity={0.9}
                  style={[styles.vehicleHeroCard, {width: width - 40}]}
                  onPress={() => handleQuickVehicleSelect(vehicle)}>
                  <View style={styles.vehicleGlow} />
                  <Image
                    source={getVehicleImage(vehicle.id)}
                    style={styles.vehicleHeroImage}
                    resizeMode="contain"
                  />
                  <View style={styles.vehicleHeroTextWrap}>
                    <Text style={styles.vehicleHeroTitle}>{vehicle.label}</Text>
                    <Text style={styles.vehicleHeroSubtitle}>
                      {vehicle.desc} · {vehicle.etaMin} min away
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={styles.quickCancelBtn}
              onPress={() => setQuickPlace(null)}>
              <Text style={styles.quickCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Full-screen search overlay */}
      {showSearch && (
        <View style={styles.searchOverlay}>
          <View style={styles.searchHeader}>
            <TouchableOpacity
              onPress={() => {
                setShowSearch(false);
                setSearchText('');
                setActiveSearchField('drop');
              }}
              style={styles.closeBtn}>
              <X size={26} color={colors.text} />
            </TouchableOpacity>
            <Text style={styles.searchTitle}>Search</Text>
          </View>
          <View style={styles.searchInputs}>
            <View
              style={[
                styles.inputRow,
                activeSearchField === 'pickup' && {
                  borderColor: colors.success,
                },
              ]}>
              <View style={[styles.dot, {backgroundColor: '#22C55E'}]} />
              <TextInput
                style={styles.textIn}
                placeholder="Pickup location..."
                placeholderTextColor={colors.textMute}
                value={
                  activeSearchField === 'pickup'
                    ? pickupSearchText
                    : pickupInfo.address
                }
                onFocus={() => {
                  setActiveSearchField('pickup');
                  setPickupSearchText(pickupInfo.address);
                  setSearchResults([]);
                }}
                onChangeText={text => {
                  setActiveSearchField('pickup');
                  setPickupSearchText(text);
                }}
              />
              {activeSearchField === 'pickup' && pickupSearchText.length > 0 && (
                <TouchableOpacity onPress={() => setPickupSearchText('')}>
                  <X size={16} color={colors.textMute} />
                </TouchableOpacity>
              )}
            </View>
            <View
              style={[
                styles.inputRow,
                activeSearchField === 'drop' && {
                  borderColor: colors.accent,
                },
              ]}>
              <View style={[styles.dot, {backgroundColor: '#EF4444'}]} />
              <TextInput
                style={styles.textIn}
                placeholder="Where to?"
                placeholderTextColor={colors.textMute}
                value={searchText}
                onFocus={() => {
                  setActiveSearchField('drop');
                  setSearchResults([]);
                }}
                onChangeText={text => {
                  setActiveSearchField('drop');
                  setSearchText(text);
                }}
                autoFocus
              />
              {searchText.length > 0 && (
                <TouchableOpacity onPress={() => setSearchText('')}>
                  <X size={16} color={colors.textMute} />
                </TouchableOpacity>
              )}
            </View>
            <View style={{flexDirection: 'row', gap: 8, marginBottom: 4}}>
              <TouchableOpacity
                style={styles.quickChip}
                onPress={() => {
                  setPickupMode('pin');
                  setPinCoords(DEFAULT_MAP_COORDINATE);
                  setPinAddress(DEFAULT_LOCATION_LABEL);
                  setPickupSearchText(DEFAULT_LOCATION_LABEL);
                  animateToCoords(DEFAULT_MAP_COORDINATE);
                  setActiveSearchField('drop');
                  setSearchResults([]);
                }}>
                <MapPin size={13} color={colors.accentText} />
                <Text style={styles.quickChipText}>IGI Airport</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickChip}
                onPress={() => {
                  setPickupMode('current');
                  setPickupSearchText(currentLocation);
                  if (currentCoords) {
                    animateToCoords(currentCoords);
                  } else {
                    void initializeLocation();
                  }
                  setActiveSearchField('drop');
                  setSearchResults([]);
                }}>
                <LocateFixed size={13} color={colors.success} />
                <Text style={styles.quickChipText}>Use GPS</Text>
              </TouchableOpacity>
            </View>
          </View>
          <ScrollView
            style={styles.results}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {searchLoading ? (
              <ActivityIndicator
                color={colors.accent}
                style={{marginTop: 40}}
              />
            ) : (
              searchResults.map(place => (
                <TouchableOpacity
                  key={place.id}
                  style={styles.resultItem}
                  onPress={() => {
                    if (activeSearchField === 'pickup') {
                      const nextCoords = {
                        latitude: place.latitude,
                        longitude: place.longitude,
                      };
                      setPickupMode('pin');
                      setPinCoords(nextCoords);
                      setPinAddress(place.address);
                      setPickupSearchText(place.address);
                      animateToCoords(nextCoords);
                      setActiveSearchField('drop');
                      setSearchResults([]);
                    } else {
                      setShowSearch(false);
                      setActiveSearchField('drop');
                      handleSelectPlace(place);
                    }
                  }}>
                  <View style={styles.resultIcon}>
                    <MapPin
                      size={18}
                      color={
                        activeSearchField === 'pickup'
                          ? colors.success
                          : colors.textMute
                      }
                    />
                  </View>
                  <View style={{flex: 1}}>
                    <Text style={styles.resultName}>{place.name}</Text>
                    <Text style={styles.resultAddr} numberOfLines={2}>
                      {place.address}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
            {!searchLoading &&
              activeQuery.trim().length < 2 &&
              popularPlaces.map(place => (
                <TouchableOpacity
                  key={place.id}
                  style={styles.resultItem}
                  onPress={() => {
                    if (activeSearchField === 'pickup') {
                      const nextCoords = {
                        latitude: place.latitude,
                        longitude: place.longitude,
                      };
                      setPickupMode('pin');
                      setPinCoords(nextCoords);
                      setPinAddress(place.address);
                      setPickupSearchText(place.address);
                      animateToCoords(nextCoords);
                      setActiveSearchField('drop');
                      setSearchResults([]);
                    } else {
                      setShowSearch(false);
                      handleSelectPlace(place);
                    }
                  }}>
                  <View style={styles.resultIcon}>
                    <Clock size={18} color={colors.textMute} />
                  </View>
                  <View style={{flex: 1}}>
                    <Text style={styles.resultName}>{place.name}</Text>
                    <Text style={styles.resultAddr} numberOfLines={2}>
                      {place.address}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
};

const createStyles = (colors: ThemeColors, isDark: boolean) => StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.bg},
  mapContainer: {...StyleSheet.absoluteFillObject, overflow: 'hidden'},

  // Google Maps style blue dot
  blueDotOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 6,
  },
  blueDotInner: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#4285F4',
  },
  nearbyVehicleMarker: {
    width: 42,
    height: 42,
    backgroundColor: 'transparent',
  },

  // Direction cone
  directionContainer: {
    width: 80,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  directionCone: {
    width: 0,
    height: 0,
    borderLeftWidth: 18,
    borderRightWidth: 18,
    borderBottomWidth: 40,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: 'rgba(66,133,244,0.28)',
    borderRadius: 4,
    marginBottom: 16,
  },

  // Fixed center pin (Rapido style)
  fixedPinContainer: {position: 'absolute', alignItems: 'center', zIndex: 20},
  fixedPin: {alignItems: 'center'},
  fixedPinHead: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#10B981',
    borderWidth: 4,
    borderColor: 'white',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 3},
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  fixedPinStick: {
    width: 3,
    height: 16,
    backgroundColor: '#374151',
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    marginTop: -2,
  },
  fixedPinShadow: {
    position: 'absolute',
    bottom: -6,
    width: 12,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },

  // Pin address badge
  pinAddressBadge: {
    position: 'absolute',
    left: 20,
    right: 20,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 3},
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 20,
  },
  pinAddressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
    marginRight: 10,
  },
  pinAddressText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },

  headerOverlay: {
    position: 'absolute',
    top: 50,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 10,
  },
  profileBtn: {
    backgroundColor: isDark ? 'rgba(16, 18, 26, 0.92)' : 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: isDark ? colors.borderStrong : colors.border,
    padding: 12,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 6},
    shadowOpacity: isDark ? 0.45 : 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  profilePhotoCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.accent,
  },
  locationBadge: {
    flex: 1,
    marginLeft: 10,
    backgroundColor: isDark ? 'rgba(16, 18, 26, 0.92)' : 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: isDark ? colors.borderStrong : colors.border,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 6},
    shadowOpacity: isDark ? 0.45 : 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  locationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.success,
    marginRight: 10,
  },
  locationText: {fontSize: 13, fontWeight: '700', color: colors.text, flex: 1},
  ongoingRideBtn: {
    position: 'absolute',
    top: 118,
    right: 16,
    zIndex: 11,
    backgroundColor: colors.accent,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: colors.accent,
    shadowOffset: {width: 0, height: 6},
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 10,
  },
  ongoingRideText: {
    color: colors.onAccent,
    fontSize: 11.5,
    fontWeight: '900',
    marginLeft: 6,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },

  // Map action buttons
  mapActions: {position: 'absolute', bottom: 16, right: 16},
  mapActionBtn: {
    backgroundColor: isDark ? 'rgba(16, 18, 26, 0.92)' : 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: isDark ? colors.borderStrong : colors.border,
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 6},
    shadowOpacity: isDark ? 0.45 : 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  mapActionBtnActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },

  mapLoader: {position: 'absolute', bottom: 16, left: 16},
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 30,
    backgroundColor: 'transparent',
    overflow: 'hidden',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: -8},
    shadowOpacity: 0.55,
    shadowRadius: 20,
    elevation: 20,
  },
  sheetHandle: {
    width: 44,
    height: 5,
    backgroundColor: colors.borderStrong,
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetDragZone: {
    paddingTop: 4,
    paddingBottom: 2,
    alignItems: 'center',
  },
  sheetEyebrow: {
    fontSize: 11,
    fontWeight: '900',
    color: colors.accent,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  vehicleCarouselScroll: {
    height: 134,
    maxHeight: 134,
  },
  vehicleCarousel: {
    paddingVertical: 2,
  },
  vehicleHeroCard: {
    height: 128,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  vehicleHeroCardActive: {
    borderColor: colors.accent,
    backgroundColor: 'rgba(245, 183, 0, 0.08)',
  },
  vehicleGlow: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(245, 183, 0, 0.16)',
    left: -38,
    top: -26,
  },
  vehicleHeroImage: {
    width: 128,
    height: 96,
    marginRight: 12,
  },
  vehicleHeroTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  vehicleHeroTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.text,
  },
  vehicleHeroSubtitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSub,
    marginTop: 6,
  },
  vehicleSwipeHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -2,
    marginBottom: 2,
  },
  vehicleSwipeHintText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textMute,
    marginRight: 6,
  },
  nearbySection: {
    marginTop: 2,
    paddingBottom: 16,
  },
  nearbyHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  nearbyTitle: {fontSize: 16, fontWeight: '900', color: colors.text},
  nearbyHint: {fontSize: 11, fontWeight: '700', color: colors.textMute},
  nearbyList: {maxHeight: 180},
  nearbyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  nearbyIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  nearbyTextWrap: {flex: 1, minWidth: 0},
  nearbyName: {fontSize: 13, fontWeight: '900', color: colors.text},
  nearbyAddress: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMute,
    marginTop: 2,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgElevated,
    borderWidth: 1.5,
    borderColor: colors.accentBorder,
    borderRadius: 18,
    paddingHorizontal: 10,
    paddingVertical: 9,
    marginBottom: 10,
  },
  searchIconPill: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchPlaceholder: {
    flex: 1,
    marginLeft: 12,
    fontSize: 15.5,
    color: colors.text,
    fontWeight: '700',
  },
  serviceGrid: {flexDirection: 'row', justifyContent: 'space-between'},
  serviceItem: {alignItems: 'center'},
  serviceIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  serviceImg: {width: 46, height: 46},
  serviceLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: colors.textSub,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  quickModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  quickModalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 30,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickModalTitle: {fontSize: 24, fontWeight: '900', color: colors.text},
  quickModalSubtitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSub,
    marginTop: 6,
    marginBottom: 16,
  },
  quickVehicleCarousel: {
    paddingVertical: 2,
  },
  quickCancelBtn: {
    marginTop: 14,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: colors.surfaceAlt,
  },
  quickCancelText: {fontSize: 14, fontWeight: '900', color: colors.textSub},
  searchOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.bg,
    zIndex: 100,
    paddingTop: 52,
  },
  searchHeader: {
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  closeBtn: {padding: 8, marginLeft: -8, marginRight: 8},
  searchTitle: {fontSize: 22, fontWeight: '900', color: colors.text},
  searchInputs: {paddingHorizontal: 20, marginBottom: 8},
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  dot: {width: 8, height: 8, borderRadius: 4, marginRight: 12},
  inputFixed: {
    flex: 1,
    height: 46,
    lineHeight: 46,
    color: colors.textSub,
    fontWeight: '700',
    fontSize: 15,
  },
  textIn: {
    flex: 1,
    height: 46,
    color: colors.text,
    fontWeight: '700',
    fontSize: 15,
  },
  results: {paddingHorizontal: 20},
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  resultIcon: {
    backgroundColor: colors.surfaceAlt,
    padding: 10,
    borderRadius: 12,
    marginRight: 14,
  },
  resultName: {fontSize: 15, fontWeight: '800', color: colors.text},
  resultAddr: {
    fontSize: 13,
    color: colors.textMute,
    fontWeight: '600',
    marginTop: 2,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textSub,
  },
});;

export default HomeScreen;
