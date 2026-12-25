import axios from 'axios';
import {LOCATION_IQ_API_KEY} from '../config/env';

export interface PlaceResult {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceKm?: number;
  type?: 'work' | 'transit' | 'airport' | 'area';
}

const hasLocationIqKey = () => Boolean(LOCATION_IQ_API_KEY?.trim());

export const searchPlaces = async (
  query: string,
  location?: {latitude: number; longitude: number},
): Promise<PlaceResult[]> => {
  if (!hasLocationIqKey() || !query.trim()) {
    return [];
  }
  try {
    const params: any = {
      q: query,
      key: LOCATION_IQ_API_KEY,
      countrycodes: 'in',
      limit: 10,
    };

    if (location) {
      params.lat = location.latitude;
      params.lon = location.longitude;
    }

    const response = await axios.get(
      'https://api.locationiq.com/v1/autocomplete.php',
      {params, timeout: 8000},
    );

    if (response.data && Array.isArray(response.data)) {
      const seen = new Set<string>();
      const results: PlaceResult[] = [];
      response.data.forEach((place: any, index: number) => {
        const name =
          place.address?.name ||
          place.display_place ||
          String(place.display_name || '').split(',')[0] ||
          'Location';
        const address = place.display_name || place.display_place || name;
        const dedupeKey = `${name.trim().toLowerCase()}|${address.trim().toLowerCase()}`;
        if (seen.has(dedupeKey)) {
          return;
        }
        seen.add(dedupeKey);
        results.push({
          id: `${place.place_id || 'loc'}-${index}-${place.lat}-${place.lon}`,
          name,
          address,
          latitude: parseFloat(place.lat),
          longitude: parseFloat(place.lon),
          type: place.class === 'highway' ? 'transit' : 'area',
        });
      });
      return results;
    }

    return [];
  } catch (error: any) {
    if (error?.response?.status !== 404) {
      console.warn('LocationIQ search unavailable:', error);
    }
    return [];
  }
};

export const getPlaceDetails = async (): Promise<{
  latitude: number;
  longitude: number;
} | null> => {
  return null;
};

export const reverseGeocode = async (
  latitude: number,
  longitude: number,
): Promise<string> => {
  if (!hasLocationIqKey()) {
    return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
  }
  try {
    const response = await axios.get(
      'https://us1.locationiq.com/v1/reverse.php',
      {
        params: {
          lat: latitude,
          lon: longitude,
          format: 'json',
          key: LOCATION_IQ_API_KEY,
        },
        timeout: 8000,
      },
    );

    if (response.data && response.data.display_name) {
      return response.data.display_name;
    }

    return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
  } catch (error) {
    console.warn('LocationIQ reverse geocode unavailable:', error);
    return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
  }
};

export const getNearbyPlaces = async (
  latitude: number,
  longitude: number,
  radius: number = 5000,
): Promise<PlaceResult[]> => {
  if (!hasLocationIqKey()) {
    return [];
  }
  try {
    const response = await axios.get(
      'https://us1.locationiq.com/v1/nearby.php',
      {
        params: {
          lat: latitude,
          lon: longitude,
          radius,
          key: LOCATION_IQ_API_KEY,
          format: 'json',
        },
        timeout: 8000,
      },
    );

    if (response.data && Array.isArray(response.data)) {
      const seen = new Set<string>();
      const results: PlaceResult[] = [];
      response.data.forEach((place: any, index: number) => {
        if (results.length >= 10) {
          return;
        }
        const name =
          place.name ||
          String(place.display_name || '').split(',')[0] ||
          'Place';
        const address = place.display_name || name;
        const dedupeKey = `${name.trim().toLowerCase()}|${address.trim().toLowerCase()}`;
        if (seen.has(dedupeKey)) {
          return;
        }
        seen.add(dedupeKey);
        results.push({
          id: `${place.place_id || 'near'}-${index}-${place.lat}-${place.lon}`,
          name,
          address,
          latitude: parseFloat(place.lat),
          longitude: parseFloat(place.lon),
        });
      });
      return results;
    }

    return [];
  } catch (error: any) {
    if (error?.response?.status !== 404) {
      console.warn('LocationIQ nearby places unavailable:', error);
    }
    return [];
  }
};
