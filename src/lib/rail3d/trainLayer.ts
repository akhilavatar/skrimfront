/**
 * Skrim Rail 3D round R2 — the 3D train drawn on the MapLibre map.
 *
 * Our own simple model, built in code (no downloaded model): a purple engine
 * with a lit lamp and dark-blue coaches with a cyan window band. It is a
 * MapLibre custom layer that shares the map's WebGL canvas through three.js
 * (loaded only in 3D mode). The train glides between live updates using the
 * timetable (trainMath.glideKm) and its cars bend round curves. It redraws
 * only while it is moving, so a still map costs nothing.
 *
 * 3D round R5: with hills turned on, each car sits on the ground's height.
 */
import * as THREE from 'three';
import maplibregl from 'maplibre-gl';
import { cumulativeKm, type LonLat } from '../rail/geo';
import { carLengthM, carPlaces, glideKm, type Glide } from './trainMath';

export interface TrainLayer {
  layer: any;
  setLine(points: LonLat[]): void;
  setGlide(g: Glide | null): void;
}

const COACHES = 6;

export function createTrainLayer(id = 'train3d'): TrainLayer {
  let map: any = null;
  let renderer: THREE.WebGLRenderer | null = null;
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const cars: THREE.Group[] = [];
  const disposables: Array<{ dispose(): void }> = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };

  let line: LonLat[] = [];
  let cum: number[] = [];
  let glide: Glide | null = null;
  let shownKm: number | null = null;
  let lastTarget = 0;
  let targetKm: number | null = null;

  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const sun = new THREE.DirectionalLight(0xffffff, 0.9);
  sun.position.set(0.4, -0.6, 1);
  scene.add(sun);

  // Unit car: 1 long (x), 0.14 wide (y), 0.17 tall (z); scaled to metres later.
  const body = keep(new THREE.BoxGeometry(0.92, 0.14, 0.15));
  const band = keep(new THREE.BoxGeometry(0.8, 0.142, 0.035));
  const nose = keep(new THREE.BoxGeometry(0.12, 0.13, 0.1));
  const lampGeo = keep(new THREE.SphereGeometry(0.025, 8, 6));
  const engineMat = keep(new THREE.MeshLambertMaterial({ color: '#B026FF' }));
  const coachMat = keep(new THREE.MeshLambertMaterial({ color: '#1f2a5a' }));
  const bandMat = keep(new THREE.MeshBasicMaterial({ color: '#00F0FF' }));
  const lampMat = keep(new THREE.MeshBasicMaterial({ color: '#fff4c2' }));
  for (let i = 0; i <= COACHES; i++) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(body, i === 0 ? engineMat : coachMat);
    b.position.z = 0.1;
    g.add(b);
    const w = new THREE.Mesh(band, bandMat);
    w.position.z = 0.12;
    g.add(w);
    if (i === 0) {
      const n = new THREE.Mesh(nose, engineMat);
      n.position.set(0.47, 0, 0.08);
      g.add(n);
      const lamp = new THREE.Mesh(lampGeo, lampMat);
      lamp.position.set(0.53, 0, 0.11);
      g.add(lamp);
    }
    g.visible = false;
    scene.add(g);
    cars.push(g);
  }

  const place = () => {
    if (!map || line.length < 2 || shownKm === null) { cars.forEach((c) => { c.visible = false; }); return null; }
    const center = map.getCenter();
    const lenM = carLengthM(center.lat, map.getZoom());
    const places = carPlaces(line, cum, shownKm, lenM / 1000, cars.length);
    const origin = maplibregl.MercatorCoordinate.fromLngLat([places[0].lon, places[0].lat], 0);
    places.forEach((p, i) => {
      const mc = maplibregl.MercatorCoordinate.fromLngLat([p.lon, p.lat], 0);
      const s = mc.meterInMercatorCoordinateUnits() * lenM;
      const c = cars[i];
      c.visible = true;
      // Ground height (metres, already stretched) when hills are on; 0 otherwise.
      let ground = 0;
      try { ground = map.terrain ? (map.queryTerrainElevation?.([p.lon, p.lat]) ?? 0) : 0; } catch { ground = 0; }
      c.position.set(mc.x - origin.x, mc.y - origin.y, ground * mc.meterInMercatorCoordinateUnits());
      c.scale.set(s, s, s);
      // Compass bearing to an angle on the map plane (x east, y south).
      const b = (p.bearing * Math.PI) / 180;
      c.rotation.z = Math.atan2(-Math.cos(b), Math.sin(b));
    });
    return origin;
  };

  const layer = {
    id,
    type: 'custom',
    renderingMode: '3d',
    onAdd(m: any, gl: WebGLRenderingContext | WebGL2RenderingContext) {
      map = m;
      renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
    },
    render(_gl: unknown, args: any) {
      if (!renderer || !map) return;
      const now = Date.now();
      if (glide && now - lastTarget > 1000) { targetKm = glideKm(glide, now); lastTarget = now; }
      let moving = false;
      if (targetKm !== null) {
        if (shownKm === null || Math.abs(targetKm - shownKm) > 50) shownKm = targetKm;
        const d = targetKm - shownKm;
        if (Math.abs(d) > 0.0005) { shownKm += d * 0.08; moving = true; } else shownKm = targetKm;
      }
      const origin = place();
      if (!origin) return;
      // MapLibre 5 passes an object; older versions passed the matrix itself.
      const raw = args?.defaultProjectionData?.mainMatrix ?? args?.modelViewProjectionMatrix ?? args;
      const m = new THREE.Matrix4().fromArray(Array.from(raw as ArrayLike<number>));
      camera.projectionMatrix = m.multiply(new THREE.Matrix4().makeTranslation(origin.x, origin.y, origin.z));
      renderer.resetState();
      renderer.render(scene, camera);
      if (moving || (glide && glide.running)) {
        // Keep gliding: about once a second is enough when the change is tiny.
        if (moving) map.triggerRepaint(); else setTimeout(() => map?.triggerRepaint(), 1000);
      }
    },
    onRemove() {
      disposables.forEach((d) => { try { d.dispose(); } catch { /* gone */ } });
      renderer?.dispose();
      renderer = null;
      map = null;
    },
  };

  return {
    layer,
    setLine(points) {
      line = points;
      cum = cumulativeKm(points);
      map?.triggerRepaint();
    },
    setGlide(g) {
      glide = g;
      targetKm = g ? glideKm(g, Date.now()) : null;
      lastTarget = Date.now();
      if (!g) shownKm = null;
      map?.triggerRepaint();
    },
  };
}
