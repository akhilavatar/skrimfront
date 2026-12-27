/**
 * Awaaz Uchhal — a plain 2D drawing for phones and browsers without WebGL.
 * Same rules, simpler pictures.
 */
import { hazardAt, HERO_DUCK_H, HERO_H, HERO_W, solidAt, type Level, type State } from './engine';
import { eveningOf, themeFor } from './theme';
import type { Renderer } from './render3d';
import type { HazardSkin } from './skins';

/** Each obstacle's colour in the plain 2D drawing (every look must have one). */
export const HAZARD_COLORS: Record<HazardSkin, string> = {
  haybale: '#eab308', pot: '#9a3412', pots: '#c2410c', cart: '#92400e', dog: '#a16207', tyre: '#1f2937', crow: '#111827', handcart: '#b45309', haystack: '#ca8a04',
  sack: '#c8a465', pumpkin: '#ea580c', duck: '#f5f5f4', scarecrow: '#2563eb', sugarcane: '#4d7c0f', pipe: '#a8a29e', tractor: '#dc2626', parrot: '#16a34a', strawpile: '#eab308',
  toybox: '#a16207', dhol: '#b91c1c', sweetbox: '#ec4899', balloonstand: '#3b82f6', stall: '#fde68a', bigball: '#facc15', toytrain: '#dc2626', kite: '#ec4899', balloon: '#ef4444', tent: '#ef4444',
  suitcase: '#1d4ed8', kettle: '#a8a29e', bedroll: '#15803d', trunks: '#334155', parcels: '#d6b77a', portercart: '#b91c1c', trolley: '#475569', pigeon: '#6b7280', mailbags: '#78716c',
  diya: '#f59e0b', flowerbasket: '#f97316', lota: '#d97706', umbrella: '#f97316', flowerstall: '#facc15', brasspot: '#b45309', rickshaw: '#16a34a', boat: '#0f766e',
  bucket: '#ef4444', bluedrum: '#2563eb', paperboat: '#f8fafc', blacktank: '#111827', tarp: '#1d4ed8', rollingumbrella: '#7c3aed', taxi: '#facc15', umbrellafly: '#db2777', tanktower: '#374151',
  rock: '#78716c', milestone: '#facc15', firewood: '#92400e', boulder: '#57534e', logpile: '#78350f', rollingrock: '#6b7280', jeep: '#15803d', eagle: '#713f12', snowdrift: '#f1f5f9',
  cactus: '#4d7c0f', saddlebag: '#b91c1c', clayjars: '#c2410c', tallcactus: '#3f6212', chhatri: '#d6a35c', tumbleweed: '#a16207', camelcart: '#92400e', peacock: '#1d4ed8', sanddune: '#e6c07b',
  coconuts: '#78350f', fishbasket: '#a16207', bananabunch: '#facc15', coirstack: '#b45309', coconutstall: '#16a34a', rollingcoconut: '#65a30d', scooter: '#0ea5e9', kingfisher: '#0284c7', houseboat: '#92400e',
  solarpanel: '#1e3a8a', deliverybot: '#f8fafc', evcharger: '#10b981', solartree: '#0ea5e9', kiosk: '#6366f1', robocart: '#f59e0b', podcar: '#e2e8f0', drone: '#334155', cargopod: '#f97316',
};

