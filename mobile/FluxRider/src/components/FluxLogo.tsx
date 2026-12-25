import React from 'react';
import {StyleSheet, View} from 'react-native';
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
}> = ({size = 54, variant = 'rider'}) => {
  const isRider = variant === 'rider';

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Defs>
        {isRider ? (
          <>
            <LinearGradient id="flmBg" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FFE05C" />
              <Stop offset="1" stopColor="#D99400" />
            </LinearGradient>
            <LinearGradient id="flmBolt" x1="0.2" y1="0.2" x2="0.8" y2="0.8">
              <Stop offset="0" stopColor="#161A26" />
              <Stop offset="1" stopColor="#06070B" />
            </LinearGradient>
          </>
        ) : (
          <>
            <LinearGradient id="flmBg" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#161A26" />
              <Stop offset="1" stopColor="#06070B" />
            </LinearGradient>
            <LinearGradient id="flmWash" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#F5B700" stopOpacity="0.22" />
              <Stop offset="0.78" stopColor="#F5B700" stopOpacity="0" />
            </LinearGradient>
            <LinearGradient id="flmRim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#F5B700" stopOpacity="0.62" />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0.12" />
            </LinearGradient>
            <LinearGradient id="flmBolt" x1="0.2" y1="0.2" x2="0.8" y2="0.8">
              <Stop offset="0" stopColor="#FFE066" />
              <Stop offset="1" stopColor="#F5A600" />
            </LinearGradient>
            <LinearGradient id="flmWing" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FFFBEB" />
              <Stop offset="1" stopColor="#FDE047" />
            </LinearGradient>
          </>
        )}
      </Defs>
      <Rect x="0.75" y="0.75" width="62.5" height="62.5" rx="14.5" fill="url(#flmBg)" />
      {!isRider && (
        <>
          <Rect x="0.75" y="0.75" width="62.5" height="62.5" rx="14.5" fill="url(#flmWash)" />
          <Rect
            x="0.75"
            y="0.75"
            width="62.5"
            height="62.5"
            rx="14.5"
            fill="none"
            stroke="url(#flmRim)"
            strokeWidth="1.5"
          />
        </>
      )}
      <G transform="translate(32 32.5) scale(0.62) translate(-50 -50)">
        <Path
          d="M35 20h45l-7 14H45.5l-3 12H66l-7 14H39l-5 20H20z"
          fill="url(#flmBolt)"
        />
        <Path
          d="M71 46h9l-7 14h-9z"
          fill={isRider ? '#FFFFFF' : 'url(#flmWing)'}
        />
      </G>
    </Svg>
  );
};

export const AmbientGlowBackdrop: React.FC<{variant?: 'user' | 'rider'}> = ({
  variant = 'rider',
}) => (
  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 400 860">
      <Defs>
        <RadialGradient id="glowTop" cx="85%" cy="10%" r="58%">
          <Stop offset="0" stopColor="#F5B700" stopOpacity="0.22" />
          <Stop offset="0.55" stopColor="#F5B700" stopOpacity="0.06" />
          <Stop offset="1" stopColor="#07080C" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="glowBottom" cx="15%" cy="92%" r="52%">
          <Stop
            offset="0"
            stopColor={variant === 'rider' ? '#10B981' : '#38BDF8'}
            stopOpacity="0.18"
          />
          <Stop
            offset="0.55"
            stopColor={variant === 'rider' ? '#10B981' : '#38BDF8'}
            stopOpacity="0.04"
          />
          <Stop offset="1" stopColor="#07080C" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="400" height="860" fill="url(#glowTop)" />
      <Rect x="0" y="0" width="400" height="860" fill="url(#glowBottom)" />
    </Svg>
  </View>
);

export default FluxLogoMark;
