import React, {useId, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import Svg, {Defs, LinearGradient, Stop, Rect} from 'react-native-svg';
import {useTheme} from '../context/ThemeContext';

const DARK_DEFAULTS = new Set(['#1A1E2C', '#1A1F2E', '#0D1018', '#0E1017', '#10121A', '#141722']);

/**
 * Adaptive glass card backdrop — Obsidian rim-lit in dark mode,
 * crisp alabaster-elevated in light mode.
 */
export default function CardGradient({
  radius = 20,
  from,
  to,
  glow = '#F5B700',
  borderOpacity,
  strokeWidth = 1.25,
}: {
  radius?: number;
  from?: string;
  to?: string;
  glow?: string;
  borderOpacity?: number;
  strokeWidth?: number;
}) {
  const {isDark} = useTheme();
  const [size, setSize] = useState({w: 0, h: 0});
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const fillId = `cgF${uid}`;
  const strokeId = `cgS${uid}`;

  const useDarkFill = isDark;
  const resolvedFrom =
    useDarkFill || (from && !DARK_DEFAULTS.has(from.toUpperCase()))
      ? from || '#1A1E2C'
      : '#FFFFFF';
  const resolvedTo =
    useDarkFill || (to && !DARK_DEFAULTS.has(to.toUpperCase()))
      ? to || '#0D1018'
      : '#F8FAFC';
  const resolvedOpacity = borderOpacity ?? (isDark ? 0.28 : 0.22);
  const rimBottomColor = isDark ? '#FFFFFF' : '#0F172A';

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={e =>
        setSize({
          w: e.nativeEvent.layout.width,
          h: e.nativeEvent.layout.height,
        })
      }>
      {size.w > 1 && size.h > 1 && (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <LinearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={resolvedFrom} />
              <Stop offset="1" stopColor={resolvedTo} />
            </LinearGradient>
            <LinearGradient id={strokeId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={isDark ? glow : '#CBD5E1'} stopOpacity={isDark ? resolvedOpacity : 0.9} />
              <Stop
                offset="0.5"
                stopColor={rimBottomColor}
                stopOpacity={isDark ? resolvedOpacity * 0.3 : 0.1}
              />
              <Stop offset="1" stopColor={rimBottomColor} stopOpacity={isDark ? 0.04 : 0.08} />
            </LinearGradient>
          </Defs>
          <Rect
            x={strokeWidth / 2}
            y={strokeWidth / 2}
            width={size.w - strokeWidth}
            height={size.h - strokeWidth}
            rx={radius}
            ry={radius}
            fill={`url(#${fillId})`}
            stroke={`url(#${strokeId})`}
            strokeWidth={strokeWidth}
          />
        </Svg>
      )}
    </View>
  );
}
