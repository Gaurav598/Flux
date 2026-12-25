import React, {useMemo} from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from 'react-native';
import {Marker, Polyline} from 'react-native-maps';
import ReliableMapView from '../../../components/ReliableMapView';
import {getDrivingRoute} from '../../../services/directionsService';
import {VEHICLE_TYPES} from '../../../data/mockData';
import {ArrowLeft, Navigation, Clock, ArrowRight} from 'lucide-react-native';
import {getVehicleImage, ThemeColors} from '../../../theme';
import {useTheme, useThemedStyles} from '../../../context/ThemeContext';
import CardGradient from '../../../components/CardGradient';
import {
  AnimatedPressable,
  FadeSlideIn,
} from '../../../components/MotionPrimitives';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {toMapCoordinate} from '../../../utils/mapCoordinates';

const {height} = Dimensions.get('window');

const PARCEL_VEHICLE = {
  id: 'parcel',
  label: 'Parcel',
  icon: '📦',
  baseMin: 80,
  baseMax: 160,
  etaMin: 18,
  desc: 'Delivery',
};

const SelectRideScreen = ({navigation, route}: any) => {
  const {colors, isDark} = useTheme();
  const styles = useThemedStyles(createStyles);
  const {pickup, drop, distanceKm, pickupCoords: rawPickup, dropCoords: rawDrop, vehicle} =
    route.params;
  const insets = useSafeAreaInsets();

  const [routeCoords, setRouteCoords] = React.useState<any[]>([]);
  const [routeDurationMinutes, setRouteDurationMinutes] = React.useState<number | null>(null);
  const pickupCoords = useMemo(
    () => toMapCoordinate(rawPickup?.latitude, rawPickup?.longitude),
    [rawPickup?.latitude, rawPickup?.longitude],
  );
  const dropCoords = useMemo(
    () => toMapCoordinate(rawDrop?.latitude, rawDrop?.longitude),
    [rawDrop?.latitude, rawDrop?.longitude],
  );

  React.useEffect(() => {
    if (pickupCoords && dropCoords) {
      getDrivingRoute(pickupCoords, dropCoords).then(res => {
        setRouteCoords(res?.coordinates || []);
        setRouteDurationMinutes(res?.durationMin ?? null);
      });
    }
  }, [dropCoords, pickupCoords]);

  const selectedVehicle = useMemo(() => {
    if (vehicle?.id) {
      return vehicle;
    }
    return VEHICLE_TYPES[0] || PARCEL_VEHICLE;
  }, [vehicle]);

  const getBaseFareForVehicle = (selected: any) => {
    const perKm = Number(selected?.baseMin || 100) / 18;
    return Math.max(Math.round(perKm * distanceKm), 30);
  };

  const baseFare = getBaseFareForVehicle(selectedVehicle);

  const handleConfirmVehicle = () => {
    if (!pickupCoords || !dropCoords) return;
    navigation.navigate('SetPrice', {
      pickup,
      drop,
      distanceKm,
      pickupCoords,
      dropCoords,
      vehicle: selectedVehicle,
      maxFare: baseFare + 80,
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.mapContainer}>
        {pickupCoords && dropCoords ? (
          <ReliableMapView
            style={StyleSheet.absoluteFill}
            initialRegion={{
              latitude: (pickupCoords.latitude + dropCoords.latitude) / 2,
              longitude: (pickupCoords.longitude + dropCoords.longitude) / 2,
              latitudeDelta:
                Math.abs(pickupCoords.latitude - dropCoords.latitude) * 1.8,
              longitudeDelta:
                Math.abs(pickupCoords.longitude - dropCoords.longitude) * 1.8,
            }}>
            <Marker coordinate={pickupCoords} title="Pickup">
              <View style={styles.pickupMarker}>
                <View style={styles.pickupMarkerDot} />
              </View>
            </Marker>
            <Marker coordinate={dropCoords} title="Drop">
              <View style={styles.dropMarker}>
                <View style={styles.dropMarkerDot} />
              </View>
            </Marker>
            {routeCoords.length > 0 && (
              <Polyline
                coordinates={routeCoords}
                strokeWidth={5}
                strokeColor={colors.accent}
              />
            )}
          </ReliableMapView>
        ) : (
          <View style={styles.loaderContainer}>
            <Text style={styles.statText}>
              Pickup or destination coordinates are unavailable.
            </Text>
          </View>
        )}
      </View>

      <View style={[styles.headerOverlay, { top: Math.max(insets.top, 20) }]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Home'))}>
          <ArrowLeft size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <View style={styles.overlayContainer}>
        <FadeSlideIn delay={40} style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 20) + 10 }]}>
          <CardGradient radius={32} from="#171B28" to="#0B0D14" glow={colors.accent} borderOpacity={0.22} />
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetEyebrow}>SELECTED SERVICE</Text>
          <Text style={styles.sheetTitle}>Confirm your Flux</Text>

          <View style={styles.routeCard}>
            <View style={styles.routeRow}>
              <View style={[styles.routeDot, styles.pickupDot]} />
              <Text style={styles.routeText} numberOfLines={1}>
                {pickup}
              </Text>
            </View>
            <View style={styles.routeLine} />
            <View style={styles.routeRow}>
              <View style={[styles.routeDot, styles.dropDot]} />
              <Text style={styles.routeText} numberOfLines={1}>
                {drop}
              </Text>
            </View>
            <View style={styles.routeStats}>
              <Navigation size={14} color={colors.textSub} />
              <Text style={styles.statText}>{distanceKm} km</Text>
              <View style={styles.statDivider} />
              <Clock size={14} color={colors.textSub} />
              <Text style={styles.statText}>
                {routeDurationMinutes !== null
                  ? `${Math.ceil(routeDurationMinutes)} min`
                  : 'Route unavailable'}
              </Text>
            </View>
          </View>

          <View style={styles.vehicleCard}>
            <CardGradient radius={28} />
            <View style={styles.vehicleGlow} />
            <Image
              source={getVehicleImage(selectedVehicle.id)}
              style={styles.vehicleImage}
              resizeMode="contain"
            />
            <View style={styles.vehicleInfo}>
              <Text style={styles.vehicleLabel}>{selectedVehicle.label}</Text>
              <Text style={styles.vehicleDesc} numberOfLines={2}>
                {selectedVehicle.desc} · {selectedVehicle.etaMin} min away
              </Text>
              <Text style={styles.vehiclePrice}>
                Estimated from ₹{baseFare}
              </Text>
            </View>
          </View>

          <View style={styles.footer}>
            <AnimatedPressable
              style={[
                styles.confirmBtn,
                (!pickupCoords || !dropCoords) && {opacity: 0.5},
              ]}
              disabled={!pickupCoords || !dropCoords}
              onPress={handleConfirmVehicle}>
              <View style={styles.confirmBtnInner}>
                <Text style={styles.confirmBtnText}>
                  Continue with {selectedVehicle.label}
                </Text>
                <ArrowRight size={18} color={colors.onAccent} strokeWidth={2.8} />
              </View>
            </AnimatedPressable>
          </View>
        </FadeSlideIn>
      </View>
    </View>
  );
};