export function create2D(canvas: HTMLCanvasElement, level: Level): Renderer {
  const th = themeFor(level.world);
  const ctx = canvas.getContext('2d')!;
  let camX = level.start.x;
  const evening = eveningOf(level.id);
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round((canvas.clientWidth || 360) * dpr);
    canvas.height = Math.round((canvas.clientHeight || 240) * dpr);
  }
  resize();
  function draw(s: State) {
    const W = canvas.width, H = canvas.height;
    const unit = H / 9;
    const h = s.hero;
    camX += (h.x - 3 - camX) * 0.15;
    const sx = (x: number) => (x - camX) * unit;
    const sy = (y: number) => H - (y + 2.5) * unit;
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, th.sky[0]); sky.addColorStop(1, evening > 0.3 ? '#fdba74' : th.sky[1]);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = th.water; ctx.fillRect(0, sy(-1.8), W, H);
    // only what is on screen is drawn (long levels have hundreds of things)
    const left = camX - 2, right = camX + W / unit + 2;
    // rest spots: a soft green band
    ctx.fillStyle = 'rgba(101,163,13,0.25)';
    for (const r of level.rests ?? []) if (r.x1 >= left && r.x0 <= right) ctx.fillRect(sx(r.x0), 0, (r.x1 - r.x0) * unit, H);
    for (const sd of level.solids) {
      if (sd.x + sd.w + 3 < left || sd.x - 3 > right) continue;
      const p = solidAt(sd, s.t);
      ctx.fillStyle = sd.bounce ? '#fef3c7' : sd.skin === 'plank' ? '#a16207' : th.groundSide;
      ctx.fillRect(sx(p.x), sy(p.y + sd.h), sd.w * unit, sd.h * unit);
      if (!sd.bounce && sd.skin !== 'plank') { ctx.fillStyle = th.groundTop; ctx.fillRect(sx(p.x), sy(p.y + sd.h), sd.w * unit, 0.15 * unit); }
    }
    level.hazards.forEach((hz, i) => {
      const x = hazardAt(hz, s.moverStart[i], s.t);
      if (x + hz.w < left || x > right) return;
      ctx.fillStyle = (HAZARD_COLORS as Record<string, string>)[hz.skin] ?? '#78716c';
      ctx.beginPath(); ctx.roundRect(sx(x), sy(hz.y + hz.h), hz.w * unit, hz.h * unit, unit * 0.15); ctx.fill();
    });
    ctx.fillStyle = '#fff7e6';
    level.kaudi.forEach((k, i) => { if (!s.collected[i] && k.x >= left && k.x <= right) { ctx.beginPath(); ctx.ellipse(sx(k.x), sy(k.y), unit * 0.2, unit * 0.14, 0, 0, 7); ctx.fill(); } });
    ctx.fillStyle = '#f97316'; ctx.fillRect(sx(level.finish), sy(3), unit * 0.25, unit * 3);
    if (level.chase && s.chaserX > -900) { ctx.fillStyle = '#a8a29e'; ctx.fillRect(sx(s.chaserX - 1.6), sy(1.6), unit * 1.6, unit * 1.2); }
    const hh = h.ducking ? HERO_DUCK_H : HERO_H;
    if (!(h.invulnT > 0 && Math.floor(s.t * 12) % 2 === 0)) {
      // Kukdi in 2D: body, tail, comb, beak, eye and running legs
      const cx = sx(h.x + HERO_W / 2), cy = sy(h.y + hh / 2), r = unit * 0.36, ry = unit * hh / 2;
      const legSwing = h.onGround && h.vx > 0.1 ? Math.sin(s.t * 22) * unit * 0.12 : 0;
      ctx.strokeStyle = '#ea580c'; ctx.lineWidth = Math.max(1, unit * 0.06);
      for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + d * r * 0.2, cy + ry * 0.7); ctx.lineTo(cx + d * r * 0.2 + d * legSwing, sy(h.y)); ctx.stroke(); }
      ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.moveTo(cx - r * 0.8, cy - ry * 0.1); ctx.lineTo(cx - r * 1.35, cy - ry * 0.9); ctx.lineTo(cx - r * 0.6, cy - ry * 0.5); ctx.fill();
      ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.ellipse(cx, cy, r, ry, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + r * 0.65, cy - ry * 0.75, r * 0.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(cx + r * 0.6, cy - ry * 1.25, r * 0.2, 0, 7); ctx.arc(cx + r * 0.85, cy - ry * 1.2, r * 0.17, 0, 7); ctx.fill();
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.moveTo(cx + r * 1.1, cy - ry * 0.85); ctx.lineTo(cx + r * 1.5, cy - ry * 0.72); ctx.lineTo(cx + r * 1.1, cy - ry * 0.6); ctx.fill();
      ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(cx + r * 0.85, cy - ry * 0.85, r * 0.08, 0, 7); ctx.fill();
    }
  }
  return { draw, resize, dispose() {} };
}
