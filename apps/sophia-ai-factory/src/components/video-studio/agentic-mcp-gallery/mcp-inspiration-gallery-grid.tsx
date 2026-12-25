/**
 * Inspiration Gallery Grid — 6 Curated Bilingual Agentic Affiliate Video Recipes
 *
 * Strictly uses Zen Design OS semantic tokens (zero hardcoded hex colors)
 * and WCAG 2.2 AA >= 44px touch targets.
 *
 * @module components/video-studio/agentic-mcp-gallery/mcp-inspiration-gallery-grid
 */

'use client';

import React, { useState } from 'react';
import { Check, Copy, Sparkles } from 'lucide-react';
import { SOPHIA_MCP_INSPIRATION_GALLERY } from '@/tree/mcp-video-agent';

export interface McpInspirationGalleryGridProps {
  readonly locale: 'vi' | 'en';
}

export function McpInspirationGalleryGrid({
  locale,
}: McpInspirationGalleryGridProps) {
  const isVi = locale === 'vi';
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyErrorId, setCopyErrorId] = useState<string | null>(null);

  const handleCopyPrompt = async (id: string, prompt: string) => {
    setCopyErrorId(null);
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        setCopyErrorId(id);
        return;
      }
      await navigator.clipboard.writeText(prompt);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      setCopyErrorId(id);
    }
  };

  return (
    <section aria-labelledby="mcp-inspiration-gallery-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3
            id="mcp-inspiration-gallery-heading"
            className="text-base font-bold text-foreground"
          >
            {isVi
              ? `Thư viện Kịch bản Agentic (${SOPHIA_MCP_INSPIRATION_GALLERY.length} Quy trình sẵn sàng chạy)`
              : `Inspiration Gallery (${SOPHIA_MCP_INSPIRATION_GALLERY.length} Ready-to-Run Agentic Recipes)`}
          </h3>
          <p className="text-sm text-muted-foreground">
            {isVi
              ? 'Sao chép 1 chạm và dán thẳng vào Claude Code, Claude Desktop, Cursor hoặc OpenClaw.'
              : 'Copy in one click and paste directly into Claude Code, Claude Desktop, Cursor, or OpenClaw.'}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1 text-xs font-semibold tabular-nums text-foreground">
          <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          {isVi
            ? `${SOPHIA_MCP_INSPIRATION_GALLERY.length} Công thức Affiliate`
            : `${SOPHIA_MCP_INSPIRATION_GALLERY.length} Affiliate Recipes`}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {SOPHIA_MCP_INSPIRATION_GALLERY.map((recipe) => {
          const title = isVi ? recipe.titleVi : recipe.titleEn;
          const summary = isVi ? recipe.summaryVi : recipe.summaryEn;
          const badge = isVi ? recipe.outcomeBadgeVi : recipe.outcomeBadgeEn;
          const prompt = isVi ? recipe.promptVi : recipe.promptEn;
          const isCopied = copiedId === recipe.id;

          return (
            <article
              key={recipe.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary/40"
            >
              <div className="space-y-3">
                <span className="inline-flex items-center rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                  {badge}
                </span>
                <h4 className="text-sm font-bold leading-snug text-foreground">
                  {title}
                </h4>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {summary}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {recipe.toolsUsed.map((tool) => (
                    <code
                      key={tool}
                      className="rounded-md border border-border bg-muted px-2 py-0.5 font-mono text-[11px] text-foreground"
                    >
                      {tool}
                    </code>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyPrompt(recipe.id, prompt)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  {isCopied ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      {isVi ? 'Đã sao chép Prompt!' : 'Prompt Copied!'}
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      {isVi ? 'Sao chép Prompt cho Agent' : 'Copy Agent Prompt'}
                    </>
                  )}
                </button>
                {copyErrorId === recipe.id && (
                  <p role="alert" className="text-xs font-medium text-destructive">
                    {isVi
                      ? 'Trình duyệt chặn clipboard — hãy thử lại.'
                      : 'Clipboard write blocked — please try again.'}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
