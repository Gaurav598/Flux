import axios from 'axios';
import {LOCATION_IQ_API_KEY} from '../config/env';

const hasLocationIqKey = () => Boolean(LOCATION_IQ_API_KEY?.trim());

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