const createStyles = (colors: ThemeColors, isDark: boolean) => StyleSheet.create({
  container: {flex: 1, position: 'relative'},
  mapContainer: {...StyleSheet.absoluteFillObject},
  loaderContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
  headerOverlay: {position: 'absolute', left: 20, zIndex: 10},
  backButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  overlayContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: height * 0.65, // Increased from 0.58 to 0.65 to fit content properly
    zIndex: 5,
  },
  sheet: {
    flex: 1,
    backgroundColor: 'transparent',
    overflow: 'hidden',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 20,
    paddingTop: 14,
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: -10},
    shadowOpacity: 0.55,
    shadowRadius: 24,
  },
  sheetHandle: {
    width: 48,
    height: 5,
    backgroundColor: colors.borderStrong,
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 16,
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
    fontSize: 26,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -0.5,
    marginBottom: 16,
  },
  routeCard: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 18,
  },
  routeRow: {flexDirection: 'row', alignItems: 'center'},
  routeDot: {width: 10, height: 10, borderRadius: 5, marginRight: 14},
  pickupDot: {backgroundColor: colors.success},
  dropDot: {backgroundColor: colors.danger},
  routeText: {flex: 1, fontSize: 15, fontWeight: '700', color: colors.text},
  routeLine: {
    width: 2,
    height: 18,
    backgroundColor: colors.borderStrong,
    marginLeft: 4,
    marginVertical: 4,
  },
  routeStats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceHigh,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 14,
  },
  statText: {
    marginLeft: 8,
    fontSize: 13,
    fontWeight: '900',
    color: colors.textSub,
  },
  statDivider: {
    width: 1,
    height: 12,
    backgroundColor: colors.borderStrong,
    marginHorizontal: 12,
  },
  vehicleCard: {
    minHeight: 150,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: colors.accentBorder,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    backgroundColor: 'transparent',
  },
  vehicleGlow: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(245, 183, 0, 0.16)',
    left: -26,
    top: -28,
  },
  vehicleImage: {width: 128, height: 100, marginRight: 10},
  vehicleInfo: {flex: 1},
  vehicleLabel: {fontSize: 24, fontWeight: '900', color: colors.text},
  vehicleDesc: {
    fontSize: 13,
    color: colors.textSub,
    fontWeight: '600',
    marginTop: 6,
  },
  vehiclePrice: {
    fontSize: 15.5,
    color: colors.accent,
    fontWeight: '900',
    marginTop: 12,
  },
  footer: {paddingTop: 18, paddingBottom: 10},
  confirmBtn: {
    backgroundColor: colors.accent,
    borderRadius: 18,
    paddingVertical: 17,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.accent,
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  confirmBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  confirmBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.onAccent,
    letterSpacing: 0.3,
  },
  pickupMarker: {
    backgroundColor: '#22C55E',
    padding: 4,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: 'white',
  },
  pickupMarkerDot: {
    width: 6,
    height: 6,
    backgroundColor: 'white',
    borderRadius: 3,
  },
  dropMarker: {
    backgroundColor: '#EF4444',
    padding: 4,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: 'white',
  },
  dropMarkerDot: {
    width: 6,
    height: 6,
    backgroundColor: 'white',
    borderRadius: 3,
  },
});;

export default SelectRideScreen;
