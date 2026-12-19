/**
 * Jyotish Mitra round 16 — reading the translators' spreadsheet.
 *
 * The editor exports a language as CSV (key, group, label, has_tone, the
 * English text, then title/simple/detail/tone to fill in). Translators fill
 * it in Excel, Google Sheets or LibreOffice and upload it back. This reads
 * the file in the browser and sends it in small batches (the server takes
 * 200 rows and about 100 KB per request).
 */
import type { ImportRow, Tone } from './jyotishApi';

/** RFC 4180 CSV: quoted fields, doubled quotes, commas and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += c;
      continue;
    }
    if (c === '"' && cell === '') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\r' || c === '\n') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      rows.push(row); row = [];
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

const TONES = new Set(['supportive', 'mixed', 'challenging']);

export interface ReadResult { rows: ImportRow[]; problem: string | null }

/** Turns the spreadsheet into rows to import. Rows with nothing filled in are left out. */
export function rowsFromCsv(text: string): ReadResult {
  const table = parseCsv(text);
  if (table.length < 2) return { rows: [], problem: 'The file has no rows.' };
  const head = table[0].map((h) => h.trim().toLowerCase());
  const col = (name: string) => head.indexOf(name);
  const k = col('key'), t = col('title'), s = col('simple'), d = col('detail'), tn = col('tone');
  if (k < 0 || t < 0 || s < 0) return { rows: [], problem: 'This doesn’t look like the exported file: the key, title and simple columns are missing.' };
  const rows: ImportRow[] = [];
  for (const r of table.slice(1)) {
    const key = (r[k] ?? '').trim();
    const title = (r[t] ?? '').trim();
    const simple = (r[s] ?? '').trim();
    if (!key || (!title && !simple)) continue;
    const tone = (tn >= 0 ? (r[tn] ?? '').trim().toLowerCase() : '');
    rows.push({ key, title, simple, detail: d >= 0 ? (r[d] ?? '').trim() || null : null, tone: TONES.has(tone) ? (tone as Tone) : null });
  }
  return { rows, problem: rows.length ? null : 'Nothing is filled in yet in the title and simple columns.' };
}

/** Splits rows into batches of at most `maxRows` rows and about `maxBytes` of JSON each. */
export function batchRows(rows: ImportRow[], maxRows = 200, maxBytes = 80_000): ImportRow[][] {
  const out: ImportRow[][] = [];
  let cur: ImportRow[] = [];
  let size = 0;
  const enc = new TextEncoder();
  for (const r of rows) {
    const n = enc.encode(JSON.stringify(r)).length + 1;
    if (cur.length && (cur.length >= maxRows || size + n > maxBytes)) { out.push(cur); cur = []; size = 0; }
    cur.push(r);
    size += n;
  }
  if (cur.length) out.push(cur);
  return out;
}
