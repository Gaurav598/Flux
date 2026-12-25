import React, {useEffect} from 'react';
import {View, Text, StyleSheet, Platform} from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {useSelector} from 'react-redux';
import {RootState} from '../store';
import {Home, ListOrdered, Wallet, User} from 'lucide-react-native';
import {useTheme, useThemedStyles} from '../context/ThemeContext';

import {
  NotificationProvider,
  useNotification,
} from '../context/NotificationContext';
import {setupNotificationListeners} from '../services/notificationService';
import PopupNotifications from '../components/PopupNotifications';

import LoginScreen from '../screens/LoginScreen';
import HomeScreen from '../screens/HomeScreen';
import AvailableBookingsScreen from '../screens/AvailableBookingsScreen';
import MyBidsScreen from '../screens/MyBidsScreen';
import EarningsScreen from '../screens/EarningsScreen';
import DocumentsScreen from '../screens/DocumentsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import RideTrackingScreen from '../screens/RideTrackingScreen';
import OTPEntryScreen from '../screens/OTPEntryScreen';
import ChatScreen from '../screens/ChatScreen';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();
const navigationRef = createNavigationContainerRef<any>();

const handleRiderNotificationOpen = async (remoteMessage: any) => {
  const data = remoteMessage?.data || {};
  const bookingId = String(data.bookingId || '').trim();
  const type = String(data.type || '').toUpperCase();

  if (!navigationRef.isReady()) {
    return;
  }

  if (bookingId) {
    if (type === 'BOOKING_CANCELLED' || type === 'BID_REJECTED') {
      navigationRef.resetRoot({index: 0, routes: [{name: 'Home'}]});
      return;
    }
    if (type === 'NEW_BOOKING') {
      navigationRef.resetRoot({index: 0, routes: [{name: 'AvailableBookings'}]});
      return;
    }

    navigationRef.resetRoot({
      index: 0,
      routes: [{name: 'RideTracking', params: {bookingId: Number(bookingId)}}],
    });
    return;
  }

  navigationRef.resetRoot({index: 0, routes: [{name: 'Notifications'}]});
};

const TabIcon = ({
  icon: Icon,
  focused,
  label,
}: {
  icon: any;
  focused: boolean;
  label: string;
}) => {
  const {colors} = useTheme();
  const styles = useThemedStyles(c =>
    StyleSheet.create({
    tabIconContainer: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconWrapper: {
      width: 46,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 14,
      marginBottom: 4,
    },
    iconWrapperActive: {
      backgroundColor: c.accent,
      shadowColor: c.accent,
      shadowOffset: {width: 0, height: 4},
      shadowOpacity: 0.4,
      shadowRadius: 10,
      elevation: 6,
    },
    tabLabel: {
      fontSize: 10,
      fontWeight: '700',
      color: c.textMute,
      letterSpacing: 0.4,
    },
    tabLabelActive: {
      color: c.accentText,
      fontWeight: '900',
    },
  }),
  );
  return (
    <View style={styles.tabIconContainer}>
      <View style={[styles.iconWrapper, focused && styles.iconWrapperActive]}>
        <Icon
          size={20}
          color={focused ? colors.onAccent : colors.textMute}
          strokeWidth={focused ? 2.6 : 2}
        />
      </View>
      <Text style={[styles.tabLabel, focused && styles.tabLabelActive]}>
        {label}
      </Text>
    </View>
  );
};

