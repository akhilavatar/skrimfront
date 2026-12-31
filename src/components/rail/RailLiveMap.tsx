/**
 * Skrim Rail live-map round 2 — every running train on one map.
 *
 * MapLibre on a plain dark background: the railway lines and the names of the
 * end stations come from our own server, so no base map (and no border) is
 * needed. When a base map file is set on the server (RAIL_MAP_PMTILES_URL),
 * it is drawn underneath, as on a train's own map.
 *
 * Trains are one layer of small pictures drawn in code: a coach seen from
 * above, coloured by kind, turned the way it runs. Between updates they are
 * moved on towards where the server says they'll be a minute later.
 * Loaded only when the map is opened (React.lazy).
 */
import { useEffect, useRef } from 'react';
import maplibregl, { type GeoJSONSource } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { MapTrain, NetworkLines, RailMapSettings } from '../../lib/railApi';
import { boundsOf, KIND_COLOURS, kindOf, movedPlace, runKey } from '../../lib/rail/liveMap';
import { reducedMotion } from '../../lib/threeD';
import { ensurePmtiles, railMapStyle } from './RailMap';

const fc = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features });
/** India, roughly: the first view when there are no lines yet. */
const START: [[number, number], [number, number]] = [[68, 7], [97, 34]];
const NEAR_ZOOM = 9;

/** A coach from above, nose up: 40 x 72 px, drawn at 2x. */
function trainPicture(colour: string): ImageData {
  const c = document.createElement('canvas');
  c.width = 40;
  c.height = 72;
  const g = c.getContext('2d')!;
  g.shadowColor = colour;
  g.shadowBlur = 8;
  g.fillStyle = colour;
  g.beginPath();
  g.moveTo(9, 28);
  g.quadraticCurveTo(10, 8, 20, 7);
  g.quadraticCurveTo(30, 8, 31, 28);
  g.lineTo(31, 60);
  g.quadraticCurveTo(31, 65, 26, 65);
  g.lineTo(14, 65);
  g.quadraticCurveTo(9, 65, 9, 60);
  g.closePath();
  g.fill();
  g.shadowBlur = 0;
  g.lineWidth = 2;
  g.strokeStyle = '#0A0A0A';
  g.stroke();
  g.fillStyle = '#0A0A0A';
  g.beginPath(); // windscreen
  g.moveTo(13, 25); g.quadraticCurveTo(20, 15, 27, 25); g.closePath();
  g.fill();
  g.globalAlpha = 0.45; // roof vents
  for (const y of [34, 43, 52]) g.fillRect(15, y, 10, 4);
  return g.getImageData(0, 0, 40, 72);
}

export interface RailLiveMapProps {
  trains: MapTrain[];
  /** When `trains` came in (this phone's clock), and how far ahead lat2/lon2 is. */
  receivedAt: number;
  moveSec: number;
  network: NetworkLines | null;
  base: RailMapSettings;
  selected: string | null;
  /** The chosen train's own line, lit up. */
  line: Array<[number, number]> | null;
  label: string;
  onSelect: (key: string | null) => void;
  onFail: () => void;
}

