'use client';

import React from 'react';
import { Link } from '@/navigation';

const INTERNAL_APP_ROUTE_RE =
  /^\/(?:video-studio|setup|guide|pricing|features|benchmarks|contact|dashboard(?:\/[a-z0-9-]+)*(?:\?tab=[a-zA-Z]+)?|settings\/white-label|admin\/geo-block)$/;

const TABLE_SEPARATOR_CELL_RE = /^:?-{2,}:?$/;

function renderCodeSegment(token: string, key: string): React.ReactNode {
  if (INTERNAL_APP_ROUTE_RE.test(token)) {
    return (
      <Link
        key={key}
        href={token}
        className="inline-flex items-center rounded-md border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary hover:border-primary hover:bg-primary/20 transition-colors"
      >
        {token}
      </Link>
    );
  }
  return (
    <code
      key={key}
      className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground"
    >
      {token}
    </code>
  );
}

function renderCodeTokensOnly(text: string, keyPrefix: string): React.ReactNode {
  if (!text.includes('`')) return text;
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return renderCodeSegment(part.slice(1, -1), `${keyPrefix}-c-${idx}`);
    }
    return part;
  });
}

interface InlineTokenStep {
  node: React.ReactNode;
  prefix: string;
  nextCursor: number;
}

function consumeCodeToken(text: string, start: number, tokenIdx: number): InlineTokenStep {
  const closeCode = text.indexOf('`', start + 1);
  if (closeCode === -1) {
    return { prefix: '', node: text.slice(0, start + 1), nextCursor: start + 1 };
  }
  const codeToken = text.slice(start + 1, closeCode);
  return {
    prefix: text.slice(0, start),
    node: codeToken.length > 0 ? renderCodeSegment(codeToken, `tok-${tokenIdx}`) : '``',
    nextCursor: closeCode + 1,
  };
}

function consumeBoldToken(text: string, start: number, tokenIdx: number): InlineTokenStep {
  const closeBold = text.indexOf('**', start + 2);
  if (closeBold === -1) {
    return { prefix: '', node: text.slice(0, start + 2), nextCursor: start + 2 };
  }
  const boldKey = `strong-${tokenIdx}`;
  return {
    prefix: text.slice(0, start),
    node: (
      <strong key={boldKey} className="font-semibold text-foreground">
        {renderCodeTokensOnly(text.slice(start + 2, closeBold), boldKey)}
      </strong>
    ),
    nextCursor: closeBold + 2,
  };
}

function consumeNextInlineToken(text: string, tokenIdx: number): InlineTokenStep | null {
  const nextCode = text.indexOf('`');
  const nextBold = text.indexOf('**');
  if (nextCode === -1 && nextBold === -1) return null;

  const isCodeFirst = nextCode !== -1 && (nextBold === -1 || nextCode < nextBold);
  return isCodeFirst
    ? consumeCodeToken(text, nextCode, tokenIdx)
    : consumeBoldToken(text, nextBold, tokenIdx);
}

/**
 * Renders inline markdown supporting `**bold**` (including nested code/routes),
 * backtick code spans, and clickable locale-aware internal app route pills.
 */
export function renderInlineMarkdown(text: string): React.ReactNode {
  if (!text.includes('`') && !text.includes('**')) return text;

  const nodes: React.ReactNode[] = [];
  let remaining = text;
  let tokenIdx = 0;

  while (remaining.length > 0) {
    const step = consumeNextInlineToken(remaining, tokenIdx++);
    if (!step) {
      nodes.push(remaining);
      break;
    }
    if (step.prefix) nodes.push(step.prefix);
    nodes.push(step.node);
    remaining = remaining.slice(step.nextCursor);
  }

  return nodes;
}

function parseTableRow(line: string): string[] {
  const trimmed = line.trim();
  const stripped = trimmed.replace(/^\|/, '').replace(/\|$/, '');
  return stripped.split('|').map((cell) => cell.trim());
}

function isSeparatorRow(cells: string[]): boolean {
  return cells.length > 0 && cells.every((cell) => TABLE_SEPARATOR_CELL_RE.test(cell));
}

export function MarkdownTableBlock({ rows }: { rows: string[] }) {
  const parsedRows = rows.map(parseTableRow).filter((cells) => cells.length > 0);
  const dataRows = parsedRows.filter((cells) => !isSeparatorRow(cells));

  if (dataRows.length === 0) {
    return null;
  }

  const [headerRow, ...bodyRows] = dataRows;

  return (
    <div
      tabIndex={0}
      className="my-4 overflow-x-auto rounded-xl border border-border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-border bg-muted/60">
            {headerRow.map((cell, colIdx) => (
              <th
                key={`th-${colIdx}`}
                scope="col"
                className="px-3 py-2.5 font-semibold text-foreground whitespace-nowrap"
              >
                {renderInlineMarkdown(cell)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bodyRows.map((row, rowIdx) => (
            <tr
              key={`tr-${rowIdx}`}
              className="border-b border-border/60 last:border-b-0 odd:bg-card even:bg-muted/20"
            >
              {headerRow.map((_, colIdx) => (
                <td
                  key={`td-${rowIdx}-${colIdx}`}
                  className="px-3 py-2.5 text-foreground/90 align-top leading-relaxed"
                >
                  {renderInlineMarkdown(row[colIdx] ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MarkdownBlockquote({ lines }: { lines: string[] }) {
  const cleanedLines = lines
    .map((line) => line.trim().replace(/^>\s?/, ''))
    .filter((line) => line.length > 0);

  if (cleanedLines.length === 0) {
    return null;
  }

  return (
    <blockquote className="my-3 rounded-xl border-l-4 border-primary bg-primary/10 px-4 py-3 text-xs sm:text-sm text-foreground leading-relaxed space-y-1.5">
      {cleanedLines.map((line, idx) => (
        <p key={`bq-${idx}`}>{renderInlineMarkdown(line)}</p>
      ))}
    </blockquote>
  );
}
