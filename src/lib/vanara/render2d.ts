/**
 * Vanara Veer — a plain 2D drawing for phones and browsers without WebGL.
 * Same rules, simpler pictures.
 */
import { HERO_H, HERO_W, hookInReach, solidAt, type Level, type State } from './engine';
import { fruitOf } from './fruits';
import { kingdomTheme } from './theme';
import type { Renderer } from './render3d';

export function create2D(canvas: HTMLCanvasElement, level: Level): Renderer {
  const th = kingdomTheme(level.kingdom);
  const fruit = fruitOf(level.kingdom);
  const ctx = canvas.getContext('2d')!;
  let camX = level.start.x, camY = 0;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round((canvas.clientWidth || 360) * dpr);
    canvas.height = Math.round((canvas.clientHeight || 240) * dpr);
  }
  resize();
  function draw(s: State) {
    const W = canvas.width, H = canvas.height, unit = H / 8, h = s.hero;
    camX += (h.x - 4 - camX) * 0.15;
    camY += (Math.max(0, h.y - 3) - camY) * 0.1;
    const sx = (x: number) => (x - camX) * unit;
    const sy = (y: number) => H - (y - camY + 2.5) * unit;
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, th.sky[0]); sky.addColorStop(1, th.sky[1]);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // the bottom of the gaps: water, mist or a dark chasm, with a light line on top
    ctx.fillStyle = th.pit.kind === 'mist' ? '#ffffff' : th.pit.color; ctx.fillRect(0, sy(-2.7), W, H);
    ctx.fillStyle = th.pit.edge; ctx.globalAlpha = 0.6; ctx.fillRect(0, sy(-2.7), W, Math.max(2, unit * 0.06)); ctx.globalAlpha = 1;
    for (let si = 0; si < level.solids.length; si++) {
      const sd = level.solids[si];
      if (s.broken.includes(si)) continue;
      const p = solidAt(sd, s.t);
      ctx.fillStyle = sd.skin === 'branch' || sd.skin === 'log' ? th.trunk : sd.skin === 'rock' ? '#78716c' : sd.skin === 'crackwall' || sd.skin === 'lockstone' ? '#a8a29e' : th.groundSide;
      ctx.fillRect(sx(p.x), sy(p.y + sd.h), sd.w * unit, sd.h * unit);
      if (!['branch', 'log', 'rock', 'hay', 'crate', 'cart', 'boat', 'train', 'island', 'kite', 'bridge', 'crackwall', 'lockstone'].includes(sd.skin)) { ctx.fillStyle = sd.skin === 'quicksand' ? '#b45309' : sd.skin === 'ice' ? '#bae6fd' : th.groundTop; ctx.fillRect(sx(p.x), sy(p.y + sd.h), sd.w * unit, 0.16 * unit); }
    }
    ctx.fillStyle = '#166534';
    for (const hz of level.hazards) { const n = Math.max(2, Math.round(hz.w / 0.3)); for (let i = 0; i < n; i++) { const x0 = hz.x + (i / n) * hz.w; ctx.beginPath(); ctx.moveTo(sx(x0), sy(hz.y)); ctx.lineTo(sx(x0 + hz.w / n / 2), sy(hz.y + hz.h)); ctx.lineTo(sx(x0 + hz.w / n), sy(hz.y)); ctx.fill(); } }
    ctx.strokeStyle = '#a16207'; ctx.lineWidth = unit * 0.06;
    for (const k of level.hooks) { ctx.beginPath(); ctx.moveTo(sx(k.x), sy(k.y + 6)); ctx.lineTo(sx(k.x), sy(k.y)); ctx.stroke(); ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), unit * 0.14, 0, 7); ctx.stroke(); }
    const reach = hookInReach(s, level);
    if (reach >= 0) { const k = level.hooks[reach]; ctx.strokeStyle = '#fde68a'; ctx.lineWidth = unit * 0.08; ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), unit * (0.32 + Math.sin(s.t * 14) * 0.05), 0, 7); ctx.stroke(); ctx.strokeStyle = '#a16207'; ctx.lineWidth = unit * 0.06; }
    level.creatures.forEach((def, i) => {
      const c = s.creatures[i];
      ctx.fillStyle = c.calmed ? '#d6a35c' : ({ snake: '#4d7c0f', hornet: '#facc15', beetle: '#57534e' } as Record<string, string>)[def.kind] ?? '#3f3f46';
      ctx.beginPath(); ctx.roundRect(sx(c.x), sy(c.y + def.h), def.w * unit, def.h * unit, unit * 0.3); ctx.fill();
    });
    // the kingdom's fruit: a round fruit with a leaf (bananas and dates are long)
    level.kaudi.forEach((k, i) => {
      if (s.kaudi[i]) return;
      const long = fruit.id === 'banana' || fruit.id === 'dates';
      ctx.fillStyle = fruit.color; ctx.beginPath(); ctx.ellipse(sx(k.x), sy(k.y), unit * (long ? 0.1 : 0.16), unit * (long ? 0.2 : 0.16), long ? 0.5 : 0, 0, 7); ctx.fill();
      ctx.fillStyle = fruit.accent; ctx.beginPath(); ctx.arc(sx(k.x) + unit * 0.05, sy(k.y) - unit * 0.04, unit * 0.06, 0, 7); ctx.fill();
      ctx.fillStyle = fruit.leaf; ctx.beginPath(); ctx.ellipse(sx(k.x) + unit * 0.06, sy(k.y) - unit * 0.17, unit * 0.08, unit * 0.035, -0.4, 0, 7); ctx.fill();
    });
    ctx.fillStyle = '#581c87';
    level.jamun.forEach((k, i) => { if (!s.jamun[i]) { ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), unit * 0.18, 0, 7); ctx.fill(); } });
    ctx.fillStyle = '#d97706'; ctx.fillRect(sx(level.finish.x), sy(level.finish.y + 2.8), unit * 0.2, unit * 2.8); ctx.fillRect(sx(level.finish.x + 1.1), sy(level.finish.y + 2.8), unit * 0.2, unit * 2.8); ctx.fillRect(sx(level.finish.x - 0.2), sy(level.finish.y + 2.9), unit * 1.7, unit * 0.2);
    ctx.fillStyle = '#ca8a04'; ctx.beginPath(); ctx.arc(sx(level.finish.x + 0.65), sy(level.finish.y + 2.1), unit * 0.22, 0, 7); ctx.fill();
    if (level.boss && s.boss) { const b = s.boss, d = level.boss; ctx.fillStyle = b.phase === 'calm' ? '#d6a35c' : b.phase === 'dizzy' ? '#fde047' : '#7f1d1d'; ctx.beginPath(); ctx.roundRect(sx(b.x), sy(b.y + d.h), d.w * unit, d.h * unit, unit * 0.4); ctx.fill(); }
    ctx.fillStyle = '#a16207'; for (const w of s.waves) ctx.fillRect(sx(w.x), sy(w.y + 0.45), unit * 0.6, unit * 0.45);
    ctx.fillStyle = '#3f6212'; for (const sd of s.seeds) { ctx.beginPath(); ctx.arc(sx(sd.x), sy(sd.y), unit * 0.22, 0, 7); ctx.fill(); }
    (level.cages ?? []).forEach((cg, i) => { if (!s.cagesOpen[i]) { ctx.strokeStyle = '#ca8a04'; ctx.lineWidth = unit * 0.06; ctx.strokeRect(sx(cg.x - 0.55), sy(cg.y + 1.3), unit * 1.1, unit * 1.3); } });
    ctx.fillStyle = '#fde68a';
    for (const p of s.projectiles) { ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), unit * (p.weapon === 'chakri' ? 0.3 : 0.12), 0, 7); ctx.fill(); }
    if (h.swing) { const k = level.hooks[h.swing.hook]; ctx.strokeStyle = '#8b5a2b'; ctx.beginPath(); ctx.moveTo(sx(h.x + HERO_W / 2), sy(h.y + HERO_H / 2)); ctx.lineTo(sx(k.x), sy(k.y)); ctx.stroke(); }
    if (!(h.invulnT > 0 && Math.floor(s.t * 12) % 2 === 0)) {
      ctx.fillStyle = '#8b5a2b'; ctx.strokeStyle = '#1c1208'; ctx.lineWidth = Math.max(1.5, unit * 0.05);
      ctx.beginPath(); ctx.ellipse(sx(h.x + HERO_W / 2), sy(h.y + HERO_H / 2), unit * HERO_W / 2, unit * HERO_H / 2, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(sx(h.x + HERO_W / 2 + h.facing * 0.15), sy(h.y + HERO_H * 0.8), unit * 0.14, 0, 7); ctx.fill();
      ctx.fillStyle = '#fb923c'; ctx.fillRect(sx(h.x + 0.05), sy(h.y + HERO_H * 0.98), unit * (HERO_W - 0.1), unit * 0.08); // the saffron headband
      if (h.spinT > 0) { ctx.strokeStyle = 'rgba(253,230,138,0.8)'; ctx.lineWidth = unit * 0.06; ctx.beginPath(); ctx.arc(sx(h.x + HERO_W / 2), sy(h.y + HERO_H / 2), unit * 1.5, 0, 7); ctx.stroke(); }
      if (h.attackT > 0) { ctx.strokeStyle = '#d6b46a'; ctx.lineWidth = unit * 0.08; ctx.beginPath(); ctx.moveTo(sx(h.x + HERO_W / 2), sy(h.y + 0.6)); ctx.lineTo(sx(h.x + HERO_W / 2 + h.facing * 1.3), sy(h.y + 0.4)); ctx.stroke(); }
    }
  }
  return { draw, resize, dispose() {}, lighter: () => null, fx() {}, stats: () => ({ calls: 0, triangles: 0, quality: '2d' }) };
}
