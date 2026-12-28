export type M03Locale = 'vi' | 'en';

export type M03CategoryId = 'all' | 'commerce' | 'finance' | 'health' | 'lifestyle' | 'services';

export interface M03NicheItem {
  slug: string;
  name: string;
  emoji: string;
}

export interface M03CategoryOption {
  id: M03CategoryId;
  label: string;
}

export interface M03StatItem {
  value: string;
  label: string;
  icon: string;
}

export interface M03Content {
  locale: M03Locale;
  logoAlt: string;
  navAria: string;
  langAria: string;
  themeAria: string;
  eyebrow: string;
  headlineLead: string;
  headlineAccent: string;
  subtitle: string;
  searchPlaceholder: string;
  clearSearchAria: string;
  gridHeading: string;
  emptySearchLabel: string;
  resetFiltersLabel: string;
  showingLabel: (visible: number, total: number) => string;
  ctaPrimary: string;
  ctaSecondary: string;
  ctaManifesto: string;
  stats: readonly M03StatItem[];
  categories: readonly M03CategoryOption[];
  manifestoEyebrow: string;
  manifestoTitle: string;
  manifestoSubtitle: string;
  legacyTitle: string;
  legacyPoints: readonly string[];
  byokTitle: string;
  byokPoints: readonly string[];
  zeroMarkupLabel: string;
  zeroMarkupSub: string;
  bottomEyebrow: string;
  bottomTitle: string;
  bottomSubtitle: string;
  bottomSecondaryCta: string;
}

const SLUG_CATEGORY_MAP: Record<string, Exclude<M03CategoryId, 'all'>> = {
  'e-commerce': 'commerce',
  restaurant: 'commerce',
  bakery: 'commerce',
  'coffee-shop': 'commerce',
  electronics: 'commerce',
  florist: 'commerce',
  furniture: 'commerce',
  jewelry: 'commerce',
  fashion: 'commerce',
  automotive: 'commerce',
  crypto: 'finance',
  saas: 'finance',
  insurance: 'finance',
  accounting: 'finance',
  'financial-advisor': 'finance',
  consulting: 'finance',
  'digital-marketing': 'finance',
  lawyer: 'finance',
  health: 'health',
  fitness: 'health',
  dental: 'health',
  medical: 'health',
  pharmacy: 'health',
  spa: 'health',
  yoga: 'health',
  beauty: 'health',
  travel: 'lifestyle',
  gaming: 'lifestyle',
  music: 'lifestyle',
  photography: 'lifestyle',
  sports: 'lifestyle',
  pets: 'lifestyle',
  wedding: 'lifestyle',
  barber: 'lifestyle',
  'hair-salon': 'lifestyle',
  'event-planning': 'lifestyle',
  'real-estate': 'services',
  education: 'services',
  'home-services': 'services',
  nonprofit: 'services',
  construction: 'services',
  logistics: 'services',
  architecture: 'services',
  cleaning: 'services',
  coaching: 'services',
  daycare: 'services',
  farming: 'services',
  'interior-design': 'services',
  landscaping: 'services',
  manufacturing: 'services',
  tutoring: 'services',
};

export function getNicheCategory(slug: string): Exclude<M03CategoryId, 'all'> {
  return SLUG_CATEGORY_MAP[slug] ?? 'services';
}

export function filterM03Niches(
  niches: readonly M03NicheItem[],
  query: string,
  category: M03CategoryId,
): readonly M03NicheItem[] {
  const normalized = query.trim().toLowerCase();
  return niches.filter((niche) => {
    const matchesCategory = category === 'all' || getNicheCategory(niche.slug) === category;
    if (!matchesCategory) return false;
    if (!normalized) return true;
    return niche.name.toLowerCase().includes(normalized) || niche.slug.toLowerCase().includes(normalized);
  });
}

function pickLocale<T>(locale: M03Locale, vi: T, en: T): T {
  return locale === 'vi' ? vi : en;
}

