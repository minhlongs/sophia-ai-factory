import { OPTION_A_PILOT_COPY } from '@/seed/config/tiers/option-a-pilot-contract';

export type M01Locale = 'vi' | 'en';

export interface M01NavLink {
  id: string;
  label: string;
  href: string;
  active?: boolean;
}

export interface M01TopologyNode {
  badge: string;
  icon: string;
  title: string;
  subtitle: string;
  footer: string;
  accent: 'primary' | 'secondary' | 'tertiary' | 'indigo' | 'amber' | 'purple';
  footerIcon?: string;
}

export interface M01StageCard {
  stageLabel: string;
  badge: string;
  icon: string;
  title: string;
  subtitle: string;
  description: string;
  chips: readonly string[];
  snippetHeader: string;
  snippetStatus: string;
  snippetBody: string;
  snippetFooterLabel: string;
  snippetFooterValue: string;
}

export interface M01TrackCard {
  badge: string;
  code: string;
  statusLabel: string;
  icon: string;
  title: string;
  subtitle: string;
  description: string;
  kpis: readonly { value: string; label: string }[];
  checklist: readonly string[];
  chips: readonly string[];
  footerLeft: string;
  footerRight: string;
  previewImage: string;
  previewCaptionLeft: string;
  previewCaptionRight: string;
}

export interface M01SecurityCard {
  icon: string;
  eyebrow: string;
  title: string;
  description: string;
  footer: string;
  footerIcon: string;
}

export interface M01FaqItem {
  question: string;
  answer: string;
}

export interface M01Content {
  locale: M01Locale;
  githubDemoUrl: string;
  studioLoginHref: string;
  docsHref: string;
  brandTitle: string;
  brandVersion: string;
  navLinksLight: readonly M01NavLink[];
  navLinksDark: readonly M01NavLink[];
  heroEyebrowPrimary: string;
  heroEyebrowSecondary: string;
  heroTitleLead: string;
  heroTitleGradient: string;
  heroSubtitle: string;
  heroDescription: string;
  ctaPrimary: string;
  ctaSecondary: string;
  pilotScope: string;
  pilotRefund: string;
  deskLightNodes: readonly M01TopologyNode[];
  deskDarkNodes: readonly M01TopologyNode[];
  stages: readonly M01StageCard[];
  tracks: readonly M01TrackCard[];
  securityCards: readonly M01SecurityCard[];
  faqs: readonly M01FaqItem[];
}

export const GITHUB_SECURITY_DEMO_URL =
  'https://github.com/minhlongs/sophia-github-webhook-security-demo';

