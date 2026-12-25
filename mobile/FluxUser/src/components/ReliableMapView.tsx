import React, {forwardRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import MapView, {MapViewProps, PROVIDER_DEFAULT} from 'react-native-maps';
import {useTheme} from '../context/ThemeContext';
import {normalizeMapRegion} from '../utils/mapCoordinates';
import OfflineIndiaMap from './OfflineIndiaMap';

type Props = MapViewProps & {unavailableMessage?: string};

const ReliableMapView = forwardRef<MapView, Props>(
  ({style, initialRegion, region, onMapReady, onMapLoaded, children, ...props}, ref) => {
    const {colors, mapStyle} = useTheme();
    const [ready, setReady] = useState(false);

    const effectiveRegion = normalizeMapRegion(region || initialRegion);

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
          loadingEnabled={false}
          onMapReady={() => {
            onMapReady?.();
          }}
          onMapLoaded={event => {
            setReady(true);
            onMapLoaded?.(event);
          }}>
          {children}
        </MapView>
        {!ready && (
          <OfflineIndiaMap
            latitude={effectiveRegion.latitude}
            longitude={effectiveRegion.longitude}
          />
        )}
      </View>
    );
  },
);

ReliableMapView.displayName = 'ReliableMapView';

const styles = StyleSheet.create({
  container: {overflow: 'hidden'},
});

export default ReliableMapView;
