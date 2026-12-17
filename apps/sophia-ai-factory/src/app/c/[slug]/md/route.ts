/**
 * Public Markdown companion endpoint `/c/[slug]/md` for AI agents & LLM crawlers.
 *
 * Queries D1 `persona_profiles` by `slug` and returns the KOL Toolkit Hub
 * Markdown when found, gracefully falling back to Campaign GEO Citation Markdown
 * if D1 is unavailable or no persona matches `slug`.
 *
 * @module app/c/[slug]/md/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { getD1 } from '@/seed/db/client';
import {
  AnchorStackItemSchema,
  PERSONA_SLUG_REGEX,
  ToneRulesSchema,
  type AnchorStackItem,
  type PersonaProfile,
  type ToneRules,
} from '@/seed/types/persona-profile';
import {
  buildCampaignCitationMarkdown,
  type CampaignCitationRecord,
} from '@/tree/aeo/campaign-citation-builder';
import {
  buildKolToolkitMarkdown,
  sanitizeSourceCampaignId,
} from '@/tree/aeo/kol-toolkit-builder';

const DEFAULT_CF_BASE_URL = 'https://sophia-ai-factory.minhlong-rice.workers.dev';

interface PersonaProfileDbRow {
  id: string;
  tenant_id: string;
  slug: string;
  display_name: string;
  niche: string;
  heygen_avatar_look_id: string | null;
  elevenlabs_voice_id: string | null;
  anchor_stack_json: string;
  contrarian_thesis: string;
  tone_rules_json: string;
  production_mode: number;
  created_at: string;
  updated_at: string;
}

function parseAnchorStack(raw: string): AnchorStackItem[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const items: AnchorStackItem[] = [];
    for (const entry of parsed) {
      const checked = AnchorStackItemSchema.safeParse(entry);
      if (checked.success) items.push(checked.data);
    }
    return items;
  } catch {
    return [];
  }
}

function parseToneRules(raw: string): ToneRules {
  try {
    const parsed: unknown = JSON.parse(raw);
    const checked = ToneRulesSchema.safeParse(parsed);
    return checked.success ? checked.data : {};
  } catch {
    return {};
  }
}

async function loadPersonaBySlug(slug: string): Promise<PersonaProfile | null> {
  try {
    const db = await getD1();
    if (!db) return null;
    const row = await db
      .prepare(
        `SELECT id, tenant_id, slug, display_name, niche,
                heygen_avatar_look_id, elevenlabs_voice_id,
                anchor_stack_json, contrarian_thesis, tone_rules_json,
                production_mode, created_at, updated_at
         FROM persona_profiles
         WHERE slug = ?
         ORDER BY production_mode DESC, created_at ASC
         LIMIT 1`,
      )
      .bind(slug)
      .first<PersonaProfileDbRow>();
    if (!row) return null;

    return {
      id: row.id,
      tenantId: row.tenant_id,
      slug: row.slug,
      displayName: row.display_name,
      niche: row.niche,
      heygenAvatarLookId: row.heygen_avatar_look_id,
      elevenlabsVoiceId: row.elevenlabs_voice_id,
      anchorStack: parseAnchorStack(row.anchor_stack_json),
      contrarianThesis: row.contrarian_thesis,
      toneRules: parseToneRules(row.tone_rules_json),
      productionMode: row.production_mode === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  } catch {
    return null;
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
): Promise<NextResponse> {
  const { slug } = await context.params;
  const normalizedSlug = slug.toLowerCase();
  if (!PERSONA_SLUG_REGEX.test(normalizedSlug)) {
    return NextResponse.json({ error: 'Invalid citation slug' }, { status: 400 });
  }

  const rawSrc =
    request.nextUrl?.searchParams?.get('src') ??
    new URL(request.url).searchParams.get('src');
  const sourceCampaignId = sanitizeSourceCampaignId(rawSrc);
  const cacheControl = sourceCampaignId ? 'private, no-store' : 'public, max-age=300';

  const baseUrl =
    process.env.APP_URL || process.env.WORKER_TECHNICAL_URL || DEFAULT_CF_BASE_URL;

  const persona = await loadPersonaBySlug(normalizedSlug);
  if (persona) {
    const md = buildKolToolkitMarkdown(persona, baseUrl, sourceCampaignId);
    return new NextResponse(md, {
      status: 200,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Cache-Control': cacheControl,
      },
    });
  }

  const record: CampaignCitationRecord = {
    slug,
    title: `Sophia Verified Review: ${slug}`,
    summary: `Structured product review and verified affiliate link for ${slug}.`,
    keyProof: 'Fact-checked comparison points with transparent affiliate disclosure.',
    verdict: 'Recommended for buyers evaluating practical workflow ROI.',
    ctaText: 'Open Verified Partner Offer',
    shortUrl: `${baseUrl.replace(/\/$/, '')}/api/r/${slug}`,
    disclosureTag: '#ad',
    durationSec: 180,
    updatedAtIso: new Date().toISOString(),
  };

  const md = buildCampaignCitationMarkdown(record, baseUrl);
  return new NextResponse(md, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': cacheControl,
    },
  });
}
