import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Alert,
} from 'react-native';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
  ShieldAlert,
} from 'lucide-react-native';
import {useTheme, useThemedStyles} from '../context/ThemeContext';
import CardGradient from '../components/CardGradient';

export type FluxAlertVariant = 'info' | 'success' | 'warning' | 'error' | 'confirm';

export interface FluxAlertButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export interface FluxAlertConfig {
  title: string;
  message?: string;
  variant?: FluxAlertVariant;
  buttons?: FluxAlertButton[];
  cancelable?: boolean;
}

interface AlertContextValue {
  showAlert: (config: FluxAlertConfig) => void;
  hideAlert: () => void;
}

const AlertContext = createContext<AlertContextValue | undefined>(undefined);

let globalShowAlert: ((config: FluxAlertConfig) => void) | null = null;

/**
 * Global imperative bridge so services/interceptors can invoke the custom
 * Flux animated modal cleanly (falls back to native Alert if unmounted).
 */
export const showFluxAlert = (config: FluxAlertConfig) => {
  if (globalShowAlert) {
    globalShowAlert(config);
  } else {
    Alert.alert(
      config.title,
      config.message,
      config.buttons?.map(b => ({
        text: b.text,
        style: b.style,
        onPress: b.onPress,
      })),
    );
  }
};

