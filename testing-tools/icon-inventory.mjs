// SkrimChat icon inventory - TESTING TOOL, not app code (never imported by the app).
// Used by the "Visual & Icon Review" test module.
//
//   node testing-tools/icon-inventory.mjs
//
// Reads src/ (read-only) and writes a TEMPORARY review folder outside src/:
//   .testing-state/icon-review/icon-usage.md    - summary: icons per action, mixed sizes/strokes,
//                                                 icon buttons with no label, emoji used as icons
//   .testing-state/icon-review/icon-by-file.md  - every file (screen/component) -> icons it uses
//   .testing-state/icon-review/icons.html       - every icon in a grid with its name, on the app's
//                                                 dark neon glass background (for ONE screenshot)
// Delete .testing-state/icon-review/ when the review is finished.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as Lucide from 'lucide-react';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(repo, 'src');
const outDir = path.join(repo, '.testing-state', 'icon-review');
fs.mkdirSync(outDir, { recursive: true });

function walk(d, acc = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, acc);
    else if (/\.(tsx|jsx|ts)$/.test(e.name) && !/\.test\./.test(e.name)) acc.push(p);
  }
  return acc;
}

// Words in a button label -> the action it stands for
const ACTIONS = {
  close: /\b(close|dismiss|cancel)\b/, back: /\b(back|go back|previous)\b/, delete: /\b(delete|remove|trash|clear)\b/,
  share: /\bshare\b/, send: /\bsend\b/, more: /\b(more|options|menu)\b/, search: /\bsearch\b/, settings: /\bsettings?\b/,
  edit: /\bedit\b/, like: /\b(like|heart|react)\b/, comment: /\b(comment|reply)\b/, add: /\b(add|create|new|post)\b/,
  call: /\b(audio call|voice call|call)\b/, video: /\bvideo\b/, mute: /\b(mute|unmute)\b/, block: /\bblock\b/,
  report: /\breport\b/, save: /\b(save|bookmark)\b/, notifications: /\b(notification|bell|signal)\b/, camera: /\bcamera\b/,
  mic: /\b(mic|microphone|voice note|record)\b/, copy: /\bcopy\b/, download: /\bdownload\b/, upload: /\bupload\b/,
  filter: /\bfilter\b/, location: /\b(location|map|nearby)\b/, play: /\b(play|pause)\b/, refresh: /\b(refresh|reload|retry)\b/,
};

const files = walk(src);
const usage = new Map();      // icon -> { files:Set, jsx:n, sizes:{}, strokes:{} }
const byFile = [];
const actionIcons = {};       // action -> { icon: n }
const unlabeled = [];
const emojiButtons = [];
const inlineSvg = [];
const icon = n => usage.get(n) || usage.set(n, { files: new Set(), jsx: 0, refs: 0, sizes: {}, strokes: {} }).get(n);
const bump = (o, k) => { o[k] = (o[k] || 0) + 1; };

