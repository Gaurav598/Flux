import React, {useState, useEffect} from 'react';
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
  Image,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {launchImageLibrary} from 'react-native-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useDispatch, useSelector} from 'react-redux';
import {loginSuccess} from '../../../store/slices/authSlice';
import {RootState, AppDispatch} from '../../../store';
import api from '../../../config/api';
import {USER_PROFILE_KEY} from '../../../constants/storageKeys';
import {User, Camera, Phone, Sparkles, ArrowRight} from 'lucide-react-native';
import {ThemeColors} from '../../../theme';
import {useTheme, useThemedStyles} from '../../../context/ThemeContext';
import {openPrivacyPolicy} from '../../../utils/legalLinks';
import CardGradient from '../../../components/CardGradient';
import {AmbientGlowBackdrop} from '../../../components/FluxLogo';
import {
  AnimatedPressable,
  FadeSlideIn,
} from '../../../components/MotionPrimitives';
import {showFluxAlert} from '../../../context/AlertContext';

const RegisterScreen = () => {
  const {colors, isDark} = useTheme();
  const styles = useThemedStyles(createStyles);
  const dispatch = useDispatch<AppDispatch>();
  const {pendingToken, pendingUserId, pendingPhone, pendingRefreshToken} =
    useSelector((s: RootState) => s.auth);

  const [fullName, setFullName] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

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

  const pickPhoto = async () => {
    const result = await launchImageLibrary({
      mediaType: 'photo',
      quality: 0.8,
      maxWidth: 800,
      maxHeight: 800,
    });
    if (!result.didCancel && result.assets && result.assets[0]?.uri) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  const uploadPhoto = async (uri: string): Promise<string | null> => {
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('file', {
        uri,
        type: 'image/jpeg',
        name: 'profile.jpg',
      } as any);
      const response = await api.post('/upload/profile-photo', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: `Bearer ${pendingToken}`,
        },
      });
      return typeof response.data === 'string' ? response.data : null;
    } catch {
      console.warn('Photo upload failed, continuing without photo');
      return null;
    } finally {
      setUploading(false);
    }
  };

  const handleRegister = async () => {
    if (!fullName.trim() || fullName.trim().length < 2) {
      showFluxAlert({
        title: 'Name Required',
        message: 'Please enter your full name (at least 2 characters).',
        variant: 'warning',
      });
      return;
    }
    setLoading(true);
    try {
      let profilePhotoUrl: string | null = null;
      if (photoUri) {
        profilePhotoUrl = await uploadPhoto(photoUri);
      }

      await api.post(
        '/user/complete-profile',
        {fullName: fullName.trim(), profilePhotoUrl: profilePhotoUrl || ''},
        {headers: {Authorization: `Bearer ${pendingToken}`}},
      );

      const userPayload = {
        id: pendingUserId!,
        name: fullName.trim(),
        phone: pendingPhone!,
        profilePhoto: profilePhotoUrl || undefined,
        role: 'user' as const,
      };

      await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(userPayload));
      dispatch(
        loginSuccess({
          user: userPayload,
          token: pendingToken!,
          refreshToken: pendingRefreshToken || undefined,
        }),
      );
    } catch (error: any) {
      showFluxAlert({
        title: 'Registration Failed',
        message: error.response?.data?.message || 'Unable to complete profile',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <AmbientGlowBackdrop variant="user" />
      <KeyboardAvoidingView
        style={{flex: 1}}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            keyboardOpen && {paddingTop: 18, paddingBottom: keyboardHeight + 24},
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <FadeSlideIn delay={0} style={[styles.header, keyboardOpen && {marginBottom: 14}]}>
            <View style={styles.badge}>
              <Sparkles size={13} color={colors.accent} />
              <Text style={styles.badgeText}>FINAL STEP</Text>
            </View>
            <Text style={styles.title}>Complete your profile</Text>
            <Text style={styles.subtitle}>
              Personalize your Flux account so captains recognize you on pickup.
            </Text>
          </FadeSlideIn>

          <FadeSlideIn delay={90} style={styles.card}>
            <CardGradient
              radius={28}
              from="#1A1E2D"
              to="#0E111A"
              glow={colors.accent}
              borderOpacity={0.25}
            />

            <TouchableOpacity
              onPress={pickPhoto}
              activeOpacity={0.85}
              style={styles.photoContainer}>
              {photoUri ? (
                <Image source={{uri: photoUri}} style={styles.photo} />
              ) : (
                <View style={styles.photoPlaceholder}>
                  <User size={42} color={colors.textMute} />
                </View>
              )}
              <View style={styles.cameraBtn}>
                <Camera size={16} color={colors.onAccent} strokeWidth={2.5} />
              </View>
            </TouchableOpacity>
            <Text style={styles.photoHint}>
              Tap to add a profile photo (optional)
            </Text>

            <View style={styles.inputWrapper}>
              <Text style={styles.label}>FULL NAME *</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter your full name"
                placeholderTextColor={colors.textMute}
                value={fullName}
                onChangeText={setFullName}
                autoCapitalize="words"
                autoFocus
              />
            </View>

            <View style={styles.infoBox}>
              <Phone size={16} color={colors.accent} />
              <Text style={styles.infoText}>{pendingPhone}</Text>
            </View>

            <AnimatedPressable
              onPress={handleRegister}
              disabled={loading || uploading}
              style={[styles.btn, (loading || uploading) && {opacity: 0.6}]}>
              {loading || uploading ? (
                <ActivityIndicator color={colors.onAccent} />
              ) : (
                <View style={styles.btnInner}>
                  <Text style={styles.btnText}>
                    {uploading ? 'Uploading...' : 'Start Riding'}
                  </Text>
                  <ArrowRight
                    size={18}
                    color={colors.onAccent}
                    strokeWidth={2.8}
                  />
                </View>
              )}
            </AnimatedPressable>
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
    paddingTop: 40,
    paddingBottom: 32,
  },
  header: {alignItems: 'center', marginBottom: 24},
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 14,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: colors.accent,
    letterSpacing: 1.4,
  },
  title: {
    fontSize: 30,
    fontWeight: '900',
    color: colors.text,
    marginBottom: 8,
    textAlign: 'center',
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 14.5,
    color: colors.textSub,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 21,
  },
  card: {
    borderRadius: 28,
    padding: 22,
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  photoContainer: {alignSelf: 'center', marginBottom: 8, position: 'relative'},
  photo: {
    width: 108,
    height: 108,
    borderRadius: 36,
    borderWidth: 3,
    borderColor: colors.accent,
  },
  photoPlaceholder: {
    width: 108,
    height: 108,
    borderRadius: 36,
    backgroundColor: colors.bgElevated,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBtn: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    backgroundColor: colors.accent,
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.surface,
  },
  photoHint: {
    textAlign: 'center',
    color: colors.textMute,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 24,
  },
  inputWrapper: {marginBottom: 14},
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textMute,
    letterSpacing: 1.3,
    marginBottom: 8,
  },
  input: {
    backgroundColor: colors.bgElevated,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    paddingHorizontal: 18,
    paddingVertical: 15,
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.bgElevated,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
    marginBottom: 22,
    borderWidth: 1,
    borderColor: colors.border,
  },
  infoText: {fontSize: 14.5, color: colors.textSub, fontWeight: '700'},
  btn: {
    backgroundColor: colors.accent,
    borderRadius: 16,
    paddingVertical: 17,
    alignItems: 'center',
    shadowColor: colors.accent,
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  btnInner: {flexDirection: 'row', alignItems: 'center', gap: 8},
  btnText: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.onAccent,
    letterSpacing: 0.4,
  },
  privacyLink: {
    alignSelf: 'center',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    marginTop: 14,
  },
  privacyLinkText: {
    fontSize: 13.5,
    color: colors.textSub,
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
});;

export default RegisterScreen;
