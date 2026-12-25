import React, {useMemo, useRef, useState} from 'react';
import {
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, {Circle, G, Line, Path, Rect, Text as SvgText} from 'react-native-svg';
import {Minus, Plus, RotateCcw} from 'lucide-react-native';
import {
  INDIA_CITIES,
  INDIA_MAP_BOUNDS,
  INDIA_STATE_PATHS,
  isInsideIndia,
  projectIndiaCoord,
} from '../data/indiaMapData';
import {useTheme} from '../context/ThemeContext';

const {viewWidth, viewHeight} = INDIA_MAP_BOUNDS;
const MIN_ZOOM = 1;
const MAX_ZOOM = 16;

const COMBINED_INDIA_PATH = INDIA_STATE_PATHS.join('');

interface OfflineIndiaMapProps {
  latitude?: number;
  longitude?: number;
  bannerText?: string;
}

export const OfflineIndiaMap: React.FC<OfflineIndiaMapProps> = ({
  latitude,
  longitude,
  bannerText,
}) => {
  const {colors, isDark} = useTheme();
  const [size, setSize] = useState({w: 360, h: 640});
  const [view, setView] = useState({scale: 1.05, tx: 0, ty: -40});

  const viewRef = useRef(view);
  viewRef.current = view;

  const gestureRef = useRef({
    startTx: 0,
    startTy: 0,
    startScale: 1,
    startDist: 0,
    isPinch: false,
  });

  const clampView = (scale: number, tx: number, ty: number) => {
    const s = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, scale));
    const maxOffsetX = (size.w * (s - 0.7)) / 2;
    const maxOffsetY = (size.h * (s - 0.6)) / 2;
    return {
      scale: s,
      tx: Math.max(-maxOffsetX, Math.min(maxOffsetX, tx)),
      ty: Math.max(-maxOffsetY, Math.min(maxOffsetY, ty)),
    };
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gs) =>
        Math.abs(gs.dx) > 2 || Math.abs(gs.dy) > 2,
      onPanResponderGrant: evt => {
        const touches = evt.nativeEvent.touches;
        gestureRef.current.startTx = viewRef.current.tx;
        gestureRef.current.startTy = viewRef.current.ty;
        gestureRef.current.startScale = viewRef.current.scale;
        if (touches.length >= 2) {
          const dx = touches[0].pageX - touches[1].pageX;
          const dy = touches[0].pageY - touches[1].pageY;
          gestureRef.current.startDist = Math.max(10, Math.hypot(dx, dy));
          gestureRef.current.isPinch = true;
        } else {
          gestureRef.current.isPinch = false;
        }
      },
      onPanResponderMove: (evt, gs) => {
        const touches = evt.nativeEvent.touches;
        if (touches.length >= 2) {
          const dx = touches[0].pageX - touches[1].pageX;
          const dy = touches[0].pageY - touches[1].pageY;
          const dist = Math.max(10, Math.hypot(dx, dy));
          if (!gestureRef.current.isPinch) {
            gestureRef.current.isPinch = true;
            gestureRef.current.startDist = dist;
            gestureRef.current.startScale = viewRef.current.scale;
          }
          const nextScale =
            gestureRef.current.startScale * (dist / gestureRef.current.startDist);
          setView(
            clampView(nextScale, gestureRef.current.startTx, gestureRef.current.startTy),
          );
        } else if (!gestureRef.current.isPinch) {
          setView(
            clampView(
              viewRef.current.scale,
              gestureRef.current.startTx + gs.dx,
              gestureRef.current.startTy + gs.dy,
            ),
          );
        }
      },
      onPanResponderRelease: () => {
        gestureRef.current.isPinch = false;
      },
    }),
  ).current;

  const zoomBy = (factor: number) => {
    setView(prev => clampView(prev.scale * factor, prev.tx, prev.ty));
  };

  const resetView = () => {
    setView({scale: 1.05, tx: 0, ty: -40});
  };

  const fitScale = useMemo(() => {
    if (size.w <= 0 || size.h <= 0) {
      return 1;
    }
    return Math.min(size.w / viewWidth, (size.h * 0.62) / viewHeight);
  }, [size.h, size.w]);

  const effectiveScale = fitScale * view.scale;
  const centerX = size.w / 2 + view.tx;
  const centerY = size.h * 0.36 + view.ty;

  const hasIndiaPin =
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    isInsideIndia(latitude, longitude);
  const pinCoord = hasIndiaPin
    ? projectIndiaCoord(latitude!, longitude!)
    : projectIndiaCoord(28.556162, 77.100281);

  const bgOcean = isDark ? '#0B0F1A' : '#DCE9F7';
  const gridColor = isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.06)';
  const landFill = isDark ? '#182032' : '#F6F7FA';
  const borderStroke = isDark ? '#3B4866' : '#94A3B8';
  const labelColor = isDark ? '#CBD5E1' : '#334155';
  const pillBg = isDark ? 'rgba(16,18,26,0.92)' : 'rgba(255,255,255,0.94)';
  const pillBorder = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.14)';

  const labelFontSize = Math.max(2.2, 22 / Math.max(1, view.scale * 0.72));
  const strokeW = Math.max(0.25, 1.3 / Math.max(1, view.scale * 0.75));
  const pinR = Math.max(1.8, 12 / Math.max(1, view.scale * 0.7));

  return (
    <View
      style={[styles.container, {backgroundColor: bgOcean}]}
      onLayout={e => {
        const {width, height} = e.nativeEvent.layout;
        if (width > 0 && height > 0) {
          setSize({w: width, h: height});
        }
      }}
      {...panResponder.panHandlers}>
      <Svg width={size.w} height={size.h}>
        <Rect x={0} y={0} width={size.w} height={size.h} fill={bgOcean} />

        {/* Subtle ocean graticule */}
        {Array.from({length: 8}).map((_, i) => {
          const y = (size.h / 8) * i;
          return (
            <Line
              key={`h-${i}`}
              x1={0}
              y1={y}
              x2={size.w}
              y2={y}
              stroke={gridColor}
              strokeWidth={1}
            />
          );
        })}
        {Array.from({length: 6}).map((_, i) => {
          const x = (size.w / 6) * i;
          return (
            <Line
              key={`v-${i}`}
              x1={x}
              y1={0}
              x2={x}
              y2={size.h}
              stroke={gridColor}
              strokeWidth={1}
            />
          );
        })}

        <G
          transform={`translate(${centerX}, ${centerY}) scale(${effectiveScale}) translate(${
            -viewWidth / 2
          }, ${-viewHeight / 2})`}>
          {/* Complete India silhouette + internal boundaries */}
          <Path
            d={COMBINED_INDIA_PATH}
            fill={landFill}
            stroke={borderStroke}
            strokeWidth={strokeW}
            strokeLinejoin="round"
          />

          {/* Major cities (progressively clearer as you zoom in) */}
          {INDIA_CITIES.map(city => {
            if (!city.hub && view.scale < 1.1 && !['Mumbai', 'Bengaluru', 'Kolkata', 'Chennai', 'Hyderabad'].includes(city.name)) {
              return null;
            }
            const alignLeft = ['Bengaluru', 'Mumbai', 'Hyderabad', 'Kochi', 'Pune', 'Ahmedabad'].includes(city.name);
            const pt = projectIndiaCoord(city.lat, city.lon);
            return (
              <G key={city.name}>
                <Circle
                  cx={pt.x}
                  cy={pt.y}
                  r={city.hub ? pinR * 0.7 : pinR * 0.42}
                  fill={city.hub ? colors.accent : labelColor}
                />
                <SvgText
                  x={
                    city.hub
                      ? pt.x + pinR * 2.2
                      : alignLeft
                      ? pt.x - pinR * 0.9
                      : pt.x + pinR * 0.9
                  }
                  y={pt.y + labelFontSize * 0.32}
                  textAnchor={alignLeft && !city.hub ? 'end' : 'start'}
                  fill={city.hub ? (isDark ? colors.accentLight : '#92400E') : labelColor}
                  fontSize={city.hub ? labelFontSize * 1.15 : labelFontSize * 0.92}
                  fontWeight={city.hub ? '900' : '600'}>
                  {city.name}
                </SvgText>
              </G>
            );
          })}

          {/* Active pin */}
          <Circle
            cx={pinCoord.x}
            cy={pinCoord.y}
            r={pinR * 2.1}
            fill={hasIndiaPin ? colors.success : colors.accent}
            opacity={0.25}
          />
          <Circle
            cx={pinCoord.x}
            cy={pinCoord.y}
            r={pinR * 0.95}
            fill={hasIndiaPin ? colors.success : colors.accent}
            stroke={isDark ? '#07080C' : '#FFFFFF'}
            strokeWidth={strokeW * 1.8}
          />
        </G>
      </Svg>

      {/* Top status badge */}
      <View
        pointerEvents="none"
        style={[
          styles.badge,
          {backgroundColor: pillBg, borderColor: pillBorder},
        ]}>
        <View
          style={[
            styles.badgeDot,
            {backgroundColor: hasIndiaPin ? colors.success : colors.accent},
          ]}
        />
        <Text style={[styles.badgeText, {color: colors.text}]} numberOfLines={1}>
          {bannerText ||
            (hasIndiaPin
              ? 'Offline India Map · Live Pin'
              : 'Offline India Map · IGI Airport')}
        </Text>
      </View>

      {/* Zoom Controls */}
      <View style={styles.controls}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => zoomBy(1.5)}
          style={[styles.ctrlBtn, {backgroundColor: pillBg, borderColor: pillBorder}]}
          accessibilityLabel="Zoom in">
          <Plus size={18} color={colors.text} strokeWidth={2.5} />
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => zoomBy(1 / 1.5)}
          style={[styles.ctrlBtn, {backgroundColor: pillBg, borderColor: pillBorder}]}
          accessibilityLabel="Zoom out">
          <Minus size={18} color={colors.text} strokeWidth={2.5} />
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={resetView}
          style={[styles.ctrlBtn, {backgroundColor: pillBg, borderColor: pillBorder}]}
          accessibilityLabel="Reset India map zoom">
          <RotateCcw size={16} color={colors.accentText} strokeWidth={2.4} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  badge: {
    position: 'absolute',
    bottom: 12,
    left: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: '72%',
  },
  badgeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 7,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  controls: {
    position: 'absolute',
    top: 120,
    right: 16,
    gap: 8,
  },
  ctrlBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 3},
    shadowOpacity: 0.22,
    shadowRadius: 6,
  },
});

export default OfflineIndiaMap;
