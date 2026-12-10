export type M02Locale = 'vi' | 'en';

export interface M02Stage {
  step: string;
  count: string;
  icon: string;
  title: string;
  description: string;
}

export interface M02Guarantee {
  icon: string;
  title: string;
  description: string;
}

export interface M02WorkflowStep {
  step: string;
  icon: string;
  title: string;
  description: string;
  codeHint: string;
}

export interface M02TopologyNode {
  id: string;
  badge: string;
  icon: string;
  title: string;
  summary: string;
  detail: string;
}

export interface M02Track {
  id: 'A' | 'D';
  code: string;
  title: string;
  format: string;
  description: string;
  bullets: readonly string[];
}

export interface M02Content {
  locale: M02Locale;
  logoAlt: string;
  navAria: string;
  langAria: string;
  themeAria: string;
  eyebrow: string;
  headlineLead: string;
  headlineAccent: string;
  subtitle: string;
  nodesHeading: string;
  nodes: readonly M02TopologyNode[];
  stages: readonly M02Stage[];
  tracksHeading: string;
  tracks: readonly M02Track[];
  guaranteesHeading: string;
  guaranteesSubheading: string;
  guarantees: readonly M02Guarantee[];
  workflowEyebrow: string;
  workflowTitle: string;
  workflowSteps: readonly M02WorkflowStep[];
  ctaPrimary: string;
  ctaSecondary: string;
  ctaPricing: string;
}

function pickLocale<T>(locale: M02Locale, vi: T, en: T): T {
  return locale === 'vi' ? vi : en;
}

