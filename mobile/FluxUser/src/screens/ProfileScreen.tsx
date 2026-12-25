import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useSelector, useDispatch} from 'react-redux';
import {RootState, AppDispatch} from '../store';
import {logout} from '../store/slices/authSlice';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  MapPin,
  Bell,
  HelpCircle,
  LogOut,
  ChevronRight,
  Settings,
  ShieldCheck,
  ArrowLeft,
  Sparkles,
} from 'lucide-react-native';
import {useNavigation} from '@react-navigation/native';
import {ThemeColors} from '../theme';
import {useTheme, useThemedStyles} from '../context/ThemeContext';
import CardGradient from '../components/CardGradient';
import ThemeSelector from '../components/ThemeSelector';
import {openPrivacyPolicy, openSupportEmail} from '../utils/legalLinks';
import {
  AnimatedPressable,
  FadeSlideIn,
} from '../components/MotionPrimitives';
import {showFluxAlert} from '../context/AlertContext';

const ProfileScreen = () => {
  const {colors, isDark} = useTheme();
  const styles = useThemedStyles(createStyles);
  const dispatch = useDispatch<AppDispatch>();
  const {user} = useSelector((state: RootState) => state.auth);
  const navigation = useNavigation<any>();

  const handleLogout = () => {
    showFluxAlert({
      title: 'Sign out of Flux?',
      message: 'You will need to verify your mobile number to sign back in.',
      variant: 'confirm',
      buttons: [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.clear();
            dispatch(logout());
          },
        },
      ],
    });
  };

  const menuItems = [
    {
      icon: MapPin,
      label: 'My Bookings',
      subtitle: 'History, receipts & active rides',
      color: colors.info,
      onPress: () => navigation.navigate('MyBookings'),
    },
    {
      icon: Bell,
      label: 'Notifications',
      subtitle: 'Alerts, bids & ride updates',
      color: colors.accent,
      onPress: () => navigation.navigate('Notifications'),
    },
    {
      icon: Settings,
      label: 'Preferences',
      subtitle: 'App notifications & experience',
      color: colors.textSub,
      onPress: () =>
        showFluxAlert({
          title: 'Preferences',
          message: 'Additional app preferences are coming in the next update.',
          variant: 'info',
        }),
    },
    {
      icon: ShieldCheck,
      label: 'Privacy Policy',
      subtitle: 'Data security & legal terms',
      color: colors.success,
      onPress: openPrivacyPolicy,
    },
    {
      icon: HelpCircle,
      label: 'Help & Support',
      subtitle: 'Contact Flux rider support team',
      color: '#A78BFA',
      onPress: () => openSupportEmail('Flux Support Request'),
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={{flex: 1}}
        contentContainerStyle={{paddingBottom: 40}}
        showsVerticalScrollIndicator={false}>
        {/* Top Hero Card */}
        <FadeSlideIn delay={0} style={styles.heroWrap}>
          <CardGradient
            radius={40}
            from="#1A1F2E"
            to="#0D1018"
            glow={colors.accent}
            borderOpacity={0.28}
          />
          <View style={styles.heroTopBar}>
            <TouchableOpacity
              onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Home'))}
              style={styles.backBtn}>
              <ArrowLeft size={20} color={colors.text} strokeWidth={2.5} />
            </TouchableOpacity>
            <View style={styles.memberBadge}>
              <Sparkles size={12} color={colors.accent} />
              <Text style={styles.memberBadgeText}>FLUX MEMBER</Text>
            </View>
            <View style={{width: 40}} />
          </View>

          <View style={styles.avatarWrap}>
            {user?.profilePhoto ? (
              <Image
                source={{uri: user.profilePhoto}}
                style={styles.avatarImage}
              />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>
                  {user?.name?.charAt(0).toUpperCase() || 'U'}
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.name}>{user?.name || 'Flux User'}</Text>
          <View style={styles.phonePill}>
            <Text style={styles.phoneText}>
              {user?.phone || '+91 00000 00000'}
            </Text>
          </View>
        </FadeSlideIn>

        {/* Menu Section */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>APPEARANCE</Text>
          <View style={{marginBottom: 22}}>
            <ThemeSelector />
          </View>

          <Text style={styles.sectionLabel}>ACCOUNT & SUPPORT</Text>

          {menuItems.map((item, idx) => (
            <FadeSlideIn key={item.label} delay={60 + idx * 45}>
              <AnimatedPressable
                onPress={item.onPress}
                accessibilityRole={
                  item.label === 'Privacy Policy' ? 'link' : 'button'
                }
                accessibilityLabel={item.label}
                accessibilityHint={
                  item.label === 'Privacy Policy'
                    ? 'Opens the published Flux privacy policy in your browser'
                    : undefined
                }
                style={styles.menuCard}>
                <CardGradient radius={22} />
                <View
                  style={[
                    styles.menuIconWrap,
                    {backgroundColor: `${item.color}1C`},
                  ]}>
                  <item.icon size={20} color={item.color} strokeWidth={2.4} />
                </View>
                <View style={styles.menuCopy}>
                  <Text style={styles.menuTitle}>{item.label}</Text>
                  <Text style={styles.menuSub}>{item.subtitle}</Text>
                </View>
                <ChevronRight
                  size={18}
                  color={colors.textMute}
                  strokeWidth={2.5}
                />
              </AnimatedPressable>
            </FadeSlideIn>
          ))}

          <FadeSlideIn delay={310}>
            <AnimatedPressable onPress={handleLogout} style={styles.logoutCard}>
              <View style={styles.logoutIconWrap}>
                <LogOut size={20} color={colors.danger} strokeWidth={2.4} />
              </View>
              <View style={styles.menuCopy}>
                <Text style={styles.logoutTitle}>Logout Session</Text>
                <Text style={styles.logoutSub}>
                  Disconnect account on this device
                </Text>
              </View>
              <ChevronRight
                size={18}
                color={colors.danger}
                strokeWidth={2.5}
              />
            </AnimatedPressable>
          </FadeSlideIn>
        </View>

        <View style={styles.footer}>
          <Text style={styles.versionText}>FLUX MOBILITY · v1.0.1</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, isDark: boolean) => StyleSheet.create({
  container: {flex: 1, backgroundColor: colors.bg},
  heroWrap: {
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    borderRadius: 40,
    alignItems: 'center',
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  heroTopBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  memberBadgeText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: colors.accent,
    letterSpacing: 1.4,
  },
  avatarWrap: {
    padding: 4,
    borderRadius: 38,
    borderWidth: 2,
    borderColor: colors.accentBorder,
    marginBottom: 14,
  },
  avatarImage: {width: 96, height: 96, borderRadius: 32},
  avatarFallback: {
    width: 96,
    height: 96,
    borderRadius: 32,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 38,
    fontWeight: '900',
    color: colors.onAccent,
  },
  name: {
    fontSize: 26,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -0.5,
  },
  phonePill: {
    marginTop: 10,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  phoneText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.textSub,
    letterSpacing: 0.8,
  },
  section: {paddingHorizontal: 18, paddingTop: 26},
  sectionLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: colors.textMute,
    letterSpacing: 1.5,
    marginBottom: 14,
    marginLeft: 4,
  },
  menuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderRadius: 22,
    marginBottom: 11,
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  menuIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  menuCopy: {flex: 1},
  menuTitle: {fontSize: 15.5, fontWeight: '800', color: colors.text},
  menuSub: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textMute,
    marginTop: 2,
  },
  logoutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderRadius: 22,
    marginTop: 10,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  logoutIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: 'rgba(244, 63, 94, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  logoutTitle: {fontSize: 15.5, fontWeight: '800', color: colors.danger},
  logoutSub: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(244, 63, 94, 0.78)',
    marginTop: 2,
  },
  footer: {alignItems: 'center', marginTop: 24},
  versionText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.textFaint,
    letterSpacing: 3,
  },
});;

export default ProfileScreen;
