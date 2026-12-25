import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTheme} from '../context/ThemeContext';
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
  Rect,
  Path,
  G,
} from 'react-native-svg';

export const FluxLogoMark: React.FC<{
  size?: number;
  variant?: 'user' | 'rider';
}> = ({size = 52, variant = 'rider'}) => {
  const isRider = variant === 'rider';

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Defs>
        {isRider ? (
          <LinearGradient id="flmBg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#F8F9FB" />
            <Stop offset="1" stopColor="#E5E9F0" />
          </LinearGradient>
        ) : (
          <LinearGradient id="flmBg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#161922" />
            <Stop offset="1" stopColor="#0A0B10" />
          </LinearGradient>
        )}
      </Defs>
      <Rect
        x="0.75"
        y="0.75"
        width="62.5"
        height="62.5"
        rx="14.5"
        fill="url(#flmBg)"
        stroke={isRider ? 'rgba(11,13,18,0.12)' : 'rgba(255,255,255,0.18)'}
        strokeWidth="1.25"
      />
      <G transform="translate(32 32.3) scale(0.60) translate(-50 -50)">
        <Path
          d="M35 20h45l-7 14H45.5l-3 12H66l-7 14H39l-5 20H20z"
          fill={isRider ? '#0B0D12' : '#F8FAFC'}
        />
        <Path
          d="M71 46h9l-7 14h-9z"
          fill={isRider ? '#64748B' : '#94A3B8'}
        />
      </G>
    </Svg>
  );
};

export const AmbientGlowBackdrop: React.FC<{variant?: 'user' | 'rider'}> = ({
  variant = 'rider',
}) => {
  const {colors, isDark} = useTheme();
  const fadeColor = colors.bg;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 400 860">
        <Defs>
          <RadialGradient id="glowTop" cx="85%" cy="10%" r="58%">
            <Stop offset="0" stopColor="#94A3B8" stopOpacity={isDark ? '0.16' : '0.18'} />
            <Stop offset="0.55" stopColor="#64748B" stopOpacity={isDark ? '0.05' : '0.06'} />
            <Stop offset="1" stopColor={fadeColor} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="glowBottom" cx="15%" cy="92%" r="52%">
            <Stop
              offset="0"
              stopColor={variant === 'rider' ? '#10B981' : '#38BDF8'}
              stopOpacity={isDark ? '0.14' : '0.12'}
            />
            <Stop
              offset="0.55"
              stopColor={variant === 'rider' ? '#10B981' : '#38BDF8'}
              stopOpacity="0.03"
            />
            <Stop offset="1" stopColor={fadeColor} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="400" height="860" fill="url(#glowTop)" />
        <Rect x="0" y="0" width="400" height="860" fill="url(#glowBottom)" />
      </Svg>
    </View>
  );
};

export default FluxLogoMark;
