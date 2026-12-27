/**
 * 7-Niche B2B SaaS Stack Adjacency Cross-Sell Matrix & Planner.
 *
 * Maps each of the 7 CuratedSaasNiche layers to an ordered 3-step cross-sell sequence
 * (Day 3 Immediate Workflow Multiplier, Day 7 Adjacent Revenue/Automation Layer,
 * Day 14 4K Product Video & Marketing Automation Spotlight including Sophia AI Factory).
 *
 * Enforces GDPR/CAN-SPAM drip discipline:
 * - Drip mode schedules ONLY for Double-Opt-In verified leads (`consentVerified === true`,
 *   `unsubscribedAt === null`) in `tier_a_whale` or `tier_b_pro`.
 * - `tier_c_hobby` receives zero marketing cross-sell drips (transactional TCO + explicit alerts only).
 * - Excludes any tool already in `watchedSlugs` and excludes intermediary networks.
 *
 * Layer: tree/affiliate/b2b-vault (imports sibling tree only)
 * @module tree/affiliate/b2b-vault/b2b-stack-adjacency
 */

import {
  CURATED_SAAS_DIRECTORY,
  getCuratedSaasProgramBySlug,
  isIntermediaryNetwork,
  type CuratedSaasNiche,
  type CuratedSaasProgram,
} from '../offers/curated-saas-directory';
import type { RoiLeadTier } from '../geo-landing/geo-roi-calculator';

export type CrossSellStage = 1 | 2 | 3;

export interface CrossSellStepBlueprint {
  readonly stage: CrossSellStage;
  readonly delayDays: 3 | 7 | 14;
  readonly roleLabelVi: string;
  readonly roleLabelEn: string;
  readonly rationaleVi: string;
  readonly rationaleEn: string;
  readonly preferredSlugs: readonly string[];
  readonly fallbackNiches: readonly CuratedSaasNiche[];
}

export interface PlannedCrossSellRecommendation {
  readonly stage: CrossSellStage;
  readonly delayDays: 3 | 7 | 14;
  readonly roleLabelVi: string;
  readonly roleLabelEn: string;
  readonly rationaleVi: string;
  readonly rationaleEn: string;
  readonly program: CuratedSaasProgram;
}

export interface PlanAdjacentCrossSellInput {
  readonly primaryNiche: CuratedSaasNiche;
  readonly watchedSlugs: readonly string[];
  readonly leadTier: RoiLeadTier;
  readonly consentVerified: boolean;
  readonly unsubscribedAt: string | null;
  /**
   * 'drip' enforces Double Opt-In + Whale/Pro tier gate.
   * 'permalink_preview' returns up to 3 public complementary tools for /s/[scenarioId].
   */
  readonly mode?: 'drip' | 'permalink_preview';
}

const DAY_14_SPOTLIGHT_STEP: CrossSellStepBlueprint = {
  stage: 3,
  delayDays: 14,
  roleLabelVi: 'Ngày 14 • Tự Động Hóa Video 4K & Tăng Trưởng',
  roleLabelEn: 'Day 14 • 4K Product Video & Marketing Automation Spotlight',
  rationaleVi: 'Mở rộng kênh chuyển đổi bằng bộ video 4K BYOK (1-Long + 3-Short) với kiểm định đa phương thức và Dual-Read GEO.',
  rationaleEn: 'Compound inbound B2B pipeline with 4K BYOK product walkthroughs (1-Long + 3-Short) and Dual-Read GEO review hubs.',
  preferredSlugs: ['sophia-ai-factory', 'opusclip', 'submagic', 'beehiiv'],
  fallbackNiches: ['ai_video', 'marketing_seo'],
};

export const ADJACENT_CROSS_SELL_MATRIX: Readonly<
  Record<CuratedSaasNiche, readonly [CrossSellStepBlueprint, CrossSellStepBlueprint, CrossSellStepBlueprint]>