export function buildM02Content(locale: M02Locale): M02Content {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  return {
    locale,
    logoAlt: t('Biểu trưng Sophia AI Factory', 'Sophia AI Factory logo'),
    navAria: t('Điều hướng chính', 'Primary navigation'),
    langAria: t('Chọn ngôn ngữ', 'Language selector'),
    themeAria: t('Đổi giao diện Sáng/Tối', 'Toggle theme'),
    eyebrow: t('39 ĐỘNG CƠ AI • 5 CHẶNG KHÉP KÍN', '39 AI ENGINES • 5 AUTOMATED STAGES'),
    headlineLead: t('1 Link Affiliate. ', '1 Affiliate Link. '),
    headlineAccent: t('5 Chặng Tự Động.', '5 Automated Stages.'),
    subtitle: t(
      'Mọi công cụ cần để làm video affiliate ngắn — gọn trong 1 buồng lái chuẩn BYOK.',
      'Everything needed to ship compliant affiliate videos — organized in one calm BYOK cockpit.',
    ),
    nodesHeading: t('Cấu trúc 4 Nút Hạ tầng BYOK', '4-Node BYOK Infrastructure Topology'),
    nodes: [
      {
        id: 'llm',
        badge: t('Nút 01', 'Node 01'),
        icon: 'psychology',
        title: 'OpenRouter',
        summary: t('Sinh kịch bản & chấm điểm Hook 3 giây', 'Script generation & 3s hook scoring'),
        detail: t(
          'Kết nối trực tiếp bằng khóa API riêng của bạn, không tính phí chênh lệch token.',
          'Connects directly with your own API key with $0 platform token markup.',
        ),
      },
      {
        id: 'voice',
        badge: t('Nút 02', 'Node 02'),
        icon: 'record_voice_over',
        title: 'ElevenLabs',
        summary: t('Tổng hợp giọng đọc tự nhiên đa ngôn ngữ', 'Multilingual neural voice synthesis'),
        detail: t(
          'Chuẩn hóa âm lượng -14 LUFS và đồng bộ phụ đề tự động.',
          'Normalized to -14 LUFS loudness with automatic subtitle alignment.',
        ),
      },
      {
        id: 'video',
        badge: t('Nút 03', 'Node 03'),
        icon: 'videocam',
        title: 'D-ID & WebCodecs',
        summary: t('Khớp khẩu hình & dựng 9:16 trên trình duyệt', 'Lip-sync & browser 9:16 rendering'),
        detail: t(
          'Kết xuất H.264 phía trình duyệt giúp giảm chi phí thuê GPU đám mây về 0đ.',
          'Client-side H.264 compositing eliminates recurring cloud GPU render fees.',
        ),
      },
      {
        id: 'edge',
        badge: t('Nút 04', 'Node 04'),
        icon: 'cloud_done',
        title: 'Cloudflare R2 & Workers',
        summary: t('Lưu trữ riêng tư & liên kết đo lường ngắn gọn', 'Private storage & shortlink attribution'),
        detail: t(
          'Cô lập theo từng tổ chức và bảo vệ bằng cơ chế ngắt mạch an toàn.',
          'Tenant-isolated media storage protected by fail-closed publish quiescence.',
        ),
      },
    ],
    stages: [
      {
        step: '01',
        count: t('8 động cơ', '8 engines'),
        icon: 'description',
        title: t('Kịch bản & Luật Sàn', 'Script & Policy Gate'),
        description: t(
          'Chấm điểm Hook 3 giây, tự chèn #QuảngCáo chuẩn FTC / VN.',
          'Scores 3s hooks and injects FTC / regional disclosures automatically.',
        ),
      },
      {
        step: '02',
        count: t('7 động cơ', '7 engines'),
        icon: 'movie',
        title: t('Video 9:16 • 0đ GPU', '9:16 Video • $0 GPU'),
        description: t(
          'Dựng WebCodecs ngay trên trình duyệt, phụ đề động & âm thanh -14 LUFS.',
          'Browser WebCodecs rendering, kinetic captions & -14 LUFS loudness.',
        ),
      },
      {
        step: '03',
        count: t('8 động cơ', '8 engines'),
        icon: 'verified_user',
        title: t('Khiên Bảo vệ & SubID', 'Edge Shield & SubID'),
        description: t(
          'Lọc bot ASN trung tâm dữ liệu, đóng dấu HMAC-SHA256 chống giả mạo.',
          'Filters datacenter bots and stamps HMAC-SHA256 SubIDs on every click.',
        ),
      },
      {
        step: '04',
        count: t('9 động cơ', '9 engines'),
        icon: 'radar',
        title: t('Phân phối & A/B EPC', 'Distribution & Bandit'),
        description: t(
          'Làm ấm kênh an toàn, chọn giờ vàng & tự dồn traffic vào Hook thắng.',
          'Safe channel warmup, peak windows & Thompson Bandit EPC routing.',
        ),
      },
      {
        step: '05',
        count: t('7 động cơ', '7 engines'),
        icon: 'account_balance',
        title: t('Sổ cái BigInt 3 chiều', '3-Way BigInt Ledger'),
        description: t(
          'Đối soát click, postback & chia 70/20/10 chính xác từng xu nguyên.',
          'Reconciles clicks, postbacks & 70/20/10 splits to exact integer cents.',
        ),
      },
    ],
    tracksHeading: t('Hai Chế độ Sản xuất Chuyên biệt', 'Dual Production Modalities'),
    tracks: [
      {
        id: 'A',
        code: 'Track A+',
        title: t('Video Affiliate Dọc 9:16', '9:16 Technical Affiliate Shorts'),
        format: '1080×1920 • WebCodecs',
        description: t(
          'Tối ưu cho Reels, Shorts và TikTok với phụ đề động và liên kết đo lường.',
          'Built for Reels, Shorts, and TikTok with kinetic captions and shortlink tracking.',
        ),
        bullets: pickLocale(
          locale,
          ['Kịch bản 3 giây chuẩn luật sàn', 'Kết xuất MP4 ngay trên trình duyệt', 'Đo lường chuyển đổi qua liên kết ngắn gọn'],
          ['Policy-checked 3-second hooks', 'Browser-side MP4 compositing', 'Attribution tracking via shortlinks'],
        ),
      },
      {
        id: 'D',
        code: 'Track D-Async',
        title: t('Bản tin Kỹ thuật B2B 16:9', '16:9 B2B Technical Briefings'),
        format: '1080p 16:9 • R2 Private',
        description: t(
          'Tài liệu thuyết trình kỹ thuật song ngữ Việt - Anh lưu trữ riêng theo tổ chức.',
          'Bilingual Vietnamese & English technical walkthroughs in private tenant storage.',
        ),
        bullets: pickLocale(
          locale,
          ['Thuyết minh song ngữ Việt - Anh', 'Lưu trữ cô lập trên Cloudflare R2', 'Phân quyền truy cập theo vai trò'],
          ['Bilingual Vietnamese & English voiceover', 'Tenant-isolated Cloudflare R2 storage', 'Role-based workspace governance'],
        ),
      },
    ],
    guaranteesHeading: t('CAM KẾT SỞ HỮU 100%', '100% OWNERSHIP'),
    guaranteesSubheading: t('Khởi chạy trong 10 phút', 'Launch in 10 minutes'),
    guarantees: [
      {
        icon: 'vpn_key',
        title: t('100% BYOK Giá Gốc', '100% Wholesale BYOK'),
        description: t('0đ phí chênh lệch token AI.', '$0 platform AI markup.'),
      },
      {
        icon: 'send',
        title: t('Điều khiển @Sophia_Bbot', 'Telegram @Sophia_Bbot'),
        description: t('Gõ /campaign, /status, /results.', 'Run /campaign, /status, /results.'),
      },
      {
        icon: 'auto_awesome',
        title: t('0% Cắt Phế Hoa Hồng', '0% Commission Cut'),
        description: t('Sàn Affiliate trả thẳng về bạn.', 'Networks pay your accounts directly.'),
      },
    ],
    workflowEyebrow: t('QUY TRÌNH VẬN HÀNH 4 BƯỚC', 'HOW SOPHIA WORKS'),
    workflowTitle: t(
      'Từ Khóa API Đến Video Đã Xuất Bản Trong 4 Bước',
      'From API Keys to Published Video in 4 Steps',
    ),
    workflowSteps: buildM02WorkflowSteps(locale),
    ctaPrimary: t('Bắt đầu Hành trình Đầu tiên', 'Start First-Value Journey'),
    ctaSecondary: t('Đăng nhập Studio', 'Sign In to Studio'),
    ctaPricing: t('Xem Bảng giá', 'View Pricing'),
  };
}

