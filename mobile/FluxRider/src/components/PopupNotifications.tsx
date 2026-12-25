import React, {useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {
  X,
  Bell,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from 'lucide-react-native';
import {useNotification} from '../context/NotificationContext';
import {useTheme, useThemedStyles} from '../context/ThemeContext';
import CardGradient from './CardGradient';

const AUTO_DISMISS_MS = 4500;

const NotificationItem: React.FC<{
  id: string;
  title: string;
  body: string;
  type?: 'info' | 'success' | 'warning' | 'error';
  onPress?: () => void;
}> = ({id, title, body, type = 'info', onPress}) => {
  const {colors, isDark} = useTheme();
  const styles = useThemedStyles((c, dark) =>
    StyleSheet.create({
    container: {
      overflow: 'hidden',
      borderRadius: 20,
      borderWidth: 1,
      backgroundColor: c.surface,
      shadowOffset: {width: 0, height: 10},
      shadowOpacity: dark ? 0.35 : 0.14,
      shadowRadius: 18,
      elevation: 14,
      marginBottom: 10,
    },
    tapArea: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 13,
    },
    iconBadge: {
      width: 40,
      height: 40,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    content: {
      flex: 1,
    },
    title: {
      fontSize: 14,
      fontWeight: '800',
      color: c.text,
      letterSpacing: -0.1,
      marginBottom: 2,
    },
    body: {
      fontSize: 12.5,
      fontWeight: '500',
      color: c.textSub,
      lineHeight: 17,
    },
    closeButton: {
      width: 28,
      height: 28,
      borderRadius: 10,
      backgroundColor: dark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)',
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 8,
    },
    progressTrack: {
      height: 2.5,
      width: '100%',
      backgroundColor: dark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)',
    },
    progressFill: {
      height: '100%',
    },
  }),
  );
  const {hideNotification} = useNotification();
  const translateY = useRef(new Animated.Value(-110)).current;
  const scale = useRef(new Animated.Value(0.92)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(1)).current;
  const dismissedRef = useRef(false);

  const dismiss = () => {
    if (dismissedRef.current) {
      return;
    }
    dismissedRef.current = true;
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: -110,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 0.94,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start(() => hideNotification(id));
  };

  useEffect(() => {
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        damping: 16,
        stiffness: 180,
      }),
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        damping: 16,
        stiffness: 180,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start();

    Animated.timing(progress, {
      toValue: 0,
      duration: AUTO_DISMISS_MS,
      useNativeDriver: false,
    }).start();

    const timer = setTimeout(dismiss, AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const palette = (() => {
    switch (type) {
      case 'success':
        return {
          accent: colors.success,
          soft: colors.successSoft,
          icon: <CheckCircle2 size={20} color={colors.success} strokeWidth={2.4} />,
        };
      case 'error':
        return {
          accent: colors.danger,
          soft: colors.dangerSoft,
          icon: <XCircle size={20} color={colors.danger} strokeWidth={2.4} />,
        };
      case 'warning':
        return {
          accent: colors.warning,
          soft: colors.warningSoft,
          icon: <AlertTriangle size={20} color={colors.warning} strokeWidth={2.4} />,
        };
      default:
        return {
          accent: colors.accent,
          soft: colors.accentSoft,
          icon: <Bell size={20} color={colors.accent} strokeWidth={2.4} />,
        };
    }
  })();

  const progressWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        {
          borderColor: `${palette.accent}55`,
          shadowColor: palette.accent,
          transform: [{translateY}, {scale}],
          opacity,
        },
      ]}>
      <CardGradient
        radius={20}
        from={isDark ? '#1B2030' : '#FFFFFF'}
        to={isDark ? '#0D1018' : '#F8FAFC'}
        glow={palette.accent}
        borderOpacity={isDark ? 0.45 : 0.35}
      />
      <TouchableOpacity
        style={styles.tapArea}
        activeOpacity={0.85}
        onPress={() => {
          onPress?.();
          dismiss();
        }}>
        <View style={[styles.iconBadge, {backgroundColor: palette.soft}]}>
          {palette.icon}
        </View>
        <View style={styles.content}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {!!body && (
            <Text style={styles.body} numberOfLines={2}>
              {body}
            </Text>
          )}
        </View>
        <TouchableOpacity
          style={styles.closeButton}
          hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}
          onPress={dismiss}>
          <X size={16} color={colors.textMute} />
        </TouchableOpacity>
      </TouchableOpacity>
      <View style={styles.progressTrack}>
        <Animated.View
          style={[
            styles.progressFill,
            {backgroundColor: palette.accent, width: progressWidth},
          ]}
        />
      </View>
    </Animated.View>
  );
};

export const PopupNotifications: React.FC = () => {
  const {notifications} = useNotification();
  const insets = useSafeAreaInsets();

  if (notifications.length === 0) {
    return null;
  }

  return (
    <View
      style={[styles.wrapper, {paddingTop: Math.max(insets.top + 8, 20)}]}
      pointerEvents="box-none">
      {notifications.map(notification => (
        <NotificationItem
          key={notification.id}
          id={notification.id}
          title={notification.title}
          body={notification.body}
          type={notification.type}
          onPress={notification.onPress}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9999,
    paddingHorizontal: 14,
  },
});

export default PopupNotifications;
