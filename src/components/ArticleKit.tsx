/**
 * Articles ("Write Article"): the formatting editor, cover themes, the
 * cover itself, and reading progress.
 *
 * The editor shows real formatting while you type (bold looks bold — no
 * ** symbols) and saves standard markdown underneath, which LongformBody
 * renders in the reader.
 *   Shortcuts: Ctrl/Cmd+B bold · Ctrl/Cmd+I italic · Ctrl/Cmd+1 heading ·
 *   Ctrl/Cmd+2 subheading · Ctrl/Cmd+Shift+8 list.
 *   Typing "# ", "## " or "- " at the start of a line does the same.
 */
import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';

// ─── Cover themes ────────────────────────────────────────────────────────────

export const ARTICLE_THEMES = [
  { id: 'sunset',   label: 'Sunset',   bg: 'linear-gradient(135deg,#FF8A00 0%,#FF2D87 55%,#7B2CBF 100%)', glow: ['#FF6B00', '#FF2D87'] },
  { id: 'ocean',    label: 'Ocean',    bg: 'linear-gradient(135deg,#00C6FF 0%,#0072FF 55%,#1B1464 100%)', glow: ['#00C6FF', '#0072FF'] },
  { id: 'neon',     label: 'Neon',     bg: 'linear-gradient(135deg,#B026FF 0%,#5B2BFF 50%,#00F0FF 100%)', glow: ['#B026FF', '#00F0FF'] },
  { id: 'forest',   label: 'Forest',   bg: 'linear-gradient(135deg,#0B8F6A 0%,#38EF7D 100%)',               glow: ['#11998E', '#38EF7D'] },
  { id: 'dawn',     label: 'Dawn',     bg: 'linear-gradient(135deg,#FFD194 0%,#FF8C8C 55%,#D4588C 100%)',   glow: ['#FFC371', '#FF5F6D'] },
  { id: 'midnight', label: 'Midnight', bg: 'linear-gradient(135deg,#1A1A2E 0%,#3A2A7A 60%,#6A5ACD 100%)',   glow: ['#3A2A7A', '#6A5ACD'] },
] as const;

export type ArticleCover = { theme?: string; imageUrl?: string } | null | undefined;

export function themeOf(cover: ArticleCover) {
  return ARTICLE_THEMES.find(t => t.id === cover?.theme) || null;
}

/** Background for a cover: the photo, the chosen theme, or SkrimChat's neon default. */
export function coverBackground(cover: ArticleCover): React.CSSProperties {
  if (cover?.imageUrl) return { backgroundImage: `url("${cover.imageUrl}")`, backgroundSize: 'cover', backgroundPosition: 'center' };
  return { backgroundImage: (themeOf(cover) || ARTICLE_THEMES[5]).bg };
}

// ─── Reading progress (this device) ─────────────────────────────────────────

const PROGRESS_KEY = 'skrimchat_article_progress';

export function readArticleProgress(id: string | null | undefined): number {
  if (!id) return 0;
  try { return Number(JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}')[id]) || 0; } catch { return 0; }
}

/** Remembers the furthest point read (0–100). */
export function saveArticleProgress(id: string | null | undefined, pct: number): void {
  if (!id) return;
  try {
    const all = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
    const next = Math.max(Number(all[id]) || 0, Math.round(Math.min(100, Math.max(0, pct))));
    if (next !== all[id]) { all[id] = next; localStorage.setItem(PROGRESS_KEY, JSON.stringify(all)); }
  } catch { /* ignore */ }
}

// ─── Editor HTML → markdown ─────────────────────────────────────────────────

function inlineMd(node: Node): string {
  let out = '';
  node.childNodes.forEach(child => {
    if (child.nodeType === Node.TEXT_NODE) { out += (child.textContent || '').replace(/\u00a0/g, ' '); return; }
    if (child.nodeType !== Node.ELEMENT_NODE) return;
    const el = child as HTMLElement;
    const tag = el.tagName;
    const inner = inlineMd(el);
    if (tag === 'BR') { out += '\n'; return; }
    const weight = el.style?.fontWeight;
    const isBold = tag === 'B' || tag === 'STRONG' || weight === 'bold' || Number(weight) >= 600;
    const isItalic = tag === 'I' || tag === 'EM' || el.style?.fontStyle === 'italic';
    let t = inner;
    if (t.trim()) {
      // Keep surrounding spaces outside the markers so "** word**" never happens.
      const lead = t.match(/^\s*/)![0];
      const trail = t.match(/\s*$/)![0];
      let core = t.trim();
      // The reader understands **bold** or *italic* (not both at once), so bold wins.
      if (isBold) core = `**${core}**`;
      else if (isItalic) core = `*${core}*`;
      t = lead + core + trail;
    }
    out += t;
  });
  return out;
}

const BLOCK_TAGS = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'UL', 'OL', 'BLOCKQUOTE']);

