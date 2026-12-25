/**
 * Flux — Obsidian & Electric Volt design system.
 * Shared tokens across FluxUser, FluxRider, and Admin Command Center.
 */
export const darkColors = {
  // Deep obsidian surfaces (richer than flat black, crisp OLED elevation)
  bg: '#07080C',
  bgElevated: '#0C0E15',
  surface: '#10121A',
  surfaceAlt: '#171A25',
  surfaceHigh: '#202535',
  border: '#232738',
  borderStrong: '#343A52',

  // Typography hierarchy
  text: '#F8FAFC',
  textSub: '#A6AEC4',
  textMute: '#727B94',
  textFaint: '#4A5168',

  // Signature Flux Electric Volt accent
  accent: '#F5B700',
  accentDark: '#D99B00',
  accentLight: '#FCD34D',
  accentText: '#F5B700',
  accentSoft: 'rgba(245, 183, 0, 0.14)',
  accentBorder: 'rgba(245, 183, 0, 0.34)',
  accentGlow: 'rgba(245, 183, 0, 0.32)',
  onAccent: '#07080C',

  // Semantic & kinetic telemetry colors
  success: '#10B981',
  successSoft: 'rgba(16, 185, 129, 0.15)',
  danger: '#F43F5E',
  dangerSoft: 'rgba(244, 63, 94, 0.15)',
  dangerBorder: 'rgba(244, 63, 94, 0.38)',
  info: '#38BDF8',
  infoSoft: 'rgba(56, 189, 248, 0.15)',
  warning: '#FB923C',
  warningSoft: 'rgba(251, 146, 60, 0.15)',

  // Map route / markers
  routeGreen: '#10B981',
  routeRed: '#F43F5E',

  white: '#FFFFFF',
  black: '#000000',
};

export type ThemeColors = typeof darkColors;

export const lightColors: ThemeColors = {
  // Crisp editorial alabaster surfaces
  bg: '#F4F5F8',
  bgElevated: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceAlt: '#ECEFF5',
  surfaceHigh: '#E2E8F0',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',

  // Typography hierarchy
  text: '#0F172A',
  textSub: '#475569',
  textMute: '#64748B',
  textFaint: '#94A3B8',

  // Signature Flux Volt accent (high-contrast dark ink on CTA fills)
  accent: '#F5B700',
  accentDark: '#D99B00',
  accentLight: '#FCD34D',
  accentText: '#A16207',
  accentSoft: 'rgba(217, 155, 0, 0.14)',
  accentBorder: 'rgba(217, 155, 0, 0.38)',
  accentGlow: 'rgba(217, 155, 0, 0.22)',
  onAccent: '#07080C',

  // Semantic colors tuned for light surfaces
  success: '#059669',
  successSoft: 'rgba(5, 150, 105, 0.12)',
  danger: '#E11D48',
  dangerSoft: 'rgba(225, 29, 72, 0.11)',
  dangerBorder: 'rgba(225, 29, 72, 0.3)',
  info: '#0284C7',
  infoSoft: 'rgba(2, 132, 199, 0.12)',
  warning: '#EA580C',
  warningSoft: 'rgba(234, 88, 12, 0.12)',

  // Map route / markers
  routeGreen: '#059669',
  routeRed: '#E11D48',

  white: '#FFFFFF',
  black: '#000000',
};

export const colors = darkColors;

export const lightMapStyle = [
  {featureType: 'poi', elementType: 'labels.icon', stylers: [{visibility: 'off'}]},
  {featureType: 'road.highway', elementType: 'geometry', stylers: [{color: '#f8fafc'}]},
  {featureType: 'water', elementType: 'geometry', stylers: [{color: '#dbeafe'}]},
];

export const radius = {
  sm: 12,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
};

/** Static requires so Metro can bundle the vehicle art. */
export const vehicleImages: Record<string, any> = {
  bike: require('../../assets/icons/bike.png'),
  auto: require('../../assets/icons/auto.png'),
  cab: require('../../assets/icons/cab.png'),
  share: require('../../assets/icons/share.png'),
  parcel: require('../../assets/icons/parcel.png'),
};

