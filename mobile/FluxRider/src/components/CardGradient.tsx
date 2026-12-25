import React, {useId, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import Svg, {Defs, LinearGradient, Stop, Rect} from 'react-native-svg';

/**
 * Top-lit Obsidian Glass card backdrop with specular rim lighting.
 */
export default function CardGradient({
  radius = 20,
  from = '#1A1E2C',
  to = '#0D1018',
  glow = '#F5B700',
  borderOpacity = 0.28,
  strokeWidth = 1.25,
}: {
  radius?: number;
  from?: string;
  to?: string;
  glow?: string;
  borderOpacity?: number;
  strokeWidth?: number;
}) {
  const [size, setSize] = useState({w: 0, h: 0});
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const fillId = `cgF${uid}`;
  const strokeId = `cgS${uid}`;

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
              <Stop offset="0" stopColor={from} />
              <Stop offset="1" stopColor={to} />
            </LinearGradient>
            <LinearGradient id={strokeId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={glow} stopOpacity={borderOpacity} />
              <Stop
                offset="0.45"
                stopColor="#FFFFFF"
                stopOpacity={borderOpacity * 0.3}
              />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.04} />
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
