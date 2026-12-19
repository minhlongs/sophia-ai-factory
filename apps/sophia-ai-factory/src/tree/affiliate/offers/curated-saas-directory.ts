/**
 * Curated Global Recurring SaaS Affiliate Directory.
 *
 * Metadata catalog of high-retention B2B/B2C recurring SaaS affiliate programs
 * across PartnerStack, Impact, Dub Partners, Rewardful, FirstPromoter, and Tolt.
 * All programs settle creator-direct via the partner network (zero Sophia-held payouts).
 *
 * Layer: tree/affiliate/offers (Reusable Domain Logic — imports seed only)
 * @module tree/affiliate/offers/curated-saas-directory
 */

export type CuratedSaasNetwork =
  | 'partnerstack'
  | 'impact'
  | 'dub'
  | 'rewardful'
  | 'firstpromoter'
  | 'tolt';

export type CuratedSaasNiche =
  | 'ai_video'
  | 'automation'
  | 'crm_sales'
  | 'dev_tools'
  | 'design_content'
  | 'marketing_seo'
  | 'analytics_data';

export interface CuratedSaasProgram {
  readonly id: string;
  readonly name: string;
  readonly network: CuratedSaasNetwork;
  readonly niche: CuratedSaasNiche;
  readonly recurringPct: number;
  readonly cookieDays: number;
  readonly partnerSignupUrl: string;
  readonly settlementModel: 'creator_direct';
  readonly summary: string;
  readonly demoHookIdeas: readonly string[];
}

export interface CuratedSaasFilterOptions {
  readonly niche?: CuratedSaasNiche;
  readonly network?: CuratedSaasNetwork;
  readonly query?: string;
  readonly minRecurringPct?: number;
}