export default function RailLiveMap(p: RailLiveMapProps) {
  const box = useRef<HTMLDivElement | null>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const now = useRef(p);
  now.current = p;
  const names = useRef<maplibregl.Marker[]>([]);
  const framed = useRef(false);

  useEffect(() => {
    if (!box.current) return;
    if (p.base.pmtilesUrl) ensurePmtiles();
    let m: maplibregl.Map;
    try {
      m = new maplibregl.Map({ container: box.current, style: railMapStyle(p.base.pmtilesUrl, p.base.glyphsUrl), bounds: START, attributionControl: false, dragRotate: false, pitchWithRotate: false, minZoom: 3 });
    } catch {
      now.current.onFail(); // no WebGL on this phone: the screen shows the list instead
      return;
    }
    m.touchZoomRotate.disableRotation();
    if (p.base.pmtilesUrl) m.addControl(new maplibregl.AttributionControl({ compact: true }));
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    let ready = false;

    const draw = () => {
      if (!ready) return;
      const { trains, receivedAt, moveSec, selected } = now.current;
      const since = Date.now() - receivedAt;
      (m.getSource('trains') as GeoJSONSource | undefined)?.setData(fc(trains.map((t) => ({
        type: 'Feature',
        properties: { key: runKey(t), kind: kindOf(t), bearing: t.bearing, on: runKey(t) === selected ? 1 : 0 },
        geometry: { type: 'Point', coordinates: movedPlace(t, since, moveSec) },
      }))));
    };
    m.on('load', () => {
      for (const [kind, colour] of Object.entries(KIND_COLOURS)) m.addImage(`train-${kind}`, trainPicture(colour), { pixelRatio: 2 });
      m.addSource('net', { type: 'geojson', data: fc([]) });
      m.addSource('line', { type: 'geojson', data: fc([]) });
      m.addSource('hubs', { type: 'geojson', data: fc([]) });
      m.addSource('trains', { type: 'geojson', data: fc([]) });
      const round = { 'line-cap': 'round', 'line-join': 'round' } as const;
      m.addLayer({ id: 'net-glow', type: 'line', source: 'net', layout: round, paint: { 'line-color': '#5B4BFF', 'line-width': 6, 'line-blur': 5, 'line-opacity': 0.28 } });
      m.addLayer({ id: 'net', type: 'line', source: 'net', layout: round, paint: { 'line-color': '#6E7BA8', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.9, 10, 2.4], 'line-opacity': 0.8 } });
      m.addLayer({ id: 'line-glow', type: 'line', source: 'line', layout: round, paint: { 'line-color': '#00F0FF', 'line-width': 12, 'line-blur': 8, 'line-opacity': 0.35 } });
      m.addLayer({ id: 'line', type: 'line', source: 'line', layout: round, paint: { 'line-color': '#00F0FF', 'line-width': 3 } });
      m.addLayer({ id: 'hubs', type: 'circle', source: 'hubs', paint: { 'circle-radius': 3, 'circle-color': '#0A0A0A', 'circle-stroke-color': '#E5E7EB', 'circle-stroke-width': 1.5 } });
      m.addLayer({ id: 'chosen', type: 'circle', source: 'trains', filter: ['==', ['get', 'on'], 1], paint: { 'circle-radius': 22, 'circle-color': '#00F0FF', 'circle-opacity': 0.18, 'circle-stroke-color': '#00F0FF', 'circle-stroke-width': 2 } });
      m.addLayer({
        id: 'trains', type: 'symbol', source: 'trains',
        layout: {
          'icon-image': ['concat', 'train-', ['get', 'kind']],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 4, 0.62, 8, 0.95, 12, 1.35],
          'icon-rotate': ['get', 'bearing'],
          'icon-rotation-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      });
      ready = true;
      m.fire('skrim-ready' as any);
      draw();
    });
    // A finger is bigger than a train: look a little way round the tap and take the nearest.
    m.on('click', (e) => {
      const r = 18;
      const hits = m.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ['trains'] });
      const near = hits
        .map((h) => { const q = m.project((h.geometry as GeoJSON.Point).coordinates as [number, number]); return { key: String(h.properties?.key), d: Math.hypot(q.x - e.point.x, q.y - e.point.y) }; })
        .sort((a, b) => a.d - b.d)[0];
      now.current.onSelect(near ? near.key : null);
    });
    // Far out a minute's travel is under a pixel, so once a second is plenty; close in, move smoothly.
    let last = 0;
    let frame = 0;
    const calm = reducedMotion();
    const loop = (t: number) => {
      frame = requestAnimationFrame(loop);
      if (document.visibilityState !== 'visible' || t - last < (!calm && m.getZoom() >= NEAR_ZOOM ? 66 : 1000)) return;
      last = t;
      draw();
    };
    frame = requestAnimationFrame(loop);
    map.current = m;
    return () => {
      cancelAnimationFrame(frame);
      names.current.forEach((x) => x.remove());
      names.current = [];
      m.remove();
      map.current = null;
      framed.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one map per base map
  }, [p.base.pmtilesUrl, p.base.glyphsUrl]);

  /** Runs `fn` once the map can take data; `fn` may return its own clean-up. */
  const whenReady = (fn: (m: maplibregl.Map) => void | (() => void)) => {
    const m = map.current;
    if (!m) return undefined;
    let undo: (() => void) | undefined;
    const run = () => { undo = fn(m) || undefined; };
    if (m.getSource('trains')) run();
    else m.once('skrim-ready' as any, run);
    return () => { m.off('skrim-ready' as any, run); if (undo) undo(); };
  };

  // the railway lines and the end stations' names
  useEffect(() => whenReady((m) => {
    if (!p.network) return;
    (m.getSource('net') as GeoJSONSource).setData(fc(p.network.lines.map((l) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: l } }))));
    (m.getSource('hubs') as GeoJSONSource).setData(fc(p.network.hubs.map((h) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [h.lon, h.lat] } }))));
    names.current.forEach((x) => x.remove());
    names.current = p.network.hubs.map((h) => {
      const el = document.createElement('div');
      el.textContent = h.name;
      el.setAttribute('aria-hidden', 'true');
      el.style.cssText = 'color:#D7DCE8;font:600 11px system-ui,sans-serif;text-shadow:0 0 4px #0A0A0A,0 0 4px #0A0A0A,0 0 6px #0A0A0A;pointer-events:none;white-space:nowrap';
      return new maplibregl.Marker({ element: el, anchor: 'left', offset: [7, 0] }).setLngLat([h.lon, h.lat]).addTo(m);
    });
    // Names that would cover a busier station's name wait until you zoom in.
    const tidy = () => {
      const kept: Array<[number, number, number]> = [];
      names.current.forEach((mk, i) => {
        const h = p.network!.hubs[i];
        const q = m.project([h.lon, h.lat]);
        const w = h.name.length * 6.6 + 10;
        const clash = kept.some(([x, y, kw]) => Math.abs(q.y - y) < 16 && q.x < x + kw && x < q.x + w);
        mk.getElement().style.visibility = clash ? 'hidden' : 'visible';
        if (!clash) kept.push([q.x, q.y, w]);
      });
    };
    tidy();
    m.on('zoom', tidy);
    if (!framed.current) {
      const b = boundsOf(p.network.lines.flat());
      if (b) { framed.current = true; m.fitBounds(b, { padding: 28, duration: 0 }); tidy(); }
    }
    return () => { m.off('zoom', tidy); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- drawn again only for a new network
  }), [p.network, p.base.pmtilesUrl, p.base.glyphsUrl]);

  // the chosen train's line
  useEffect(() => whenReady((m) => {
    (m.getSource('line') as GeoJSONSource).setData(fc(p.line && p.line.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: p.line } }] : []));
    const b = p.line ? boundsOf(p.line) : null;
    if (b) m.fitBounds(b, { padding: { top: 60, left: 40, right: 60, bottom: 240 }, maxZoom: 10, duration: reducedMotion() ? 0 : 900 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- follows the line only
  }), [p.line]);

  // MapLibre's own CSS makes its box position:relative, so the size comes from a box round it.
  return <div className="absolute inset-0 [&_.maplibregl-ctrl-group]:invert"><div ref={box} role="region" aria-label={p.label} className="w-full h-full" /></div>;
}