for (const f of files) {
  const text = fs.readFileSync(f, 'utf8');
  const rel = path.relative(repo, f).replace(/\\/g, '/');
  const aliases = {};
  for (const m of text.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]lucide-react['"]/g)) {
    for (const part of m[1].split(',')) {
      const p = part.trim(); if (!p) continue;
      const [orig, alias] = p.split(/\s+as\s+/).map(s => s.trim());
      if (!/^\w+$/.test(orig) || (alias && !/^\w+$/.test(alias))) continue;
      aliases[alias || orig] = orig.replace(/Icon$/, '') in Lucide && !(orig in Lucide) ? orig.replace(/Icon$/, '') : orig;
    }
  }
  const svgCount = (text.match(/<svg\b/g) || []).length;
  if (svgCount) inlineSvg.push(`${rel} (${svgCount})`);
  const lineOf = i => text.slice(0, i).split('\n').length;
  const fileIcons = {};
  for (const [alias, name] of Object.entries(aliases)) {
    const u = icon(name); u.files.add(rel);
    const esc = alias.replace(/[$]/g, '\\$');
    const re = new RegExp(`<${esc}\\b([^>]*?)\\/?>`, 'g');
    let jsx = 0;
    for (const m of text.matchAll(re)) {
      jsx++; u.jsx++;
      const props = m[1];
      const size = (props.match(/\bsize=\{?["']?(\d+(?:\.\d+)?)/) || [])[1]
        || ((props.match(/\bw-(\d+(?:\.5)?)\b/) || [])[1] ? `w-${props.match(/\bw-(\d+(?:\.5)?)\b/)[1]}` : 'default(24)');
      bump(u.sizes, size);
      bump(u.strokes, (props.match(/\bstrokeWidth=\{?["']?(\d+(?:\.\d+)?)/) || [])[1] || '2');
      // the button/link around the icon: from the last opening tag before it to the next closing tag
      const before = text.slice(Math.max(0, m.index - 700), m.index);
      const open = Math.max(before.lastIndexOf('<button'), before.lastIndexOf('<a '), before.lastIndexOf('role="button"'));
      const closeB = before.lastIndexOf('</button>'), closeA = before.lastIndexOf('</a>');
      if (open < 0 || open < Math.max(closeB, closeA)) continue;       // icon not inside a button/link
      const after = text.slice(m.index, m.index + 400);
      const end = after.search(/<\/button>|<\/a>/);
      const win = before.slice(open) + (end >= 0 ? after.slice(0, end) : after.slice(0, 120));
      const aria = (win.match(/aria-label=\{?["'`]([^"'`]+)["'`]/) || win.match(/\btitle=\{?["'`]([^"'`]+)["'`]/) || [])[1];
      const shown = (end >= 0 ? after.slice(m[0].length, end) : '').replace(/\{[^}]*\}/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      const label = (aria || shown || '').toLowerCase();
      if (!label && !/aria-label=\{/.test(win)) unlabeled.push(`${rel}:${lineOf(m.index)} <${alias}> (${name})`);
      if (/\p{Extended_Pictographic}/u.test(shown)) emojiButtons.push(`${rel}:${lineOf(m.index)} "${shown.slice(0, 30)}"`);
      for (const [act, rx] of Object.entries(ACTIONS)) if (rx.test(label)) bump(actionIcons[act] || (actionIcons[act] = {}), name);
    }
    u.refs += jsx ? 0 : 1;                       // passed as a component (e.g. icon: Heart) instead of <Heart/>
    fileIcons[name] = jsx || 'ref';
  }
  if (Object.keys(fileIcons).length) byFile.push(`- ${rel}: ` + Object.entries(fileIcons).map(([n, c]) => c === 1 ? n : `${n}x${c}`).join(', '));
  // emoji used as icons inside buttons (no lucide icon) - mixed style
  for (const m of text.matchAll(/<button\b[^>]*>([^<{]{0,12}\p{Extended_Pictographic}[^<]{0,20})</gu)) emojiButtons.push(`${rel}:${lineOf(m.index)} "${m[1].trim().slice(0, 30)}"`);
}

// ---------- icon-usage.md
const names = [...usage.keys()].sort();
const sizeAll = {}, strokeAll = {};
for (const n of names) { for (const [k, v] of Object.entries(usage.get(n).sizes)) sizeAll[k] = (sizeAll[k] || 0) + v; for (const [k, v] of Object.entries(usage.get(n).strokes)) strokeAll[k] = (strokeAll[k] || 0) + v; }
const fmt = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v}`).join(', ');
const md = [];
md.push(`# Icon usage (generated ${new Date().toISOString().slice(0, 16)} from src/, ${files.length} files)`, '');
md.push(`Library: lucide-react (${names.length} different icons, ${names.reduce((s, n) => s + usage.get(n).jsx, 0)} JSX uses). Other icons: inline <svg> in ${inlineSvg.length} files; emoji used as icons in ${emojiButtons.length} buttons.`, '');
md.push('## Same action, different icons (from button labels / aria-label / title)', '', 'HINTS ONLY (matched by words in the label, incl. loading/toggle states): open the file before reporting anything.', '');
for (const [act, icons] of Object.entries(actionIcons).sort()) {
  const k = Object.keys(icons);
  md.push(`- ${k.length > 1 ? '**MIXED** ' : ''}${act}: ${fmt(icons)}`);
}
md.push('', '## Sizes and stroke widths used (all icons)', '', `- sizes: ${fmt(sizeAll)}`, `- strokeWidth: ${fmt(strokeAll)}`, '');
md.push('## Icons used in several sizes', '');
for (const n of names) { const s = usage.get(n).sizes; if (Object.keys(s).length > 2) md.push(`- ${n}: ${fmt(s)}`); }
md.push('', `## Icon buttons/links that LIKELY have no label (no aria-label, title or text found near the icon) - ${unlabeled.length}`, '', 'Heuristic: confirm a few in the file (or with window.__skrimDesignCheck noLabel in the browser) before reporting a count.', '');
md.push(...unlabeled.slice(0, 150).map(s => `- ${s}`));
if (unlabeled.length > 150) md.push(`- ...and ${unlabeled.length - 150} more`);
md.push('', `## Emoji used as icons in buttons (mixed style) - ${emojiButtons.length}`, '');
md.push(...emojiButtons.slice(0, 60).map(s => `- ${s}`));
md.push('', '## Files with hand-drawn inline <svg> icons', '', ...inlineSvg.map(s => `- ${s}`));
md.push('', '## Every icon (name: uses, files)', '');
md.push(names.map(n => `${n}:${usage.get(n).jsx + usage.get(n).refs}/${usage.get(n).files.size}f`).join(' · '));
fs.writeFileSync(path.join(outDir, 'icon-usage.md'), md.join('\n'));
fs.writeFileSync(path.join(outDir, 'icon-by-file.md'), `# Icons per file (screen/component)\n\n${byFile.join('\n')}\n`);

// ---------- icons.html (grid on the app's dark neon glass background)
const cards = names.map(n => {
  const C = Lucide[n];
  const svg = C ? renderToStaticMarkup(createElement(C, { size: 28, strokeWidth: 2 })) : '<span class="miss">?</span>';
  const u = usage.get(n);
  return `<div class="card"><div class="ic">${svg}</div><div class="nm">${n}</div><div class="ct">${u.jsx + u.refs} uses · ${u.files.size} files</div></div>`;
}).join('\n');
const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>SkrimChat icons (temporary test page)</title><style>
body{margin:0;padding:24px;background:#0A0A0A;background-image:radial-gradient(circle at 15% 10%,rgba(176,38,255,.18),transparent 40%),radial-gradient(circle at 85% 80%,rgba(0,240,255,.12),transparent 40%);color:#eee;font:12px/1.3 system-ui,sans-serif}
h1{font-size:16px;margin:0 0 4px;color:#fff}p{margin:0 0 16px;color:#aaa}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:10px}
.card{background:rgba(255,255,255,.05);border:1px solid rgba(176,38,255,.35);border-radius:14px;padding:10px 6px;text-align:center;backdrop-filter:blur(12px);box-shadow:0 0 12px rgba(176,38,255,.15)}
.ic{color:#00F0FF;height:32px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 0 4px rgba(0,240,255,.5))}
.card:nth-child(3n) .ic{color:#B026FF;filter:drop-shadow(0 0 4px rgba(176,38,255,.6))}
.nm{margin-top:6px;font-weight:600;word-break:break-word}.ct{color:#888;font-size:10px}.miss{color:#f55;font-size:20px}
</style></head><body><h1>SkrimChat - every lucide icon used in the app (${names.length})</h1>
<p>Temporary review page built from src/ by testing-tools/icon-inventory.mjs. Not part of the app. Delete after the review.</p>
<div class="grid">${cards}</div></body></html>`;
fs.writeFileSync(path.join(outDir, 'icons.html'), html);
console.log(`icons: ${names.length}, unlabeled icon buttons: ${unlabeled.length}, emoji buttons: ${emojiButtons.length}, inline-svg files: ${inlineSvg.length}`);
console.log(`wrote ${path.relative(repo, outDir).replace(/\\/g, '/')}/icon-usage.md, icon-by-file.md, icons.html`);
