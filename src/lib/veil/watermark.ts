// Connect & Veil round 6: the faint name watermark on Veil photos.
//
// Each Veil photo shows the VIEWER's own @username and today's date, faint
// and repeated across the picture. It is drawn only on the viewer's screen
// (the file itself is unchanged), so a screenshot or a photo of the screen
// shows who leaked it. The real @username is used, not the Veil name, because
// a Veil name wouldn't tell anyone who it was.

/** "@ravi · 1 Jan 2027" (no username: "Skrim · 1 Jan 2027"). */
export function watermarkLabel(username: string | null | undefined, when: Date = new Date()): string {
  const clean = (username || '').replace(/[^\p{L}\p{N}._-]/gu, '').slice(0, 30);
  const date = `${when.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][when.getMonth()]} ${when.getFullYear()}`;
  return `${clean ? `@${clean}` : 'Skrim'} · ${date}`;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

/** A repeating tile (inline SVG) with the label written at an angle, for a CSS background. */
export function watermarkTileUrl(label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="120"><text x="110" y="64" text-anchor="middle" font-family="sans-serif" font-size="13" fill="white" fill-opacity="0.22" stroke="black" stroke-opacity="0.12" stroke-width="0.6" transform="rotate(-24 110 60)">${escapeXml(label)}</text></svg>`;
  return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
}