/** Converts the editor's content to the markdown subset LongformBody renders. */
export function editorToMarkdown(root: HTMLElement): string {
  const blocks: string[] = [];
  const pushPara = (text: string) => { const t = text.replace(/\s+$/g, ''); if (t.trim()) blocks.push(t); };

  const walk = (container: Node) => {
    let loose = '';
    const flush = () => { if (loose) { pushPara(loose); loose = ''; } };
    container.childNodes.forEach(node => {
      if (node.nodeType === Node.TEXT_NODE) { loose += node.textContent || ''; return; }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node as HTMLElement;
      const tag = el.tagName;
      if (!BLOCK_TAGS.has(tag)) {
        if (tag === 'BR') { flush(); return; }
        loose += inlineMd({ childNodes: [el] } as any);
        return;
      }
      flush();
      if (tag === 'H1' || tag === 'H2') pushPara(`# ${inlineMd(el).trim()}`);
      else if (tag === 'H3' || tag === 'H4') pushPara(`## ${inlineMd(el).trim()}`);
      else if (tag === 'UL' || tag === 'OL') {
        const items = Array.from(el.children).filter(c => c.tagName === 'LI').map(li => `- ${inlineMd(li).trim()}`).filter(l => l !== '- ');
        if (items.length) blocks.push(items.join('\n'));
      } else if (Array.from(el.children).some(c => BLOCK_TAGS.has(c.tagName))) {
        // Browsers sometimes nest lists/paragraphs inside a paragraph.
        walk(el);
      } else pushPara(inlineMd(el));
    });
    flush();
  };
  walk(root);
  return blocks.join('\n\n');
}

// ─── Editor ─────────────────────────────────────────────────────────────────

export interface ArticleEditorHandle {
  bold(): void;
  italic(): void;
  heading(level: 1 | 2): void;
  list(): void;
  focus(): void;
  clear(): void;
  /** The editor's HTML, for saving a draft. */
  getHtml(): string;
  /** Put saved (already cleaned) HTML back into the editor. */
  setHtml(html: string): void;
}

export interface FormatState { bold: boolean; italic: boolean; h1: boolean; h2: boolean; list: boolean }

const exec = (cmd: string, value?: string) => document.execCommand(cmd, false, value);

function currentBlockTag(): string {
  const sel = window.getSelection();
  let n: Node | null = sel?.anchorNode || null;
  while (n && n.nodeType !== Node.ELEMENT_NODE) n = n.parentNode;
  let el = n as HTMLElement | null;
  while (el && !['H2', 'H3', 'LI', 'P', 'DIV'].includes(el.tagName)) el = el.parentElement;
  return el?.tagName || 'P';
}

