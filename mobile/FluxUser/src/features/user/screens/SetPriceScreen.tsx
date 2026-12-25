import React, {useState} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import {
  ArrowLeft,
  Plus,
  Minus,
  Edit3,
  Sparkles,
  ArrowRight,
} from 'lucide-react-native';
import {createRideRequest} from '../../../services/rideService';
import {ThemeColors} from '../../../theme';
import {useTheme, useThemedStyles} from '../../../context/ThemeContext';
import CardGradient from '../../../components/CardGradient';
import {safeErrorMessage} from '../../../utils/safeErrorMessage';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {
  AnimatedPressable,
  FadeSlideIn,
} from '../../../components/MotionPrimitives';
import {showFluxAlert} from '../../../context/AlertContext';

const QUICK_INCREMENTS = [10, 20, 30];

const SetPriceScreen = ({navigation, route}: any) => {
  const {colors, isDark} = useTheme();
  const styles = useThemedStyles(createStyles);
  const {pickup, drop, distanceKm, pickupCoords, dropCoords, vehicle} =
    route.params;
  const insets = useSafeAreaInsets();

  const vehicleId = String(vehicle?.id || '').toLowerCase();
  const vehicleLabel = vehicle?.label || vehicle?.name || 'Auto';
  const serviceType = vehicleId === 'parcel' ? 'PARCEL' : 'RIDE';

  const vehicleBaseMin = Number(vehicle?.baseMin) || 100;
  const vehicleBasePerKm = vehicleBaseMin / 18;
  const baseFare = Math.max(Math.round(vehicleBasePerKm * distanceKm), 30);
  const [userAmount, setUserAmount] = useState(baseFare);
  const [manualInput, setManualInput] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pressed, setPressed] = useState(false);

  const handleQuickIncrement = (amount: number) => {
    setUserAmount(prev => prev + amount);
    setShowManualInput(false);
  };

  const handleDecrement = () => {
    setUserAmount(prev => Math.max(baseFare, prev - 10));
  };

  const handleManualSubmit = () => {
    const amount = parseInt(manualInput, 10);
    if (amount && amount >= baseFare) {
      setUserAmount(amount);
      setShowManualInput(false);
      setManualInput('');
    } else {
      showFluxAlert({
        title: 'Minimum Fare Required',
        message: `Please enter an offer of at least ₹${baseFare} for this route.`,
        variant: 'warning',
      });
    }
  };

  const handleFindRiders = async () => {
    if (!pickupCoords || !dropCoords) {
      showFluxAlert({
        title: 'Missing Coordinates',
        message: 'Location coordinates are missing. Please re-select pickup and drop.',
        variant: 'error',
      });
      return;
    }

    if (userAmount < baseFare) {
      showFluxAlert({
        title: 'Offer Too Low',
        message: `Your offer must be at least ₹${baseFare}.`,
        variant: 'warning',
      });
      return;
    }

    try {
      if (pressed) {
        return;
      }
      setPressed(true);
      setLoading(true);
      const result = await createRideRequest({
        pickupLocation: {
          latitude: pickupCoords.latitude,
          longitude: pickupCoords.longitude,
          address: pickup,
        },
        dropLocation: {
          latitude: dropCoords.latitude,
          longitude: dropCoords.longitude,
          address: drop,
        },
        serviceType,
        vehicleType: vehicleLabel,
        userEnteredAmount: userAmount,
        distanceKm,
      });

      const rideId = result?.rideId ?? null;
      if (!rideId) {
        showFluxAlert({
          title: 'Booking Error',
          message: 'Booking created but server did not return a booking ID.',
          variant: 'error',
        });
        setPressed(false);
        return;
      }

      try {
        await new Promise<void>(resolve => setTimeout(resolve, 150));
        navigation.replace('UserBids', {
          rideId: String(rideId),
          from: pickup,
          to: drop,
          maxFare: userAmount,
          vehicleType: vehicleLabel,
          distanceKm,
          biddingEndTime: result?.biddingEndTime ?? null,
        });
      } catch (navError) {
        console.error('Navigation error to UserBids:', navError);
        showFluxAlert({
          title: 'Navigation Error',
          message: 'Unable to open live bids screen.',
          variant: 'error',
        });
      } finally {
        setPressed(false);
      }
    } catch (error: any) {
      console.error('Create ride failed:', error);
      setPressed(false);
      showFluxAlert({
        title: 'Request Failed',
        message: safeErrorMessage(error, 'Failed to create ride request'),
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, {paddingTop: Math.max(insets.top + 8, 20)}]}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Home'))}>
          <ArrowLeft size={22} color={colors.text} strokeWidth={2.5} />
        </TouchableOpacity>
        <View style={{alignItems: 'center'}}>
          <Text style={styles.headerEyebrow}>NAME YOUR FARE</Text>
          <Text style={styles.headerTitle}>Set Your Price</Text>
        </View>
        <View style={{width: 44}} />
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{paddingBottom: 130}}>
        <FadeSlideIn delay={0} style={styles.section}>
          <Text style={styles.label}>YOUR OFFER · {vehicleLabel.toUpperCase()}</Text>
          <View style={styles.offerCard}>
            <CardGradient
              radius={28}
              from="#1C2133"
              to="#0D1018"
              glow={colors.accent}
              borderOpacity={0.35}
            />
            <View style={styles.offerTopRow}>
              <AnimatedPressable
                onPress={handleDecrement}
                disabled={userAmount <= baseFare}
                style={[
                  styles.stepperBtn,
                  userAmount <= baseFare && {opacity: 0.35},
                ]}>
                <Minus size={20} color={colors.text} strokeWidth={2.8} />
              </AnimatedPressable>
              <View style={{alignItems: 'center'}}>
                <Text style={styles.offerAmount}>₹{userAmount}</Text>
                <Text style={styles.offerLabel}>
                  Captains will bid around this price
                </Text>
              </View>
              <AnimatedPressable
                onPress={() => handleQuickIncrement(10)}
                style={[styles.stepperBtn, styles.stepperBtnAccent]}>
                <Plus size={20} color={colors.onAccent} strokeWidth={2.8} />
              </AnimatedPressable>
            </View>
            <View style={styles.minRow}>
              <Text style={styles.minText}>Base minimum · ₹{baseFare}</Text>
              <Text style={styles.minText}>{distanceKm} km</Text>
            </View>
          </View>
        </FadeSlideIn>

        <FadeSlideIn delay={80} style={styles.section}>
          <Text style={styles.label}>BOOST OFFER FOR FASTER PICKUP</Text>
          <View style={styles.quickButtons}>
            {QUICK_INCREMENTS.map(amount => (
              <AnimatedPressable
                key={amount}
                style={styles.quickButton}
                onPress={() => handleQuickIncrement(amount)}>
                <Plus size={15} color={colors.accent} strokeWidth={2.8} />
                <Text style={styles.quickButtonText}>₹{amount}</Text>
              </AnimatedPressable>
            ))}
          </View>
        </FadeSlideIn>

        <FadeSlideIn delay={150} style={styles.section}>
          <AnimatedPressable
            style={styles.manualButton}
            onPress={() => setShowManualInput(!showManualInput)}>
            <Edit3 size={17} color={colors.accent} />
            <Text style={styles.manualButtonText}>
              {showManualInput ? 'Hide Custom Input' : 'Enter Custom Amount'}
            </Text>
          </AnimatedPressable>

          {showManualInput && (
            <View style={styles.manualInputContainer}>
              <TextInput
                style={styles.manualInput}
                placeholder={`Min ₹${baseFare}`}
                placeholderTextColor={colors.textMute}
                keyboardType="number-pad"
                value={manualInput}
                onChangeText={setManualInput}
              />
              <AnimatedPressable
                style={styles.manualSubmitButton}
                onPress={handleManualSubmit}>
                <Text style={styles.manualSubmitText}>Apply</Text>
              </AnimatedPressable>
            </View>
          )}
        </FadeSlideIn>

        <FadeSlideIn delay={210} style={styles.infoBox}>
          <Sparkles size={18} color={colors.accent} style={{marginTop: 1}} />
          <Text style={styles.infoText}>
            Competitive offers attract nearby captains faster — you stay in
            control and choose the exact rider & bid you prefer.
          </Text>
        </FadeSlideIn>
      </ScrollView>

      <View
        style={[
          styles.footer,
          {paddingBottom: Math.max(insets.bottom + 8, 20)},
        ]}>
        <AnimatedPressable
          style={[styles.createButton, loading && {opacity: 0.6}]}
          onPress={handleFindRiders}
          disabled={loading}>
          {loading ? (
            <ActivityIndicator color={colors.onAccent} />
          ) : (
            <View style={styles.createButtonInner}>
              <Text style={styles.createButtonText}>
                Find Captains · ₹{userAmount}
              </Text>
              <ArrowRight
                size={18}
                color={colors.onAccent}
                strokeWidth={2.8}
              />
            </View>
          )}
        </AnimatedPressable>
      </View>
    </View>
  );
};

