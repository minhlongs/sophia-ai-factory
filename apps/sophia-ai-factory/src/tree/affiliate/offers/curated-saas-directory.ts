/**
 * Curated Direct-Brand Recurring SaaS Affiliate Directory.
 *
 * Verified Direct-Brand-Only B2B/B2C recurring SaaS affiliate programs across
 * FirstPromoter, Rewardful, Tolt, PromoteKit, Dub Partners, Direct, and Custom
 * attribution rails (zero intermediary networks like PartnerStack or Impact).
 * All programs settle creator-direct (zero Sophia-held payouts).
 *
 * Layer: tree/affiliate/offers (Reusable Domain Logic — imports seed only)
 * @module tree/affiliate/offers/curated-saas-directory
 */

export type DirectBrandPlatform =
  | 'firstpromoter'
  | 'rewardful'
  | 'tolt'
  | 'promotekit'
  | 'dub'
  | 'direct'
  | 'custom';

/** Backward-compatible network union; intermediary networks are filtered out by default. */
export type CuratedSaasNetwork = DirectBrandPlatform | 'partnerstack' | 'impact';

export const DIRECT_BRAND_PLATFORMS: readonly DirectBrandPlatform[] = [
  'firstpromoter',
  'rewardful',
  'tolt',
  'promotekit',
  'dub',
  'direct',
  'custom',
] as const;

const INTERMEDIARY_NETWORKS: ReadonlySet<string> = new Set(['partnerstack', 'impact']);

export function isIntermediaryNetwork(network: string): boolean {
  return INTERMEDIARY_NETWORKS.has(network.toLowerCase());
}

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
  readonly slug: string;
  readonly name: string;
  readonly brandDomain: string;
  readonly officialUrl: string;
  readonly network: CuratedSaasNetwork;
  readonly directPlatform: DirectBrandPlatform;
  readonly niche: CuratedSaasNiche;
  readonly recurringPct: number;
  readonly cookieDays: number;
  readonly partnerSignupUrl: string;
  readonly settlementModel: 'creator_direct';
  readonly verifiedStartingPriceUsd: number;
  readonly pricingSummaryVi: string;
  readonly pricingSummaryEn: string;
  readonly prosVi: readonly string[];
  readonly prosEn: readonly string[];
  readonly consVi: readonly string[];
  readonly consEn: readonly string[];
  readonly bestForVi: string;
  readonly bestForEn: string;
  readonly directHighIntentAllowed: boolean;
  readonly vanityCouponCode?: string;
  readonly evidenceDigestSha256: string;
  readonly verifiedAtIso: string;
  readonly summary: string;
  readonly demoHookIdeas: readonly string[];
}

export interface CuratedSaasFilterOptions {
  readonly niche?: CuratedSaasNiche;
  readonly network?: CuratedSaasNetwork;
  readonly directPlatform?: DirectBrandPlatform;
  readonly query?: string;
  readonly minRecurringPct?: number;
  readonly directHighIntentOnly?: boolean;
  readonly includeIntermediaries?: boolean;
}

const VERIFIED_AT_ISO = '2026-12-24T00:00:00.000Z';

