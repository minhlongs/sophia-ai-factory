/**
 * Schema.org JSON-LD (@graph) & LLM-Ready Markdown (.md) Generators
 * for Sophia's Programmatic GEO Affiliate Hub.
 *
 * Security: `serializeJsonLdSafe` escapes `<` as `<` to neutralize
 * `</script>` XSS injection vectors.
 *
 * Layer: tree/affiliate/geo-landing (imports seed & sibling tree only)
 * @module tree/affiliate/geo-landing/geo-affiliate-jsonld-and-md
 */

import type {
  GeoBestCategoryPageModel,
  GeoComparisonPageModel,
  GeoDealsNichePageModel,
  GeoFaqItem,
  GeoReviewPageModel,
} from './geo-affiliate-types';
import {
  buildDeterministicRoiMarkdownBlock,
  computeDeterministicComparisonRoi,
  computeReviewPageRoi,
} from './geo-roi-calculator';

export const DEFAULT_GEO_BASE_URL = 'https://aff.mekongmind.com';

export function serializeJsonLdSafe(graph: Record<string, unknown>): string {
  return JSON.stringify(graph).replace(/</g, '\\u003c');
}

function buildFaqNode(faqs: readonly GeoFaqItem[]): Record<string, unknown> {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

export function buildReviewJsonLd(
  model: GeoReviewPageModel,
  baseUrl: string = DEFAULT_GEO_BASE_URL,
): Record<string, unknown> {
  const origin = baseUrl.replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: model.brandName,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        url: `${origin}${model.canonicalPath}`,
        offers: {
          '@type': 'Offer',
          price: model.startingPriceUsd,
          priceCurrency: 'USD',
          url: model.officialUrl,
        },
      },
      buildFaqNode(model.faqs),
    ],
  };
}

export function buildComparisonJsonLd(model: GeoComparisonPageModel): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: model.heading,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
      },
      buildFaqNode(model.faqs),
    ],
  };
}

export function buildBestCategoryJsonLd(
  model: GeoBestCategoryPageModel,
  baseUrl: string = DEFAULT_GEO_BASE_URL,
): Record<string, unknown> {
  const origin = baseUrl.replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ItemList',
        name: model.heading,
        numberOfItems: model.entries.length,
        itemListElement: model.entries.map((entry) => ({
          '@type': 'ListItem',
          position: entry.rank,
          name: entry.name,
          url: `${origin}${entry.reviewPath}`,
        })),
      },
      buildFaqNode(model.faqs),
    ],
  };
}

export function buildDealsNicheJsonLd(
  model: GeoDealsNichePageModel,
  baseUrl: string = DEFAULT_GEO_BASE_URL,
): Record<string, unknown> {
  const origin = baseUrl.replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ItemList',
        name: model.heading,
        numberOfItems: model.deals.length,
        itemListElement: model.deals.map((deal, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: `${deal.name} Partner Offer`,
          url: `${origin}${deal.reviewPath}`,
        })),
      },
      buildFaqNode(model.faqs),
    ],
  };
}

function resolveAbsoluteHref(href: string, origin: string): string {
  return href.startsWith('/') ? `${origin}${href}` : href;
}

export function buildReviewMarkdown(
  model: GeoReviewPageModel,
  baseUrl: string = DEFAULT_GEO_BASE_URL,
): string {
  const origin = baseUrl.replace(/\/$/, '');
  const ctaUrl = resolveAbsoluteHref(model.cta.href, origin);
  const scenarioRows = model.modeledScenarios
    .map(
      (s) =>
        `| ${s.label} (Modeled Estimate) | ${s.activeReferrals} | $${s.avgPlanUsd}/mo | $${s.estimatedMonthlyUsd}/mo |`,
    )
    .join('\n');

  const roiBlock = buildDeterministicRoiMarkdownBlock(model.locale, computeReviewPageRoi(model));

  return [
    `# ${model.heading}`,
    '',
    `> ${model.disclosureText}`,
    '',
    `- **Canonical URL:** ${origin}${model.canonicalPath}`,
    `- **Brand Domain:** ${model.brandDomain}`,
    `- **Direct-Brand Platform:** ${model.directPlatform}`,
    `- **Starting Price:** $${model.startingPriceUsd}/mo`,
    `- **Published Recurring Rate:** ${model.recurringPct}% (${model.cookieDays}-day cookie)`,
    `- **Direct High-Intent Redirect Allowed:** ${model.directHighIntentAllowed ? 'Yes' : 'No'}`,
    model.vanityCouponCode ? `- **Verified Coupon Code:** \`${model.vanityCouponCode}\`` : null,
    `- **Verified At:** ${model.verifiedAtIso}`,
    `- **Evidence SHA-256:** \`${model.evidenceDigestSha256}\``,
    '',
    '## Pricing & Fit',
    '',
    model.pricingSummary,
    '',
    `**Best For:** ${model.bestFor}`,
    '',
    '## Pros',
    ...model.pros.map((item) => `- ${item}`),
    '',
    '## Cons',
    ...model.cons.map((item) => `- ${item}`),
    '',
    '## Modeled Partner Scenarios (Not Guaranteed Earnings)',
    '',
    `_${model.modeledDisclaimer}_`,
    '',
    '| Scenario | Active Referrals | Reference Plan | Modeled Monthly Estimate |',
    '|---|---:|---:|---:|',
    scenarioRows,
    '',
    roiBlock,
    '',
    '## FAQ',
    ...model.faqs.flatMap((faq) => ['', `### ${faq.question}`, faq.answer]),
    '',
    '## Outbound Link',
    '',
    `- [${model.cta.label}](${ctaUrl}) (\`${model.cta.mode}\`)`,
    '',
  ]
    .filter((line): line is string => line !== null)
    .join('\n');
}

