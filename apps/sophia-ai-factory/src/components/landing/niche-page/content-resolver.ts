import { getBySlug, isValidLandingPageSlug } from '@/seed/db/repositories/landing-pages-repo';
import { generateLandingPageContent } from '@/tree/landing/llm-fallback-generator';
import { NICHE_LABELS, type NicheSlug } from '@/seed/config/niche-list';
import { buildDeterministicNicheFallback } from './deterministic-niche-fallback';
import type { PageContent } from './types';

/**
 * Niche Landing Content Resolver
 *
 * Resolves content via D1 pre-compiled records, KV cache, or deterministic known-niche fallback.
 * Returns null for invalid or unknown slugs so callers render a clean HTTP 404 with 0 Sentry noise.
 * Real D1 runtime errors from `getBySlug` propagate fail-closed (already captured once in Sentry).
 *
 * @module components/landing/niche-page/content-resolver
 */

export async function resolveNicheContent(
  niche: string,
  isVi: boolean,
): Promise<PageContent | null> {
  if (!isValidLandingPageSlug(niche)) {
    return null;
  }

  const d1Page = await getBySlug(niche);

  if (d1Page) {
    return {
      heroTitle: (isVi ? d1Page.heroTitleVi : d1Page.heroTitleEn) ?? d1Page.nicheLabel,
      heroSub: (isVi ? d1Page.heroSubVi : d1Page.heroSubEn) ?? '',
      features: d1Page.features.map((f) => ({
        icon: f.icon,
        title: isVi ? f.title_vi : f.title_en,
        desc: isVi ? f.desc_vi : f.desc_en,
      })),
      faq: d1Page.faq.map((f) => ({
        question: isVi ? f.question_vi : f.question_en,
        answer: isVi ? f.answer_vi : f.answer_en,
      })),
      nicheLabel: d1Page.nicheLabel,
    };
  }

  // Serve KV-cached content if present; never invoke platform OPENROUTER_API_KEY
  // from an unauthenticated public landing-page request on cache miss.
  const isKnownNiche = Object.hasOwn(NICHE_LABELS, niche);
  try {
    const generated = await generateLandingPageContent(niche);
    const label = isKnownNiche ? NICHE_LABELS[niche as NicheSlug] : undefined;
    const nicheLabel = label
      ? `${label.en} / ${label.vi}`
      : niche.replace(/-/g, ' ');

    return {
      heroTitle: isVi ? generated.heroTitleVi : generated.heroTitleEn,
      heroSub: isVi ? generated.heroSubVi : generated.heroSubEn,
      features: generated.features.map((f) => ({
        icon: f.icon,
        title: isVi ? f.title_vi : f.title_en,
        desc: isVi ? f.desc_vi : f.desc_en,
      })),
      faq: generated.faq.map((f) => ({
        question: isVi ? f.question_vi : f.question_en,
        answer: isVi ? f.answer_vi : f.answer_en,
      })),
      nicheLabel,
    };
  } catch {
    if (isKnownNiche) {
      return buildDeterministicNicheFallback(niche as NicheSlug, isVi);
    }
    return null;
  }
}
