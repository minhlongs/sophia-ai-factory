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

export function buildM02Content(locale: M02Locale): M02Content {
  const isVi = locale === 'vi';
  return {
    locale,
    logoAlt: isVi ? 'Biểu trưng Sophia AI Factory' : 'Sophia AI Factory logo',
    navAria: isVi ? 'Điều hướng chính' : 'Primary navigation',
    langAria: isVi ? 'Chọn ngôn ngữ' : 'Language selector',
    themeAria: isVi ? 'Đổi giao diện Sáng/Tối' : 'Toggle theme',
    eyebrow: isVi ? '39 ĐỘNG CƠ AI • 5 CHẶNG KHÉP KÍN' : '39 AI ENGINES • 5 AUTOMATED STAGES',
    headlineLead: isVi ? '1 Link Affiliate. ' : '1 Affiliate Link. ',
    headlineAccent: isVi ? '5 Chặng Tự Động.' : '5 Automated Stages.',
    subtitle: isVi
      ? 'Mọi công cụ cần để làm video affiliate ngắn — gọn trong 1 buồng lái chuẩn BYOK.'
      : 'Everything needed to ship compliant affiliate videos — organized in one calm BYOK cockpit.',
    nodesHeading: isVi ? 'Cấu trúc 4 Nút Hạ tầng BYOK' : '4-Node BYOK Infrastructure Topology',
    nodes: [
      {
        id: 'llm',
        badge: isVi ? 'Nút 01' : 'Node 01',
        icon: 'psychology',
        title: 'OpenRouter',
        summary: isVi ? 'Sinh kịch bản & chấm điểm Hook 3 giây' : 'Script generation & 3s hook scoring',
        detail: isVi
          ? 'Kết nối trực tiếp bằng khóa API riêng của bạn, không tính phí chênh lệch token.'
          : 'Connects directly with your own API key with $0 platform token markup.',
      },
      {
        id: 'voice',
        badge: isVi ? 'Nút 02' : 'Node 02',
        icon: 'record_voice_over',
        title: 'ElevenLabs',
        summary: isVi ? 'Tổng hợp giọng đọc tự nhiên đa ngôn ngữ' : 'Multilingual neural voice synthesis',
        detail: isVi
          ? 'Chuẩn hóa âm lượng -14 LUFS và đồng bộ phụ đề tự động.'
          : 'Normalized to -14 LUFS loudness with automatic subtitle alignment.',
      },
      {
        id: 'video',
        badge: isVi ? 'Nút 03' : 'Node 03',
        icon: 'videocam',
        title: 'D-ID & WebCodecs',
        summary: isVi ? 'Khớp khẩu hình & dựng 9:16 trên trình duyệt' : 'Lip-sync & browser 9:16 rendering',
        detail: isVi
          ? 'Kết xuất H.264 phía trình duyệt giúp giảm chi phí thuê GPU đám mây về 0đ.'
          : 'Client-side H.264 compositing eliminates recurring cloud GPU render fees.',
      },
      {
        id: 'edge',
        badge: isVi ? 'Nút 04' : 'Node 04',
        icon: 'cloud_done',
        title: 'Cloudflare R2 & Workers',
        summary: isVi ? 'Lưu trữ riêng tư & liên kết đo lường ngắn gọn' : 'Private storage & shortlink attribution',
        detail: isVi
          ? 'Cô lập theo từng tổ chức và bảo vệ bằng cơ chế ngắt mạch an toàn.'
          : 'Tenant-isolated media storage protected by fail-closed publish quiescence.',
      },
    ],
    stages: [
      {
        step: '01',
        count: isVi ? '8 động cơ' : '8 engines',
        icon: 'description',
        title: isVi ? 'Kịch bản & Luật Sàn' : 'Script & Policy Gate',
        description: isVi
          ? 'Chấm điểm Hook 3 giây, tự chèn #QuảngCáo chuẩn FTC / VN.'
          : 'Scores 3s hooks and injects FTC / regional disclosures automatically.',
      },
      {
        step: '02',
        count: isVi ? '7 động cơ' : '7 engines',
        icon: 'movie',
        title: isVi ? 'Video 9:16 • 0đ GPU' : '9:16 Video • $0 GPU',
        description: isVi
          ? 'Dựng WebCodecs ngay trên trình duyệt, phụ đề động & âm thanh -14 LUFS.'
          : 'Browser WebCodecs rendering, kinetic captions & -14 LUFS loudness.',
      },
      {
        step: '03',
        count: isVi ? '8 động cơ' : '8 engines',
        icon: 'verified_user',
        title: isVi ? 'Khiên Bảo vệ & SubID' : 'Edge Shield & SubID',
        description: isVi
          ? 'Lọc bot ASN trung tâm dữ liệu, đóng dấu HMAC-SHA256 chống giả mạo.'
          : 'Filters datacenter bots and stamps HMAC-SHA256 SubIDs on every click.',
      },
      {
        step: '04',
        count: isVi ? '9 động cơ' : '9 engines',
        icon: 'radar',
        title: isVi ? 'Phân phối & A/B EPC' : 'Distribution & Bandit',
        description: isVi
          ? 'Làm ấm kênh an toàn, chọn giờ vàng & tự dồn traffic vào Hook thắng.'
          : 'Safe channel warmup, peak windows & Thompson Bandit EPC routing.',
      },
      {
        step: '05',
        count: isVi ? '7 động cơ' : '7 engines',
        icon: 'account_balance',
        title: isVi ? 'Sổ cái BigInt 3 chiều' : '3-Way BigInt Ledger',
        description: isVi
          ? 'Đối soát click, postback & chia 70/20/10 chính xác từng xu nguyên.'
          : 'Reconciles clicks, postbacks & 70/20/10 splits to exact integer cents.',
      },
    ],
    tracksHeading: isVi ? 'Hai Chế độ Sản xuất Chuyên biệt' : 'Dual Production Modalities',
    tracks: [
      {
        id: 'A',
        code: 'Track A+',
        title: isVi ? 'Video Affiliate Dọc 9:16' : '9:16 Technical Affiliate Shorts',
        format: '1080×1920 • WebCodecs',
        description: isVi
          ? 'Tối ưu cho Reels, Shorts và TikTok với phụ đề động và liên kết đo lường.'
          : 'Built for Reels, Shorts, and TikTok with kinetic captions and shortlink tracking.',
        bullets: isVi
          ? ['Kịch bản 3 giây chuẩn luật sàn', 'Kết xuất MP4 ngay trên trình duyệt', 'Đo lường chuyển đổi qua liên kết ngắn gọn']
          : ['Policy-checked 3-second hooks', 'Browser-side MP4 compositing', 'Attribution tracking via shortlinks'],
      },
      {
        id: 'D',
        code: 'Track D-Async',
        title: isVi ? 'Bản tin Kỹ thuật B2B 16:9' : '16:9 B2B Technical Briefings',
        format: '1080p 16:9 • R2 Private',
        description: isVi
          ? 'Tài liệu thuyết trình kỹ thuật song ngữ Việt - Anh lưu trữ riêng theo tổ chức.'
          : 'Bilingual Vietnamese & English technical walkthroughs in private tenant storage.',
        bullets: isVi
          ? ['Thuyết minh song ngữ Việt - Anh', 'Lưu trữ cô lập trên Cloudflare R2', 'Phân quyền truy cập theo vai trò']
          : ['Bilingual Vietnamese & English voiceover', 'Tenant-isolated Cloudflare R2 storage', 'Role-based workspace governance'],
      },
    ],
    guaranteesHeading: isVi ? 'CAM KẾT SỞ HỮU 100%' : '100% OWNERSHIP',
    guaranteesSubheading: isVi ? 'Khởi chạy trong 10 phút' : 'Launch in 10 minutes',
    guarantees: [
      {
        icon: 'vpn_key',
        title: isVi ? '100% BYOK Giá Gốc' : '100% Wholesale BYOK',
        description: isVi ? '0đ phí chênh lệch token AI.' : '$0 platform AI markup.',
      },
      {
        icon: 'send',
        title: isVi ? 'Điều khiển @Sophia_Bbot' : 'Telegram @Sophia_Bbot',
        description: isVi ? 'Gõ /campaign, /status, /results.' : 'Run /campaign, /status, /results.',
      },
      {
        icon: 'auto_awesome',
        title: isVi ? '0% Cắt Phế Hoa Hồng' : '0% Commission Cut',
        description: isVi ? 'Sàn Affiliate trả thẳng về bạn.' : 'Networks pay your accounts directly.',
      },
    ],
    workflowEyebrow: isVi ? 'QUY TRÌNH VẬN HÀNH 4 BƯỚC' : 'HOW SOPHIA WORKS',
    workflowTitle: isVi
      ? 'Từ Khóa API Đến Video Đã Xuất Bản Trong 4 Bước'
      : 'From API Keys to Published Video in 4 Steps',
    workflowSteps: [
      {
        step: '01',
        icon: 'key',
        title: isVi ? 'Kết nối Khóa BYOK' : 'Connect BYOK Keys',
        description: isVi
          ? 'Nhập khóa OpenRouter, ElevenLabs, D-ID trong Trình thiết lập; mã hóa AES-256-GCM.'
          : 'Enter OpenRouter, ElevenLabs, and D-ID in Setup Wizard with AES-256-GCM encryption.',
        codeHint: 'AES-256-GCM',
      },
      {
        step: '02',
        icon: 'send',
        title: isVi ? 'Điều phối & Điều khiển Bot' : 'Orchestrate & Control via Bot',
        description: isVi
          ? 'Điều phối bền vững qua Inngest và theo dõi tiến độ trực tiếp trên @Sophia_Bbot.'
          : 'Durable Inngest orchestration with live command control via @Sophia_Bbot.',
        codeHint: '/campaign /status /results',
      },
      {
        step: '03',
        icon: 'video_settings',
        title: isVi ? 'Kết xuất 9:16 WebCodecs' : 'Render 9:16 via WebCodecs',
        description: isVi
          ? 'Xuất MP4 trực tiếp trên trình duyệt, lưu trữ an toàn trên Cloudflare R2.'
          : 'Browser-side MP4 compositing backed by Cloudflare R2 storage.',
        codeHint: 'H.264 • -14 LUFS',
      },
      {
        step: '04',
        icon: 'shield_lock',
        title: isVi ? 'Phát hành & Ngắt mạch An toàn' : 'Publish & Fail-Closed Guard',
        description: isVi
          ? 'Tự động dừng khẩn cấp tức thì khi vượt ngưỡng và định danh liên kết ngắn gọn.'
          : 'Authoritative quiescence halt boundary and shortlink attribution.',
        codeHint: '/api/r/[code]',
      },
    ],
    ctaPrimary: isVi ? 'Bắt đầu Hành trình Đầu tiên' : 'Start First-Value Journey',
    ctaSecondary: isVi ? 'Đăng nhập Studio' : 'Sign In to Studio',
    ctaPricing: isVi ? 'Xem Bảng giá' : 'View Pricing',
  };
}