export const getVehicleImage = (id?: string) =>
  (id && vehicleImages[id]) || vehicleImages.cab;

/** 3D map marker for the user's own location. Replace user.png to rebrand. */
export const userMarkerImage = require('../../assets/icons/user.png');

/**
 * Top-down / bottom-view vehicle art used for the MOVING marker on the map.
 */
export const mapVehicleIcons: Record<string, {source: any; baseAngle: number}> = {
  bike: {source: require('../../assets/mapicons/BikeTopView.png'), baseAngle: 0},
  cab: {source: require('../../assets/mapicons/cabTopView.png'), baseAngle: 0},
  share: {source: require('../../assets/mapicons/cabTopView.png'), baseAngle: 0},
  auto: {source: require('../../assets/mapicons/taxiBottomView.png'), baseAngle: 180},
  parcel: {source: require('../../assets/mapicons/BikeWithParcelTopView.png'), baseAngle: 0},
};

export const getMapVehicle = (id?: string) =>
  (id && mapVehicleIcons[id]) || mapVehicleIcons.bike;

/**
 * Normalize any backend vehicle/service string into one of our vehicle image ids.
 */
export const normalizeVehicleId = (raw?: string): string => {
  const v = String(raw || '').toLowerCase();
  if (v.includes('bike') || v.includes('moto') || v.includes('scoot')) {
    return 'bike';
  }
  if (v.includes('auto') || v.includes('rick') || v.includes('tuk')) {
    return 'auto';
  }
  if (v.includes('parcel') || v.includes('courier') || v.includes('delivery')) {
    return 'parcel';
  }
  if (v.includes('share') || v.includes('pool')) {
    return 'share';
  }
  if (v.includes('car') || v.includes('cab') || v.includes('sedan') || v.includes('taxi')) {
    return 'cab';
  }
  return 'bike';
};

/**
 * Refined Midnight Obsidian Google Maps theme: high daylight/night readability,
 * subtle navy water, crisp arterial geometry, zero visual clutter.
 */
export const darkMapStyle = [
  {elementType: 'geometry', stylers: [{color: '#1b202d'}]},
  {elementType: 'labels.icon', stylers: [{visibility: 'off'}]},
  {elementType: 'labels.text.fill', stylers: [{color: '#cbd5e1'}]},
  {elementType: 'labels.text.stroke', stylers: [{color: '#121620'}]},
  {featureType: 'administrative', elementType: 'geometry', stylers: [{color: '#343c52'}]},
  {featureType: 'administrative.country', elementType: 'labels.text.fill', stylers: [{color: '#94a3b8'}]},
  {featureType: 'poi', elementType: 'labels.text.fill', stylers: [{color: '#94a3b8'}]},
  {featureType: 'poi.park', elementType: 'geometry', stylers: [{color: '#18332c'}]},
  {featureType: 'poi.park', elementType: 'labels.text.fill', stylers: [{color: '#6ee7b7'}]},
  {featureType: 'road', elementType: 'geometry', stylers: [{color: '#2e3548'}]},
  {featureType: 'road', elementType: 'geometry.stroke', stylers: [{color: '#202636'}]},
  {featureType: 'road', elementType: 'labels.text.fill', stylers: [{color: '#e2e8f0'}]},
  {featureType: 'road.arterial', elementType: 'geometry', stylers: [{color: '#3a435b'}]},
  {featureType: 'road.highway', elementType: 'geometry', stylers: [{color: '#4c5673'}]},
  {featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{color: '#30384e'}]},
  {featureType: 'transit', elementType: 'geometry', stylers: [{color: '#2b3245'}]},
  {featureType: 'transit.station', elementType: 'labels.text.fill', stylers: [{color: '#94a3b8'}]},
  {featureType: 'water', elementType: 'geometry', stylers: [{color: '#102638'}]},
  {featureType: 'water', elementType: 'labels.text.fill', stylers: [{color: '#7dd3fc'}]},
];

export default colors;
