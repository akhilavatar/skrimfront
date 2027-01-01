/**
 * Truth or Dare "Together" 3D wheel (Three.js, downloaded only when used).
 * A glossy wheel tilted back on a glowing stand: one coloured slice per
 * player with their name, gold pegs on every slice edge, a flapper at the
 * top that kicks when a peg passes, rim lights that chase while it spins,
 * and the winning slice glowing once it stops. Angles follow wheelSpin.ts
 * (degrees, clockwise, pointer at the top).
 */
import * as THREE from 'three';
import { pegCount } from './wheelSpin';

export interface Wheel3D {
  /** Draw the wheel turned `rotDeg` degrees. `speed` (0–1) drives the rim lights; `winner` lights a slice. */
  draw(rotDeg: number, speed: number, winner: number | null, now: number): void;
  /** The flapper kicks (call when a peg passes). */
  kick(): void;
  dispose(): void;
}

const FONT = '900 44px system-ui, -apple-system, "Segoe UI", sans-serif';

export function createWheel3D(canvas: HTMLCanvasElement, names: string[], colors: string[]): Wheel3D {
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowEnd, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowEnd ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
  cam.position.set(0, -1.6, 7.2);
  cam.lookAt(0, 0.15, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x1a1030, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2, 3, 5); scene.add(key);
  const rimLight = new THREE.PointLight(0xffb347, 6, 10); rimLight.position.set(0, 0, 2); scene.add(rimLight);

  const n = Math.max(1, names.length);
  const slice = (Math.PI * 2) / n;
  // The face: drawn on a canvas in the same angles as the 2D wheel (clockwise from the right).
  const faceCanvas = document.createElement('canvas'); faceCanvas.width = faceCanvas.height = 1024;
  const g = faceCanvas.getContext('2d')!;
  const c = 512, R = 500;
  names.forEach((name, i) => {
    const a0 = i * slice, a1 = (i + 1) * slice;
    const grad = g.createRadialGradient(c, c, 40, c, c, R);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.18, colors[i % colors.length]); grad.addColorStop(1, colors[i % colors.length]);
    g.fillStyle = grad; g.beginPath(); g.moveTo(c, c); g.arc(c, c, R, a0, a1); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 6; g.stroke();
    g.save(); g.translate(c, c); g.rotate(a0 + slice / 2);
    g.fillStyle = '#fff'; g.font = FONT; g.textAlign = 'right'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 8;
    g.fillText(name.slice(0, 12), R - 40, 0);
    g.restore();
  });
  g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.arc(c, c, R, Math.PI * 1.05, Math.PI * 1.75); g.lineTo(c, c); g.fill(); // a soft shine
  const faceTex = keep(new THREE.CanvasTexture(faceCanvas)); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 4;

  const tilt = new THREE.Group(); tilt.rotation.x = -0.42; scene.add(tilt);
  const wheel = new THREE.Group(); tilt.add(wheel);
  const face = new THREE.Mesh(keep(new THREE.CircleGeometry(2, 96)), keep(new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.35, metalness: 0.1 })));
  face.position.z = 0.13; wheel.add(face);
  const body = new THREE.Mesh(keep(new THREE.CylinderGeometry(2.08, 2.08, 0.24, 96)), keep(new THREE.MeshStandardMaterial({ color: '#2b1838', metalness: 0.6, roughness: 0.3 })));
  body.rotation.x = Math.PI / 2; wheel.add(body);
  const rim = new THREE.Mesh(keep(new THREE.TorusGeometry(2.08, 0.07, 14, 120)), keep(new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.9, roughness: 0.25, emissive: '#7a4a00', emissiveIntensity: 0.4 })));
  rim.position.z = 0.13; wheel.add(rim);
  const hub = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.32, 0.36, 0.3, 40)), keep(new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.8, roughness: 0.2 })));
  hub.rotation.x = Math.PI / 2; hub.position.z = 0.2; wheel.add(hub);
  const pegGeo = keep(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 12));
  const pegMat = keep(new THREE.MeshStandardMaterial({ color: '#fde68a', metalness: 0.9, roughness: 0.2 }));
  const pegs = pegCount(n);
  for (let i = 0; i < pegs; i++) {
    const a = -(i * (Math.PI * 2)) / pegs;
    const p = new THREE.Mesh(pegGeo, pegMat); p.rotation.x = Math.PI / 2; p.position.set(Math.cos(a) * 1.92, Math.sin(a) * 1.92, 0.2); wheel.add(p);
  }
  // chasing rim lights (they sit on the stand, not the wheel)
  const bulbs: THREE.Mesh[] = [];
  const bulbGeo = keep(new THREE.SphereGeometry(0.06, 10, 8));
  const BULBS = lowEnd ? 18 : 28;
  for (let i = 0; i < BULBS; i++) {
    const a = (i / BULBS) * Math.PI * 2;
    const m = new THREE.Mesh(bulbGeo, keep(new THREE.MeshBasicMaterial({ color: '#fff7cc' })));
    m.position.set(Math.cos(a) * 2.32, Math.sin(a) * 2.32, 0.05); tilt.add(m); bulbs.push(m);
  }
  const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(2.32, 0.11, 12, 120)), keep(new THREE.MeshStandardMaterial({ color: '#4c1d95', metalness: 0.5, roughness: 0.4 })));
  ring.position.z = -0.05; tilt.add(ring);
  // the flapper at the top
  const flapper = new THREE.Group(); flapper.position.set(0, 2.32, 0.32); tilt.add(flapper);
  const flap = new THREE.Mesh(keep(new THREE.ConeGeometry(0.16, 0.5, 16)), keep(new THREE.MeshStandardMaterial({ color: '#ef4444', metalness: 0.3, roughness: 0.3, emissive: '#7f1d1d', emissiveIntensity: 0.6 })));
  flap.rotation.z = Math.PI; flap.position.y = -0.18; flapper.add(flap);
  const cap = new THREE.Mesh(keep(new THREE.SphereGeometry(0.15, 16, 12)), keep(new THREE.MeshStandardMaterial({ color: '#fde68a', metalness: 0.9, roughness: 0.2 })));
  flapper.add(cap);
  let kick = 0;
  // winner glow: a bright wedge over the landed slice
  const glowMat = keep(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  const glow = new THREE.Mesh(keep(new THREE.CircleGeometry(2, 48, 0, slice)), glowMat); glow.position.z = 0.14; wheel.add(glow);

  let last = 0;
  function resize() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    const pr = renderer.getPixelRatio();
    if (canvas.width !== Math.floor(w * pr) || canvas.height !== Math.floor(h * pr)) renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  return {
    draw(rotDeg, speed, winner, now) {
      const dt = Math.min(0.1, Math.max(0, now - last)); last = now;
      resize();
      // Three.js turns counter-clockwise for a positive z angle; the wheel turns clockwise.
      wheel.rotation.z = -(rotDeg * Math.PI) / 180;
      kick = Math.max(0, kick - dt * 6);
      flapper.rotation.z = kick * 0.55;
      bulbs.forEach((b, i) => {
        const on = speed > 0.02 ? ((i + Math.floor(now * (6 + 30 * speed))) % 3 === 0) : Math.sin(now * 2 + i) > 0.2;
        (b.material as THREE.MeshBasicMaterial).color.set(on ? (winner !== null ? colors[winner % colors.length] : '#fff7cc') : '#5b4a2a');
      });
      if (winner !== null) {
        glow.rotation.z = -(winner + 1) * slice; // CircleGeometry starts at the x axis and goes counter-clockwise
        glowMat.opacity = 0.18 + 0.12 * Math.sin(now * 6);
      } else glowMat.opacity = Math.max(0, glowMat.opacity - dt * 2);
      rimLight.intensity = 4 + speed * 10;
      renderer.render(scene, cam);
    },
    kick() { kick = 1; },
    dispose() { disposables.forEach((d) => d.dispose()); renderer.dispose(); },
  };
}