export const ArticleEditor = forwardRef<ArticleEditorHandle, {
  placeholder?: string;
  onChange: (markdown: string, plainLength: number) => void;
  onFormatChange?: (s: FormatState) => void;
}>(function ArticleEditor({ placeholder, onChange, onFormatChange }, ref) {
  const el = useRef<HTMLDivElement>(null);

  // The editor always holds real paragraphs (never loose text at the top
  // level); otherwise headings/lists can end up nested inside each other.
  const ensureParagraph = useCallback(() => {
    const root = el.current;
    if (!root) return;
    const loose = Array.from(root.childNodes).some(n => n.nodeType === Node.TEXT_NODE && (n.textContent || '').trim());
    if (!root.firstElementChild && !loose) {
      root.innerHTML = '<p><br></p>';
      const range = document.createRange();
      range.setStart(root.firstChild!, 0);
      range.collapse(true);
      const sel = window.getSelection();
      if (document.activeElement === root) { sel?.removeAllRanges(); sel?.addRange(range); }
    } else if (loose) {
      // Wrap any stray top-level text into a paragraph, keeping the caret.
      Array.from(root.childNodes).forEach(n => {
        if (n.nodeType === Node.TEXT_NODE && (n.textContent || '').trim()) {
          const para = document.createElement('p');
          root.insertBefore(para, n);
          para.appendChild(n);
        }
      });
    }
  }, []);

  const emit = useCallback(() => {
    const root = el.current;
    if (!root) return;
    ensureParagraph();
    onChange(editorToMarkdown(root), (root.innerText || '').trim().length);
    root.dataset.empty = (root.innerText || '').trim() || root.querySelector('li,h2,h3') ? 'false' : 'true';
  }, [onChange]);

  const reportFormat = useCallback(() => {
    if (!onFormatChange || !el.current?.contains(window.getSelection()?.anchorNode || null)) return;
    const tag = currentBlockTag();
    onFormatChange({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      h1: tag === 'H2', h2: tag === 'H3',
      list: document.queryCommandState('insertUnorderedList'),
    });
  }, [onFormatChange]);

  useEffect(() => {
    if (el.current && !el.current.innerHTML) el.current.innerHTML = '<p><br></p>';
    try { exec('defaultParagraphSeparator', 'p'); } catch { /* older browsers */ }
    document.addEventListener('selectionchange', reportFormat);
    return () => document.removeEventListener('selectionchange', reportFormat);
  }, [reportFormat]);

  const toggleHeading = (level: 1 | 2) => {
    const want = level === 1 ? 'H2' : 'H3';
    exec('formatBlock', currentBlockTag() === want ? 'P' : want);
  };

  const run = (fn: () => void) => { el.current?.focus(); fn(); emit(); reportFormat(); };

  useImperativeHandle(ref, () => ({
    bold: () => run(() => exec('bold')),
    italic: () => run(() => exec('italic')),
    heading: (level) => run(() => toggleHeading(level)),
    list: () => run(() => exec('insertUnorderedList')),
    focus: () => el.current?.focus(),
    clear: () => { if (el.current) { el.current.innerHTML = '<p><br></p>'; emit(); } },
    getHtml: () => el.current?.innerHTML || '',
    setHtml: (html) => { if (el.current) { el.current.innerHTML = html || '<p><br></p>'; emit(); } },
  }));

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'b') { e.preventDefault(); run(() => exec('bold')); return; }
      if (k === 'i') { e.preventDefault(); run(() => exec('italic')); return; }
      if (k === 'u') { e.preventDefault(); return; } // no underline in articles
      if (k === '1' && !e.shiftKey) { e.preventDefault(); run(() => toggleHeading(1)); return; }
      if (k === '2' && !e.shiftKey) { e.preventDefault(); run(() => toggleHeading(2)); return; }
      if (e.shiftKey && (k === '8' || k === '*')) { e.preventDefault(); run(() => exec('insertUnorderedList')); return; }
    }
    // Markdown-style shortcuts at the start of a line: "# ", "## ", "- "
    if (e.key === ' ' && !mod) {
      const sel = window.getSelection();
      const node = sel?.anchorNode;
      if (node && node.nodeType === Node.TEXT_NODE && sel!.anchorOffset === (node.textContent || '').length) {
        const text = (node.textContent || '').trim();
        const block = currentBlockTag();
        if ((text === '#' || text === '##' || text === '-' || text === '*') && block !== 'LI' && (node.textContent || '').trim() === (node.parentElement?.innerText || '').trim()) {
          e.preventDefault();
          // Delete the "#"/"-" marker through the editor itself, so the caret
          // stays on this line (clearing the text node directly would move it
          // to the line above, and the heading would land there).
          const range = document.createRange();
          range.setStart(node, 0);
          range.setEnd(node, (node.textContent || '').length);
          sel!.removeAllRanges();
          sel!.addRange(range);
          exec('delete');
          run(() => {
            if (text === '#') exec('formatBlock', 'H2');
            else if (text === '##') exec('formatBlock', 'H3');
            else exec('insertUnorderedList');
          });
        }
      }
    }
  };

  // Paste as plain text, so outside styles/colours never sneak in.
  const onPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    exec('insertText', text);
    emit();
  };

  return (
    <div
      ref={el}
      role="textbox"
      aria-multiline="true"
      aria-label="Article text"
      contentEditable
      suppressContentEditableWarning
      data-empty="true"
      data-placeholder={placeholder}
      onInput={emit}
      onFocus={ensureParagraph}
      onKeyDown={onKeyDown}
      onKeyUp={reportFormat}
      onMouseUp={reportFormat}
      onPaste={onPaste}
      className="skrim-article-editor w-full flex-1 min-h-[320px] text-white text-[17px] leading-relaxed outline-none"
    />
  );
});

/** Styles for the editor's content (headings, lists) and its placeholder. */
export function ArticleEditorStyles() {
  return (
    <style>{`
      .skrim-article-editor { position: relative; }
      .skrim-article-editor[data-empty="true"]:before { content: attr(data-placeholder); position: absolute; top: 0; left: 0; color: rgba(255,255,255,0.25); pointer-events: none; }
      .skrim-article-editor h2 { font-size: 1.5rem; font-weight: 900; line-height: 1.25; margin: 1.1rem 0 .4rem; }
      .skrim-article-editor h3 { font-size: 1.2rem; font-weight: 800; line-height: 1.3; margin: .9rem 0 .3rem; color: rgba(255,255,255,.92); }
      .skrim-article-editor p { margin: 0 0 .85rem; }
      .skrim-article-editor ul { list-style: disc; padding-left: 1.4rem; margin: 0 0 .85rem; }
      .skrim-article-editor li { margin: .2rem 0; }
      .skrim-article-editor b, .skrim-article-editor strong { font-weight: 800; }
    `}</style>
  );
}