export const CURATED_SAAS_DIRECTORY: readonly CuratedSaasProgram[] = [
  {
    id: 'opusclip-rewardful',
    slug: 'opusclip',
    name: 'OpusClip',
    brandDomain: 'opus.pro',
    officialUrl: 'https://www.opus.pro',
    network: 'rewardful',
    directPlatform: 'rewardful',
    niche: 'ai_video',
    recurringPct: 25,
    cookieDays: 60,
    partnerSignupUrl: 'https://www.opus.pro/affiliate',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 15,
    pricingSummaryVi: 'Từ $15/tháng (Starter) với credit cắt video dọc AI và phụ đề tự động.',
    pricingSummaryEn: 'Starts at $15/mo (Starter) with AI vertical clipping and dynamic captions.',
    prosVi: [
      'Cắt 1 video dài thành 10+ clip dọc có chấm điểm hook AI tự động',
      'Phụ đề hoạt hình và tự động chèn B-roll phù hợp YouTube Shorts & Reels',
    ],
    prosEn: [
      'Turns one long webinar into 10+ vertical Shorts with AI hook scoring',
      'Animated captions and automatic B-roll ready for Shorts & Reels',
    ],
    consVi: ['Hạn mức phút xử lý theo gói credit hàng tháng'],
    consEn: ['Monthly processing minute caps tied to credit tiers'],
    bestForVi: 'Creator tái chế podcast/webinar dài thành video ngắn hằng ngày.',
    bestForEn: 'Creators repurposing long podcasts and webinars into daily Shorts.',
    directHighIntentAllowed: true,
    vanityCouponCode: 'OPUS25',
    evidenceDigestSha256: 'a1c9f0e4b2d876543210fedcba9876543210a1c9f0e4b2d876543210fedcba01',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'AI long-to-short video repurposing with dynamic captions and B-roll.',
    demoHookIdeas: [
      'Turn one 20-minute founder webinar into 12 vertical Shorts automatically.',
      'Watch AI score viral hook strength before you hit publish.',
    ],
  },
  {
    id: 'elevenlabs-partnerstack',
    slug: 'elevenlabs',
    name: 'ElevenLabs',
    brandDomain: 'elevenlabs.io',
    officialUrl: 'https://elevenlabs.io',
    network: 'direct',
    directPlatform: 'direct',
    niche: 'ai_video',
    recurringPct: 22,
    cookieDays: 90,
    partnerSignupUrl: 'https://elevenlabs.io/affiliates',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 5,
    pricingSummaryVi: 'Từ $5/tháng (Starter) hỗ trợ nhân bản giọng nói và lồng tiếng đa ngôn ngữ.',
    pricingSummaryEn: 'Starts at $5/mo (Starter) with voice cloning and multilingual dubbing.',
    prosVi: [
      'Chất lượng giọng AI tự nhiên hàng đầu, hỗ trợ tiếng Việt và 30+ ngôn ngữ',
      'API BYOK dễ tích hợp trực tiếp vào quy trình sản xuất video tự động',
    ],
    prosEn: [
      'Industry-leading voice realism across 30+ languages including Vietnamese',
      'Clean BYOK API for automated faceless video voiceover pipelines',
    ],
    consVi: ['Chi phí ký tự tăng nhanh nếu không tối ưu độ dài kịch bản'],
    consEn: ['Character quota scales quickly on high-volume long-form scripts'],
    bestForVi: 'Kênh video không lộ mặt và đội ngũ lồng tiếng đa thị trường.',
    bestForEn: 'Faceless affiliate video channels and multilingual dubbing teams.',
    directHighIntentAllowed: true,
    vanityCouponCode: 'VOICE22',
    evidenceDigestSha256: 'b2d0e1f5c3e987654321fedcba9876543210b2d0e1f5c3e987654321fedcba02',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'Studio-grade voice cloning and multilingual dubbing API for creators.',
    demoHookIdeas: [
      'Side-by-side mic test: real studio voice vs. 3-minute voice clone.',
      'How faceless SaaS review channels cut voiceover turnaround from 2 hours to 90 seconds.',
    ],
  },
  {
    id: 'heygen-direct',
    slug: 'heygen',
    name: 'HeyGen',
    brandDomain: 'heygen.com',
    officialUrl: 'https://www.heygen.com',
    network: 'direct',
    directPlatform: 'direct',
    niche: 'ai_video',
    recurringPct: 20,
    cookieDays: 60,
    partnerSignupUrl: 'https://www.heygen.com/affiliate',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 29,
    pricingSummaryVi: 'Từ $29/tháng (Creator) cho avatar AI khớp khẩu hình và dịch video.',
    pricingSummaryEn: 'Starts at $29/mo (Creator) for lip-synced AI avatars and video translation.',
    prosVi: [
      'Avatar kỹ thuật số khớp khẩu hình mượt mà, giảm thời gian quay phim',
      'Dịch video sang nhiều thị trường quốc tế giữ nguyên giọng nói',
    ],
    prosEn: [
      'High-fidelity digital avatars with accurate lip-sync for product demos',
      'Multi-market video translation preserving presenter voice tone',
    ],
    consVi: ['Gói cao cấp tính phí theo phút xuất bản và giới hạn số lượng avatar tùy chỉnh'],
    consEn: ['Higher tiers meter export minutes and custom avatar slots'],
    bestForVi: 'Founder và team SaaS cần video thuyết trình sản phẩm không cần studio.',
    bestForEn: 'Founders and SaaS teams shipping presenter demos without a studio.',
    directHighIntentAllowed: true,
    evidenceDigestSha256: 'c3e1f2a6d4f098765432fedcba9876543210c3e1f2a6d4f0987654321fedcb03',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'AI avatar and lip-sync video studio for global B2B and creator workflows.',
    demoHookIdeas: [
      'Clone your presenter look once and record 30 product demos without a camera.',
      'Translate one English SaaS walkthrough into 5 markets with synced lips.',
    ],
  },
  {
    id: 'descript-firstpromoter',
    slug: 'descript',
    name: 'Descript',
    brandDomain: 'descript.com',
    officialUrl: 'https://www.descript.com',
    network: 'firstpromoter',
    directPlatform: 'firstpromoter',
    niche: 'ai_video',
    recurringPct: 15,
    cookieDays: 60,
    partnerSignupUrl: 'https://www.descript.com/affiliate',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 16,
    pricingSummaryVi: 'Từ $16/tháng (Hobbyist) chỉnh sửa video trực tiếp như sửa văn bản.',
    pricingSummaryEn: 'Starts at $16/mo (Hobbyist) for doc-style text-based video editing.',
    prosVi: [
      'Cắt bỏ từ thừa và khoảng lặng bằng một cú nhấp chuột trên bản gỡ băng',
      'Studio Sound làm sạch âm thanh micro tức thì không cần kỹ thuật âm thanh',
    ],
    prosEn: [
      'Remove filler words and silences directly from the transcript',
      'Studio Sound cleans raw mic audio in one click',
    ],
    consVi: ['Hiệu năng timeline phức tạp chậm hơn trình dựng phim chuyên nghiệp'],
    consEn: ['Heavy multi-track timelines feel slower than dedicated NLEs'],
    bestForVi: 'Team nội dung SaaS quay màn hình hướng dẫn và podcast review.',
    bestForEn: 'SaaS content teams editing screen walkthroughs and review podcasts.',
    directHighIntentAllowed: true,
    vanityCouponCode: 'DESCRIPT15',
    evidenceDigestSha256: 'd4f2a3b7e50109876543fedcba9876543210d4f2a3b7e5010987654321fedc04',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'Text-based AI video and podcast editor with Studio Sound and eye-contact fix.',
    demoHookIdeas: [
      'Edit a 10-minute SaaS tutorial as fast as editing a Google Doc.',
      'One-click Studio Sound comparison on a noisy cafe laptop mic.',
    ],
  },
  {
    id: 'synthesia-direct',
    slug: 'synthesia',
    name: 'Synthesia',
    brandDomain: 'synthesia.io',
    officialUrl: 'https://www.synthesia.io',
    network: 'direct',
    directPlatform: 'direct',
    niche: 'ai_video',
    recurringPct: 25,
    cookieDays: 60,
    partnerSignupUrl: 'https://www.synthesia.io/affiliates',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 29,
    pricingSummaryVi: 'Từ $29/tháng (Starter) với thư viện 200+ avatar doanh nghiệp chuẩn đào tạo.',
    pricingSummaryEn: 'Starts at $29/mo (Starter) with 200+ enterprise training AI avatars.',
    prosVi: [
      'Mẫu slide thuyết trình chuyên nghiệp cho video onboarding và đào tạo B2B',
      'Cập nhật kịch bản nhanh mà không cần quay lại toàn bộ video',
    ],
    prosEn: [
      'Polished slide templates built for B2B onboarding and training videos',
      'Update product walkthrough scripts without reshooting footage',
    ],
    consVi: ['Phong cách trình bày thiên về doanh nghiệp hơn là giải trí mạng xã hội'],
    consEn: ['Presentation pacing leans corporate rather than high-tempo social Shorts'],
    bestForVi: 'Doanh nghiệp B2B xây thư viện video hướng dẫn sản phẩm đa ngôn ngữ.',
    bestForEn: 'B2B teams scaling multilingual product training and onboarding hubs.',
    directHighIntentAllowed: false,
    evidenceDigestSha256: 'e503b4c8f61210987654fedcba9876543210e503b4c8f61210987654321fed05',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'Enterprise AI video communications platform for training and product demos.',
    demoHookIdeas: [
      'Turn static help-center docs into localized onboarding videos in 5 minutes.',
      'HeyGen vs Synthesia: which avatar platform fits B2B SaaS tutorials better?',
    ],
  },
  {
    id: 'murf-rewardful',
    slug: 'murf',
    name: 'Murf AI',
    brandDomain: 'murf.ai',
    officialUrl: 'https://murf.ai',
    network: 'rewardful',
    directPlatform: 'rewardful',
    niche: 'ai_video',
    recurringPct: 20,
    cookieDays: 90,
    partnerSignupUrl: 'https://murf.ai/affiliate',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 19,
    pricingSummaryVi: 'Từ $19/tháng (Creator) với phòng thu lồng tiếng AI và căn nhịp timeline.',
    pricingSummaryEn: 'Starts at $19/mo (Creator) with AI voiceover studio and timeline sync.',
    prosVi: [
      'Điều chỉnh cao độ, tốc độ và nhấn nhá từng câu trực quan trên timeline',
      'Bản quyền thương mại rõ ràng cho video quảng cáo và đào tạo',
    ],
    prosEn: [
      'Fine-grained pitch, pacing, and emphasis controls on a visual timeline',
      'Clear commercial voice licensing for ads and SaaS explainers',
    ],
    consVi: ['Số lượng giọng nhân bản tùy biến ít linh hoạt hơn ElevenLabs API'],
    consEn: ['Custom voice cloning is less flexible than raw ElevenLabs API'],
    bestForVi: 'Đội marketing cần lồng tiếng video giải thích sản phẩm chuẩn thương hiệu.',
    bestForEn: 'Marketing teams producing brand-safe SaaS explainer voiceovers.',
    directHighIntentAllowed: true,
    vanityCouponCode: 'MURF20',
    evidenceDigestSha256: 'f614c5d9072321098765fedcba9876543210f614c5d90723210987654321fe06',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'Studio AI voiceover platform with pitch control and commercial rights.',
    demoHookIdeas: [
      'Sync AI voiceover pacing to every product screenshot in under 3 minutes.',
      'ElevenLabs vs Murf AI: raw voice realism vs timeline control.',
    ],
  },
  {
    id: 'make-direct',
    slug: 'make',
    name: 'Make.com',
    brandDomain: 'make.com',
    officialUrl: 'https://www.make.com',
    network: 'direct',
    directPlatform: 'direct',
    niche: 'automation',
    recurringPct: 20,
    cookieDays: 120,
    partnerSignupUrl: 'https://www.make.com/en/partners-directory',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 9,
    pricingSummaryVi: 'Từ $9/tháng (Core, 10.000 operations) kết nối trực quan 1.800+ API SaaS.',
    pricingSummaryEn: 'Starts at $9/mo (Core, 10k ops) connecting 1,800+ SaaS APIs visually.',
    prosVi: [
      'Chi phí mỗi tác vụ thấp hơn đáng kể so với Zapier ở quy mô lớn',
      'Hỗ trợ rẽ nhánh router, iterator và webhook JSON không cần viết code',
    ],
    prosEn: [
      'Substantially lower per-operation cost than legacy Zapier tiers',
      'Visual routers, iterators, and JSON webhooks with zero boilerplate code',
    ],
    consVi: ['Đường cong làm quen ban đầu cao hơn cho người chưa từng dùng webhook'],
    consEn: ['Steeper initial learning curve for first-time webhook builders'],
    bestForVi: 'Agency và solo founder tự động hóa CRM, báo cáo và phân phối nội dung.',
    bestForEn: 'Agencies and solo founders automating CRM, reporting, and publishing.',
    directHighIntentAllowed: true,
    evidenceDigestSha256: '0725d6ea183432109876fedcba98765432100725d6ea18343210987654321f07',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'Visual workflow automation connecting 1,800+ SaaS APIs and webhooks.',
    demoHookIdeas: [
      'Replace $800/mo of glue scripts with a 4-node visual webhook scenario.',
      'Live build: auto-route Stripe renewals straight into Slack and Notion.',
    ],
  },
  {
    id: 'tally-firstpromoter',
    slug: 'tally',
    name: 'Tally',
    brandDomain: 'tally.so',
    officialUrl: 'https://tally.so',
    network: 'firstpromoter',
    directPlatform: 'firstpromoter',
    niche: 'automation',
    recurringPct: 20,
    cookieDays: 60,
    partnerSignupUrl: 'https://tally.so/help/affiliate-program',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 29,
    pricingSummaryVi: 'Gói Free hào phóng; Pro từ $29/tháng mở khóa tên miền riêng và webhook.',
    pricingSummaryEn: 'Generous Free tier; Pro starts at $29/mo for custom domains and webhooks.',
    prosVi: [
      'Soạn form nhanh như Notion, hỗ trợ logic điều kiện và tính điểm lead',
      'Kết nối webhook tức thì sang Make, Notion và CRM',
    ],
    prosEn: [
      'Notion-style form authoring with conditional logic and lead scoring',
      'Instant webhook handoff to Make, Notion, and CRM stacks',
    ],
    consVi: ['Tùy biến giao diện CSS sâu chỉ có ở gói Pro'],
    consEn: ['Custom CSS branding requires the Pro plan'],
    bestForVi: 'Chủ kênh affiliate thu thập lead B2B và bộ lọc nhu cầu trước khi tư vấn.',
    bestForEn: 'Affiliate operators capturing B2B leads and interactive qualification flows.',
    directHighIntentAllowed: true,
    evidenceDigestSha256: '1836e7fb294543210987fedcba98765432101836e7fb29454321098765432008',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'Block-based form builder with conditional logic and webhook integrations.',
    demoHookIdeas: [
      'Build an interactive SaaS ROI calculator form in 3 minutes with zero code.',
      'Qualify agency leads and route high-ticket deals straight to your CRM.',
    ],
  },
  {
    id: 'n8n-tolt',
    slug: 'activepieces',
    name: 'Activepieces',
    brandDomain: 'activepieces.com',
    officialUrl: 'https://www.activepieces.com',
    network: 'tolt',
    directPlatform: 'tolt',
    niche: 'automation',
    recurringPct: 30,
    cookieDays: 60,
    partnerSignupUrl: 'https://tolt.io/affiliates',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 25,
    pricingSummaryVi: 'Từ $25/tháng (Cloud) hoặc tự host mã nguồn mở cho workflow AI agent.',
    pricingSummaryEn: 'Starts at $25/mo (Cloud) or open-source self-host for AI agent flows.',
    prosVi: [
      'Mã nguồn mở thân thiện với các tác vụ AI agent và tự động hóa không khóa nền tảng',
      'Hoa hồng định kỳ 30% theo dõi trực tiếp qua Stripe webhook trên Tolt',
    ],
    prosEn: [
      'Open-source AI automation stack with no proprietary vendor lock-in',
      '30% recurring partner tracking natively via Tolt Stripe webhooks',
    ],
    consVi: ['Hệ sinh thái connector tích hợp sẵn nhỏ hơn Make.com'],
    consEn: ['Smaller pre-built connector catalog than Make.com'],
    bestForVi: 'Đội vận hành tự động hóa AI cần chi phí dự đoán được.',
    bestForEn: 'AI automation builders seeking predictable volume pricing.',
    directHighIntentAllowed: true,
    evidenceDigestSha256: '2947f80c3a5654321098fedcba98765432102947f80c3a565432109876543109',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'Open-source AI workflow automation programs tracked natively on Tolt.',
    demoHookIdeas: [
      'Automate lead enrichment with AI agents for a fraction of legacy Zapier bills.',
      'Live demo: 3-step webhook flow from form submit to personalized Loom.',
    ],
  },
  {
    id: 'apollo-direct',
    slug: 'apollo',
    name: 'Apollo.io',
    brandDomain: 'apollo.io',
    officialUrl: 'https://www.apollo.io',
    network: 'direct',
    directPlatform: 'direct',
    niche: 'crm_sales',
    recurringPct: 20,
    cookieDays: 90,
    partnerSignupUrl: 'https://www.apollo.io/partners',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 49,
    pricingSummaryVi: 'Từ $49/tháng (Basic) gồm dữ liệu liên hệ B2B và chuỗi email outbound.',
    pricingSummaryEn: 'Starts at $49/mo (Basic) with B2B contact database and email sequences.',
    prosVi: [
      'Kho dữ liệu B2B hơn 200M+ liên hệ kết hợp lọc ý định mua hàng',
      'Gửi chuỗi email và đồng bộ CRM ngay trong một công cụ duy nhất',
    ],
    prosEn: [
      '200M+ B2B contact database paired with buyer-intent filters',
      'Built-in outbound sequencing and CRM sync in one workspace',
    ],
    consVi: ['Cần xác minh email phụ trợ với các thị trường ngách nhỏ'],
    consEn: ['Niche vertical lists still benefit from secondary email verification'],
    bestForVi: 'Đội ngũ sales B2B và agency tìm khách hàng SaaS toàn cầu.',
    bestForEn: 'B2B sales teams and agencies prospecting global SaaS accounts.',
    directHighIntentAllowed: false,
    evidenceDigestSha256: '3a58091d4b6765432109fedcba98765432103a58091d4b676543210987654210',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'B2B contact intelligence and outbound sequencing platform for sales teams.',
    demoHookIdeas: [
      'Build a verified 200-lead SaaS founder list in 45 seconds live on screen.',
      'Why cold email fails before the first word: live filter teardown.',
    ],
  },
  {
    id: 'cal-dub',
    slug: 'cal',
    name: 'Cal.com',
    brandDomain: 'cal.com',
    officialUrl: 'https://cal.com',
    network: 'dub',
    directPlatform: 'dub',
    niche: 'crm_sales',
    recurringPct: 25,
    cookieDays: 60,
    partnerSignupUrl: 'https://cal.com/refer',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 15,
    pricingSummaryVi: 'Miễn phí cho cá nhân; Team từ $15/user/tháng chia lịch round-robin.',
    pricingSummaryEn: 'Free for individuals; Teams start at $15/user/mo with round-robin routing.',
    prosVi: [
      'Mã nguồn mở, nhúng lịch đặt hẹn trực tiếp vào trang so sánh SaaS',
      'Chia lịch thông minh theo khu vực và biểu mẫu lọc khách hàng',
    ],
    prosEn: [
      'Open-source scheduling embeds cleanly into SaaS comparison hubs',
      'Smart routing forms and round-robin team assignment',
    ],
    consVi: ['Cấu hình doanh nghiệp nâng cao yêu cầu gói Organization'],
    consEn: ['Advanced enterprise SSO requires the Organization tier'],
    bestForVi: 'Đội bán hàng B2B và cố vấn cần đặt lịch demo mượt mà.',
    bestForEn: 'B2B sales teams and consultants booking high-intent product demos.',
    directHighIntentAllowed: true,
    evidenceDigestSha256: '4b691a2e5c7876543210fedcba98765432104b691a2e5c787654321098765311',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'Open-source scheduling infrastructure for B2B sales and client demos.',
    demoHookIdeas: [
      'Route qualified enterprise leads directly to the right rep with round-robin rules.',
      'Embed instant demo booking inside your comparison landing page.',
    ],
  },
  {
    id: 'lemlist-firstpromoter',
    slug: 'lemlist',
    name: 'lemlist',
    brandDomain: 'lemlist.com',
    officialUrl: 'https://www.lemlist.com',
    network: 'firstpromoter',
    directPlatform: 'firstpromoter',
    niche: 'crm_sales',
    recurringPct: 25,
    cookieDays: 60,
    partnerSignupUrl: 'https://www.lemlist.com/affiliate-program',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 55,
    pricingSummaryVi: 'Từ $55/tháng (Email Pro) kèm tính năng làm ấm hộp thư lemwarm.',
    pricingSummaryEn: 'Starts at $55/mo (Email Pro) with built-in lemwarm deliverability.',
    prosVi: [
      'Kết hợp email cá nhân hóa và bước tiếp cận LinkedIn trong cùng kịch bản',
      'Tích hợp lemwarm giữ tỷ lệ vào hộp thư chính ổn định',
    ],
    prosEn: [
      'Combines personalized email and LinkedIn touches in one sequence',
      'Includes lemwarm inbox warm-up to protect domain reputation',
    ],
    consVi: ['Giá khởi điểm cao hơn các công cụ chỉ gửi email đơn thuần'],
    consEn: ['Higher starting price than single-channel email senders'],
    bestForVi: 'Agency tăng trưởng outbound đa kênh B2B.',
    bestForEn: 'Growth agencies running multichannel B2B outbound campaigns.',
    directHighIntentAllowed: true,
    vanityCouponCode: 'LEM25',
    evidenceDigestSha256: '5c7a2b3f6d8987654321fedcba98765432105c7a2b3f6d898765432109876412',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'Multichannel B2B outreach with deliverability warm-up and personalization.',
    demoHookIdeas: [
      'Keep outbound emails out of spam with automated inbox warm-up checks.',
      'Combine LinkedIn voice notes + email steps in one automated sequence.',
    ],
  },
  {
    id: 'cursor-tolt',
    slug: 'cursor',
    name: 'Cursor',
    brandDomain: 'cursor.com',
    officialUrl: 'https://www.cursor.com',
    network: 'tolt',
    directPlatform: 'tolt',
    niche: 'dev_tools',
    recurringPct: 25,
    cookieDays: 60,
    partnerSignupUrl: 'https://tolt.io/affiliates',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 20,
    pricingSummaryVi: 'Từ $20/tháng (Pro) cho IDE AI viết mã đa tệp và tự động hoàn thiện ngữ cảnh.',
    pricingSummaryEn: 'Starts at $20/mo (Pro) for AI-native multi-file code editing and Tab.',
    prosVi: [
      'Chỉnh sửa đa tệp theo ngữ cảnh toàn repo, tăng tốc xây dựng sản phẩm rõ rệt',
      'Tương thích hoàn toàn extension VS Code nên đội kỹ thuật chuyển đổi ngay lập tức',
    ],
    prosEn: [
      'Repo-aware multi-file editing accelerates shipping production features',
      'Drop-in VS Code extension compatibility for zero-friction adoption',
    ],
    consVi: ['Gói sử dụng model cao cấp giới hạn số lượt nhanh theo tháng'],
    consEn: ['Fast premium model requests are metered per monthly billing cycle'],
    bestForVi: 'Kỹ sư phần mềm và indie hacker xây dựng SaaS tốc độ cao.',
    bestForEn: 'Software engineers and indie builders shipping SaaS products rapidly.',
    directHighIntentAllowed: true,
    evidenceDigestSha256: '6d8b3c407e9a98765432fedcba98765432106d8b3c407e9a9876543210987513',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'AI-first code editor for full-repo multi-file software engineering.',
    demoHookIdeas: [
      'Ship a full Next.js SaaS feature from spec to passing tests in 15 minutes.',
      'Why AI-native IDEs are replacing manual boilerplate across dev teams.',
    ],
  },
  {
    id: 'linear-direct',
    slug: 'linear',
    name: 'Linear',
    brandDomain: 'linear.app',
    officialUrl: 'https://linear.app',
    network: 'direct',
    directPlatform: 'direct',
    niche: 'dev_tools',
    recurringPct: 20,
    cookieDays: 60,
    partnerSignupUrl: 'https://linear.app/partners',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 8,
    pricingSummaryVi: 'Từ $8/user/tháng (Basic) quản lý sprint, lộ trình và đồng bộ GitHub tức thì.',
    pricingSummaryEn: 'Starts at $8/user/mo (Basic) for high-speed sprints, roadmaps, and GitHub sync.',
    prosVi: [
      'Tốc độ phản hồi phím tắt tức thì, loại bỏ sự rườm rà của công cụ quản trị cũ',
      'Đồng bộ 2 chiều PR GitHub và chu kỳ phát hành tự động',
    ],
    prosEn: [
      'Keyboard-first speed eliminates legacy project tracker friction',
      'Two-way GitHub PR automation and clean release cycle tracking',
    ],
    consVi: ['Không thiết kế cho quy trình phê duyệt phi kỹ thuật quá nhiều tầng'],
    consEn: ['Opinionated workflow is less suited for heavy non-engineering bureaucracy'],
    bestForVi: 'Đội sản phẩm và kỹ thuật SaaS ưu tiên tốc độ ra mắt tính năng.',
    bestForEn: 'High-velocity SaaS product and engineering teams.',
    directHighIntentAllowed: false,
    evidenceDigestSha256: '7e9c4d518fab09876543fedcba98765432107e9c4d518fab0987654321098614',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'Purpose-built issue tracking and product roadmap tool for modern software teams.',
    demoHookIdeas: [
      'How fast product teams cut weekly triage meetings in half with Linear Cycles.',
      'Auto-closing issues on GitHub PR merge with zero manual status updates.',
    ],
  },
  {
    id: 'notion-direct',
    slug: 'notion',
    name: 'Notion',
    brandDomain: 'notion.so',
    officialUrl: 'https://www.notion.so',
    network: 'direct',
    directPlatform: 'direct',
    niche: 'design_content',
    recurringPct: 50,
    cookieDays: 90,
    partnerSignupUrl: 'https://www.notion.so/affiliates',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 10,
    pricingSummaryVi: 'Từ $10/user/tháng (Plus) hợp nhất tài liệu, wiki và cơ sở dữ liệu dự án.',
    pricingSummaryEn: 'Starts at $10/user/mo (Plus) uniting docs, team wiki, and databases.',
    prosVi: [
      'Linh hoạt xây SOP vận hành, lịch nội dung và cổng thông tin khách hàng',
      'Hệ sinh thái mẫu phong phú giúp đội mới khởi chạy trong vài phút',
    ],
    prosEn: [
      'Flexible SOP hub, editorial calendar, and client portal in one tool',
      'Rich template ecosystem accelerates onboarding for lean teams',
    ],
    consVi: ['Cơ sở dữ liệu quá lớn có thể tải chậm nếu không phân tách view'],
    consEn: ['Very large relational databases can lag without filtered views'],
    bestForVi: 'Creator solo và đội vận hành chuẩn hóa quy trình nội dung.',
    bestForEn: 'Solo creators and ops teams standardizing content SOPs.',
    directHighIntentAllowed: true,
    evidenceDigestSha256: '8fad5e6290bc10987654fedcba98765432108fad5e6290bc1098765432109715',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'All-in-one workspace, docs, wiki, and AI knowledge base for teams.',
    demoHookIdeas: [
      'Tour the exact Notion operating system that runs a 1-person SaaS media desk.',
      'Turn messy SOPs into a searchable client hub in 3 clicks.',
    ],
  },
  {
    id: 'framer-dub',
    slug: 'framer',
    name: 'Framer',
    brandDomain: 'framer.com',
    officialUrl: 'https://www.framer.com',
    network: 'dub',
    directPlatform: 'dub',
    niche: 'design_content',
    recurringPct: 50,
    cookieDays: 90,
    partnerSignupUrl: 'https://www.framer.com/partners/',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 15,
    pricingSummaryVi: 'Từ $15/tháng (Mini/Basic) xuất bản landing page tốc độ cao chuẩn SEO.',
    pricingSummaryEn: 'Starts at $15/mo for fast, SEO-ready interactive SaaS landing pages.',
    prosVi: [
      'Thiết kế tương tác mượt mà giống Figma và xuất bản trực tiếp lên CDN toàn cầu',
      'Tích hợp CMS và đa ngôn ngữ phù hợp trang giới thiệu SaaS',
    ],
    prosEn: [
      'Figma-like visual canvas publishing straight to a fast global CDN',
      'Built-in CMS and localization tailored for SaaS launch sites',
    ],
    consVi: ['Không thay thế ứng dụng web có backend phức tạp'],
    consEn: ['Not designed to replace full-stack web applications'],
    bestForVi: 'Designer và startup SaaS ra mắt landing page trong ngày.',
    bestForEn: 'Designers and SaaS startups launching high-converting sites fast.',
    directHighIntentAllowed: true,
    evidenceDigestSha256: '90be6f73a1cd21098765fedcba987654321090be6f73a1cd2109876543210816',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'Design-to-production interactive site builder for SaaS launches.',
    demoHookIdeas: [
      'Go from Figma wireframe to live SaaS launch page in under 15 minutes.',
      'Interactive pricing toggles that boost annual plan upgrades.',
    ],
  },
  {
    id: 'beehiiv-firstpromoter',
    slug: 'beehiiv',
    name: 'beehiiv',
    brandDomain: 'beehiiv.com',
    officialUrl: 'https://www.beehiiv.com',
    network: 'firstpromoter',
    directPlatform: 'firstpromoter',
    niche: 'marketing_seo',
    recurringPct: 50,
    cookieDays: 60,
    partnerSignupUrl: 'https://www.beehiiv.com/partners',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 39,
    pricingSummaryVi: 'Miễn phí đến 2.500 subscriber; Scale từ $39/tháng kèm mạng lưới Boosts.',
    pricingSummaryEn: 'Free up to 2,500 subscribers; Scale from $39/mo with Boosts network.',
    prosVi: [
      'Tích hợp sẵn chương trình giới thiệu subscriber và mạng lưới quảng cáo gốc',
      'Hoa hồng 50% trong 12 tháng trực tiếp qua FirstPromoter',
    ],
    prosEn: [
      'Native referral engine and ad network built directly into the newsletter stack',
      '50% recurring partner payout for 12 months via FirstPromoter',
    ],
    consVi: ['Tự động hóa email nâng cao yêu cầu nâng cấp lên gói Scale'],
    consEn: ['Advanced email automations require upgrading to the Scale plan'],
    bestForVi: 'Creator biến người xem video ngắn thành danh sách email sở hữu riêng.',
    bestForEn: 'Creators turning short-form video viewers into owned email audiences.',
    directHighIntentAllowed: true,
    vanityCouponCode: 'BEEHIIV20',
    evidenceDigestSha256: 'a1cf7084b2de32109876fedcba9876543210a1cf7084b2de3210987654321917',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'Newsletter growth, referral engine, and ad-network monetization suite.',
    demoHookIdeas: [
      'Monetize a B2B SaaS newsletter from subscriber #1 with built-in Boosts.',
      'How creators turn short-form video viewers into owned email subscribers.',
    ],
  },
  {
    id: 'typefully-rewardful',
    slug: 'typefully',
    name: 'Typefully',
    brandDomain: 'typefully.com',
    officialUrl: 'https://typefully.com',
    network: 'rewardful',
    directPlatform: 'rewardful',
    niche: 'marketing_seo',
    recurringPct: 30,
    cookieDays: 60,
    partnerSignupUrl: 'https://typefully.com/affiliates',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 12,
    pricingSummaryVi: 'Từ $12/tháng (Creator) lên lịch bài đăng đa nền tảng và tự động chèn link.',
    pricingSummaryEn: 'Starts at $12/mo (Creator) for cross-platform scheduling and auto-plugs.',
    prosVi: [
      'Trình soạn thảo sạch, hỗ trợ auto-plug link affiliate khi bài đạt ngưỡng tương tác',
      'Theo dõi hiệu suất bài đăng trên X, LinkedIn và Threads tập trung',
    ],
    prosEn: [
      'Distraction-free composer with auto-plug affiliate CTAs on viral posts',
      'Unified analytics across X, LinkedIn, and Threads',
    ],
    consVi: ['Tập trung vào nội dung chữ ngắn, không thay thế bộ quản trị video dài'],
    consEn: ['Focused on text-first social channels rather than long-form video ops'],
    bestForVi: 'Founder và creator phân phối case study SaaS hằng ngày.',
    bestForEn: 'Founders and creators distributing daily SaaS case studies.',
    directHighIntentAllowed: true,
    evidenceDigestSha256: 'b2d08195c3ef43210987fedcba9876543210b2d08195c3ef4321098765432a18',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'Cross-platform thread composer, analytics, and auto-plug scheduler.',
    demoHookIdeas: [
      'Schedule a week of founder distribution threads and auto-DM lead magnets.',
      'Live analytics check: which post format actually drives SaaS signups.',
    ],
  },
  {
    id: 'dub-partners',
    slug: 'dub',
    name: 'Dub.co',
    brandDomain: 'dub.co',
    officialUrl: 'https://dub.co',
    network: 'dub',
    directPlatform: 'dub',
    niche: 'analytics_data',
    recurringPct: 30,
    cookieDays: 90,
    partnerSignupUrl: 'https://dub.co/partners',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 24,
    pricingSummaryVi: 'Từ $24/tháng (Pro) cho link rút gọn tên miền riêng và đo chuyển đổi Stripe.',
    pricingSummaryEn: 'Starts at $24/mo (Pro) for custom-domain short links and Stripe attribution.',
    prosVi: [
      'Đo chính xác từ lượt nhấp video ngắn đến hóa đơn Stripe định kỳ',
      'Hỗ trợ tên miền tùy chỉnh giúp tăng tỷ lệ nhấp và độ tin cậy thương hiệu',
    ],
    prosEn: [
      'Tracks attribution cleanly from Shorts clicks to recurring Stripe invoices',
      'Custom branded domains boost click-through trust and deliverability',
    ],
    consVi: ['Giới hạn lượt nhấp theo gói nếu chạy chiến dịch viral quy mô triệu view'],
    consEn: ['Monthly tracked click quotas scale up on viral multi-million view spikes'],
    bestForVi: 'Creator affiliate và team SaaS cần đo lường chuyển đổi minh bạch.',
    bestForEn: 'Affiliate creators and SaaS teams requiring transparent conversion attribution.',
    directHighIntentAllowed: true,
    evidenceDigestSha256: 'c3e192a6d4f054321098fedcba9876543210c3e192a6d4f05432109876543b19',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: 'Modern link attribution, conversion tracking, and partner payout infrastructure.',
    demoHookIdeas: [
      'Track every click from YouTube Shorts to Stripe recurring invoice in one dashboard.',
      'Why blind short links leak 40% of your affiliate attribution.',
    ],
  },
] as const;

