export interface LocationCoords {
  lat: number;
  lon: number;
}

export type LocationPermissionStatus = 'granted' | 'denied' | 'unsupported';

export function checkLocationSupport(): boolean {
  return typeof navigator !== 'undefined' && 'geolocation' in navigator;
}

export function requestCurrentPosition(
  onSuccess: (coords: LocationCoords) => void,
  onError: (status: LocationPermissionStatus, errorMsg?: string) => void,
  /** Fresh GPS-quality fix (place-name lookups, chat shares). Default: quick, may be up to 5 min old. */
  precise = false
): () => void {
  if (!checkLocationSupport()) {
    onError('unsupported', 'Geolocation is not supported by your browser');
    return () => {};
  }

  let active = true;

  navigator.geolocation.getCurrentPosition(
    (position) => {
      if (active) {
        onSuccess({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
        });
      }
    },
    (err) => {
      if (active) {
        onError('denied', err.message);
      }
    },
    precise
      ? { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
      : { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 }
  );

  return () => {
    active = false;
  };
}