> = {
  analytics_data: [
    {
      stage: 1,
      delayDays: 3,
      roleLabelVi: 'Ngày 3 • Nhân Đôi Quy Trình Chuyển Đổi',
      roleLabelEn: 'Day 3 • Immediate Workflow Multiplier',
      rationaleVi: 'Đồng bộ dữ liệu attribution trực tiếp vào hệ thống automation để kích hoạt cảnh báo ROAS tức thì.',
      rationaleEn: 'Pipe verified attribution events into automated workflows for instant ROAS leak alerts.',
      preferredSlugs: ['make', 'activepieces', 'dub'],
      fallbackNiches: ['automation', 'analytics_data'],
    },
    {
      stage: 2,
      delayDays: 7,
      roleLabelVi: 'Ngày 7 • Lớp Doanh Thu & Phễu Đối Tác',
      roleLabelEn: 'Day 7 • Adjacent Revenue & Partner Layer',
      rationaleVi: 'Biến lưu lượng đã đo lường thành doanh thu định kỳ qua outbound B2B và chương trình giới thiệu trực tiếp.',
      rationaleEn: 'Convert attributed demand into recurring revenue via B2B outbound and direct partner referrals.',
      preferredSlugs: ['lemlist', 'rewardful', 'refgrow', 'cal'],
      fallbackNiches: ['crm_sales', 'marketing_seo'],
    },
    DAY_14_SPOTLIGHT_STEP,
  ],
  crm_sales: [
    {
      stage: 1,
      delayDays: 3,
      roleLabelVi: 'Ngày 3 • Nhân Đôi Quy Trình Chuyển Đổi',
      roleLabelEn: 'Day 3 • Immediate Workflow Multiplier',
      rationaleVi: 'Tự động hóa lịch hẹn, đồng bộ lead và theo dõi chuyển đổi không cần thao tác tay.',
      rationaleEn: 'Automate lead routing, booking handoffs, and webhook triggers across your sales pipeline.',
      preferredSlugs: ['make', 'cal', 'tally', 'activepieces'],
      fallbackNiches: ['automation', 'crm_sales'],
    },
    {
      stage: 2,
      delayDays: 7,
      roleLabelVi: 'Ngày 7 • Lớp Đo Lường & Nuôi Dưỡng B2B',
      roleLabelEn: 'Day 7 • Adjacent Attribution & Nurture Layer',
      rationaleVi: 'Gắn link đo lường sạch và newsletter chuyên sâu để giữ chân buyer B2B dài hạn.',
      rationaleEn: 'Add clean link attribution and owned B2B newsletters so high-intent buyers stay in your ecosystem.',
      preferredSlugs: ['dub', 'beehiiv', 'cometly', 'demio'],
      fallbackNiches: ['analytics_data', 'marketing_seo'],
    },
    DAY_14_SPOTLIGHT_STEP,
  ],
  marketing_seo: [
    {
      stage: 1,
      delayDays: 3,
      roleLabelVi: 'Ngày 3 • Nhân Đôi Quy Trình Nội Dung',
      roleLabelEn: 'Day 3 • Immediate Workflow Multiplier',
      rationaleVi: 'Đo lường chính xác từng liên kết phân phối và trang đích tăng tốc chuyển đổi.',
      rationaleEn: 'Measure every campaign link cleanly and ship high-converting editorial landing pages faster.',
      preferredSlugs: ['dub', 'framer', 'cometly', 'notion'],
      fallbackNiches: ['analytics_data', 'design_content'],
    },
    {
      stage: 2,
      delayDays: 7,
      roleLabelVi: 'Ngày 7 • Lớp Chốt Sale & Tự Động Hóa',
      roleLabelEn: 'Day 7 • Adjacent Revenue & Automation Layer',
      rationaleVi: 'Kết nối độc giả tự nhiên với phễu đặt lịch B2B và chuỗi tự động hóa đa kênh.',
      rationaleEn: 'Connect organic readers directly into B2B booking pipelines and multi-step workflow automation.',
      preferredSlugs: ['make', 'cal', 'rewardful', 'lemlist'],
      fallbackNiches: ['automation', 'crm_sales'],
    },
    DAY_14_SPOTLIGHT_STEP,
  ],
  ai_video: [
    {
      stage: 1,
      delayDays: 3,
      roleLabelVi: 'Ngày 3 • Nhân Đôi Quy Trình Sản Xuất',
      roleLabelEn: 'Day 3 • Immediate Workflow Multiplier',
      rationaleVi: 'Kết hợp giọng đọc AI tự nhiên, phụ đề động và quản trị kịch bản tập trung để xuất bản đều đặn.',
      rationaleEn: 'Pair realistic AI voiceovers, dynamic captions, and centralized script ops for consistent publishing.',
      preferredSlugs: ['submagic', 'elevenlabs', 'opusclip', 'notion'],
      fallbackNiches: ['ai_video', 'design_content'],
    },
    {
      stage: 2,
      delayDays: 7,
      roleLabelVi: 'Ngày 7 • Lớp Phân Phối & Đo Lường Hoa Hồng',
      roleLabelEn: 'Day 7 • Adjacent Distribution & Attribution Layer',
      rationaleVi: 'Đo lường lượt nhấp từ YouTube Shorts/Reels và tự động đẩy nội dung sang bản tin B2B.',
      rationaleEn: 'Track Shorts/Reels conversion clicks cleanly and syndicate video scripts into owned B2B newsletters.',
      preferredSlugs: ['dub', 'beehiiv', 'make', 'rewardful'],
      fallbackNiches: ['analytics_data', 'marketing_seo', 'automation'],
    },
    DAY_14_SPOTLIGHT_STEP,
  ],
  design_content: [
    {
      stage: 1,
      delayDays: 3,
      roleLabelVi: 'Ngày 3 • Nhân Đôi Quy Trình Xuất Bản',
      roleLabelEn: 'Day 3 • Immediate Workflow Multiplier',
      rationaleVi: 'Đẩy trang đích và tài sản thiết kế trực tiếp vào bản tin sở hữu và hệ thống thu thập lead.',
      rationaleEn: 'Connect landing pages and content systems directly to owned newsletters and lead capture forms.',
      preferredSlugs: ['beehiiv', 'tally', 'framer', 'typefully'],
      fallbackNiches: ['marketing_seo', 'automation'],
    },
    {
      stage: 2,
      delayDays: 7,
      roleLabelVi: 'Ngày 7 • Lớp Đo Lường & Chuyển Đổi B2B',
      roleLabelEn: 'Day 7 • Adjacent Attribution & Revenue Layer',
      rationaleVi: 'Theo dõi hiệu quả chuyển đổi từng bài viết và đồng bộ lead vào lịch hẹn bán hàng.',
      rationaleEn: 'Attribute revenue back to specific content assets and route qualified buyers into sales calendars.',
      preferredSlugs: ['dub', 'cal', 'make', 'refgrow'],
      fallbackNiches: ['analytics_data', 'crm_sales'],
    },
    DAY_14_SPOTLIGHT_STEP,
  ],
  automation: [
    {
      stage: 1,
      delayDays: 3,
      roleLabelVi: 'Ngày 3 • Nhân Đôi Dữ Liệu Đầu Vào',
      roleLabelEn: 'Day 3 • Immediate Workflow Multiplier',
      rationaleVi: 'Thu thập dữ liệu B2B chuẩn hóa từ form thông minh và đồng bộ tài liệu vận hành tập trung.',
      rationaleEn: 'Feed structured buyer inputs from smart forms and shared knowledge bases into every workflow.',
      preferredSlugs: ['tally', 'notion', 'cal', 'dub'],
      fallbackNiches: ['design_content', 'crm_sales'],
    },
    {
      stage: 2,
      delayDays: 7,
      roleLabelVi: 'Ngày 7 • Lớp Doanh Thu & Chăm Sóc Khách Hàng',
      roleLabelEn: 'Day 7 • Adjacent Revenue & Retention Layer',
      rationaleVi: 'Biến quy trình tự động hóa thành phễu outbound và bản tin định kỳ tạo doanh thu lặp lại.',
      rationaleEn: 'Turn backend automations into outbound campaigns and recurring B2B newsletters.',
      preferredSlugs: ['lemlist', 'beehiiv', 'rewardful', 'cometly'],
      fallbackNiches: ['crm_sales', 'marketing_seo', 'analytics_data'],
    },
    DAY_14_SPOTLIGHT_STEP,
  ],
  dev_tools: [
    {
      stage: 1,
      delayDays: 3,
      roleLabelVi: 'Ngày 3 • Nhân Đôi Tốc Độ Vận Hành Nhóm',
      roleLabelEn: 'Day 3 • Immediate Workflow Multiplier',
      rationaleVi: 'Kết nối tài liệu kỹ thuật, tự động hóa webhook và trang giới thiệu sản phẩm tốc độ cao.',
      rationaleEn: 'Pair engineering velocity with automated webhooks, living docs, and fast product landing pages.',
      preferredSlugs: ['notion', 'activepieces', 'make', 'framer'],
      fallbackNiches: ['design_content', 'automation'],
    },
    {
      stage: 2,
      delayDays: 7,
      roleLabelVi: 'Ngày 7 • Lớp Tăng Trưởng & Phân Phối Sản Phẩm',
      roleLabelEn: 'Day 7 • Adjacent Growth & Distribution Layer',
      rationaleVi: 'Đo lường chuyển đổi từ cộng đồng lập trình viên và triển khai chương trình đối tác trực tiếp.',
      rationaleEn: 'Track developer-to-customer conversion links and launch a direct recurring partner rail.',
      preferredSlugs: ['dub', 'rewardful', 'beehiiv', 'cal'],
      fallbackNiches: ['analytics_data', 'crm_sales', 'marketing_seo'],
    },
    DAY_14_SPOTLIGHT_STEP,
  ],
};

