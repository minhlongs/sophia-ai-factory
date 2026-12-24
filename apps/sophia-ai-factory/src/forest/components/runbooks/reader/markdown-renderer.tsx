'use client';

import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import {
  MarkdownBlockquote,
  MarkdownTableBlock,
  renderInlineMarkdown,
} from './markdown-table-block';

interface MarkdownRendererProps {
  content: string;
}

function MarkdownCodeBlock({
  codeLang,
  rawCode,
  isCopied,
  onCopy,
}: {
  codeLang: string;
  rawCode: string;
  isCopied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="my-4 rounded-xl border border-border/80 bg-muted/60 overflow-hidden shadow-xs">
      <div className="flex items-center justify-between px-4 py-2 bg-muted/90 border-b border-border text-[11px] font-mono text-muted-foreground">
        <span>{codeLang || 'terminal'}</span>
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex items-center gap-1 hover:text-foreground transition-colors px-2 py-0.5 rounded hover:bg-background"
        >
          {isCopied ? (
            <>
              <Check className="w-3 h-3 text-primary" />
              <span className="text-primary font-sans font-semibold">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span className="font-sans">Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 text-xs font-mono text-foreground overflow-x-auto leading-relaxed">
        <code>{rawCode}</code>
      </pre>
    </div>
  );
}

function renderMarkdownLine(line: string, index: number): React.ReactNode | null {
  if (line.startsWith('# ')) {
    return (
      <h1
        key={`h1-${index}`}
        className="text-2xl sm:text-3xl font-black text-foreground tracking-tight mt-6 mb-4 border-b border-border/60 pb-3"
      >
        {renderInlineMarkdown(line.slice(2))}
      </h1>
    );
  }
  if (line.startsWith('## ')) {
    return (
      <h2
        key={`h2-${index}`}
        className="text-lg sm:text-xl font-bold text-foreground mt-8 mb-3 flex items-center gap-2"
      >
        <span className="w-1.5 h-5 rounded-full bg-primary" />
        <span>{renderInlineMarkdown(line.slice(3))}</span>
      </h2>
    );
  }
  if (line.startsWith('### ')) {
    return (
      <h3 key={`h3-${index}`} className="text-base font-bold text-foreground mt-5 mb-2">
        {renderInlineMarkdown(line.slice(4))}
      </h3>
    );
  }
  if (line.startsWith('- ')) {
    return (
      <li
        key={`li-${index}`}
        className="text-xs sm:text-sm text-foreground/90 ml-5 list-disc my-1 leading-relaxed"
      >
        {renderInlineMarkdown(line.slice(2))}
      </li>
    );
  }
  if (/^\d+\.\s/.test(line)) {
    return (
      <li
        key={`oli-${index}`}
        className="text-xs sm:text-sm text-foreground/90 ml-5 list-decimal my-1.5 leading-relaxed"
      >
        {renderInlineMarkdown(line.replace(/^\d+\.\s/, ''))}
      </li>
    );
  }
  if (line.trim().length > 0) {
    return (
      <p key={`p-${index}`} className="text-xs sm:text-sm text-foreground/90 leading-relaxed my-3">
        {renderInlineMarkdown(line)}
      </p>
    );
  }
  return null;
}

type ParsedBlock =
  | { kind: 'code'; key: string; codeLang: string; rawCode: string; codeIdx: number }
  | { kind: 'table'; key: string; rows: string[] }
  | { kind: 'quote'; key: string; lines: string[] }
  | { kind: 'line'; key: string; line: string; lineIndex: number };

function collectPrefixedLines(
  lines: string[],
  startIndex: number,
  prefix: string,
): { collected: string[]; nextIndex: number } {
  const collected: string[] = [];
  let idx = startIndex;
  while (idx < lines.length && lines[idx].trim().startsWith(prefix)) {
    collected.push(lines[idx]);
    idx += 1;
  }
  return { collected, nextIndex: idx };
}

function collectFencedCodeBlock(
  lines: string[],
  startIndex: number,
): { codeLang: string; rawCode: string; nextIndex: number } {
  const codeLang = lines[startIndex].slice(3).trim();
  const codeLines: string[] = [];
  let idx = startIndex + 1;
  while (idx < lines.length && !lines[idx].startsWith('```')) {
    codeLines.push(lines[idx]);
    idx += 1;
  }
  const closingIdx = idx < lines.length ? idx + 1 : idx;
  return { codeLang, rawCode: codeLines.join('\n'), nextIndex: closingIdx };
}

function parseMarkdownBlocks(content: string): ParsedBlock[] {
  const lines = content.split('\n');
  const blocks: ParsedBlock[] = [];
  let codeIdx = 0;
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (lines[i].startsWith('```')) {
      const { codeLang, rawCode, nextIndex } = collectFencedCodeBlock(lines, i);
      blocks.push({ kind: 'code', key: `code-${i}`, codeLang, rawCode, codeIdx: codeIdx++ });
      i = nextIndex;
    } else if (trimmed.startsWith('|')) {
      const { collected, nextIndex } = collectPrefixedLines(lines, i, '|');
      blocks.push({ kind: 'table', key: `tbl-${i}`, rows: collected });
      i = nextIndex;
    } else if (trimmed.startsWith('>')) {
      const { collected, nextIndex } = collectPrefixedLines(lines, i, '>');
      blocks.push({ kind: 'quote', key: `bq-${i}`, lines: collected });
      i = nextIndex;
    } else {
      blocks.push({ kind: 'line', key: `ln-${i}`, line: lines[i], lineIndex: i });
      i += 1;
    }
  }

  return blocks;
}

/**
 * Lightweight parser that formats runbook markdown content into semantic elements
 * (tables, callouts, bold inline code/links, and interactive copyable code blocks).
 */
export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const handleCopyCode = async (code: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedIndex(idx);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      // ignore clipboard unavailability
    }
  };

  const blocks = parseMarkdownBlocks(content);

  return (
    <div className="space-y-1">
      {blocks.map((block) => {
        if (block.kind === 'code') {
          return (
            <MarkdownCodeBlock
              key={block.key}
              codeLang={block.codeLang}
              rawCode={block.rawCode}
              isCopied={copiedIndex === block.codeIdx}
              onCopy={() => handleCopyCode(block.rawCode, block.codeIdx)}
            />
          );
        }
        if (block.kind === 'table') {
          return <MarkdownTableBlock key={block.key} rows={block.rows} />;
        }
        if (block.kind === 'quote') {
          return <MarkdownBlockquote key={block.key} lines={block.lines} />;
        }
        return renderMarkdownLine(block.line, block.lineIndex);
      })}
    </div>
  );
}
