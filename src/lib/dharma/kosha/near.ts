/**
 * Gyana Kosha round 5: temples near you. Your location is used on this phone
 * only, to sort the temples that have a map point; it is never sent anywhere.
 */
import type { KoshaEntry } from './types';

/** Distance in km between two points (haversine). */
export function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Temples with a map point, nearest first. */
export function nearest(entries: KoshaEntry[], here: { lat: number; lng: number }, limit = 10): { e: KoshaEntry; km: number }[] {
  return entries
    .filter((e) => (e.type === 'temple' || e.type === 'deity') && e.place?.lat != null && e.place?.lng != null)
    .map((e) => ({ e, km: kmBetween(here, { lat: e.place!.lat!, lng: e.place!.lng! }) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, limit);
}

/** Asks the phone for a rough position (no high accuracy needed). */
export function whereAmI(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("This device can't share its location."));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => reject(new Error('Location was not shared. You can still browse the temple circuits.')),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
    );
  });
}
