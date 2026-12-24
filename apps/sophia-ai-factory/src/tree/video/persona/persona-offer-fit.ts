/**
 * Persona-Offer Niche Fit & Anchor Stack Hydration Guard (Node 1)
 *
 * Ensures a KOL persona channel never promotes an off-niche offer (e.g. a B2B
 * DevTools KOL pushing a Crypto exchange) and automatically hydrates affiliate
 * metadata (vanityCoupon, recurringPct, network, trackLinkId) from the persona's
 * configured Anchor Stack.
 *
 * Layer: tree/video/persona (imports seed only)
 * @module tree/video/persona/persona-offer-fit
 */

import type { AnchorStackItem, PersonaProfile } from '@/seed/types/persona-profile';

export type OfferNiche = 'saas_global' | 'crypto_global';

export type PersonaOfferFitResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly code: 'PERSONA_NICHE_MISMATCH';
      readonly reason: string;
    };

export interface AnchorStackHydrationMatch {
  readonly item: AnchorStackItem;
  readonly trackLinkId?: string;
  readonly vanityCoupon?: string;
  readonly recurringPct?: number;
  readonly network?: string;
}

const CRYPTO_NICHE_PATTERN = /\b(?:crypto|web3|defi|cex|dex|blockchain|token|btc|eth)\b/i;
const SAAS_NICHE_PATTERN =
  /\b(?:saas|devtools|dev\s+tools|b2b|software|ai\s+tools|ai\s+saas|productivity|marketing|crm|no\s+code)\b/i;

function classifyPersonaNicheFamily(rawNiche: string): 'saas' | 'crypto' | 'general' {
  const normalized = rawNiche.trim().toLowerCase().replace(/[_-]+/g, ' ');
  if (!normalized) return 'general';
  if (CRYPTO_NICHE_PATTERN.test(normalized)) return 'crypto';
  if (SAAS_NICHE_PATTERN.test(normalized)) return 'saas';
  return 'general';
}

/**
 * Fail-closed check preventing hard niche conflicts between a KOL persona and an offer.
 */
export function assertPersonaOfferFit(
  persona: Pick<PersonaProfile, 'displayName' | 'niche'>,
  offerNiche: OfferNiche,
): PersonaOfferFitResult {
  const personaFamily = classifyPersonaNicheFamily(persona.niche);
  if (personaFamily === 'general') {
    return { ok: true };
  }

  const offerFamily = offerNiche === 'crypto_global' ? 'crypto' : 'saas';
  if (personaFamily !== offerFamily) {
    return {
      ok: false,
      code: 'PERSONA_NICHE_MISMATCH',
      reason: `Persona "${persona.displayName}" (niche: ${persona.niche}) conflicts with offer niche "${offerNiche}"`,
    };
  }

  return { ok: true };
}

function normalizeHost(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

function itemMatchesAnchorQuery(
  item: AnchorStackItem,
  targetOfferId: string | undefined,
  targetName: string | undefined,
  targetHost: string | null,
): boolean {
  if (targetOfferId && item.id.trim().toLowerCase() === targetOfferId) return true;
  if (targetName && item.name.trim().toLowerCase() === targetName) return true;
  const itemHost = normalizeHost(item.destinationUrl);
  return Boolean(targetHost && itemHost && itemHost === targetHost);
}

/**
 * Matches an incoming campaign against the persona's Anchor Stack by offerId,
 * productName, or destination hostname so tracking/coupon/recurring terms
 * auto-hydrate without re-entry.
 */
export function findAnchorStackMatch(
  persona: Pick<PersonaProfile, 'anchorStack'>,
  query: {
    readonly offerId?: string;
    readonly productName?: string;
    readonly productUrl?: string;
  },
): AnchorStackHydrationMatch | null {
  const stack = persona.anchorStack;
  if (!Array.isArray(stack) || stack.length === 0) return null;

  const targetOfferId = query.offerId?.trim().toLowerCase();
  const targetName = query.productName?.trim().toLowerCase();
  const targetHost = normalizeHost(query.productUrl);

  const matched = stack.find((item) =>
    itemMatchesAnchorQuery(item, targetOfferId, targetName, targetHost),
  );
  if (!matched) return null;

  return {
    item: matched,
    ...(matched.trackLinkId ? { trackLinkId: matched.trackLinkId } : {}),
    ...(matched.vanityCoupon ? { vanityCoupon: matched.vanityCoupon } : {}),
    ...(typeof matched.recurringPct === 'number' ? { recurringPct: matched.recurringPct } : {}),
    ...(matched.network ? { network: matched.network } : {}),
  };
}
