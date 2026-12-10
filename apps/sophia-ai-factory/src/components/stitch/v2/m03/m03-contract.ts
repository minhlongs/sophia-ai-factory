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
    eyebrow: t(`${nicheCount} NGÀNH NGHỀ TỰ ĐỘNG HÓA`, `${nicheCount} AUTOMATED VERTICALS`),
    headlineLead: t('Video AI Cho ', 'AI Video for '),
    headlineAccent: t('Mọi Ngành Nghề', 'Every Industry'),
    subtitle: t(
      'Khám phá cách Sophia AI Factory tự động tạo kịch bản, giọng đọc, avatar và gắn liên kết tiếp thị liên kết cho ngành của bạn — 100% BYOK minh bạch.',
      'Discover how Sophia AI Factory automates scripts, voiceovers, avatars, and affiliate monetization for your industry with 100% transparent BYOK.',
    ),
    searchPlaceholder: t('Tìm ngành nghề (VD: Bất động sản, Mỹ phẩm, SaaS...)', 'Search industries (e.g. Real Estate, Beauty, SaaS...)'),
    clearSearchAria: t('Xóa tìm kiếm', 'Clear search'),
    gridHeading: t(`Chọn Ngành Của Bạn (${nicheCount} Ngách)`, `Choose Your Industry (${nicheCount} Verticals)`),
    emptySearchLabel: t('Không tìm thấy ngành nghề phù hợp với bộ lọc hiện tại.', 'No industries match your current search or filter.'),
    resetFiltersLabel: t('Đặt lại bộ lọc', 'Reset filters'),
    showingLabel: (visible, total) =>
      t(`Đang hiển thị ${visible} / ${total} ngành nghề`, `Showing ${visible} of ${total} industries`),
    ctaPrimary: t('Bắt Đầu Setup Wizard', 'Start Setup Wizard'),
    ctaSecondary: t('Đăng nhập Studio', 'Sign In to Studio'),
    ctaManifesto: t('So sánh BYOK vs SaaS', 'Compare BYOK vs SaaS'),
    stats: pickLocale(
      locale,
      [
        { value: `${nicheCount}`, label: 'Ngành nghề sẵn sàng', icon: 'category' },
        { value: 'VI+EN', label: 'Song ngữ tự nhiên', icon: 'translate' },
        { value: '$29/mo', label: 'Gói BASIC khởi điểm', icon: 'payments' },
        { value: '$0', label: 'Phụ thu token BYOK', icon: 'savings' },
      ],
      [
        { value: `${nicheCount}`, label: 'Ready-to-run niches', icon: 'category' },
        { value: 'VI+EN', label: 'Bilingual native', icon: 'translate' },
        { value: '$29/mo', label: 'BASIC starting plan', icon: 'payments' },
        { value: '$0', label: 'BYOK token markup', icon: 'savings' },
      ],
    ),
    categories: pickLocale(
      locale,
      [
        { id: 'all', label: 'Tất cả' },
        { id: 'commerce', label: 'Thương mại & F&B' },
        { id: 'finance', label: 'Tài chính & Tech' },
        { id: 'health', label: 'Sức khỏe & Làm đẹp' },
        { id: 'lifestyle', label: 'Đời sống & Giải trí' },
        { id: 'services', label: 'Dịch vụ & BĐS' },
      ],
      [
        { id: 'all', label: 'All' },
        { id: 'commerce', label: 'Commerce & F&B' },
        { id: 'finance', label: 'Finance & Tech' },
        { id: 'health', label: 'Health & Beauty' },
        { id: 'lifestyle', label: 'Lifestyle & Media' },
        { id: 'services', label: 'Services & Property' },
      ],
    ),
    manifestoEyebrow: t('MINH BẠCH KIẾN TRÚC BYOK', 'TRANSPARENT BYOK ARCHITECTURE'),
    manifestoTitle: t(
      'Không phụ thu token. Thanh toán trực tiếp nhà cung cấp.',
      'Zero token markups. Direct provider billing.',
    ),
    manifestoSubtitle: t(
      'Sophia AI Factory dùng khóa API riêng của bạn (OpenRouter, ElevenLabs, D-ID) và xuất video trực tiếp trên trình duyệt — không ẩn phí credit.',
      'Sophia AI Factory runs on your own API keys (OpenRouter, ElevenLabs, D-ID) with browser-native export and zero hidden credit markups.',
    ),
    legacyTitle: t('Mô hình SaaS Video Truyền Thống', 'Legacy AI Video SaaS Model'),
    legacyPoints: pickLocale(
      locale,
      [
        'Đội giá 300%–500% qua hệ thống credit có hạn sử dụng.',
        'Phải nâng gói đắt tiền chỉ để mở khóa hàng chờ render.',
        'Khóa dữ liệu kịch bản và mẫu video trong hệ sinh thái đóng.',
        'Thiếu hỗ trợ bản địa hóa tiếng Việt chuẩn dấu.',
      ],
      [
        '300%–500% markups hidden behind expiring credit packs.',
        'Forced plan upgrades just to clear server render queues.',
        'Templates, scripts, and media locked in closed ecosystems.',
        'Limited bilingual Vietnamese + English workflow support.',
      ],
    ),
    byokTitle: t('Kiến Trúc BYOK Sophia AI Factory', 'Sophia AI Factory BYOK Architecture'),
    byokPoints: pickLocale(
      locale,
      [
        '$0 phụ thu token — trả đúng giá gốc cho OpenRouter, ElevenLabs, D-ID.',
        'Xuất MP4 trực tiếp trên trình duyệt, không tốn phí GPU máy chủ.',
        'Hỗ trợ đầy đủ 51 ngành nghề với kịch bản song ngữ VI + EN.',
        'Thiết lập trong 5 phút qua Setup Wizard cho CEO không chuyên kỹ thuật.',
      ],
      [
        '$0 token markup — pay wholesale rates directly to OpenRouter, ElevenLabs, D-ID.',
        'Browser-native MP4 export with zero cloud GPU surcharge.',
        '51 pre-structured industry playbooks with bilingual VI + EN scripts.',
        '5-minute Setup Wizard built for non-technical CEOs.',
      ],
    ),
    zeroMarkupLabel: t('Phụ thu API', 'API Markup'),
    zeroMarkupSub: t('100% BYOK Trực tiếp', '100% Direct BYOK'),
    bottomEyebrow: t('SẴN SÀNG TRIỂN KHAI', 'READY TO LAUNCH'),
    bottomTitle: t(
      'Sẵn sàng tự động hóa video AI cho ngành của bạn?',
      'Ready to automate AI video for your industry?',
    ),
    bottomSubtitle: t(
      'Kết nối khóa API của bạn trong Setup Wizard và xuất bản chiến dịch video đầu tiên ngay hôm nay.',
      'Connect your provider keys in the Setup Wizard and launch your first video campaign today.',
    ),
    bottomSecondaryCta: t('Xem bảng giá', 'View Pricing'),
  };
}
