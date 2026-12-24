/**
 * Public Auto-Hosted KOL Toolkit Hub & GEO Citation Page (`/c/[slug]`).
 *
 * Queries D1 `persona_profiles` by `slug`. When found, renders the KOL Toolkit
 * Hub (display name, niche, contrarian thesis, Anchor Stack cards with
 * `/api/track/[id]` CTA, vanity coupon badge, `#ad` FTC disclosure, `/c/[slug]/md`
 * companion link, and HTML-escaped `Person` + `ItemList` JSON-LD).
 * Gracefully falls back to the Campaign GEO Citation view if D1 is unavailable
 * or no persona profile matches `slug`.
 *
 * @module app/c/[slug]/page
 */

import { notFound } from 'next/navigation';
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
  buildCampaignCitationJsonLd,
  type CampaignCitationRecord,
} from '@/tree/aeo/campaign-citation-builder';
import {
  buildKolToolkitJsonLd,
  FTC_DISCLOSURE_TAG,
  resolveAnchorItemUrl,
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

export default async function CampaignCitationPage(props: {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ src?: string | string[] }>;
}) {
  const { slug } = await props.params;
  const resolvedSearchParams = props.searchParams ? await props.searchParams : undefined;
  const rawSrc = Array.isArray(resolvedSearchParams?.src)
    ? resolvedSearchParams.src[0]
    : resolvedSearchParams?.src;
  const sourceCampaignId = sanitizeSourceCampaignId(rawSrc);
  const normalizedSlug = slug.toLowerCase();
  if (!PERSONA_SLUG_REGEX.test(normalizedSlug)) {
    notFound();
  }

  const baseUrl = (
    process.env.APP_URL ||
    process.env.WORKER_TECHNICAL_URL ||
    DEFAULT_CF_BASE_URL
  ).replace(/\/$/, '');

  const persona = await loadPersonaBySlug(normalizedSlug);

  if (persona) {
    const escapedJsonLd = buildKolToolkitJsonLd(persona, baseUrl);
    const mdHref = sourceCampaignId
      ? `/c/${persona.slug}/md?src=${encodeURIComponent(sourceCampaignId)}`
      : `/c/${persona.slug}/md`;

    return (
      <main className="mx-auto max-w-3xl space-y-6 bg-background px-6 py-12 text-foreground">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: escapedJsonLd }}
        />

        <header className="space-y-3 border-b border-border pb-6">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted-foreground">
            <span>KOL Toolkit Hub</span>
            <span>•</span>
            <span>{persona.niche}</span>
            <span>•</span>
            <span className="rounded border border-border bg-card px-2 py-0.5 text-foreground">
              {FTC_DISCLOSURE_TAG} FTC Partner Disclosure
            </span>
          </div>
          <h1 className="text-2xl font-bold text-foreground">{persona.displayName}</h1>
          {persona.contrarianThesis ? (
            <p className="text-sm leading-relaxed text-muted-foreground">
              {persona.contrarianThesis}
            </p>
          ) : null}
          <div className="pt-1">
            <a
              href={mdHref}
              className="inline-flex rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
            >
              Markdown (.md) for AI Agents
            </a>
          </div>
        </header>

        <section className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-foreground">
            Anchor SaaS Stack ({persona.anchorStack.length})
          </h2>

          {persona.anchorStack.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
              No tools published in this toolkit yet.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {persona.anchorStack.map((item) => {
                const href = resolveAnchorItemUrl(item, baseUrl, sourceCampaignId);
                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                          {item.category}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground">
                          {FTC_DISCLOSURE_TAG}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-foreground">{item.name}</h3>
                      {item.tagline ? (
                        <p className="text-sm text-muted-foreground">{item.tagline}</p>
                      ) : null}
                      {item.vanityCoupon ? (
                        <div className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 font-mono text-xs text-foreground">
                          <span className="text-muted-foreground">Coupon:</span>
                          <span>{item.vanityCoupon}</span>
                        </div>
                      ) : null}
                    </div>

                    <a
                      href={href}
                      rel="sponsored noopener noreferrer"
                      className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
                    >
                      Try {item.name}
                    </a>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <footer className="border-t border-border pt-4 text-xs text-muted-foreground">
          {FTC_DISCLOSURE_TAG} Disclosure: Some links on this page are tracked partner links. We may
          earn a recurring commission if you subscribe, at no additional cost to you.
        </footer>
      </main>
    );
  }

  const record: CampaignCitationRecord = {
    slug,
    title: `Sophia Verified Review: ${slug}`,
    summary: `Structured product review and verified affiliate link for ${slug}.`,
    keyProof: 'Fact-checked comparison points with transparent affiliate disclosure.',
    verdict: 'Recommended for buyers evaluating practical workflow ROI.',
    ctaText: 'Open Verified Partner Offer',
    shortUrl: `${baseUrl}/api/r/${slug}`,
    disclosureTag: '#ad',
    durationSec: 180,
    updatedAtIso: new Date().toISOString(),
  };

  const escapedJsonLd = buildCampaignCitationJsonLd(record);

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-6 py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: escapedJsonLd }}
      />

      <header className="space-y-2 border-b border-border pb-6">
        <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
          Sophia Verified GEO Citation • {record.disclosureTag}
        </p>
        <h1 className="text-2xl font-bold text-foreground">{record.title}</h1>
      </header>

      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-foreground">
          Direct Answer
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">{record.summary}</p>
        <p className="mt-2 text-sm text-muted-foreground">{record.keyProof}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a
            href={record.shortUrl}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            {record.ctaText}
          </a>
          <a
            href={`/c/${slug}/md`}
            className="rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
          >
            Markdown (.md) for AI Agents
          </a>
        </div>
      </section>

      <section className="space-y-3 rounded-xl border border-border bg-card p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-foreground">
          Frequently Asked Questions
        </h2>
        <div className="space-y-1 text-sm">
          <h3 className="font-semibold text-foreground">{record.title} — Is it worth using?</h3>
          <p className="text-muted-foreground">
            {record.summary} {record.verdict}
          </p>
        </div>
        <div className="space-y-1 text-sm">
          <h3 className="font-semibold text-foreground">Where is the verified partner link?</h3>
          <p className="text-muted-foreground">
            {record.ctaText}: <span className="font-mono">{record.shortUrl}</span> (
            {record.disclosureTag})
          </p>
        </div>
      </section>
    </main>
  );
}
