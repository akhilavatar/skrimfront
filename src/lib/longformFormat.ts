// Pure text utilities for Pulse long-form ("Article") posts.
// No React/JSX here by design (mirrors chatLock.ts/chatFolders.ts's split —
// lib/ stays pure logic, JSX rendering lives in components/LongformBody.tsx
// and screens/PulseScreen.tsx).
//
// No rich-text/markdown library exists anywhere in package.json, so this is
// a deliberately small, hand-rolled markdown SUBSET (# / ## headings,
// **bold**, *italic*, "- " lists) rather than a full markdown parser or an
// added dependency — matches the project's ground rule against introducing
// abstractions/deps beyond what's actually needed.

export const LONGFORM_MIN_BODY_LENGTH = 500;
export const LONGFORM_TITLE_MAX_LENGTH = 120;
const DEFAULT_EXCERPT_LENGTH = 200;
const WORDS_PER_MINUTE = 200;

export type LongformInlineToken = { text: string; bold?: boolean; italic?: boolean };
export type LongformBlock =
  | { kind: 'h1' | 'h2' | 'p'; tokens: LongformInlineToken[] }
  | { kind: 'list'; items: LongformInlineToken[][] };

// Splits a single line into bold/italic/plain runs. Deliberately doesn't
// handle nested or overlapping markers (e.g. "**bold *and* italic**") —
// this is a subset for article-style writing, not a spec-complete parser.
export function parseInlineTokens(line: string): LongformInlineToken[] {
  const tokens: LongformInlineToken[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(line))) {
    if (match.index > lastIndex) tokens.push({ text: line.slice(lastIndex, match.index) });
    const raw = match[0];
    if (raw.startsWith('**')) {
      tokens.push({ text: raw.slice(2, -2), bold: true });
    } else {
      tokens.push({ text: raw.slice(1, -1), italic: true });
    }
    lastIndex = match.index + raw.length;
  }
  if (lastIndex < line.length) tokens.push({ text: line.slice(lastIndex) });
  return tokens;
}

// Groups raw body text into block-level elements: "# "/"## " headings,
// consecutive "- " lines as one list, and blank-line-separated paragraphs.
export function parseLongformBlocks(body: string): LongformBlock[] {
  const lines = (body || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: LongformBlock[] = [];
  let paragraphLines: string[] = [];
  let listItems: string[] = [];

  const flushParagraph = () => {
    if (!paragraphLines.length) return;
    blocks.push({ kind: 'p', tokens: parseInlineTokens(paragraphLines.join(' ')) });
    paragraphLines = [];
  };
  const flushList = () => {
    if (!listItems.length) return;
    blocks.push({ kind: 'list', items: listItems.map(parseInlineTokens) });
    listItems = [];
  };

  lines.forEach((raw) => {
    const line = raw.trim();
    if (!line) { flushParagraph(); flushList(); return; }
    if (line.startsWith('## ')) {
      flushParagraph(); flushList();
      blocks.push({ kind: 'h2', tokens: parseInlineTokens(line.slice(3)) });
    } else if (line.startsWith('# ')) {
      flushParagraph(); flushList();
      blocks.push({ kind: 'h1', tokens: parseInlineTokens(line.slice(2)) });
    } else if (line.startsWith('- ')) {
      flushParagraph();
      listItems.push(line.slice(2));
    } else {
      flushList();
      paragraphLines.push(line);
    }
  });
  flushParagraph();
  flushList();
  return blocks;
}

// Strips the markdown-subset markers down to plain text — used for the
// feed excerpt, @mention detection, and the scheduled/draft-list label
// fallbacks, all of which need plain text rather than the raw markup.
export function stripLongformMarkup(body: string): string {
  return (body || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim().replace(/^#{1,2}\s+/, '').replace(/^-\s+/, ''))
    .filter(Boolean)
    .join(' ')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1');
}

export function getLongformExcerpt(body: string, maxChars: number = DEFAULT_EXCERPT_LENGTH): string {
  const plain = stripLongformMarkup(body);
  if (plain.length <= maxChars) return plain;
  const truncated = plain.slice(0, maxChars).replace(/\s+\S*$/, '');
  return `${truncated}…`;
}

export function estimateReadTimeMinutes(body: string): number {
  const words = stripLongformMarkup(body).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}