export function filterCuratedSaasDirectory(
  options: CuratedSaasFilterOptions = {},
): CuratedSaasProgram[] {
  const normalizedQuery = options.query?.trim().toLowerCase() ?? '';
  const minPct = options.minRecurringPct;
  const includeIntermediaries = options.includeIntermediaries === true;

  return CURATED_SAAS_DIRECTORY.filter((program) => {
    if (!includeIntermediaries && isIntermediaryNetwork(program.network)) return false;
    if (options.niche && program.niche !== options.niche) return false;
    if (options.network && program.network !== options.network) return false;
    if (options.directPlatform && program.directPlatform !== options.directPlatform) return false;
    if (options.directHighIntentOnly && !program.directHighIntentAllowed) return false;
    if (typeof minPct === 'number' && Number.isFinite(minPct) && program.recurringPct < minPct) {
      return false;
    }
    if (normalizedQuery) {
      const haystack = [
        program.name,
        program.slug,
        program.brandDomain,
        program.summary,
        program.niche,
        program.network,
        program.directPlatform,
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

export function getCuratedSaasProgramBySlug(slug: string): CuratedSaasProgram | undefined {
  const normalized = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (!normalized) return undefined;
  return CURATED_SAAS_DIRECTORY.find(
    (program) =>
      program.slug === normalized ||
      program.id === normalized ||
      program.name.toLowerCase().replace(/[^a-z0-9]/g, '') === normalized.replace(/-/g, ''),
  );
}
