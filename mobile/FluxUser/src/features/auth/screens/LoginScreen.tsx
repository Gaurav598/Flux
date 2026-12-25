import React, {useState, useRef, useEffect} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import auth from '@react-native-firebase/auth';
import {useDispatch} from 'react-redux';
import {
  loginSuccess,
  setLoading,
  registrationRequired,
} from '../../../store/slices/authSlice';
import {AppDispatch} from '../../../store';
import api from '../../../config/api';
import {
  TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  USER_PROFILE_KEY,
} from '../../../constants/storageKeys';
import {ChevronLeft, ShieldCheck, ArrowRight} from 'lucide-react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {getFCMToken} from '../../../services/notificationService';
import {ThemeColors} from '../../../theme';
import {useTheme, useThemedStyles} from '../../../context/ThemeContext';
import {openPrivacyPolicy} from '../../../utils/legalLinks';
import CardGradient from '../../../components/CardGradient';
import FluxLogoMark, {
  AmbientGlowBackdrop,
} from '../../../components/FluxLogo';
import {
  AnimatedPressable,
  FadeSlideIn,
} from '../../../components/MotionPrimitives';
import {showFluxAlert} from '../../../context/AlertContext';
import ThemeSelector from '../../../components/ThemeSelector';

const LoginScreen = () => {
  const {colors, isDark} = useTheme();
  const styles = useThemedStyles(createStyles);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoadingState] = useState(false);
  const [phoneFocused, setPhoneFocused] = useState(false);
  const [confirmation, setConfirmation] = useState<any>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const dispatch = useDispatch<AppDispatch>();
  const otpInputRef = useRef<TextInput>(null);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      e => setKeyboardHeight(e.endCoordinates?.height || 0),
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardHeight(0),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const keyboardOpen = keyboardHeight > 0;

  const sendOTP = async () => {
    if (!phone || phone.length !== 10) {
      showFluxAlert({
        title: 'Invalid Phone Number',
        message: 'Please enter a valid 10-digit mobile number to receive your code.',
        variant: 'warning',
      });
      return;
    }
    setLoadingState(true);
    try {
      const confirmationResult = await auth().signInWithPhoneNumber(
        '+91' + phone,
      );
      setConfirmation(confirmationResult);
      setOtpSent(true);
    } catch (error: any) {
      let msg = 'Failed to send OTP';
      if (error.code === 'auth/invalid-phone-number') {
        msg = 'Invalid phone number format';
      } else if (error.code === 'auth/too-many-requests') {
        msg = 'Too many requests. Please try again later';
      } else if (error.message) {
        msg = error.message;
      }
      showFluxAlert({
        title: 'Verification Error',
        message: msg,
        variant: 'error',
      });
    } finally {
      setLoadingState(false);
    }
  };

  const verifyOTP = async () => {
    if (!otp || otp.length !== 6) {
      showFluxAlert({
        title: 'Incomplete Code',
        message: 'Please enter the full 6-digit verification code.',
        variant: 'warning',
      });
      return;
    }
    if (!confirmation) {
      showFluxAlert({
        title: 'Session Expired',
        message: 'Your OTP session expired. Please request a new code.',
        variant: 'warning',
      });
      return;
    }
    setLoadingState(true);
    dispatch(setLoading(true));
    try {
      const userCredential = await confirmation.confirm(otp);
      const idToken = await userCredential.user.getIdToken();
      const response = await api.post('/auth/verify-firebase-token', {
        idToken,
        mobileNumber: `+91${phone}`,
        fullName: `User ${phone.slice(-4)}`,
      });
      const {
        accessToken,
        refreshToken,
        userId,
        isNewUser,
        fullName,
        profilePhotoUrl,
      } = response.data;

      try {
        const fcmToken = await getFCMToken();
        if (fcmToken) {
          await api.post(
            '/user/fcm-token',
            {fcmToken},
            {
              headers: {Authorization: `Bearer ${accessToken}`},
            },
          );
          console.log('FCM token registered successfully');
        }
      } catch (fcmError) {
        console.log('FCM token registration failed:', fcmError);
      }

      if (isNewUser) {
        await AsyncStorage.setItem(TOKEN_KEY, accessToken);
        if (refreshToken) {
          await AsyncStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
        }
        dispatch(
          registrationRequired({
            token: accessToken,
            refreshToken,
            userId: String(userId),
            phone: `+91${phone}`,
          }),
        );
      } else {
        const userPayload = {
          id: String(userId),
          name: fullName || `User ${phone.slice(-4)}`,
          phone: `+91${phone}`,
          profilePhoto: profilePhotoUrl || undefined,
          role: 'user' as const,
        };
        await AsyncStorage.multiSet([
          [TOKEN_KEY, accessToken],
          ...(refreshToken
            ? ([[REFRESH_TOKEN_KEY, refreshToken]] as [string, string][])
            : []),
          [USER_PROFILE_KEY, JSON.stringify(userPayload)],
        ]);
        dispatch(
          loginSuccess({user: userPayload, token: accessToken, refreshToken}),
        );
      }
    } catch (error: any) {
      if (error.code === 'ERR_NETWORK' || !error.response) {
        showFluxAlert({
          title: 'Network Error',
          message: `Cannot connect to the server. ${error.message}`,
          variant: 'error',
        });
      } else {
        const errData = error.response?.data;
        showFluxAlert({
          title: 'Login Failed',
          message: errData?.message || JSON.stringify(errData) || 'Login failed',
          variant: 'error',
        });
      }
    } finally {
      setLoadingState(false);
      dispatch(setLoading(false));
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <AmbientGlowBackdrop variant="user" />

      <KeyboardAvoidingView
        style={{flex: 1}}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[
            styles.content,
            keyboardOpen && styles.contentKeyboardOpen,
            keyboardOpen && {paddingBottom: keyboardHeight + 24},
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {otpSent && (
            <TouchableOpacity
              onPress={() => {
                setOtpSent(false);
                setOtp('');
              }}
              style={[
                styles.backBtn,
                keyboardOpen && styles.backBtnCompact,
              ]}>
              <ChevronLeft size={22} color={colors.text} strokeWidth={2.5} />
            </TouchableOpacity>
          )}

          {!keyboardOpen && (
            <View style={{position: 'absolute', top: 12, right: 20, zIndex: 10}}>
              <ThemeSelector compact />
            </View>
          )}

          <FadeSlideIn
            delay={0}
            style={[
              styles.brandHeader,
              otpSent && styles.brandHeaderOtp,
              keyboardOpen && styles.brandHeaderCompact,
            ]}>
            <View style={styles.brandIconShadow}>
              <FluxLogoMark size={keyboardOpen ? 44 : 52} variant="user" />
            </View>
            <View style={styles.brandPill}>
              <Text style={styles.brandPillText}>FLUX MOBILITY</Text>
            </View>
          </FadeSlideIn>

          <FadeSlideIn
            delay={70}
            style={[styles.header, keyboardOpen && styles.headerCompact]}>
            <Text style={[styles.title, keyboardOpen && styles.titleCompact]}>
              {otpSent ? 'Verify your code' : 'Move at your\nown price.'}
            </Text>
            <Text style={styles.subtitle}>
              {otpSent
                ? `We sent a 6-digit verification code to +91 ${phone}`
                : 'Enter your mobile number to hail bikes, autos, and cabs with live fare bidding.'}
            </Text>
          </FadeSlideIn>

          <FadeSlideIn delay={140} style={styles.card}>
            <CardGradient
              radius={28}
              from="#1A1E2D"
              to="#0E111A"
              glow={colors.accent}
              borderOpacity={0.28}
            />

            {!otpSent ? (
              <>
                <View style={styles.inputContainer}>
                  <Text style={styles.label}>MOBILE NUMBER</Text>
                  <View
                    style={[
                      styles.phoneRow,
                      phoneFocused && styles.phoneRowFocused,
                    ]}>
                    <View style={styles.countryPill}>
                      <Text style={styles.countryCode}>+91</Text>
                    </View>
                    <TextInput
                      style={styles.input}
                      placeholder="98765 43210"
                      placeholderTextColor={colors.textMute}
                      keyboardType="number-pad"
                      maxLength={10}
                      value={phone}
                      onFocus={() => setPhoneFocused(true)}
                      onBlur={() => setPhoneFocused(false)}
                      onChangeText={setPhone}
                    />
                  </View>
                </View>

                <AnimatedPressable
                  onPress={sendOTP}
                  disabled={loading}
                  style={[styles.button, loading && {opacity: 0.6}]}>
                  {loading ? (
                    <ActivityIndicator color={colors.onAccent} />
                  ) : (
                    <View style={styles.buttonInner}>
                      <Text style={styles.buttonText}>Continue with OTP</Text>
                      <ArrowRight
                        size={18}
                        color={colors.onAccent}
                        strokeWidth={2.8}
                      />
                    </View>
                  )}
                </AnimatedPressable>
              </>
            ) : (
              <>
                <View style={styles.inputContainer}>
                  <Text style={styles.label}>6-DIGIT VERIFICATION CODE</Text>
                  <TouchableOpacity
                    activeOpacity={1}
                    onPress={() => otpInputRef.current?.focus()}
                    style={styles.otpContainer}>
                    {Array.from({length: 6}).map((_, i) => {
                      const filled = Boolean(otp[i]);
                      const isCurrent = otp.length === i;
                      return (
                        <View
                          key={i}
                          style={[
                            styles.otpBox,
                            filled && styles.otpBoxFilled,
                            isCurrent && styles.otpBoxActive,
                          ]}>
                          <Text style={styles.otpText}>{otp[i] ?? ''}</Text>
                        </View>
                      );
                    })}
                  </TouchableOpacity>
                  <TextInput
                    ref={otpInputRef}
                    style={styles.hiddenInput}
                    value={otp}
                    onChangeText={setOtp}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoFocus
                  />
                </View>

                <AnimatedPressable
                  onPress={verifyOTP}
                  disabled={loading}
                  style={[styles.button, loading && {opacity: 0.6}]}>
                  {loading ? (
                    <ActivityIndicator color={colors.onAccent} />
                  ) : (
                    <View style={styles.buttonInner}>
                      <Text style={styles.buttonText}>Verify & Enter Flux</Text>
                      <ArrowRight
                        size={18}
                        color={colors.onAccent}
                        strokeWidth={2.8}
                      />
                    </View>
                  )}
                </AnimatedPressable>

                <TouchableOpacity
                  onPress={sendOTP}
                  disabled={loading}
                  style={styles.resendButton}>
                  <Text style={styles.resendText}>
                    Didn't receive code?{' '}
                    <Text style={styles.resendLink}>Resend OTP</Text>
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </FadeSlideIn>

          <FadeSlideIn delay={210} style={styles.trustRow}>
            <ShieldCheck size={15} color={colors.success} />
            <Text style={styles.trustText}>
              Encrypted Firebase phone verification
            </Text>
          </FadeSlideIn>

          <TouchableOpacity
            onPress={openPrivacyPolicy}
            accessibilityRole="link"
            accessibilityLabel="Open Privacy Policy"
            style={styles.privacyLink}>
            <Text style={styles.privacyLinkText}>Privacy Policy</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, isDark: boolean) => StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.bg},
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    justifyContent: 'flex-start',
    paddingTop: 52,
    paddingBottom: 32,
  },
  contentKeyboardOpen: {
    paddingTop: 20,
  },
  backBtn: {
    position: 'absolute',
    top: 12,
    left: 24,
    zIndex: 10,
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnCompact: {
    top: 8,
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 24,
  },
  brandHeaderOtp: {
    marginTop: 24,
  },
  brandHeaderCompact: {
    marginBottom: 14,
  },
  brandIconShadow: {
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 10,
  },
  brandPill: {
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  brandPillText: {
    fontSize: 11,
    fontWeight: '900',
    color: colors.accent,
    letterSpacing: 1.6,
  },
  header: {marginBottom: 26},
  headerCompact: {marginBottom: 16},
  title: {
    fontSize: 34,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -0.8,
    lineHeight: 40,
    marginBottom: 10,
  },
  titleCompact: {
    fontSize: 28,
    lineHeight: 33,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    color: colors.textSub,
    lineHeight: 22,
    fontWeight: '500',
  },
  card: {
    borderRadius: 28,
    padding: 22,
    overflow: 'hidden',
    backgroundColor: 'transparent',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 14},
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 14,
  },
  inputContainer: {marginBottom: 22},
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMute,
    letterSpacing: 1.4,
    marginBottom: 10,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: 16,
    backgroundColor: colors.bgElevated,
    paddingLeft: 8,
  },
  phoneRowFocused: {
    borderColor: colors.accent,
    backgroundColor: colors.surface,
  },
  countryPill: {
    backgroundColor: colors.surfaceHigh,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginRight: 10,
  },
  countryCode: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  input: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    paddingVertical: 15,
    paddingRight: 14,
    letterSpacing: 0.8,
  },
  button: {
    backgroundColor: colors.accent,
    paddingVertical: 17,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.accent,
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.onAccent,
    letterSpacing: 0.3,
  },
  otpContainer: {flexDirection: 'row', justifyContent: 'space-between', gap: 6},
  otpBox: {
    flex: 1,
    height: 58,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgElevated,
  },
  otpBoxActive: {
    borderColor: colors.accent,
  },
  otpBoxFilled: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  otpText: {fontSize: 22, fontWeight: '900', color: colors.text},
  hiddenInput: {position: 'absolute', opacity: 0},
  resendButton: {alignItems: 'center', marginTop: 18},
  resendText: {fontSize: 13.5, color: colors.textSub, fontWeight: '600'},
  resendLink: {color: colors.accent, fontWeight: '800'},
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 22,
  },
  trustText: {
    fontSize: 12.5,
    color: colors.textMute,
    fontWeight: '600',
  },
  privacyLink: {
    alignSelf: 'center',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    marginTop: 8,
  },
  privacyLinkText: {
    fontSize: 13.5,
    color: colors.textSub,
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
});;

export default LoginScreen;
