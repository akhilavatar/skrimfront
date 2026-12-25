/**
 * Skrim Rail round 4 — the map: a train's route line, its stations, and (from
 * round 5) a marker for where the train is now and your own place.
 *
 * MapLibre GL draws it. The base map is a Protomaps PMTiles file of India on
 * our own storage (RAIL_MAP_PMTILES_URL on the server); without one, the
 * route is drawn on a plain dark background. Credits are always shown:
 * "© OpenStreetMap contributors", and "Protomaps" with the base map.
 * This file is loaded only when a map is opened (React.lazy), so MapLibre
 * isn't in the main download.
 */
import React, { useEffect, useRef } from 'react';
import maplibregl, { type GeoJSONSource, type StyleSpecification } from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import 'maplibre-gl/dist/maplibre-gl.css';

export interface RailMapStop { code: string; name: string; lat: number | null; lon: number | null }
export interface RailMapMarker { lon: number; lat: number; label: string; kind: 'train' | 'me' }

export interface RailMapProps {
  points: Array<[number, number]>;
  stops: RailMapStop[];
  markers?: RailMapMarker[];
  pmtilesUrl: string | null;
  glyphsUrl: string | null;
  /** Label for screen readers, e.g. "Map of train 12723's route". */
  label: string;
  className?: string;
}

let protocolAdded = false;
function ensurePmtiles() {
  if (protocolAdded) return;
  const protocol = new Protocol();
  maplibregl.addProtocol('pmtiles', protocol.tile);
  protocolAdded = true;
}

/** A dark base map on the Protomaps basemap layers (earth, water, landuse, roads, boundaries, places). */
export function railMapStyle(pmtilesUrl: string | null, glyphsUrl: string | null): StyleSpecification {
  const style: StyleSpecification = {
    version: 8,
    sources: {},
    layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#0b0f14' } }],
  };
  if (glyphsUrl) style.glyphs = glyphsUrl;
  if (!pmtilesUrl) return style;
  style.sources.base = { type: 'vector', url: `pmtiles://${pmtilesUrl}`, attribution: '<a href="https://protomaps.com" target="_blank" rel="noopener">Protomaps</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>' };
  style.layers.push(
    { id: 'earth', type: 'fill', source: 'base', 'source-layer': 'earth', paint: { 'fill-color': '#141a22' } },
    { id: 'landuse-green', type: 'fill', source: 'base', 'source-layer': 'landuse', filter: ['in', ['get', 'kind'], ['literal', ['park', 'forest', 'wood', 'nature_reserve', 'national_park']]], paint: { 'fill-color': '#15241c', 'fill-opacity': 0.7 } },
    { id: 'water', type: 'fill', source: 'base', 'source-layer': 'water', paint: { 'fill-color': '#0c2233' } },
    { id: 'boundaries', type: 'line', source: 'base', 'source-layer': 'boundaries', paint: { 'line-color': '#3a4552', 'line-width': 0.8, 'line-dasharray': [3, 2] } },
    { id: 'roads-major', type: 'line', source: 'base', 'source-layer': 'roads', filter: ['in', ['get', 'kind'], ['literal', ['highway', 'major_road']]], paint: { 'line-color': '#2a3441', 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.4, 12, 2] } },
    { id: 'rail-base', type: 'line', source: 'base', 'source-layer': 'roads', filter: ['==', ['get', 'kind'], 'rail'], minzoom: 7, paint: { 'line-color': '#4a5563', 'line-width': 1, 'line-dasharray': [2, 2] } },
  );
  if (glyphsUrl) {
    style.layers.push({
      id: 'places',
      type: 'symbol',
      source: 'base',
      'source-layer': 'places',
      filter: ['in', ['get', 'kind'], ['literal', ['locality', 'region']]],
      layout: { 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']], 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 5, 10, 12, 13] },
      paint: { 'text-color': '#8b97a6', 'text-halo-color': '#0b0f14', 'text-halo-width': 1.2 },
    });
  }
  return style;
}

const fc = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features });

