/**
 * KOL Toolkit Hub Builder (JSON-LD + AI-Crawlable Markdown).
 *
 * Builds HTML-escaped Schema.org `Person` + `ItemList` JSON-LD and clean
 * Markdown for `/c/[slug]` and `/c/[slug]/md` backed by `persona_profiles`.
 *
 * Layer: tree/aeo (Reusable Domain Logic — imports seed only)
 * @module tree/aeo/kol-toolkit-builder
 */

import type { AnchorStackItem, PersonaProfile } from '@/seed/types/persona-profile';
import { escapeJsonLdForHtmlScript } from './campaign-citation-builder';

export const FTC_DISCLOSURE_TAG = '#ad';
export const SOURCE_CAMPAIGN_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

export function sanitizeSourceCampaignId(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  return SOURCE_CAMPAIGN_ID_REGEX.test(trimmed) ? trimmed : undefined;
}

export function resolveAnchorItemUrl(
  item: AnchorStackItem,
  canonicalBaseUrl: string,
  sourceCampaignId?: string,
): string {
  const base = canonicalBaseUrl.replace(/\/$/, '');
  const safeCid = sanitizeSourceCampaignId(sourceCampaignId);
  if (item.trackLinkId && /^[a-zA-Z0-9]{8}$/.test(item.trackLinkId)) {
    const trackUrl = `${base}/api/track/${item.trackLinkId}`;
    return safeCid ? `${trackUrl}?cid=${encodeURIComponent(safeCid)}` : trackUrl;
  }
  if (item.destinationUrl) {
    try {
      const parsed = new URL(item.destinationUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
    } catch {
      // Fall through to safe canonical offer URL
    }
  }
  return `${base}/c/offers/${encodeURIComponent(item.id)}`;
}

export function buildKolToolkitJsonLd(
  persona: PersonaProfile,
  canonicalBaseUrl: string,
): string {
  const base = canonicalBaseUrl.replace(/\/$/, '');
  const canonicalUrl = `${base}/c/${persona.slug}`;

  const itemListElement = persona.anchorStack.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.name,
    description: [
      item.tagline || `${item.category} SaaS tool recommended by ${persona.displayName}.`,
      item.vanityCoupon ? `Coupon: ${item.vanityCoupon}` : '',
      `(${FTC_DISCLOSURE_TAG})`,
    ]
      .filter(Boolean)
      .join(' '),
    url: resolveAnchorItemUrl(item, base),
  }));

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        name: persona.displayName,
        url: canonicalUrl,
        description:
          persona.contrarianThesis ||
          `Curated SaaS toolkit and workflow recommendations in ${persona.niche}.`,
        knowsAbout: [persona.niche],
      },
      {
        '@type': 'ItemList',
        name: `${persona.displayName} — Recommended SaaS Toolkit`,
        url: canonicalUrl,
        numberOfItems: itemListElement.length,
        itemListElement,
      },
    ],
  };

  return escapeJsonLdForHtmlScript(JSON.stringify(graph, null, 2));
}

export function buildKolToolkitMarkdown(
  persona: PersonaProfile,
  canonicalBaseUrl: string,
  sourceCampaignId?: string,
): string {
  const base = canonicalBaseUrl.replace(/\/$/, '');
  const canonicalUrl = `${base}/c/${persona.slug}`;

  const lines: string[] = [
    `# ${persona.displayName} — SaaS Toolkit Hub`,
    ``,
    `> **Niche:** ${persona.niche} | **Disclosure:** ${FTC_DISCLOSURE_TAG} (Partner links may earn a recurring commission at no extra cost to you.)`,
    ``,
  ];

  if (persona.contrarianThesis) {
    lines.push(`## Thesis`, ``, persona.contrarianThesis, ``);
  }

  lines.push(
    `- **Canonical Hub:** ${canonicalUrl}`,
    `- **Markdown Endpoint:** ${canonicalUrl}/md`,
    `- **Updated:** ${persona.updatedAt}`,
    ``,
    `## Anchor SaaS Stack`,
    ``,
  );

  if (persona.anchorStack.length === 0) {
    lines.push(`No tools published in this toolkit yet.`);
  } else {
    for (const item of persona.anchorStack) {
      const targetUrl = resolveAnchorItemUrl(item, base, sourceCampaignId);
      const metaParts: string[] = [`Category: ${item.category}`];
      if (item.vanityCoupon) {
        metaParts.push(`Coupon: \`${item.vanityCoupon}\``);
      }
      if (typeof item.recurringPct === 'number' && item.recurringPct > 0) {
        metaParts.push(`Partner Program: ${item.recurringPct}% recurring`);
      }
      metaParts.push(FTC_DISCLOSURE_TAG);

      lines.push(`### ${item.name}`);
      if (item.tagline) {
        lines.push(`${item.tagline}`);
      }
      lines.push(`- **Link (${FTC_DISCLOSURE_TAG}):** [Open ${item.name}](${targetUrl})`);
      lines.push(`- **Details:** ${metaParts.join(' · ')}`);
      lines.push(``);
    }
  }

  return lines.join('\n');
}
