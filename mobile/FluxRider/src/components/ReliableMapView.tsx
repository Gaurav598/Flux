import React, {forwardRef, useEffect, useState} from 'react';
import {ActivityIndicator, StyleSheet, Text, View} from 'react-native';
import MapView, {MapViewProps, PROVIDER_DEFAULT} from 'react-native-maps';
import {useTheme} from '../context/ThemeContext';
import {normalizeMapRegion} from '../utils/mapCoordinates';

type Props = MapViewProps & {unavailableMessage?: string};

const ReliableMapView = forwardRef<MapView, Props>(
  ({style, initialRegion, region, onMapReady, onMapLoaded, children, unavailableMessage, ...props}, ref) => {
    const {colors, mapStyle} = useTheme();
    const [ready, setReady] = useState(false);
    const [slow, setSlow] = useState(false);

    useEffect(() => {
      const timer = setTimeout(() => setSlow(true), 8000);
      return () => clearTimeout(timer);
    }, []);

    return (
      <View style={[styles.container, {backgroundColor: colors.surfaceAlt}, style]}>
        <MapView
          {...props}
          ref={ref}
          provider={PROVIDER_DEFAULT}
          style={StyleSheet.absoluteFill}
          initialRegion={normalizeMapRegion(initialRegion)}
          region={region ? normalizeMapRegion(region) : undefined}
          customMapStyle={mapStyle}
          loadingEnabled
          onMapReady={() => {
            onMapReady?.();
          }}
          onMapLoaded={event => {
            setReady(true);
            setSlow(false);
            onMapLoaded?.(event);
          }}>
          {children}
        </MapView>
        {!ready && (
          <View pointerEvents="none" style={[styles.status, {backgroundColor: colors.surfaceAlt}]}>
            <ActivityIndicator color={colors.accent} />
            <Text style={[styles.statusText, {color: colors.textSub}]}>
              {slow
                ? unavailableMessage || 'Map is taking longer than expected. Check the map key and network.'
                : 'Loading map…'}
            </Text>
          </View>
        )}
      </View>
    );
  },
);

ReliableMapView.displayName = 'ReliableMapView';

const styles = StyleSheet.create({
  container: {overflow: 'hidden'},
  status: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  statusText: {textAlign: 'center', marginTop: 10},
});

export default ReliableMapView;