export default function RailMap({ points, stops, markers = [], pmtilesUrl, glyphsUrl, label, className = '' }: RailMapProps) {
  const box = useRef<HTMLDivElement | null>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const pins = useRef<maplibregl.Marker[]>([]);

  // make the map once per base map
  useEffect(() => {
    if (!box.current) return;
    if (pmtilesUrl) ensurePmtiles();
    const m = new maplibregl.Map({
      container: box.current,
      style: railMapStyle(pmtilesUrl, glyphsUrl),
      center: [79, 22],
      zoom: 4,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
    });
    m.touchZoomRotate.disableRotation();
    m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: pmtilesUrl ? undefined : '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>' }));
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    m.on('load', () => {
      m.addSource('route', { type: 'geojson', data: fc([]) });
      m.addSource('stops', { type: 'geojson', data: fc([]) });
      m.addLayer({ id: 'route-glow', type: 'line', source: 'route', paint: { 'line-color': '#00F0FF', 'line-width': 7, 'line-opacity': 0.18 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
      m.addLayer({ id: 'route', type: 'line', source: 'route', paint: { 'line-color': '#00F0FF', 'line-width': 2.5 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
      m.addLayer({ id: 'stops', type: 'circle', source: 'stops', paint: { 'circle-radius': ['case', ['get', 'end'], 5, 3.5], 'circle-color': '#0b0f14', 'circle-stroke-color': ['case', ['get', 'end'], '#00F0FF', '#ffffff'], 'circle-stroke-width': 2 } });
      if (glyphsUrl) {
        m.addLayer({ id: 'stop-names', type: 'symbol', source: 'stops', minzoom: 7, layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-offset': [0, 1.1], 'text-anchor': 'top' }, paint: { 'text-color': '#e5e7eb', 'text-halo-color': '#0b0f14', 'text-halo-width': 1.2 } });
      }
      m.fire('skrim-ready' as any);
    });
    map.current = m;
    return () => {
      pins.current.forEach((p) => p.remove());
      pins.current = [];
      m.remove();
      map.current = null;
    };
  }, [pmtilesUrl, glyphsUrl]);

  // the route and stations
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const apply = () => {
      const route = m.getSource('route') as GeoJSONSource | undefined;
      const st = m.getSource('stops') as GeoJSONSource | undefined;
      if (!route || !st) return;
      route.setData(fc(points.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: points } }] : []));
      const placed = stops.filter((s) => s.lat !== null && s.lon !== null);
      st.setData(fc(placed.map((s, i) => ({ type: 'Feature', properties: { name: s.name, code: s.code, end: i === 0 || i === placed.length - 1 }, geometry: { type: 'Point', coordinates: [s.lon!, s.lat!] } }))));
      const all: Array<[number, number]> = points.length > 1 ? points : placed.map((s) => [s.lon!, s.lat!]);
      if (all.length >= 2) {
        const b = new maplibregl.LngLatBounds(all[0], all[0]);
        for (const p of all) b.extend(p);
        m.fitBounds(b, { padding: 36, duration: 0, maxZoom: 11 });
      }
    };
    if (m.getSource('route')) apply();
    else m.once('skrim-ready' as any, apply);
  }, [points, stops]);

  // train and "me" markers
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    pins.current.forEach((p) => p.remove());
    pins.current = markers.map((mk) => {
      const el = document.createElement('div');
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', mk.label);
      el.title = mk.label;
      el.style.cssText = mk.kind === 'train'
        ? 'width:22px;height:22px;border-radius:9999px;background:#00F0FF;border:3px solid #0b0f14;box-shadow:0 0 14px rgba(0,240,255,.7)'
        : 'width:14px;height:14px;border-radius:9999px;background:#B026FF;border:2px solid #fff';
      return new maplibregl.Marker({ element: el }).setLngLat([mk.lon, mk.lat]).addTo(m);
    });
  }, [markers]);

  return <div ref={box} role="region" aria-label={label} className={`w-full rounded-3xl overflow-hidden border border-white/10 ${className}`} style={{ minHeight: 260 }} />;
}