function buildM02WorkflowSteps(locale: M02Locale): M02WorkflowStep[] {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  return [
    {
      step: '01',
      icon: 'key',
      title: t('Kết nối Khóa BYOK', 'Connect BYOK Keys'),
      description: t(
        'Nhập khóa OpenRouter, ElevenLabs, D-ID trong Trình thiết lập; mã hóa AES-256-GCM.',
        'Enter OpenRouter, ElevenLabs, and D-ID in Setup Wizard with AES-256-GCM encryption.',
      ),
      codeHint: 'AES-256-GCM',
    },
    {
      step: '02',
      icon: 'send',
      title: t('Điều phối & Điều khiển Bot', 'Orchestrate & Control via Bot'),
      description: t(
        'Điều phối bền vững qua Inngest và theo dõi tiến độ trực tiếp trên @Sophia_Bbot.',
        'Durable Inngest orchestration with live command control via @Sophia_Bbot.',
      ),
      codeHint: '/campaign /status /results',
    },
    {
      step: '03',
      icon: 'video_settings',
      title: t('Kết xuất 9:16 WebCodecs', 'Render 9:16 via WebCodecs'),
      description: t(
        'Xuất MP4 trực tiếp trên trình duyệt, lưu trữ an toàn trên Cloudflare R2.',
        'Browser-side MP4 compositing backed by Cloudflare R2 storage.',
      ),
      codeHint: 'H.264 • -14 LUFS',
    },
    {
      step: '04',
      icon: 'shield_lock',
      title: t('Phát hành & Ngắt mạch An toàn', 'Publish & Fail-Closed Guard'),
      description: t(
        'Tự động dừng khẩn cấp tức thì khi vượt ngưỡng và định danh liên kết ngắn gọn.',
        'Authoritative quiescence halt boundary and shortlink attribution.',
      ),
      codeHint: '/api/r/[code]',
    },
  ];
}