export const CURATED_SAAS_DIRECTORY: readonly CuratedSaasProgram[] = [
  {
    id: 'heygen-partnerstack',
    name: 'HeyGen',
    network: 'partnerstack',
    niche: 'ai_video',
    recurringPct: 20,
    cookieDays: 60,
    partnerSignupUrl: 'https://www.heygen.com/affiliate',
    settlementModel: 'creator_direct',
    summary: 'AI avatar and lip-sync video studio for global B2B and creator workflows.',
    demoHookIdeas: [
      'Clone your presenter look once and record 30 product demos without a camera.',
      'Translate one English SaaS walkthrough into 5 markets with synced lips.',
    ],
  },
  {
    id: 'elevenlabs-partnerstack',
    name: 'ElevenLabs',
    network: 'partnerstack',
    niche: 'ai_video',
    recurringPct: 22,
    cookieDays: 90,
    partnerSignupUrl: 'https://elevenlabs.io/affiliates',
    settlementModel: 'creator_direct',
    summary: 'Studio-grade voice cloning and multilingual dubbing API for creators.',
    demoHookIdeas: [
      'Side-by-side mic test: real studio voice vs. 3-minute voice clone.',
      'How faceless SaaS review channels cut voiceover turnaround from 2 hours to 90 seconds.',
    ],
  },
  {
    id: 'make-partnerstack',
    name: 'Make.com',
    network: 'partnerstack',
    niche: 'automation',
    recurringPct: 20,
    cookieDays: 120,
    partnerSignupUrl: 'https://www.make.com/en/partners-directory',
    settlementModel: 'creator_direct',
    summary: 'Visual workflow automation connecting 1,800+ SaaS APIs and webhooks.',
    demoHookIdeas: [
      'Replace $800/mo of glue scripts with a 4-node visual webhook scenario.',
      'Live build: auto-route Stripe renewals straight into Slack and Notion.',
    ],
  },
  {
    id: 'apollo-partnerstack',
    name: 'Apollo.io',
    network: 'partnerstack',
    niche: 'crm_sales',
    recurringPct: 20,
    cookieDays: 90,
    partnerSignupUrl: 'https://www.apollo.io/partners',
    settlementModel: 'creator_direct',
    summary: 'B2B contact intelligence and outbound sequencing platform for sales teams.',
    demoHookIdeas: [
      'Build a verified 200-lead SaaS founder list in 45 seconds live on screen.',
      'Why cold email fails before the first word: live filter teardown.',
    ],
  },
  {
    id: 'semrush-impact',
    name: 'Semrush',
    network: 'impact',
    niche: 'marketing_seo',
    recurringPct: 30,
    cookieDays: 120,
    partnerSignupUrl: 'https://www.semrush.com/lp/affiliate-program/en/',
    settlementModel: 'creator_direct',
    summary: 'Search intelligence, keyword gap, and AI search visibility suite.',
    demoHookIdeas: [
      'Steal your top competitor’s highest-converting comparison keywords in 60 seconds.',
      'Audit why your SaaS landing page misses AI Overviews.',
    ],
  },
  {
    id: 'notion-impact',
    name: 'Notion',
    network: 'impact',
    niche: 'design_content',
    recurringPct: 50,
    cookieDays: 90,
    partnerSignupUrl: 'https://www.notion.so/affiliates',
    settlementModel: 'creator_direct',
    summary: 'All-in-one workspace, docs, wiki, and AI knowledge base for teams.',
    demoHookIdeas: [
      'Tour the exact Notion operating system that runs a 1-person SaaS media desk.',
      'Turn messy SOPs into a searchable client hub in 3 clicks.',
    ],
  },
  {
    id: 'webflow-impact',
    name: 'Webflow',
    network: 'impact',
    niche: 'design_content',
    recurringPct: 50,
    cookieDays: 90,
    partnerSignupUrl: 'https://webflow.com/affiliates',
    settlementModel: 'creator_direct',
    summary: 'Visual web development platform with CMS and localization for marketing sites.',
    demoHookIdeas: [
      'Ship a high-converting SaaS pricing page without waiting on engineering sprints.',
      'Before/after Core Web Vitals teardown on a migrated marketing site.',
    ],
  },
  {
    id: 'dub-partners',
    name: 'Dub.co',
    network: 'dub',
    niche: 'analytics_data',
    recurringPct: 30,
    cookieDays: 90,
    partnerSignupUrl: 'https://dub.co/partners',
    settlementModel: 'creator_direct',
    summary: 'Modern link attribution, conversion tracking, and partner payout infrastructure.',
    demoHookIdeas: [
      'Track every click from YouTube Shorts to Stripe recurring invoice in one dashboard.',
      'Why blind short links leak 40% of your affiliate attribution.',
    ],
  },
  {
    id: 'cal-dub',
    name: 'Cal.com',
    network: 'dub',
    niche: 'crm_sales',
    recurringPct: 25,
    cookieDays: 60,
    partnerSignupUrl: 'https://cal.com/partners',
    settlementModel: 'creator_direct',
    summary: 'Open-source scheduling infrastructure for B2B sales and client demos.',
    demoHookIdeas: [
      'Route qualified enterprise leads directly to the right rep with round-robin rules.',
      'Embed instant demo booking inside your comparison landing page.',
    ],
  },
  {
    id: 'raycast-dub',
    name: 'Raycast',
    network: 'dub',
    niche: 'dev_tools',
    recurringPct: 25,
    cookieDays: 60,
    partnerSignupUrl: 'https://www.raycast.com/affiliate',
    settlementModel: 'creator_direct',
    summary: 'Extensible developer launcher with AI commands and shared team snippets.',
    demoHookIdeas: [
      '5 keyboard shortcuts that save founders 45 minutes every single day.',
      'Trigger custom API scripts and snippets without touching the mouse.',
    ],
  },
  {
    id: 'framer-dub',
    name: 'Framer',
    network: 'dub',
    niche: 'design_content',
    recurringPct: 50,
    cookieDays: 90,
    partnerSignupUrl: 'https://www.framer.com/partners/',
    settlementModel: 'creator_direct',
    summary: 'Design-to-production interactive site builder for SaaS launches.',
    demoHookIdeas: [
      'Go from Figma wireframe to live SaaS launch page in under 15 minutes.',
      'Interactive pricing toggles that boost annual plan upgrades.',
    ],
  },
  {
    id: 'opusclip-rewardful',
    name: 'OpusClip',
    network: 'rewardful',
    niche: 'ai_video',
    recurringPct: 25,
    cookieDays: 60,
    partnerSignupUrl: 'https://www.opus.pro/affiliate',
    settlementModel: 'creator_direct',
    summary: 'AI long-to-short video repurposing with dynamic captions and B-roll.',
    demoHookIdeas: [
      'Turn one 20-minute founder webinar into 12 vertical Shorts automatically.',
      'Watch AI score viral hook strength before you hit publish.',
    ],
  },
  {
    id: 'typefully-rewardful',
    name: 'Typefully',
    network: 'rewardful',
    niche: 'marketing_seo',
    recurringPct: 30,
    cookieDays: 60,
    partnerSignupUrl: 'https://typefully.com/affiliates',
    settlementModel: 'creator_direct',
    summary: 'Cross-platform thread composer, analytics, and auto-plug scheduler.',
    demoHookIdeas: [
      'Schedule a week of founder distribution threads and auto-DM lead magnets.',
      'Live analytics check: which post format actually drives SaaS signups.',
    ],
  },
  {
    id: 'senja-rewardful',
    name: 'Senja',
    network: 'rewardful',
    niche: 'marketing_seo',
    recurringPct: 30,
    cookieDays: 60,
    partnerSignupUrl: 'https://senja.io/affiliates',
    settlementModel: 'creator_direct',
    summary: 'Automated testimonial collection and social-proof wall widgets for SaaS.',
    demoHookIdeas: [
      'Collect 10 video testimonials on autopilot after every customer milestone.',
      'Drop a high-trust Wall of Love right above your checkout button.',
    ],
  },
  {
    id: 'beehiiv-firstpromoter',
    name: 'beehiiv',
    network: 'firstpromoter',
    niche: 'marketing_seo',
    recurringPct: 50,
    cookieDays: 60,
    partnerSignupUrl: 'https://www.beehiiv.com/partners',
    settlementModel: 'creator_direct',
    summary: 'Newsletter growth, referral engine, and ad-network monetization suite.',
    demoHookIdeas: [
      'Monetize a B2B SaaS newsletter from subscriber #1 with built-in Boosts.',
      'How creators turn short-form video viewers into owned email subscribers.',
    ],
  },
  {
    id: 'lemlist-firstpromoter',
    name: 'lemlist',
    network: 'firstpromoter',
    niche: 'crm_sales',
    recurringPct: 25,
    cookieDays: 60,
    partnerSignupUrl: 'https://www.lemlist.com/affiliate-program',
    settlementModel: 'creator_direct',
    summary: 'Multichannel B2B outreach with deliverability warm-up and personalization.',
    demoHookIdeas: [
      'Keep outbound emails out of spam with automated inbox warm-up checks.',
      'Combine LinkedIn voice notes + email steps in one automated sequence.',
    ],
  },
  {
    id: 'tally-firstpromoter',
    name: 'Tally',
    network: 'firstpromoter',
    niche: 'automation',
    recurringPct: 20,
    cookieDays: 60,
    partnerSignupUrl: 'https://tally.so/help/affiliate-program',
    settlementModel: 'creator_direct',
    summary: 'Block-based form builder with conditional logic and webhook integrations.',
    demoHookIdeas: [
      'Build an interactive SaaS ROI calculator form in 3 minutes with zero code.',
      'Qualify agency leads and route high-ticket deals straight to your CRM.',
    ],
  },
  {
    id: 'cursor-tolt',
    name: 'Supabase / Tolt SaaS Partner Stack',
    network: 'tolt',
    niche: 'dev_tools',
    recurringPct: 25,
    cookieDays: 60,
    partnerSignupUrl: 'https://www.tolt.io/marketplace',
    settlementModel: 'creator_direct',
    summary: 'Stripe-native B2B SaaS affiliate programs powered by Tolt recurring tracking.',
    demoHookIdeas: [
      'How indie B2B SaaS tools pay 25%–30% lifetime recurring via Stripe webhooks.',
      'Pick 5 high-LTV developer tools instead of chasing one-off $5 commissions.',
    ],
  },
  {
    id: 'n8n-tolt',
    name: 'Activepieces / Tolt Automation',
    network: 'tolt',
    niche: 'automation',
    recurringPct: 30,
    cookieDays: 60,
    partnerSignupUrl: 'https://www.tolt.io/marketplace',
    settlementModel: 'creator_direct',
    summary: 'Open-source AI workflow automation programs tracked natively on Tolt.',
    demoHookIdeas: [
      'Automate lead enrichment with AI agents for a fraction of legacy Zapier bills.',
      'Live demo: 3-step webhook flow from form submit to personalized Loom.',
    ],
  },
] as const;

export function filterCuratedSaasDirectory(
  options: CuratedSaasFilterOptions = {},
): CuratedSaasProgram[] {
  const normalizedQuery = options.query?.trim().toLowerCase() ?? '';
  const minPct = options.minRecurringPct;

  return CURATED_SAAS_DIRECTORY.filter((program) => {
    if (options.niche && program.niche !== options.niche) return false;
    if (options.network && program.network !== options.network) return false;
    if (typeof minPct === 'number' && Number.isFinite(minPct) && program.recurringPct < minPct) {
      return false;
    }
    if (normalizedQuery) {
      const haystack = [
        program.name,
        program.summary,
        program.niche,
        program.network,
        ...program.demoHookIdeas,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

export function searchCuratedSaasDirectory(query: string): CuratedSaasProgram[] {
  return filterCuratedSaasDirectory({ query });
}

export function getCuratedSaasProgramById(id: string): CuratedSaasProgram | undefined {
  return CURATED_SAAS_DIRECTORY.find((program) => program.id === id);
}