function pickEligibleProgram(
  step: CrossSellStepBlueprint,
  excludedSlugs: Set<string>,
): CuratedSaasProgram | null {
  for (const slug of step.preferredSlugs) {
    if (excludedSlugs.has(slug)) continue;
    const candidate = getCuratedSaasProgramBySlug(slug);
    if (candidate && !isIntermediaryNetwork(candidate.network)) {
      return candidate;
    }
  }

  for (const niche of step.fallbackNiches) {
    const fallback = CURATED_SAAS_DIRECTORY.find(
      (p) => p.niche === niche && !excludedSlugs.has(p.slug) && !isIntermediaryNetwork(p.network),
    );
    if (fallback) return fallback;
  }

  return (
    CURATED_SAAS_DIRECTORY.find(
      (p) => !excludedSlugs.has(p.slug) && !isIntermediaryNetwork(p.network),
    ) ?? null
  );
}

/**
 * Compute an ordered 3-step cross-sell sequence tailored to the buyer's primary SaaS niche,
 * excluding tools already watched/evaluated and enforcing Double-Opt-In + Whale/Pro drip rules.
 */
export function planAdjacentSaasCrossSells(
  input: PlanAdjacentCrossSellInput,
): readonly PlannedCrossSellRecommendation[] {
  const mode = input.mode ?? 'drip';

  if (mode === 'drip') {
    if (!input.consentVerified || input.unsubscribedAt !== null) {
      return [];
    }
    if (input.leadTier !== 'tier_a_whale' && input.leadTier !== 'tier_b_pro') {
      return [];
    }
  }

  const excluded = new Set(
    input.watchedSlugs.map((s) => s.trim().toLowerCase()).filter(Boolean),
  );
  const blueprint = ADJACENT_CROSS_SELL_MATRIX[input.primaryNiche] ?? ADJACENT_CROSS_SELL_MATRIX.ai_video;
  const planned: PlannedCrossSellRecommendation[] = [];

  for (const step of blueprint) {
    const program = pickEligibleProgram(step, excluded);
    if (!program) continue;
    excluded.add(program.slug.toLowerCase());
    planned.push({
      stage: step.stage,
      delayDays: step.delayDays,
      roleLabelVi: step.roleLabelVi,
      roleLabelEn: step.roleLabelEn,
      rationaleVi: step.rationaleVi,
      rationaleEn: step.rationaleEn,
      program,
    });
  }

  return planned;
}
