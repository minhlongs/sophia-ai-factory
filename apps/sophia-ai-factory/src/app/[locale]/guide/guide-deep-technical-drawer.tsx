'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import type { GuideOutcomeLocale } from './guide-outcome-first-data';

export interface GuideDeepTechnicalDrawerProps {
  readonly locale: GuideOutcomeLocale;
  readonly children: ReactNode;
}

function resolveHashTarget(
  hash: string,
  container: HTMLDetailsElement | null,
): { open: boolean; target: HTMLElement | null } {
  if (!hash || hash.length <= 1) return { open: false, target: null };
  const rawId = hash.slice(1);
  let decodedId = rawId;
  try {
    decodedId = decodeURIComponent(rawId);
  } catch {
    decodedId = rawId;
  }
  const target =
    container && typeof document !== 'undefined' ? document.getElementById(decodedId) : null;
  const insideContainer = target !== null && container !== null && container.contains(target);
  if (insideContainer) return { open: true, target };
  if (hash.startsWith('#stage-') || hash.startsWith('#pillar-')) {
    return { open: true, target: null };
  }
  return { open: false, target: null };
}

export function GuideDeepTechnicalDrawer({
  locale,
  children,
}: GuideDeepTechnicalDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncWithHash = () => {
      const { open, target } = resolveHashTarget(window.location.hash, detailsRef.current);
      if (!open) return;
      setIsOpen(true);
      if (target && typeof window.requestAnimationFrame === 'function') {
        window.requestAnimationFrame(() => {
          target.scrollIntoView?.({ block: 'start' });
        });
      }
    };
    syncWithHash();
    window.addEventListener('hashchange', syncWithHash);
    return () => {
      window.removeEventListener('hashchange', syncWithHash);
    };
  }, []);

  const isVi = locale === 'vi';
  const summaryLabel = isVi
    ? '🔧 Mở Nắp Ca-pô Kỹ Thuật (Chỉ dành cho Kỹ sư — Người vận hành không cần đọc · 51 Dual MCP, Cờ CLI & Kiến trúc 64 Node)'
    : '🔧 Open Under-the-Hood Engineering Reference (Engineers Only — Optional for Operators · 51 Dual MCP, CLI Flags & 64-Node Spec)';
  const helperHint = isVi
    ? 'Dành cho kỹ sư hoặc khi cần tra cứu chi tiết kỹ thuật · Nhấp để mở rộng hoặc thu gọn'
    : 'For engineers and deep architectural inspection · Click to expand or collapse';

  return (
    <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
      <details
        ref={detailsRef}
        data-testid="guide-deep-technical-reference-drawer"
        open={isOpen}
        onToggle={(event) => setIsOpen(event.currentTarget.open)}
        className="rounded-2xl border border-border bg-card"
      >
        <summary
          onClick={(event) => {
            event.preventDefault();
            setIsOpen((prev) => !prev);
          }}
          className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 font-sans text-sm font-semibold leading-relaxed text-foreground transition-colors hover:bg-muted/50 sm:text-base"
        >
          <span className="space-y-0.5">
            <span className="block">{summaryLabel}</span>
            <span className="block font-sans text-xs font-normal leading-relaxed text-muted-foreground">
              {helperHint}
            </span>
          </span>
          <ChevronDown
            className={
              isOpen
                ? 'h-5 w-5 shrink-0 rotate-180 text-primary transition-transform'
                : 'h-5 w-5 shrink-0 text-muted-foreground transition-transform'
            }
            aria-hidden="true"
          />
        </summary>

        <div className="border-t border-border px-2 pb-6 pt-4 sm:px-4">
          {children}
        </div>
      </details>
    </div>
  );
}
