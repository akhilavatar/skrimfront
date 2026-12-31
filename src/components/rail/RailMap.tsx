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
 *
 * 3D round R1: with `mode3d` the map tilts, can be turned with two fingers
 * (or Ctrl + drag), the route glows wider, and stations stand up as pillars
 * (the ends tallest, the next station lit). Flat stays the default.
 *
 * 3D round R2 / 2.5D round 7: with a route line and a running train
 * (`glide`), the train is a raised marker with a direction arrow and a soft
 * shadow that glides along the line between updates (once a second, flat or
 * tilted), in place of the round marker. No three.js.
 *
 * 3D round R5: in 3D, when the server offers a ground-height file
 * (`terrain`), the ground rises into real hills and ghats, lightly shaded,
 * Its credit line joins the others.
 *
 * 3D round R3: `follow` keeps the camera on the train (every 3 s; jumps
 * instead of flying with reduced motion). In 3D it rides just behind it,
 * turned the way it runs; 2.5D round 7: on the flat map it stays north-up.
 * A drag or turn by the person stops following (onFollowEnd).
 */
import React, { useEffect, useRef } from 'react';
import maplibregl, { type GeoJSONSource, type StyleSpecification } from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import 'maplibre-gl/dist/maplibre-gl.css';
import { pillarFeatures } from '../../lib/rail/pillars';
import { reducedMotion } from '../../lib/threeD';
import { carPlaces, glideKm, type Glide } from '../../lib/rail3d/trainMath';
import { cumulativeKm } from '../../lib/rail/geo';
import type { RailTerrain } from '../../lib/railApi';
import { escapeHtml } from '../../lib/rail/pillars';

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
  /** 3D round R1: tilt the map and raise station pillars. */
  mode3d?: boolean;
  /** The next station, lit in 3D. */
  nextCode?: string | null;
  /** 3D round R2: the running train, for the 3D train (null when not running). */
  glide?: Glide | null;
  /** 3D round R5: hills under the 3D map. */
  terrain?: RailTerrain | null;
  /** 3D round R3: keep the camera behind the train. */
  follow?: boolean;
  onFollowEnd?: () => void;
}

