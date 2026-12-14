import React from 'react';
import { parseLongformBlocks, type LongformInlineToken } from '../lib/longformFormat';

function InlineRun({ tokens, keyPrefix }: { tokens: LongformInlineToken[]; keyPrefix: string }) {
  return (
    <>
      {tokens.map((t, i) => {
        if (t.bold) return <strong key={`${keyPrefix}_${i}`}>{t.text}</strong>;
        if (t.italic) return <em key={`${keyPrefix}_${i}`}>{t.text}</em>;
        return <React.Fragment key={`${keyPrefix}_${i}`}>{t.text}</React.Fragment>;
      })}
    </>
  );
}

// Renders a long-form Article post's raw markdown-subset body (see
// lib/longformFormat.ts) as real headings/paragraphs/lists — used by both
// LongformReaderView (full article) and nowhere else, kept as its own
// component since it's a reusable rendering primitive, same spirit as
// CaptionWithHashtags.
export function LongformBody({ body, className }: { body: string; className?: string }) {
  const blocks = parseLongformBlocks(body);
  return (
    <div className={className}>
      {blocks.map((block, i) => {
        if (block.kind === 'h1') {
          return (
            <h2 key={`b${i}`} className="text-white font-black text-2xl leading-tight mt-2 mb-3">
              <InlineRun tokens={block.tokens} keyPrefix={`b${i}`} />
            </h2>
          );
        }
        if (block.kind === 'h2') {
          return (
            <h3 key={`b${i}`} className="text-white font-bold text-xl leading-tight mt-2 mb-3">
              <InlineRun tokens={block.tokens} keyPrefix={`b${i}`} />
            </h3>
          );
        }
        if (block.kind === 'list') {
          return (
            <ul key={`b${i}`} className="list-disc pl-5 mb-4 flex flex-col gap-1.5">
              {block.items.map((item, j) => (
                <li key={`b${i}_${j}`} className="text-white/85 text-[16px] leading-relaxed">
                  <InlineRun tokens={item} keyPrefix={`b${i}_${j}`} />
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={`b${i}`} className="text-white/85 text-[16px] leading-relaxed mb-4">
            <InlineRun tokens={block.tokens} keyPrefix={`b${i}`} />
          </p>
        );
      })}
    </div>
  );
}
