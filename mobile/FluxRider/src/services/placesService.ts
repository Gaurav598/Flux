import axios from 'axios';
import {LOCATION_IQ_API_KEY} from '../config/env';

const hasLocationIqKey = () => Boolean(LOCATION_IQ_API_KEY?.trim());
const reverseGeocodeCache = new Map<string, string>();

const isTransientNetworkOrRateError = (error: any): boolean => {
  const status = error?.response?.status;
  return !status || status === 404 || status === 429 || status >= 500;
};

export const reverseGeocode = async (
  latitude: number,
  longitude: number,
): Promise<string> => {
  const fallback = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
  if (!hasLocationIqKey()) {
    return fallback;
  }
  const cacheKey = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
  const cached = reverseGeocodeCache.get(cacheKey);
  if (cached) {
    return cached;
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
      reverseGeocodeCache.set(cacheKey, response.data.display_name);
      return response.data.display_name;
    }
    return fallback;
  } catch (error: any) {
    if (!isTransientNetworkOrRateError(error)) {
      console.log('LocationIQ reverse geocode unavailable:', error?.message || error);
    }
    return fallback;
  }
};