export function buildComparisonMarkdown(
  model: GeoComparisonPageModel,
  baseUrl: string = DEFAULT_GEO_BASE_URL,
): string {
  const origin = baseUrl.replace(/\/$/, '');
  const lines: string[] = [
    `# ${model.heading}`,
    '',
    `> ${model.disclosureText}`,
    '',
    `- **Canonical URL:** ${origin}${model.canonicalPath}`,
    `- **Verified At:** ${model.verifiedAtIso}`,
    `- **Evidence SHA-256:** \`${model.evidenceDigestSha256}\``,
    '',
    model.subtitle,
  ];

  if (model.tldr && model.tldr.length > 0) {
    lines.push('', '## Executive Summary (TL;DR)', ...model.tldr.map((b) => `- ${b}`));
  }

  if (model.left && model.right) {
    lines.push(
      '',
      '## Side-by-Side Comparison',
      '',
      `| Metric | ${model.left.name} | ${model.right.name} |`,
      '|---|---|---|',
      `| Starting Price | $${model.left.startingPriceUsd}/mo | $${model.right.startingPriceUsd}/mo |`,
      `| Direct-Brand Platform | ${model.left.directPlatform} | ${model.right.directPlatform} |`,
      `| Recurring Rate | ${model.left.recurringPct}% (${model.left.cookieDays}d) | ${model.right.recurringPct}% (${model.right.cookieDays}d) |`,
      `| Best For | ${model.left.bestFor} | ${model.right.bestFor} |`,
      `| Outbound Link | [${model.left.cta.label}](${resolveAbsoluteHref(model.left.cta.href, origin)}) | [${model.right.cta.label}](${resolveAbsoluteHref(model.right.cta.href, origin)}) |`,
    );
  }

  const roiBlock = buildDeterministicRoiMarkdownBlock(
    model.locale,
    computeDeterministicComparisonRoi(model),
  );
  lines.push('', roiBlock);

  lines.push(
    '',
    '## FAQ',
    ...model.faqs.flatMap((faq) => ['', `### ${faq.question}`, faq.answer]),
    '',
  );

  return lines.join('\n');
}

export function buildBestCategoryMarkdown(
  model: GeoBestCategoryPageModel,
  baseUrl: string = DEFAULT_GEO_BASE_URL,
): string {
  const origin = baseUrl.replace(/\/$/, '');
  const rows = model.entries
    .map(
      (entry) =>
        `| #${entry.rank} | [${entry.name}](${origin}${entry.reviewPath}) | $${entry.startingPriceUsd}/mo | ${entry.recurringPct}% (${entry.cookieDays}d) | ${entry.directPlatform} | [${entry.cta.label}](${resolveAbsoluteHref(entry.cta.href, origin)}) |`,
    )
    .join('\n');

  return [
    `# ${model.heading}`,
    '',
    `> ${model.disclosureText}`,
    '',
    `- **Canonical URL:** ${origin}${model.canonicalPath}`,
    `- **Verified At:** ${model.verifiedAtIso}`,
    `- **Evidence SHA-256:** \`${model.evidenceDigestSha256}\``,
    '',
    model.subtitle,
    '',
    '| Rank | Tool | Starting Price | Partner Terms | Platform | Action |',
    '|---:|---|---:|---|---|---|',
    rows,
    '',
    '## FAQ',
    ...model.faqs.flatMap((faq) => ['', `### ${faq.question}`, faq.answer]),
    '',
  ].join('\n');
}

export function buildDealsNicheMarkdown(
  model: GeoDealsNichePageModel,
  baseUrl: string = DEFAULT_GEO_BASE_URL,
): string {
  const origin = baseUrl.replace(/\/$/, '');
  const rows = model.deals
    .map(
      (deal) =>
        `| [${deal.name}](${origin}${deal.reviewPath}) | $${deal.startingPriceUsd}/mo | ${deal.vanityCouponCode ? `\`${deal.vanityCouponCode}\`` : 'Direct Offer'} | ${deal.directHighIntentAllowed ? 'Yes' : 'No'} | [${deal.cta.label}](${resolveAbsoluteHref(deal.cta.href, origin)}) |`,
    )
    .join('\n');

  return [
    `# ${model.heading}`,
    '',
    `> ${model.disclosureText}`,
    '',
    `- **Canonical URL:** ${origin}${model.canonicalPath}`,
    `- **Verified At:** ${model.verifiedAtIso}`,
    `- **Evidence SHA-256:** \`${model.evidenceDigestSha256}\``,
    '',
    model.subtitle,
    '',
    '| Brand | Starting Price | Coupon / Offer | Direct 1-Hop | Link |',
    '|---|---:|---|---|---|',
    rows,
    '',
    '## FAQ',
    ...model.faqs.flatMap((faq) => ['', `### ${faq.question}`, faq.answer]),
    '',
  ].join('\n');
}