export function buildM01Content(locale: M01Locale): M01Content {
  const isVi = locale === 'vi';
  const pilotCopy = OPTION_A_PILOT_COPY[locale];

  return {
    locale,
    githubDemoUrl: GITHUB_SECURITY_DEMO_URL,
    studioLoginHref: '/login',
    docsHref: '/guide',
    brandTitle: 'SOPHIA AI FACTORY',
    brandVersion: 'BYOK v1.4',
    navLinksLight: [
      { id: 'architecture', label: isVi ? 'Kiến trúc' : 'Architecture', href: '#architecture', active: true },
      { id: 'pipeline-3-stage', label: isVi ? 'Quy trình (3 Giai đoạn)' : 'Pipeline (3-Stage)', href: '#pipeline' },
      { id: 'operational-tracks', label: isVi ? 'Kênh vận hành' : 'Operational Tracks', href: '#tracks' },
      { id: 'security-vault', label: isVi ? 'Kho khóa bảo mật' : 'Security Vault', href: '#security' },
      { id: 'pilot-access', label: isVi ? 'Thử nghiệm Pilot' : 'Pilot Access', href: '#pilot' },
    ],
    navLinksDark: [
      { id: 'architecture', label: isVi ? 'Kiến trúc' : 'Architecture', href: '#architecture' },
      { id: 'tracks', label: isVi ? 'Kênh' : 'Tracks', href: '#tracks' },
      { id: 'security', label: isVi ? 'Bảo mật' : 'Security', href: '#security' },
      { id: 'pilot', label: 'Pilot', href: '#pilot' },
      { id: 'faq', label: 'FAQ', href: '#faq' },
    ],
    heroEyebrowPrimary: isVi ? 'BYOK Tự chủ · 0% Phí Trung Gian' : 'Governed BYOK · Zero Vendor Markup',
    heroEyebrowSecondary: 'Sophia AI Factory',
    heroTitleLead: isVi ? 'Nhà máy Video AI BYOK — ' : 'Governed BYOK AI Video Factory — ',
    heroTitleGradient: isVi ? '0% Phí Trung Gian' : 'Zero Vendor Markup',
    heroSubtitle: isVi
      ? 'Nhà máy sản xuất Video AI tự chủ khóa API — Minh bạch chi phí gốc, không đội giá trung gian.'
      : 'Self-custodied AI video production with transparent wholesale API billing and zero middleman markup.',
    heroDescription: isVi
      ? 'Kết nối trực tiếp OpenRouter, ElevenLabs và D-ID bằng khóa API riêng của bạn. Mã hóa AES-256-GCM và thanh toán trực tiếp theo biểu phí nhà cung cấp.'
      : 'Direct integration with OpenRouter, ElevenLabs, and D-ID. AES-256-GCM key isolation ensures you pay exact compute at upstream provider rates.',
    ctaPrimary: isVi ? 'Xem Demo Bảo mật (GitHub)' : 'Inspect Security Demo (GitHub)',
    ctaSecondary: isVi ? 'Đăng nhập Studio' : 'Sign In to Studio',
    pilotScope: pilotCopy.scope,
    pilotRefund: pilotCopy.refund,
    deskLightNodes: [
      {
        badge: isVi ? 'Nút 01 · Lõi LLM' : 'Node 01 · LLM Core',
        icon: 'psychology',
        title: 'OpenRouter',
        subtitle: isVi ? 'Định tuyến mô hình BYOK' : 'BYOK Model Routing',
        footer: isVi ? 'Thanh toán trực tiếp nhà cung cấp' : 'Billing: Direct Provider Key',
        accent: 'primary',
      },
      {
        badge: isVi ? 'Nút 02 · Giọng đọc' : 'Node 02 · Voice Engine',
        icon: 'record_voice_over',
        title: 'ElevenLabs',
        subtitle: isVi ? 'Tổng hợp giọng nói Neural TTS' : 'Neural TTS & Voice Clone',
        footer: isVi ? 'Xử lý âm thanh trực tiếp' : 'Direct Audio Synthesis',
        accent: 'secondary',
      },
      {
        badge: isVi ? 'Nút 03 · Tổng hợp' : 'Node 03 · Synthesis',
        icon: 'videocam',
        title: 'D-ID Video AI',
        subtitle: isVi ? 'Khớp khẩu hình & Avatar' : 'Avatar & Lip-Sync Pipeline',
        footer: isVi ? 'Bước bền vững Inngest' : 'Inngest Durable Step',
        accent: 'tertiary',
      },
      {
        badge: isVi ? 'Nút 04 · Phân phối' : 'Node 04 · Final Delivery',
        icon: 'cloud_done',
        title: 'WebCodecs & R2',
        subtitle: isVi ? '9:16 H.264 + Cloudflare R2' : '9:16 H.264 + Cloudflare R2',
        footer: isVi ? 'Kết xuất ngay trên trình duyệt' : 'Browser-Side Export Path',
        accent: 'primary',
      },
    ],
    deskDarkNodes: [
      {
        badge: isVi ? 'KHO KHÓA' : 'BYOK VAULT',
        icon: 'lock',
        title: isVi ? 'Kho khóa BYOK' : 'BYOK Vault',
        subtitle: isVi ? 'Mã hóa AES-256-GCM cô lập theo từng tenant.' : 'AES-256-GCM tenant-isolated key execution.',
        footer: isVi ? 'Thanh toán trực tiếp' : 'Direct Billing',
        footerIcon: 'verified_user',
        accent: 'tertiary',
      },
      {
        badge: isVi ? 'ĐIỀU PHỐI' : 'ORCHESTRATOR',
        icon: 'tune',
        title: isVi ? 'Ngữ cảnh Kịch bản' : 'Prompt Context',
        subtitle: isVi ? 'Cấu trúc JSON từng phân cảnh và đồng bộ đa luồng.' : 'Structured scene JSON & multi-track prompt sync.',
        footer: isVi ? 'Nhất quán' : 'Deterministic',
        footerIcon: 'memory',
        accent: 'primary',
      },
      {
        badge: 'INNGEST MESH',
        icon: 'hub',
        title: isVi ? 'Lưới Nhà cung cấp' : 'Provider Mesh',
        subtitle: isVi ? 'Điều phối bền vững OpenRouter + ElevenLabs + D-ID.' : 'OpenRouter + ElevenLabs + D-ID durable steps.',
        footer: isVi ? '0% Phí chênh lệch' : 'Zero Markup',
        footerIcon: 'sync_alt',
        accent: 'indigo',
      },
      {
        badge: 'WEBCODECS',
        icon: 'movie',
        title: isVi ? 'Kết xuất 9:16' : '9:16 Remux',
        subtitle: isVi ? 'Dựng video trên trình duyệt và lưu trữ Cloudflare R2.' : 'Browser-side canvas render & Cloudflare R2 storage.',
        footer: isVi ? 'Kết xuất phía khách' : 'Client-Side Render',
        footerIcon: 'speed',
        accent: 'amber',
      },
      {
        badge: 'CF WORKER',
        icon: 'track_changes',
        title: isVi ? 'Liên kết Edge' : 'Edge Shortlink',
        subtitle: isVi ? 'Đo lường chuyển đổi và giữ nguyên tham số UTM.' : 'Edge attribution & UTM click tracking.',
        footer: isVi ? 'Không lưu PII' : 'Zero PII Stored',
        footerIcon: 'share',
        accent: 'purple',
      },
    ],
    stages: [
      {
        stageLabel: isVi ? 'GIAI ĐOẠN 01' : 'STAGE 01',
        badge: 'BYOK VAULT',
        icon: 'vpn_key',
        title: isVi ? 'Trình hướng dẫn BYOK & Kho khóa' : 'BYOK Setup Wizard & Vault',
        subtitle: isVi ? 'Khởi tạo khóa API & Mã hóa AES-256-GCM' : 'API Key Onboarding & AES-256-GCM Encryption',
        description: isVi
          ? 'Khóa API OpenRouter, ElevenLabs và D-ID được mã hóa bằng AES-256-GCM, cô lập theo từng không gian làm việc.'
          : 'OpenRouter, ElevenLabs, and D-ID API keys encrypted with AES-256-GCM and isolated per workspace.',
        chips: ['OpenRouter LLM', 'ElevenLabs Voice', 'D-ID Avatar', 'AES-256-GCM'],
        snippetHeader: 'INPUT: OPENROUTER_KEY',
        snippetStatus: isVi ? 'ĐÃ MÃ HÓA' : 'ENCRYPTED',
        snippetBody: 'sk-or-v1-****************************',
        snippetFooterLabel: isVi ? 'Chuẩn mã hóa:' : 'Envelope:',
        snippetFooterValue: 'AES-256-GCM Vault',
      },
      {
        stageLabel: isVi ? 'GIAI ĐOẠN 02' : 'STAGE 02',
        badge: isVi ? 'ĐIỀU PHỐI ĐA LUỒNG' : 'CONCURRENT ENGINE',
        icon: 'account_tree',
        title: isVi ? 'Quy trình Inngest & Kết xuất 9:16' : 'Inngest Pipeline & 9:16 Render',
        subtitle: isVi ? 'Điều phối đa nhà cung cấp & Kết xuất 9:16' : 'Multi-Provider Steps & Browser 9:16 Export',
        description: isVi
          ? 'Điều phối bền vững qua Inngest kèm thử lại tự động, lưu trữ media trên Cloudflare R2 và kết xuất 9:16 H.264 bằng WebCodecs.'
          : 'Durable Inngest step orchestration with retries, Cloudflare R2 media storage, and browser-side WebCodecs 9:16 H.264 rendering.',
        chips: ['Inngest Steps', 'Cloudflare R2', 'WebCodecs H.264', isVi ? '0đ GPU đám mây' : 'Zero Server GPU Fee'],
        snippetHeader: isVi ? 'TIẾN TRÌNH BƯỚC' : 'STEP PROGRESSION',
        snippetStatus: isVi ? '4 BƯỚC' : '4 STAGES',
        snippetBody: 'Prompt · Audio · Sync · R2',
        snippetFooterLabel: 'WebCodecs:',
        snippetFooterValue: isVi ? 'Kết xuất phía trình duyệt' : 'Browser-Side Export',
      },
      {
        stageLabel: isVi ? 'GIAI ĐOẠN 03' : 'STAGE 03',
        badge: 'FAIL-CLOSED',
        icon: 'shield_with_heart',
        title: isVi ? 'Dừng khẩn cấp & Đo lường Edge' : 'Fail-Closed & Edge Tracking',
        subtitle: isVi ? 'Kiểm soát dừng khẩn cấp & Liên kết Edge' : 'Publish Quiescence & Edge Shortlinks',
        description: isVi
          ? 'Cơ chế dừng phát hành Fail-Closed tức thì, cô lập tenant chặt chẽ và theo dõi liên kết rút gọn trên Cloudflare Workers.'
          : 'Authoritative fail-closed publish quiescence controls, tenant isolation, and Cloudflare Workers shortlink attribution tracking.',
        chips: ['Quiescence Lock', 'CF Worker Edge', isVi ? 'Cô lập Tenant' : 'Tenant Isolation', isVi ? 'Dừng tức thì' : 'Instant Halt'],
        snippetHeader: isVi ? 'BẢO VỆ PHÁT HÀNH' : 'QUIESCENCE GUARD',
        snippetStatus: 'FAIL-CLOSED',
        snippetBody: isVi ? 'Ranh giới phát hành có thẩm quyền' : 'Authoritative Publish Boundary',
        snippetFooterLabel: 'Edge Shortlink:',
        snippetFooterValue: 'Cloudflare Workers',
      },
    ],
    tracks: [
      {
        badge: isVi ? 'TỐC ĐỘ CAO · VIDEO 9:16' : 'HIGH VELOCITY · 9:16 SHORTS',
        code: 'TRACK A+',
        statusLabel: isVi ? 'Đang hoạt động' : 'Active Workflow',
        icon: 'bolt',
        title: isVi ? 'Truyền thông Affiliate Công nghệ (9:16)' : 'Technical Affiliate Media (9:16 Shorts)',
        subtitle: isVi ? 'Sản xuất video đánh giá sản phẩm 9:16 tự động' : 'High-Velocity 9:16 Product & Technical Review Shorts',
        description: isVi
          ? 'Tạo video dọc theo kịch bản kèm phụ đề tự động, tổng hợp giọng đọc và liên kết đo lường chuyển đổi tại biên mạng.'
          : 'Scripted vertical video generation with programmatic captions, voice synthesis, and edge shortlink attribution.',
        kpis: [
          { value: '9:16', label: isVi ? 'Định dạng dọc' : 'Vertical Format' },
          { value: 'BYOK', label: isVi ? 'Thanh toán gốc' : 'Direct Billing' },
          { value: 'Edge', label: isVi ? 'Định tuyến CF' : 'CF Routed' },
        ],
        checklist: isVi
          ? [
              'Phân tách kịch bản và nhịp dựng tự động',
              'Tổng hợp giọng nói và avatar đa nhà cung cấp',
              'Kết xuất H.264 trực tiếp bằng WebCodecs trên trình duyệt',
              'Liên kết rút gọn bảo toàn tham số UTM',
            ]
          : [
              'Automated script breakdown & scene pacing',
              'Multi-provider voice & avatar synthesis',
              'Browser-side WebCodecs H.264 remuxing',
              'Edge attribution shortlinks with UTM preservation',
            ],
        chips: ['WebCodecs Render', isVi ? 'Phụ đề song ngữ' : 'Bilingual Subtitles', 'Edge Shortlinks'],
        footerLeft: isVi ? 'Quy trình: Inngest Bền vững' : 'Workflow: Inngest Durable',
        footerRight: isVi ? 'Đầu ra: MP4 1080x1920' : 'Target Output: MP4 1080x1920',
        previewImage: '/stitch/m01/track-a-dark.jpg',
        previewCaptionLeft: 'PIPELINE: VERTICAL_9_16',
        previewCaptionRight: 'WEBCODECS',
      },
      {
        badge: isVi ? 'CHUẨN DOANH NGHIỆP · B2B' : 'HIGH FIDELITY · B2B ASYNC',
        code: 'TRACK D-ASYNC',
        statusLabel: isVi ? 'Không gian riêng' : 'Private Workspace',
        icon: 'dynamic_feed',
        title: isVi ? 'Nội dung Kỹ thuật & Bản tin B2B' : 'B2B Technical Content & Briefings',
        subtitle: isVi ? 'Bản tin kỹ thuật và đào tạo bất đồng bộ cho doanh nghiệp' : 'Asynchronous Executive & Developer Video Briefings',
        description: isVi
          ? 'Tổng hợp bài đánh giá kiến trúc theo mô-đun, thuyết minh slide song ngữ Việt - Anh và phân phối nội bộ qua Cloudflare R2.'
          : 'Modular architectural reviews, slide-to-video narration, bilingual voice tracks, and private R2 distribution for internal teams.',
        kpis: [
          { value: 'VI/EN', label: isVi ? 'Đồng bộ song ngữ' : 'Bilingual Sync' },
          { value: '16:9', label: isVi ? 'Định dạng ngang' : 'Briefing Format' },
          { value: 'R2', label: isVi ? 'Lưu trữ riêng' : 'Private Bucket' },
        ],
        checklist: isVi
          ? [
              'Kịch bản thuyết trình kỹ thuật có cấu trúc',
              'Giọng đọc song ngữ Tiếng Việt và Tiếng Anh',
              'Quản trị phân quyền cô lập theo từng tổ chức',
              'Phân phối tài nguyên riêng tư qua Cloudflare R2',
            ]
          : [
              'Structured technical briefing scripts',
              'Bilingual Vietnamese & English narration',
              'Tenant-isolated workspace governance',
              'Private Cloudflare R2 asset distribution',
            ],
        chips: [isVi ? 'Bản tin kỹ thuật' : 'Technical Briefings', 'ElevenLabs Voice', isVi ? 'Lưu trữ R2 riêng' : 'Private R2 Storage'],
        footerLeft: isVi ? 'Đầu ra: 1080p 16:9' : 'Export Format: 1080p 16:9',
        footerRight: isVi ? 'Quản trị: Cô lập Tenant' : 'Governance: Tenant Isolated',
        previewImage: '/stitch/m01/track-d-dark.jpg',
        previewCaptionLeft: 'PRIVATE BRIEFING WORKSPACE',
        previewCaptionRight: 'CLOUDFLARE R2',
      },
    ],
    securityCards: [
      {
        icon: 'key',
        eyebrow: isVi ? 'Kho mật mã' : 'Vault Enclave',
        title: isVi ? 'Kho khóa BYOK AES-256' : 'AES-256 BYOK Vault',
        description: isVi
          ? 'Khóa API được mã hóa AES-256-GCM và cô lập theo từng tổ chức, không phát sinh phí chênh lệch token.'
          : 'API keys are encrypted with AES-256-GCM and isolated per tenant. Zero vendor markup and direct upstream provider billing.',
        footer: 'AES-256-GCM Envelope',
        footerIcon: 'lock_clock',
      },
      {
        icon: 'phonelink_lock',
        eyebrow: isVi ? 'Kiểm soát truy cập' : 'Access Control',
        title: isVi ? 'Xác thực Đa yếu tố TOTP' : 'TOTP Multi-Factor',
        description: isVi
          ? 'Áp dụng xác thực đa yếu tố TOTP và phân quyền RBAC cho các thao tác studio và quản trị nhạy cảm.'
          : 'Multi-factor authentication and role-based access control protecting sensitive studio operations and admin actions.',
        footer: 'RFC 6238 TOTP',
        footerIcon: 'security',
      },
      {
        icon: 'gavel',
        eyebrow: isVi ? 'Dừng khẩn cấp' : 'Emergency Halt',
        title: isVi ? 'Cơ chế Dừng Fail-Closed' : 'Fail-Closed Quiescence',
        description: isVi
          ? 'Tạm dừng ngay lập tức luồng phát hành khi phát hiện bất thường vận hành hoặc yêu cầu kiểm soát an toàn.'
          : 'Authoritative quiescence boundary halts publishing pipelines immediately when safety or operational checks trigger.',
        footer: 'Fail-Closed Boundary',
        footerIcon: 'check_circle',
      },
      {
        icon: 'history_edu',
        eyebrow: isVi ? 'Nhật ký kiểm toán' : 'Audit Ledger',
        title: isVi ? 'Nhật ký Kiểm toán Bất biến' : 'Immutable Audit Trail',
        description: isVi
          ? 'Ghi nhận có cấu trúc mọi lượt chạy pipeline, thao tác quản trị và sự kiện bảo mật trên Cloudflare D1.'
          : 'Structured audit logs recording pipeline runs, governance actions, and security events in D1.',
        footer: 'D1 Audit Trail',
        footerIcon: 'verified',
      },
    ],
    faqs: isVi
      ? [
          {
            question: 'Mô hình BYOK hoạt động như thế nào?',
            answer: 'Bạn tự nhập khóa API OpenRouter, ElevenLabs và D-ID trong Setup Wizard. Mọi yêu cầu được gửi trực tiếp tới tài khoản nhà cung cấp của bạn với 0% phí trung gian.',
          },
          {
            question: 'Dữ liệu và khóa bảo mật được bảo vệ ra sao?',
            answer: 'Khóa API được mã hóa AES-256-GCM và cô lập theo từng không gian làm việc. Các tuyến nhạy cảm áp dụng xác thực TOTP MFA và cơ chế dừng khẩn cấp Fail-Closed.',
          },
          {
            question: 'Cơ chế kết xuất video 9:16 trên trình duyệt hoạt động thế nào?',
            answer: 'Tài nguyên media được lưu trên Cloudflare R2 và ghép trực tiếp trên trình duyệt qua WebCodecs, giúp tránh chi phí thuê GPU đám mây định kỳ.',
          },
          {
            question: 'Làm cách nào để tham gia đợt Pilot thử nghiệm?',
            answer: 'Đăng nhập Studio hoặc xem mã nguồn demo bảo mật trên GitHub để kiểm chứng kiến trúc webhook và quản trị trước khi triển khai.',
          },
        ]
      : [
          {
            question: 'How does the BYOK (Bring Your Own Key) model work?',
            answer: 'You enter your own API credentials for OpenRouter, ElevenLabs, and D-ID in the Setup Wizard. Requests go directly to your provider accounts with zero platform token markup.',
          },
          {
            question: 'How are API keys protected inside Sophia AI Factory?',
            answer: 'Keys are encrypted with AES-256-GCM and scoped to your tenant workspace. Sensitive routes enforce TOTP MFA and fail-closed publishing quiescence controls.',
          },
          {
            question: 'How does browser-side 9:16 H.264 rendering work?',
            answer: 'Media assets are stored in Cloudflare R2 and composited directly in the browser using WebCodecs, avoiding recurring cloud GPU rendering fees.',
          },
          {
            question: 'How do I access the Guided Pilot program?',
            answer: 'Sign in to Studio or inspect the public security demo repository on GitHub to review our webhook and governance architecture before onboarding.',
          },
        ],
  };
}