const createStyles = (colors: ThemeColors, isDark: boolean) => StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.bg},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerEyebrow: {
    fontSize: 10,
    fontWeight: '900',
    color: colors.accent,
    letterSpacing: 1.5,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.text,
    marginTop: 2,
  },
  content: {flex: 1, paddingHorizontal: 20},
  section: {marginTop: 24},
  label: {
    fontSize: 11,
    fontWeight: '900',
    color: colors.textMute,
    letterSpacing: 1.4,
    marginBottom: 12,
  },
  offerCard: {
    backgroundColor: 'transparent',
    borderRadius: 28,
    padding: 22,
    overflow: 'hidden',
  },
  offerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepperBtn: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: colors.surfaceHigh,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnAccent: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  offerAmount: {
    fontSize: 48,
    fontWeight: '900',
    color: colors.accent,
    letterSpacing: -1,
  },
  offerLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textSub,
    marginTop: 4,
  },
  minRow: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  minText: {fontSize: 12.5, fontWeight: '700', color: colors.textMute},
  quickButtons: {flexDirection: 'row', gap: 10},
  quickButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.surface,
    paddingVertical: 15,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  quickButtonText: {fontSize: 15.5, fontWeight: '800', color: colors.text},
  manualButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    paddingVertical: 15,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  manualButtonText: {fontSize: 14, fontWeight: '700', color: colors.textSub},
  manualInputContainer: {flexDirection: 'row', gap: 10, marginTop: 12},
  manualInput: {
    flex: 1,
    backgroundColor: colors.bgElevated,
    borderWidth: 1.5,
    borderColor: colors.accentBorder,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  manualSubmitButton: {
    backgroundColor: colors.accent,
    paddingHorizontal: 22,
    borderRadius: 14,
    justifyContent: 'center',
  },
  manualSubmitText: {fontSize: 14, fontWeight: '900', color: colors.onAccent},
  infoBox: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: 18,
    padding: 16,
    marginTop: 22,
  },
  infoText: {
    flex: 1,
    fontSize: 13.5,
    color: colors.textSub,
    lineHeight: 20,
    fontWeight: '500',
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: isDark ? 'rgba(16, 18, 26, 0.96)' : 'rgba(255, 255, 255, 0.96)',
    paddingHorizontal: 20,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  createButton: {
    backgroundColor: colors.accent,
    paddingVertical: 17,
    borderRadius: 18,
    alignItems: 'center',
    shadowColor: colors.accent,
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 10,
  },
  createButtonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.onAccent,
    letterSpacing: 0.3,
  },
});;

export default SetPriceScreen;