let protocolAdded = false;
export function ensurePmtiles() {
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

export default function RailMap({ points, stops, markers = [], pmtilesUrl, glyphsUrl, label, className = '', mode3d = false, nextCode = null, glide = null, terrain = null, follow = false, onFollowEnd }: RailMapProps) {
  const box = useRef<HTMLDivElement | null>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const pins = useRef<maplibregl.Marker[]>([]);
  const navRef = useRef<any>(null);
  const trainPin = useRef<maplibregl.Marker | null>(null);
  const pinAdded = useRef(false);
  const gliding = points.length > 1 && !!glide;

  // make the map once per base map
  useEffect(() => {
    if (!box.current) return;
    if (pmtilesUrl || terrain) ensurePmtiles();
    const m = new maplibregl.Map({
      container: box.current,
      style: railMapStyle(pmtilesUrl, glyphsUrl),
      center: [79, 22],
      zoom: 4,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      maxPitch: 70,
    });
    m.touchZoomRotate.disableRotation();
    const credits = [pmtilesUrl ? null : '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>', terrain?.attribution ? escapeHtml(terrain.attribution) : null].filter(Boolean) as string[];
    m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: credits.length ? credits : undefined }));
    const nav = new maplibregl.NavigationControl({ showCompass: false });
    m.addControl(nav, 'top-right');
    navRef.current = nav;
    m.on('load', () => {
      m.addSource('route', { type: 'geojson', data: fc([]) });
      m.addSource('stops', { type: 'geojson', data: fc([]) });
      m.addSource('pillars', { type: 'geojson', data: fc([]) });
      if (terrain) {
        // Two sources from one file: MapLibre wants separate ones for the
        // ground itself and for the hill shading.
        const dem = { type: 'raster-dem' as const, url: `pmtiles://${terrain.url}`, encoding: terrain.encoding, tileSize: 256 };
        m.addSource('terrain', dem);
        m.addSource('hillshade', dem);
        m.addLayer({ id: 'hills', type: 'hillshade', source: 'hillshade', layout: { visibility: 'none' }, paint: { 'hillshade-shadow-color': '#05070b', 'hillshade-highlight-color': '#3a4552', 'hillshade-exaggeration': 0.35 } }, 'pillars');
      }
      m.addLayer({
        id: 'pillars', type: 'fill-extrusion', source: 'pillars', layout: { visibility: 'none' },
        paint: {
          'fill-extrusion-color': ['match', ['get', 'kind'], 'next', '#B026FF', 'end', '#00F0FF', '#5b6b80'],
          'fill-extrusion-height': ['get', 'h'],
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.85,
        },
      });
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- terrain is set once per map
  }, [pmtilesUrl, glyphsUrl, terrain?.url]);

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
      (m.getSource('pillars') as GeoJSONSource | undefined)?.setData(fc(pillarFeatures(stops, nextCode)));
      const all: Array<[number, number]> = points.length > 1 ? points : placed.map((s) => [s.lon!, s.lat!]);
      if (all.length >= 2) {
        const b = new maplibregl.LngLatBounds(all[0], all[0]);
        for (const p of all) b.extend(p);
        m.fitBounds(b, { padding: 36, duration: 0, maxZoom: 11 });
      }
    };
    if (m.getSource('route')) apply();
    else m.once('skrim-ready' as any, apply);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nextCode is applied by the 3D effect too
  }, [points, stops]);

  // 3D round R1: tilt, turning, pillars and a wider glow
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const apply = () => {
      (m.getSource('pillars') as GeoJSONSource | undefined)?.setData(fc(pillarFeatures(stops, nextCode)));
      if (m.getLayer('pillars')) m.setLayoutProperty('pillars', 'visibility', mode3d ? 'visible' : 'none');
      if (m.getLayer('route-glow')) {
        m.setPaintProperty('route-glow', 'line-width', mode3d ? 14 : 7);
        m.setPaintProperty('route-glow', 'line-blur', mode3d ? 6 : 0);
        m.setPaintProperty('route-glow', 'line-opacity', mode3d ? 0.32 : 0.18);
      }
      // 3D round R5: hills only in 3D (flat mode keeps the ground flat and cheap)
      if (m.getSource('terrain')) {
        m.setTerrain(mode3d && terrain ? { source: 'terrain', exaggeration: terrain.exaggeration } : null);
        if (m.getLayer('hills')) m.setLayoutProperty('hills', 'visibility', mode3d ? 'visible' : 'none');
      }
      if (mode3d) {
        m.dragRotate.enable();
        m.touchZoomRotate.enableRotation();
        m.touchPitch.enable();
      } else {
        m.dragRotate.disable();
        m.touchZoomRotate.disableRotation();
      }
      // The compass appears in 3D so the map can be turned back to north.
      if (navRef.current) m.removeControl(navRef.current);
      navRef.current = new maplibregl.NavigationControl({ showCompass: mode3d, visualizePitch: mode3d });
      m.addControl(navRef.current, 'top-right');
      const cam = { pitch: mode3d ? 55 : 0, bearing: mode3d ? m.getBearing() : 0 };
      if (reducedMotion()) m.jumpTo(cam); else m.easeTo({ ...cam, duration: 700 });
    };
    if (m.getSource('pillars')) apply();
    else m.once('skrim-ready' as any, apply);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- terrain follows its url
  }, [mode3d, nextCode, stops, pmtilesUrl, glyphsUrl, terrain?.url]);

  // 2.5D round 7: the gliding train marker (flat or tilted map)
  useEffect(() => {
    const m = map.current;
    if (!m || !gliding || !glide) {
      trainPin.current?.remove();
      trainPin.current = null;
      pinAdded.current = false;
      return;
    }
    const cum = cumulativeKm(points);
    if (!trainPin.current) {
      const el = document.createElement('div');
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', markers.find((mk) => mk.kind === 'train')?.label ?? 'Train');
      el.style.cssText = 'width:34px;height:34px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 6px 6px rgba(0,0,0,.6))';
      el.innerHTML = '<svg viewBox="0 0 34 34" width="34" height="34" aria-hidden="true"><circle cx="17" cy="17" r="12" fill="#00F0FF" stroke="#0b0f14" stroke-width="3"/><path d="M17 3 L23 12 L11 12 Z" fill="#00F0FF" stroke="#0b0f14" stroke-width="1.5"/><circle cx="14" cy="14" r="3" fill="#fff" fill-opacity=".6"/></svg>';
      trainPin.current = new maplibregl.Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'viewport' });
    }
    const pin = trainPin.current;
    const place = () => {
      const p = carPlaces(points, cum, glideKm(glide, Date.now()), 0.5, 1)[0];
      if (!p) return;
      pin.setLngLat([p.lon, p.lat]).setRotation(p.bearing);
      if (!pinAdded.current) { pin.addTo(m); pinAdded.current = true; }
    };
    place();
    const timer = setInterval(place, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the label is set once
  }, [gliding, glide, points]);
  useEffect(() => () => { trainPin.current?.remove(); trainPin.current = null; pinAdded.current = false; }, []);

  // 3D round R3: follow the train
  const followEndRef = useRef(onFollowEnd);
  followEndRef.current = onFollowEnd;
  useEffect(() => {
    const m = map.current;
    if (!m || !follow || !glide || points.length < 2) return;
    const cum = cumulativeKm(points);
    const tick = () => {
      const p = carPlaces(points, cum, glideKm(glide, Date.now()), 0.5, 1)[0];
      if (!p) return;
      const cam = mode3d
        ? { center: [p.lon, p.lat] as [number, number], bearing: p.bearing, pitch: 65, zoom: Math.max(m.getZoom(), 12.5) }
        : { center: [p.lon, p.lat] as [number, number], bearing: 0, pitch: 0, zoom: Math.max(m.getZoom(), 11) };
      if (reducedMotion()) m.jumpTo(cam); else m.easeTo({ ...cam, duration: 1800 });
    };
    tick();
    const timer = setInterval(tick, 3000);
    // A drag or turn by the person (not our own camera moves) stops following.
    const stop = (e: { originalEvent?: unknown }) => { if (e.originalEvent) followEndRef.current?.(); };
    m.on('dragstart', stop);
    m.on('rotatestart', stop);
    m.on('pitchstart', stop);
    return () => {
      clearInterval(timer);
      m.off('dragstart', stop);
      m.off('rotatestart', stop);
      m.off('pitchstart', stop);
    };
  }, [follow, mode3d, glide, points]);

  // train and "me" markers (the round train marker steps aside for the gliding one)
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    pins.current.forEach((p) => p.remove());
    pins.current = markers.filter((mk) => !(gliding && mk.kind === 'train')).map((mk) => {
      const el = document.createElement('div');
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', mk.label);
      el.title = mk.label;
      el.style.cssText = mk.kind === 'train'
        ? 'width:22px;height:22px;border-radius:9999px;background:#00F0FF;border:3px solid #0b0f14;box-shadow:0 0 14px rgba(0,240,255,.7)'
        : 'width:14px;height:14px;border-radius:9999px;background:#B026FF;border:2px solid #fff';
      return new maplibregl.Marker({ element: el }).setLngLat([mk.lon, mk.lat]).addTo(m);
    });
  }, [markers, gliding]);

  return <div ref={box} role="region" aria-label={label} className={`w-full rounded-3xl overflow-hidden border border-white/10 ${className}`} style={{ minHeight: 260 }} />;
}
