export type LocationStatus = 'detecting' | 'ready' | 'denied' | 'unavailable';

export interface DeviceLocationState {
  status: LocationStatus;
  label: string;
  latitude: number | null;
  longitude: number | null;
}

const SESSION_CACHE_KEY = 'campus-gist-device-location-v1';

interface CachedLocation {
  label: string;
  latitude: number;
  longitude: number;
  cachedAt: number;
}

function sanitizeLocationLabel(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Local Area';
  return cleaned.slice(0, 60);
}

async function reverseGeocodeArea(lat: number, lon: number): Promise<string> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat.toFixed(4)
    )}&lon=${encodeURIComponent(lon.toFixed(4))}&zoom=14&addressdetails=1`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });
    window.clearTimeout(timer);

    if (!res.ok) return 'Local Area';
    const data = (await res.json()) as {
      address?: Record<string, string | undefined>;
      name?: string;
    };

    const addr = data.address;
    if (!addr) return 'Local Area';

    const localPart =
      addr.university ||
      addr.college ||
      addr.neighbourhood ||
      addr.suburb ||
      addr.quarter ||
      addr.village;
    const cityPart = addr.city || addr.town || addr.municipality || addr.county || addr.state;

    if (localPart && cityPart && localPart.toLowerCase() !== cityPart.toLowerCase()) {
      return sanitizeLocationLabel(`${localPart}, ${cityPart}`);
    }
    if (localPart) return sanitizeLocationLabel(localPart);
    if (cityPart) return sanitizeLocationLabel(cityPart);
    if (addr.country) return sanitizeLocationLabel(addr.country);
    return 'Local Area';
  } catch {
    return 'Local Area';
  }
}

export function readCachedDeviceLocation(): DeviceLocationState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedLocation;
    if (
      typeof parsed.label === 'string' &&
      typeof parsed.latitude === 'number' &&
      typeof parsed.longitude === 'number' &&
      Date.now() - parsed.cachedAt < 15 * 60 * 1000
    ) {
      return {
        status: 'ready',
        label: sanitizeLocationLabel(parsed.label),
        latitude: parsed.latitude,
        longitude: parsed.longitude,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export function detectDeviceLocation(): Promise<DeviceLocationState> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      resolve({
        status: 'unavailable',
        label: 'Local Area',
        latitude: null,
        longitude: null,
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Math.round(position.coords.latitude * 100) / 100;
        const lon = Math.round(position.coords.longitude * 100) / 100;

        void reverseGeocodeArea(position.coords.latitude, position.coords.longitude).then(
          (label) => {
            try {
              const payload: CachedLocation = {
                label,
                latitude: lat,
                longitude: lon,
                cachedAt: Date.now(),
              };
              window.sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(payload));
            } catch {
              // Ignore storage quota errors
            }
            resolve({
              status: 'ready',
              label,
              latitude: lat,
              longitude: lon,
            });
          }
        );
      },
      (err) => {
        resolve({
          status: err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable',
          label: 'Local Area',
          latitude: null,
          longitude: null,
        });
      },
      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 300000,
      }
    );
  });
}
