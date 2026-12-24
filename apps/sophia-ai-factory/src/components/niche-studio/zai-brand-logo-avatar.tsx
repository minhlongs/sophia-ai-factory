/**
 * CSP-Safe SaaS Brand Logo Avatar with Zero-Broken-Image Monogram Fallback
 *
 * 2-stage HTTPS logo fallback:
 * 1. `https://icons.duckduckgo.com/ip3/${safeDomain}.ico`
 * 2. `https://${safeDomain}/favicon.ico`
 * 3. Semantic 1–2 letter monogram badge (never renders a broken image icon)
 *
 * Security & Accessibility:
 * - Strictly validates domain against `/^[a-z0-9.-]+\.[a-z]{2,}$/i` before constructing URLs
 * - `referrerPolicy="no-referrer"` preserves tenant privacy
 * - `alt=""` + `aria-hidden="true"` satisfies WCAG 2.2 SC 1.1.1 alongside adjacent brand heading
 *
 * @module components/niche-studio/zai-brand-logo-avatar
 */

'use client';

import React, { useMemo, useState } from 'react';

type LogoFallbackStage = 'ddg' | 'origin' | 'monogram';

const VALID_PUBLIC_DOMAIN_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/i;

export function sanitizeLogoDomain(rawDomain: string): string | null {
  const cleaned = (
    rawDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split(/[/?#]/)[0] ?? ''
  ).split(':')[0] ?? '';

  if (!cleaned || cleaned.length > 253 || cleaned.includes('..')) return null;
  if (!VALID_PUBLIC_DOMAIN_RE.test(cleaned)) return null;
  return cleaned;
}

export function buildBrandMonogram(brandName: string): string {
  const trimmed = brandName.trim();
  if (!trimmed) return 'SA';

  const words = trimmed
    .split(/[\s._-]+/)
    .map((part) => part.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);

  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }

  const single = words[0] ?? trimmed.replace(/[^a-zA-Z0-9]/g, '');
  if (!single) return 'SA';

  // Extract camelCase initials (e.g. ElevenLabs -> EL, HeyGen -> HG)
  const internalUpper = single.slice(1).match(/[A-Z]/);
  if (internalUpper) {
    return `${single[0]}${internalUpper[0]}`.toUpperCase();
  }

  return single.slice(0, 2).toUpperCase();
}

export function ZaiBrandLogoAvatar({
  brandName,
  domain,
}: {
  readonly brandName: string;
  readonly domain: string;
}) {
  const safeDomain = useMemo(() => sanitizeLogoDomain(domain), [domain]);
  const initials = useMemo(() => buildBrandMonogram(brandName), [brandName]);

  const [fallbackState, setFallbackState] = useState<{
    readonly domain: string | null;
    readonly stage: LogoFallbackStage;
  }>({
    domain: safeDomain,
    stage: safeDomain ? 'ddg' : 'monogram',
  });

  const stage: LogoFallbackStage =
    fallbackState.domain === safeDomain
      ? fallbackState.stage
      : safeDomain
        ? 'ddg'
        : 'monogram';

  const advanceFallbackStage = () => {
    setFallbackState((prev) => {
      const currentStage: LogoFallbackStage =
        prev.domain === safeDomain ? prev.stage : safeDomain ? 'ddg' : 'monogram';
      const nextStage: LogoFallbackStage =
        currentStage === 'ddg' ? 'origin' : 'monogram';
      return { domain: safeDomain, stage: nextStage };
    });
  };

  if (!safeDomain || stage === 'monogram') {
    return (
      <div
        data-testid="zai-brand-logo"
        className="h-8 w-8 shrink-0 rounded-lg border border-border bg-primary/10 flex items-center justify-center overflow-hidden"
      >
        <span
          aria-hidden="true"
          className="text-[11px] font-sans font-bold tracking-tight text-primary"
        >
          {initials}
        </span>
      </div>
    );
  }

  const logoSrc =
    stage === 'ddg'
      ? `https://icons.duckduckgo.com/ip3/${safeDomain}.ico`
      : `https://${safeDomain}/favicon.ico`;

  return (
    <div
      data-testid="zai-brand-logo"
      className="h-8 w-8 shrink-0 rounded-lg border border-border bg-muted/40 flex items-center justify-center overflow-hidden"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- External favicon URLs use runtime 2-stage fallback with no-referrer privacy */}
      <img
        src={logoSrc}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className="h-5 w-5 object-contain"
        onError={advanceFallbackStage}
      />
    </div>
  );
}