export const FluxAlertProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const {colors, isDark} = useTheme();
  const styles = useThemedStyles((c, dark) =>
    StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: dark ? 'rgba(4, 5, 10, 0.78)' : 'rgba(15, 23, 42, 0.45)',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
    },
    card: {
      width: '100%',
      maxWidth: 360,
      borderRadius: 28,
      borderWidth: 1,
      overflow: 'hidden',
      paddingHorizontal: 24,
      paddingTop: 28,
      paddingBottom: 22,
      alignItems: 'center',
      backgroundColor: c.surface,
      shadowColor: '#000',
      shadowOffset: {width: 0, height: 18},
      shadowOpacity: dark ? 0.65 : 0.18,
      shadowRadius: 30,
      elevation: 24,
    },
    iconRing: {
      width: 60,
      height: 60,
      borderRadius: 22,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
    },
    title: {
      fontSize: 20,
      fontWeight: '900',
      color: c.text,
      textAlign: 'center',
      letterSpacing: -0.3,
      marginBottom: 8,
    },
    message: {
      fontSize: 14,
      fontWeight: '500',
      color: c.textSub,
      textAlign: 'center',
      lineHeight: 21,
      marginBottom: 22,
    },
    actions: {
      width: '100%',
      gap: 10,
    },
    actionsRow: {
      flexDirection: 'row',
    },
    btn: {
      paddingVertical: 14,
      paddingHorizontal: 18,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    btnFlex: {
      flex: 1,
    },
    btnPrimary: {
      backgroundColor: c.accent,
    },
    btnDestructive: {
      backgroundColor: c.danger,
    },
    btnCancel: {
      backgroundColor: c.surfaceAlt,
      borderWidth: 1,
      borderColor: c.borderStrong,
    },
    btnText: {
      fontSize: 14.5,
      fontWeight: '800',
      letterSpacing: 0.2,
    },
    btnTextPrimary: {
      color: c.onAccent,
    },
    btnTextDestructive: {
      color: c.white,
    },
    btnTextCancel: {
      color: c.textSub,
    },
  }),
  );
  const [config, setConfig] = useState<FluxAlertConfig | null>(null);
  const backdrop = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.88)).current;
  const translateY = useRef(new Animated.Value(20)).current;

  const hideAlert = useCallback(() => {
    Animated.parallel([
      Animated.timing(backdrop, {
        toValue: 0,
        duration: 160,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 0.92,
        duration: 160,
        useNativeDriver: true,
      }),
    ]).start(() => setConfig(null));
  }, [backdrop, scale]);

  const showAlert = useCallback(
    (next: FluxAlertConfig) => {
      setConfig(next);
      backdrop.setValue(0);
      scale.setValue(0.88);
      translateY.setValue(20);
      Animated.parallel([
        Animated.timing(backdrop, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          damping: 18,
          stiffness: 240,
          useNativeDriver: true,
        }),
        Animated.spring(translateY, {
          toValue: 0,
          damping: 18,
          stiffness: 240,
          useNativeDriver: true,
        }),
      ]).start();
    },
    [backdrop, scale, translateY],
  );

  useEffect(() => {
    globalShowAlert = showAlert;
    return () => {
      if (globalShowAlert === showAlert) {
        globalShowAlert = null;
      }
    };
  }, [showAlert]);

  const variant = config?.variant || 'info';
  const palette = (() => {
    switch (variant) {
      case 'success':
        return {
          color: colors.success,
          soft: colors.successSoft,
          icon: <CheckCircle2 size={28} color={colors.success} strokeWidth={2.4} />,
        };
      case 'error':
        return {
          color: colors.danger,
          soft: colors.dangerSoft,
          icon: <XCircle size={28} color={colors.danger} strokeWidth={2.4} />,
        };
      case 'warning':
        return {
          color: colors.warning,
          soft: colors.warningSoft,
          icon: <AlertTriangle size={28} color={colors.warning} strokeWidth={2.4} />,
        };
      case 'confirm':
        return {
          color: colors.accent,
          soft: colors.accentSoft,
          icon: <ShieldAlert size={28} color={colors.accent} strokeWidth={2.4} />,
        };
      default:
        return {
          color: colors.info,
          soft: colors.infoSoft,
          icon: <Info size={28} color={colors.info} strokeWidth={2.4} />,
        };
    }
  })();

  const buttons: FluxAlertButton[] =
    config?.buttons && config.buttons.length > 0
      ? config.buttons
      : [{text: 'Got it', style: 'default'}];

  return (
    <AlertContext.Provider value={{showAlert, hideAlert}}>
      {children}
      <Modal
        visible={!!config}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => {
          if (config?.cancelable !== false) {
            hideAlert();
          }
        }}>
        <Animated.View style={[styles.backdrop, {opacity: backdrop}]}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => {
              if (config?.cancelable !== false) {
                hideAlert();
              }
            }}
          />
          <Animated.View
            style={[
              styles.card,
              {
                borderColor: `${palette.color}40`,
                transform: [{scale}, {translateY}],
              },
            ]}>
            <CardGradient
              radius={28}
              from={isDark ? '#1A1F2E' : '#FFFFFF'}
              to={isDark ? '#0C0E16' : '#F8FAFC'}
              glow={palette.color}
              borderOpacity={isDark ? 0.4 : 0.35}
            />
            <View
              style={[
                styles.iconRing,
                {backgroundColor: palette.soft, borderColor: `${palette.color}40`},
              ]}>
              {palette.icon}
            </View>
            <Text style={styles.title}>{config?.title}</Text>
            {!!config?.message && (
              <Text style={styles.message}>{config.message}</Text>
            )}
            <View
              style={[
                styles.actions,
                buttons.length === 2 && styles.actionsRow,
              ]}>
              {buttons.map((btn, idx) => {
                const isDestructive = btn.style === 'destructive';
                const isCancel = btn.style === 'cancel';
                return (
                  <TouchableOpacity
                    key={`${btn.text}-${idx}`}
                    activeOpacity={0.85}
                    onPress={() => {
                      hideAlert();
                      btn.onPress?.();
                    }}
                    style={[
                      styles.btn,
                      buttons.length === 2 && styles.btnFlex,
                      isDestructive
                        ? styles.btnDestructive
                        : isCancel
                        ? styles.btnCancel
                        : styles.btnPrimary,
                    ]}>
                    <Text
                      style={[
                        styles.btnText,
                        isDestructive
                          ? styles.btnTextDestructive
                          : isCancel
                          ? styles.btnTextCancel
                          : styles.btnTextPrimary,
                      ]}>
                      {btn.text}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Animated.View>
        </Animated.View>
      </Modal>
    </AlertContext.Provider>
  );
};

export const useFluxAlert = () => {
  const ctx = useContext(AlertContext);
  if (!ctx) {
    throw new Error('useFluxAlert must be used within FluxAlertProvider');
  }
  return ctx;
};
