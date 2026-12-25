import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  ScrollView,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ArrowLeft} from 'lucide-react-native';
import api from '../config/api';
import {ThemeColors} from '../theme';
import {useTheme, useThemedStyles} from '../context/ThemeContext';
import {showFluxAlert} from '../context/AlertContext';

const OTPEntryScreen = ({route, navigation}: any) => {
  const {colors, isDark} = useTheme();
  const styles = useThemedStyles(createStyles);
  const {bookingId} = route.params;
  const [otp, setOtp] = useState('');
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

  const handleVerifyOTP = async () => {
    if (otp.length !== 4) {
      showFluxAlert({
        title: 'Invalid OTP',
        message: 'Please enter the 4-digit boarding OTP from the passenger.',
        variant: 'warning',
      });
      return;
    }

    setLoading(true);
    try {
      await api.post(`/bookings/${bookingId}/verify-otp`, null, {
        params: {otp},
      });

      showFluxAlert({
        title: 'Trip Started',
        message: 'OTP verified! Navigate safely to the destination.',
        variant: 'success',
        buttons: [
          {
            text: 'Open Tracking',
            onPress: () => navigation.replace('RideTracking', {bookingId}),
          },
        ],
      });
    } catch (error: any) {
      showFluxAlert({
        title: 'Incorrect OTP',
        message:
          error.response?.data?.message || 'Invalid OTP. Please try again.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => { if (navigation.canGoBack()) { navigation.goBack(); } }}
          style={styles.backBtn}>
          <ArrowLeft size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Enter OTP</Text>
      </View>

      <KeyboardAvoidingView
        style={{flex: 1}}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            keyboardHeight > 0 && {
              paddingTop: 20,
              paddingBottom: keyboardHeight + 24,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.iconContainer}>
            <Text style={styles.iconText}>🔐</Text>
          </View>

          <Text style={styles.title}>Verify with User</Text>
          <Text style={styles.subtitle}>
            Ask the user for the 4-digit OTP displayed on their screen
          </Text>

          <View style={styles.otpContainer}>
            <TextInput
              style={styles.otpInput}
              value={otp}
              onChangeText={text =>
                setOtp(text.replace(/[^0-9]/g, '').slice(0, 4))
              }
              keyboardType="number-pad"
              maxLength={4}
              placeholder="0000"
              placeholderTextColor={colors.textMute}
              autoFocus
            />
          </View>

          <TouchableOpacity
            style={[
              styles.verifyBtn,
              (!otp || otp.length !== 4) && styles.verifyBtnDisabled,
            ]}
            onPress={handleVerifyOTP}
            disabled={loading || !otp || otp.length !== 4}>
            {loading ? (
              <ActivityIndicator color={colors.onAccent} />
            ) : (
              <Text style={styles.verifyBtnText}>Verify & Start Ride</Text>
            )}
          </TouchableOpacity>

          <Text style={styles.helpText}>
            The OTP ensures you're picking up the correct passenger
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, isDark: boolean) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.surfaceAlt,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    marginLeft: 15,
    color: colors.text,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingTop: 28,
    paddingBottom: 32,
    alignItems: 'center',
  },
  iconContainer: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.surfaceAlt,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  iconText: {
    fontSize: 50,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: colors.text,
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textSub,
    textAlign: 'center',
    marginBottom: 40,
    lineHeight: 22,
  },
  otpContainer: {
    width: '100%',
    marginBottom: 30,
  },
  otpInput: {
    width: '100%',
    height: 80,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 20,
    fontSize: 40,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 20,
    color: colors.text,
    backgroundColor: colors.surfaceAlt,
  },
  verifyBtn: {
    width: '100%',
    height: 56,
    backgroundColor: colors.accent,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  verifyBtnDisabled: {
    backgroundColor: colors.surfaceAlt,
  },
  verifyBtnText: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.onAccent,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  helpText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMute,
    textAlign: 'center',
    lineHeight: 20,
  },
});;

export default OTPEntryScreen;
