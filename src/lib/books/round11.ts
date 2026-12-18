// Round 11 helpers for Books (COI-I08, COI-I09, COI-I10).

// ---------------------------------------------------------------- COI-I08 next chapter + draft

export const NEXT_CHAPTER_EVENT = 'skrim:write-next-chapter';
const NEXT_CHAPTER_KEY = 'skrim_next_chapter_book';

/** Ask the article composer to open with this book picked as the next chapter. */
export function requestNextChapter(bookId: string): void {
  try { sessionStorage.setItem(NEXT_CHAPTER_KEY, bookId); } catch { /* private mode */ }
  try { window.dispatchEvent(new CustomEvent(NEXT_CHAPTER_EVENT, { detail: { bookId } })); } catch { /* tests */ }
}
/** Read and clear the pending request (so it opens once). */
export function takeNextChapterRequest(): string | null {
  try {
    const v = sessionStorage.getItem(NEXT_CHAPTER_KEY);
    if (v) sessionStorage.removeItem(NEXT_CHAPTER_KEY);
    return v;
  } catch { return null; }
}

export interface ArticleDraft { title: string; html: string; bookId: string | null; savedAt: number }
const DRAFT_KEY = 'skrim_article_draft';

export function saveArticleDraft(d: Omit<ArticleDraft, 'savedAt'>, now = Date.now()): void {
  try {
    const empty = !d.title.trim() && !htmlToText(d.html).trim();
    if (empty) localStorage.removeItem(DRAFT_KEY);
    else localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...d, savedAt: now }));
  } catch { /* storage full */ }
}
export function loadArticleDraft(): ArticleDraft | null {
  try {
    const v = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    if (!v || typeof v.html !== 'string' || typeof v.title !== 'string') return null;
    return { title: v.title, html: sanitizeDraftHtml(v.html), bookId: typeof v.bookId === 'string' ? v.bookId : null, savedAt: Number(v.savedAt) || 0 };
  } catch { return null; }
}
export function clearArticleDraft(): void {
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
}

function htmlToText(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ');
}

const ALLOWED_TAGS = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'H2', 'H3', 'UL', 'OL', 'LI']);

/** Keeps only the editor's own formatting tags, with no attributes. */
export function sanitizeDraftHtml(html: string): string {
  if (typeof DOMParser === 'undefined') return htmlToText(html);
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const clean = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return (node.textContent || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as Element;
    const inner = Array.from(el.childNodes).map(clean).join('');
    const tag = el.tagName.toUpperCase();
    if (!ALLOWED_TAGS.has(tag)) return tag === 'SCRIPT' || tag === 'STYLE' ? '' : inner;
    if (tag === 'BR') return '<br>';
    const t = tag.toLowerCase();
    return `<${t}>${inner}</${t}>`;
  };
  const root = doc.body.firstElementChild;
  return root ? Array.from(root.childNodes).map(clean).join('') : '';
}

/** "Saved just now", "Saved 3 min ago". */
export function draftSavedWords(savedAt: number, now = Date.now()): string {
  const min = Math.floor((now - savedAt) / 60_000);
  if (min < 1) return 'Draft saved just now';
  if (min < 60) return `Draft saved ${min} min ago`;
  return 'Draft saved earlier';
}

// ---------------------------------------------------------------- COI-I09 reader resume

const RESUME_KEY = 'skrim_book_resume';

export function saveReaderPosition(bookId: string, page: number): void {
  try {
    const all = JSON.parse(localStorage.getItem(RESUME_KEY) || '{}');
    all[bookId] = Math.max(0, Math.floor(page));
    localStorage.setItem(RESUME_KEY, JSON.stringify(all));
  } catch { /* ignore */ }
}
export function readerPosition(bookId: string): number {
  try { const v = JSON.parse(localStorage.getItem(RESUME_KEY) || '{}')[bookId]; return typeof v === 'number' && v >= 0 ? v : 0; } catch { return 0; }
}

// ---------------------------------------------------------------- COI-I10 upload progress

/** Upload progress as a whole percent, never above 99 until the server says it's done. */
export function uploadPercent(loaded: number, total: number): number {
  if (!total || total <= 0) return 0;
  return Math.min(99, Math.max(0, Math.floor((loaded / total) * 100)));
}