const HomeTabs = () => {
  const styles = useThemedStyles((c, isDark) =>
    StyleSheet.create({
    tabBar: {
      backgroundColor: isDark ? 'rgba(16, 18, 26, 0.98)' : 'rgba(255, 255, 255, 0.98)',
      borderTopWidth: 1,
      borderTopColor: isDark ? c.borderStrong : c.border,
      height: Platform.OS === 'ios' ? 88 : 74,
      paddingTop: 10,
      paddingBottom: Platform.OS === 'ios' ? 28 : 12,
      shadowColor: '#000',
      shadowOffset: {width: 0, height: -8},
      shadowOpacity: isDark ? 0.55 : 0.08,
      shadowRadius: 16,
      elevation: 24,
    },
  }),
  );
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: styles.tabBar,
      }}>
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          tabBarIcon: ({focused}) => (
            <TabIcon icon={Home} focused={focused} label="Home" />
          ),
        }}
      />
      <Tab.Screen
        name="BookingsTab"
        component={AvailableBookingsScreen}
        options={{
          tabBarIcon: ({focused}) => (
            <TabIcon icon={ListOrdered} focused={focused} label="Orders" />
          ),
        }}
      />
      <Tab.Screen
        name="EarningsTab"
        component={EarningsScreen}
        options={{
          tabBarIcon: ({focused}) => (
            <TabIcon icon={Wallet} focused={focused} label="Earnings" />
          ),
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{
          tabBarIcon: ({focused}) => (
            <TabIcon icon={User} focused={focused} label="Profile" />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

const NavigationContent = () => {
  const {showNotification} = useNotification();
  const {isAuthenticated, loading} = useSelector(
    (state: RootState) => state.auth,
  );

  const shouldShowPopup = (remoteMessage: any) => {
    const notifType = String(remoteMessage?.data?.type || '').toUpperCase();
    return notifType !== 'OTP_READY' && notifType !== 'RIDER_ARRIVED';
  };

  useEffect(() => {
    const unsubscribe = setupNotificationListeners(
      remoteMessage => {
        if (!shouldShowPopup(remoteMessage)) {
          return;
        }
        showNotification({
          id: remoteMessage.data?.notificationId || remoteMessage.messageId || Math.random().toString(36).substring(7),
          title: remoteMessage.notification?.title || 'New Notification',
          body: remoteMessage.notification?.body || '',
          type: 'info',
          data: remoteMessage.data,
          onPress: () => {
            handleRiderNotificationOpen(remoteMessage);
          },
        });
      },
      remoteMessage => {
        handleRiderNotificationOpen(remoteMessage);
      },
    );

    return () => unsubscribe();
  }, [showNotification]);

  if (loading) {
    return null;
  }

  return (
    <>
      <PopupNotifications />
      <Stack.Navigator screenOptions={{headerShown: false}}>
        {!isAuthenticated ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : (
          <>
            <Stack.Screen name="Home" component={HomeTabs} />
            <Stack.Screen
              name="AvailableBookings"
              component={AvailableBookingsScreen}
              options={{headerShown: false}}
            />
            <Stack.Screen
              name="MyBids"
              component={MyBidsScreen}
              options={{headerShown: false}}
            />
            <Stack.Screen
              name="Earnings"
              component={EarningsScreen}
              options={{headerShown: false}}
            />
            <Stack.Screen
              name="Documents"
              component={DocumentsScreen}
              options={{headerShown: false}}
            />
            <Stack.Screen
              name="Notifications"
              component={NotificationsScreen}
              options={{headerShown: false}}
            />
            <Stack.Screen
              name="RideTracking"
              component={RideTrackingScreen}
              options={{headerShown: false}}
            />
            <Stack.Screen
              name="OTPEntry"
              component={OTPEntryScreen}
              options={{headerShown: false}}
            />
            <Stack.Screen
              name="Chat"
              component={ChatScreen}
              options={{headerShown: false}}
            />
          </>
        )}
      </Stack.Navigator>
    </>
  );
};

const AppNavigator = () => {
  const {colors, isDark} = useTheme();
  const baseTheme = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      background: colors.bg,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      primary: colors.accent,
    },
  };
  return (
    <NavigationContainer ref={navigationRef} theme={navTheme}>
      <NotificationProvider>
        <NavigationContent />
      </NotificationProvider>
    </NavigationContainer>
  );
};

export default AppNavigator;