export function buildM03Content(locale: M03Locale, nicheCount: number): M03Content {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  return {
    locale,
    logoAlt: t('Biểu trưng Sophia AI Factory', 'Sophia AI Factory logo'),
    navAria: t('Điều hướng chính', 'Primary navigation'),
    langAria: t('Chọn ngôn ngữ', 'Language selector'),
    themeAria: t('Đổi giao diện Sáng/Tối', 'Toggle theme'),
    eyebrow: t(`${nicheCount} NGÁCH AFFILIATE · 12 NGÔN NGỮ`, `${nicheCount} AFFILIATE NICHES · 12 LANGUAGES`),
    headlineLead: t('Video Affiliate 9:16 Cho ', '9:16 Affiliate Video for '),
    headlineAccent: t('Mọi Ngách Chuyển Đổi', 'Every Conversion Niche'),
    subtitle: t(
      '1 khóa $10 FAL_KEY ($0/tháng) + Auto-Tier ($0.00 Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE), ZAi Safety Shield v3 (95.5%) & 5-Layer ZAiKit OS (6 hạ tầng Direct-Brand SaaS, không cần Shopify), Split-Screen 60/40, 16:9→9:16 Auto-Clipper, 3-in-1 Hook Matrix (-38% đến -55%) & 5-Gate Viral trên 12 ngôn ngữ bản địa.',
      'One $10 FAL_KEY ($0/mo) + Auto-Tier ($0.00 Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE), ZAi Safety Shield v3 (95.5%) & 5-Layer ZAiKit OS (6 Direct-Brand SaaS stacks, Zero Shopify Required), Split-Screen 60/40, 16:9→9:16 Auto-Clipper, 3-in-1 Hook Matrix (-38% to -55%) & 5-Gate Viral across 12 native languages.',
    ),
    searchPlaceholder: t('Tìm ngách affiliate (VD: AI SaaS, Dev Tools, Fintech, Crypto...)', 'Search affiliate niches (e.g. AI SaaS, Dev Tools, Fintech, Crypto...)'),
    clearSearchAria: t('Xóa tìm kiếm', 'Clear search'),
    gridHeading: t(`Chọn Ngách Affiliate (${nicheCount} Ngách)`, `Choose Your Affiliate Niche (${nicheCount} Verticals)`),
    emptySearchLabel: t('Không tìm thấy ngách phù hợp với bộ lọc hiện tại.', 'No niches match your current search or filter.'),
    resetFiltersLabel: t('Đặt lại bộ lọc', 'Reset filters'),
    showingLabel: (visible, total) =>
      t(`Đang hiển thị ${visible} / ${total} ngách`, `Showing ${visible} of ${total} niches`),
    ctaPrimary: t('Bắt Đầu Setup Wizard', 'Start Setup Wizard'),
    ctaSecondary: t('Đăng nhập Studio', 'Sign In to Studio'),
    ctaManifesto: t('So sánh 1-Key FAL vs Wrapper', 'Compare 1-Key FAL vs Wrappers'),
    stats: pickLocale(
      locale,
      [
        { value: `${nicheCount}`, label: 'Ngách sẵn sàng', icon: 'category' },
        { value: '12', label: 'Ngôn ngữ bản địa', icon: 'radar' },
        { value: '60fps', label: 'Finisher WebCodecs $0', icon: 'movie' },
        { value: '-55%', label: 'Tiết kiệm 3-in-1 Matrix', icon: 'savings' },
      ],
      [
        { value: `${nicheCount}`, label: 'Ready-to-run niches', icon: 'category' },
        { value: '12', label: 'Native buyer locales', icon: 'radar' },
        { value: '60fps', label: '$0 GPU WebCodecs NLE', icon: 'movie' },
        { value: '-55%', label: '3-in-1 Matrix savings', icon: 'savings' },
      ],
    ),
    categories: pickLocale(
      locale,
      [
        { id: 'all', label: 'Tất cả' },
        { id: 'commerce', label: 'Thương mại & Bán lẻ' },
        { id: 'finance', label: 'AI SaaS & Fintech' },
        { id: 'health', label: 'Sức khỏe & Wellness' },
        { id: 'lifestyle', label: 'Creator & Truyền thông' },
        { id: 'services', label: 'B2B & Năng suất' },
      ],
      [
        { id: 'all', label: 'All' },
        { id: 'commerce', label: 'Commerce & Retail' },
        { id: 'finance', label: 'AI SaaS & Fintech' },
        { id: 'health', label: 'Health & Wellness' },
        { id: 'lifestyle', label: 'Creator & Media' },
        { id: 'services', label: 'B2B & Productivity' },
      ],
    ),
    manifestoEyebrow: t('1 KHÓA $10 FAL_KEY · AUTO-TIER · 3-IN-1 MATRIX', '1-KEY $10 FAL_KEY · AUTO-TIER · 3-IN-1 MATRIX'),
    manifestoTitle: t(
      '$0/tháng thuê bao AI. Auto-Tier $0.00→$0.28→$0.65. Tiết kiệm -38% đến -55%.',
      '$0/mo AI Subscriptions. Auto-Tier $0.00→$0.28→$0.65. Save -38% to -55%.',
    ),
    manifestoSubtitle: t(
      'Thay thế 4–5 ví thuê bao rời rạc ($54–$120+/tháng) bằng 1 khóa FAL_KEY nạp $10 + 4-Tab Video Studio (Split-Screen 60/40, 16:9→9:16 Anti-Jitter Clipper, 3-in-1 Shared-Body Matrix & 5-Gate Viral).',
      'Replace $54–$120+/mo across 4–5 fragmented AI subscriptions with one $10 FAL_KEY + 4-Tab Video Studio (Split-Screen 60/40, 16:9→9:16 Anti-Jitter Clipper, 3-in-1 Shared-Body Matrix & 5-Gate Viral).',
    ),
    legacyTitle: t('Mô hình Wrapper Video AI Thuê Bao Đa Ví ($54–$120+/tháng)', 'Legacy Multi-Wallet Monthly Avatar Wrappers ($54–$120+/mo)'),
    legacyPoints: pickLocale(
      locale,
      [
        'Khóa $54–$120+/tháng vào 4–5 ví riêng với credit hết hạn mỗi tháng và không có lộ trình Auto-Tier.',
        'Đốt $1.50–$2.50+/video avatar cứng đơ mà không kiểm tra Bear/Base/Bull EV hay bẫy churn/refund/cookie.',
        'Thiếu 9:16 Split-Screen 60/40 (Demo 1.65x, Click Zoom 1.85x) & không gắn cờ is_aigc / FTC #ad chuẩn nền tảng.',
        'Không có Edge Coupon-Lock <4KB hay cơ chế tự hạ Dead-Hook (≥30 click/0 đơn) để bảo vệ ngân sách.',
      ],
      [
        'Traps $54–$120+/mo across 4–5 separate subscriptions with expiring credits and zero Auto-Tier capital ladder.',
        'Burns $1.50–$2.50+ per talking-head clip without Bear/Base/Bull EV or churn/refund/cookie-mismatch guards.',
        'Lacks 9:16 Split-Screen 60/40 (1.65x Demo, 1.85x Click Zoom) and misses platform AIGC / Hook-First FTC #ad compliance.',
        'No <4KB Edge Coupon-Lock Micro-Bridge or Dead-Hook Auto-Demotion (≥30 clicks/0 sales) to protect spend.',
      ],
    ),
    byokTitle: t('Kiến Trúc 1 Khóa $10 FAL_KEY & 4-Tab Studio Sophia', 'Sophia 1-Key $10 FAL_KEY & 4-Tab Studio Stack'),
    byokPoints: pickLocale(
      locale,
      [
        'Thang Vốn Auto-Tier: $0.00 Flow GPU Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE trên 1 khóa $10 FAL_KEY.',
        '9:16 Split-Screen 60/40 (Demo 1.65x, Click Zoom 1.85x, 4-Word Captions, 5 khung chuyển đổi) + 16:9→9:16 Auto-Clipper.',
        'Ma trận 3-in-1 Shared-Body (-38% đến -55% BYOK) + 12 ngôn ngữ bản địa & Live Geo-Traffic Language Radar.',
        '5-Gate Viral (+32m/+64m) + Edge Coupon-Lock <4KB (/api/track/[id]) + Dead-Hook (≥30/0) → Zero-Payout đối soát $ trực tiếp (0% phí sàn).',
      ],
      [
        'Auto-Tier Capital Ladder: $0.00 Flow GPU Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE on one $10 FAL_KEY.',
        '9:16 Split-Screen 60/40 (1.65x Demo, 1.85x Click Zoom, Seam-Safe 4-Word Captions, 5 Archetypes) + 16:9→9:16 Clipper.',
        '3-in-1 Shared-Body Multi-Hook Matrix (-38% to -55% BYOK) + 12 native languages & Live Geo-Traffic Language Radar.',
        '5-Gate Viral (+32m/+64m) + <4KB Edge Coupon-Lock (/api/track/[id]) + Dead-Hook (≥30/0) → Zero-Payout Direct $ Reconciliation (0% fee).',
      ],
    ),
    zeroMarkupLabel: t('Thuê bao AI thừa', 'Wasted AI Subs'),
    zeroMarkupSub: t('1 Khóa $10 FAL_KEY · $0/tháng', '1-Key $10 FAL_KEY · $0/mo'),
    bottomEyebrow: t('SẴN SÀNG TRIỂN KHAI', 'READY TO LAUNCH'),
    bottomTitle: t(
      'Sẵn sàng tự động hóa Video Affiliate 12 ngôn ngữ với 1 khóa $10 FAL_KEY?',
      'Ready to automate 12-language Affiliate Video with 1-Key $10 FAL_KEY?',
    ),
    bottomSubtitle: t(
      'Dán duy nhất 1 khóa FAL_KEY ($10 dùng đến đâu trả đó) trong Setup Wizard và xuất bản chiến dịch 5-Gate Viral đầu tiên ngay hôm nay.',
      'Paste one $10 pay-as-you-go FAL_KEY in the Setup Wizard and launch your first 5-Gate Viral campaign today.',
    ),
    bottomSecondaryCta: t('Xem bảng giá', 'View Pricing'),
  };
}
