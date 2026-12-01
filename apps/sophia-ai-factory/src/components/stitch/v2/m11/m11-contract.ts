import type { ReactNode } from 'react';

export type M11Locale = 'vi' | 'en';

export interface M11NavLink {
  id: string;
  label: string;
  href: string;
  active?: boolean;
}

export interface M11Pillar {
  id: string;
  icon: string;
  badge: string;
  title: string;
  description: string;
}

export interface M11FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface M11FooterColumn {
  title: string;
  links: { label: string; href: string }[];
}

export interface M11MobNavItem {
  id: string;
  label: string;
  icon: string;
  href: string;
  active?: boolean;
}

export interface M11Content {
  locale: M11Locale;
  brandTitle: string;
  brandSubtitle: string;
  headerBadge: string;
  navLinks: M11NavLink[];
  signInLabel: string;
  signInHref: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroPrimaryHref: string;
  heroSecondaryCta: string;
  heroSecondaryHref: string;
  dataRoomEyebrow: string;
  dataRoomTitle: string;
  dataRoomSubtitle: string;
  pillarsEyebrow: string;
  pillarsTitle: string;
  pillarsSubtitle: string;
  pillars: M11Pillar[];
  faqEyebrow: string;
  faqTitle: string;
  faqs: M11FaqItem[];
  contactEyebrow: string;
  contactTitle: string;
  contactSubtitle: string;
  contactPrimaryCta: string;
  contactPrimaryHref: string;
  contactSecondaryCta: string;
  contactSecondaryHref: string;
  footerTagline: string;
  footerStatus: string;
  footerColumns: M11FooterColumn[];
  footerLegalLinks: { label: string; href: string }[];
  footerCopyright: string;
  mobNavItems: M11MobNavItem[];
}

export interface M11GoldenViewProps {
  content: M11Content;
  openFaq: number | null;
  onToggleFaq: (index: number) => void;
  onSwitchLocale: (next: M11Locale) => void;
  onToggleTheme: () => void;
  dataRoomSlot: ReactNode;
}

export function buildM11Content(locale: M11Locale): M11Content {
  const prefix = `/${locale}`;

  if (locale === 'vi') {
    return {
      locale: 'vi',
      brandTitle: 'Sophia',
      brandSubtitle: 'AI FACTORY',
      headerBadge: 'Phòng Dữ Liệu Nhà Đầu Tư',
      navLinks: [
        { id: 'platform', label: 'Nền tảng', href: `${prefix}/features` },
        { id: 'solutions', label: 'Giải pháp', href: `${prefix}/solutions` },
        { id: 'pricing', label: 'Bảng giá', href: `${prefix}/pricing` },
        { id: 'investor-room', label: 'Nhà đầu tư', href: '/investor-room', active: true },
        { id: 'guide', label: 'Hướng dẫn', href: `${prefix}/guide` },
      ],
      signInLabel: 'Đăng nhập',
      signInHref: `${prefix}/login`,
      primaryCtaLabel: 'Mở Setup Wizard',
      primaryCtaHref: `${prefix}/login`,
      heroEyebrow: 'BẢO MẬT • CHỈ DÀNH CHO NHÀ ĐẦU TƯ ĐỦ ĐIỀU KIỆN',
      heroTitle: 'Phòng Dữ Liệu Nhà Đầu Tư Sophia AI Factory',
      heroSubtitle:
        'Tài liệu thẩm định doanh nghiệp, kiến trúc hệ thống BYOK và tuân thủ pháp lý được tổ chức minh bạch. Việc tải xuống tài liệu đồng nghĩa với việc chấp nhận điều khoản bảo mật NDA.',
      heroPrimaryCta: 'Xem kho tài liệu',
      heroPrimaryHref: '#investor-data-room',
      heroSecondaryCta: 'Liên hệ Ban Điều Hành',
      heroSecondaryHref: '#investor-contact',
      dataRoomEyebrow: 'KHO TÀI LIỆU THẨM ĐỊNH',
      dataRoomTitle: 'Hồ Sơ Doanh Nghiệp, Tài Chính & Pháp Lý',
      dataRoomSubtitle:
        'Tìm kiếm và lọc trực tiếp theo 6 nhóm tài liệu chính thức. Không sử dụng số liệu mô phỏng.',
      pillarsEyebrow: 'KIẾN TRÚC NỀN TẢNG',
      pillarsTitle: 'Ba Trụ Cột Chủ Quyền Của Sophia',
      pillarsSubtitle:
        'Nền tảng tạo video AI vận hành không cần kỹ thuật, tối ưu cho CEO với quyền kiểm soát khóa API tuyệt đối.',
      pillars: [
        {
          id: 'byok',
          icon: 'key',
          badge: 'BYOK VAULT',
          title: 'Khóa API Thuộc Quyền Sở Hữu Khách Hàng (BYOK)',
          description:
            'Khách hàng tự nhập khóa OpenRouter, ElevenLabs, D-ID, HeyGen và cổng thanh toán trong Setup Wizard. Dữ liệu khóa được mã hóa độc lập theo từng workspace.',
        },
        {
          id: 'bilingual',
          icon: 'translate',
          badge: 'VI + EN NATIVE',
          title: 'Song Ngữ Việt – Anh Bản Địa',
          description:
            'Toàn bộ giao diện, tài liệu vận hành và quy trình bàn giao được thiết kế song ngữ chuẩn hóa cho doanh nghiệp Việt Nam và thị trường quốc tế.',
        },
        {
          id: 'workflows',
          icon: 'bolt',
          badge: 'EDGE + INNGEST',
          title: 'Quy Trình Tự Động Hóa Điềm Tĩnh',
          description:
            'Hạ tầng Cloudflare Workers kết hợp hàng đợi Inngest xử lý các tác vụ dựng video dài hạn ngoài luồng request, bảo đảm ổn định và minh bạch trạng thái.',
        },
      ],
      faqEyebrow: 'CÂU HỎI THẨM ĐỊNH',
      faqTitle: 'Câu Hỏi Thường Gặp Từ Nhà Đầu Tư',
      faqs: [
        {
          id: 'nda-access',
          question: 'Quy trình phân quyền tài liệu trong Investor Data Room hoạt động ra sao?',
          answer:
            'Tài liệu được phân loại thành 3 mức: Public (công khai), NDA Required (yêu cầu NDA), và Restricted (hạn chế). Toàn bộ danh mục hiển thị trong kho tài liệu phía trên phản ánh đúng cấu trúc hồ sơ hiện hành.',
        },
        {
          id: 'byok-model',
          question: 'Mô hình BYOK giúp giảm rủi ro chi phí hạ tầng như thế nào?',
          answer:
            'Khách hàng tự kết nối khóa API AI và thanh toán trực tiếp qua Setup Wizard. Nền tảng tập trung vào điều phối quy trình, kiểm soát hạn mức và trải nghiệm vận hành không cần đội ngũ kỹ thuật.',
        },
        {
          id: 'payment-stack',
          question: 'Hệ thống thanh toán hiện hỗ trợ những cổng nào?',
          answer:
            'NOWPayments là cổng thanh toán quốc tế chính qua IPN webhook kích hoạt gói tự động, kết hợp PayOS cho thị trường nội địa Việt Nam.',
        },
        {
          id: 'compliance',
          question: 'Kiến trúc dữ liệu đáp ứng yêu cầu bảo mật nào?',
          answer:
            'Hệ thống áp dụng cô lập workspace theo tenant, mã hóa khóa BYOK, kiểm soát truy cập RBAC và hỗ trợ tuân thủ Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân.',
        },
      ],
      contactEyebrow: 'KẾT NỐI TRỰC TIẾP',
      contactTitle: 'Yêu Cầu Quyền Truy Cập Tài Liệu Hạn Chế',
      contactSubtitle:
        'Cần cấp quyền truy cập bộ hồ sơ Restricted hoặc đặt lịch trao đổi thẩm định với đội ngũ sáng lập? Liên hệ trực tiếp qua kênh chính thức.',
      contactPrimaryCta: 'Gửi yêu cầu thẩm định',
      contactPrimaryHref: `${prefix}/guide`,
      contactSecondaryCta: 'Đăng nhập hệ thống',
      contactSecondaryHref: `${prefix}/login`,
      footerTagline:
        'Nhà máy sản xuất video AI chuẩn BYOK dành cho đội ngũ điều hành không chuyên kỹ thuật.',
      footerStatus: 'Hạ tầng Cloudflare Edge • Kiểm soát truy cập theo NDA',
      footerColumns: [
        {
          title: 'Nền tảng',
          links: [
            { label: 'Tính năng', href: `${prefix}/features` },
            { label: 'Giải pháp', href: `${prefix}/solutions` },
            { label: 'AI Video Studio', href: `${prefix}/ai-video` },
            { label: 'Bảng giá', href: `${prefix}/pricing` },
          ],
        },
        {
          title: 'Thẩm định & Tài nguyên',
          links: [
            { label: 'Phòng Dữ Liệu Nhà Đầu Tư', href: '/investor-room' },
            { label: 'Benchmarks', href: `${prefix}/benchmarks` },
            { label: 'Hướng dẫn', href: `${prefix}/guide` },
            { label: 'Blog', href: `${prefix}/blog` },
          ],
        },
      ],
      footerLegalLinks: [
        { label: 'Trang chủ', href: `${prefix}` },
        { label: 'Đăng nhập', href: `${prefix}/login` },
      ],
      footerCopyright: '© 2026 Sophia AI Factory. Bảo mật & Quyền riêng tư theo NDA.',
      mobNavItems: [
        { id: 'overview', label: 'Tổng quan', icon: 'dashboard', href: `${prefix}` },
        { id: 'room', label: 'Tài liệu', icon: 'folder_managed', href: '#investor-data-room', active: true },
        { id: 'faq', label: 'Hỏi đáp', icon: 'help_outline', href: '#investor-faq' },
        { id: 'contact', label: 'Liên hệ', icon: 'alternate_email', href: '#investor-contact' },
      ],
    };
  }

  return {
    locale: 'en',
    brandTitle: 'Sophia',
    brandSubtitle: 'AI FACTORY',
    headerBadge: 'Investor Data Room',
    navLinks: [
      { id: 'platform', label: 'Platform', href: `${prefix}/features` },
      { id: 'solutions', label: 'Solutions', href: `${prefix}/solutions` },
      { id: 'pricing', label: 'Pricing', href: `${prefix}/pricing` },
      { id: 'investor-room', label: 'Investor Room', href: '/investor-room', active: true },
      { id: 'guide', label: 'Guide', href: `${prefix}/guide` },
    ],
    signInLabel: 'Sign In',
    signInHref: `${prefix}/login`,
    primaryCtaLabel: 'Start Setup Wizard',
    primaryCtaHref: `${prefix}/login`,
    heroEyebrow: 'CONFIDENTIAL • QUALIFIED INVESTORS ONLY',
    heroTitle: 'Sophia AI Factory Investor Data Room',
    heroSubtitle:
      'Structured corporate, financial, legal, and technical due-diligence documentation. Downloading any restricted or NDA-gated document implies acceptance of our confidentiality terms.',
    heroPrimaryCta: 'Browse Data Room',
    heroPrimaryHref: '#investor-data-room',
    heroSecondaryCta: 'Request Executive Briefing',
    heroSecondaryHref: '#investor-contact',
    dataRoomEyebrow: 'DUE DILIGENCE VAULT',
    dataRoomTitle: 'Corporate, Financial & Legal Documents',
    dataRoomSubtitle:
      'Search and filter across all 6 official investor document categories. Zero simulated metrics.',
    pillarsEyebrow: 'PLATFORM ARCHITECTURE',
    pillarsTitle: 'Three Sovereign Pillars',
    pillarsSubtitle:
      'A no-code AI video factory engineered for non-technical CEOs with full customer-owned key sovereignty.',
    pillars: [
      {
        id: 'byok',
        icon: 'key',
        badge: 'BYOK VAULT',
        title: 'Customer-Owned Keys (BYOK)',
        description:
          'Customers self-configure OpenRouter, ElevenLabs, D-ID, HeyGen, and payment credentials via the Setup Wizard with workspace-scoped encryption.',
      },
      {
        id: 'bilingual',
        icon: 'translate',
        badge: 'VI + EN NATIVE',
        title: 'Bilingual Vietnamese & English First',
        description:
          'Every customer-facing workflow, documentation surface, and handover guide is built natively in Vietnamese and English for regional and global expansion.',
      },
      {
        id: 'workflows',
        icon: 'bolt',
        badge: 'EDGE + INNGEST',
        title: 'Calm Autonomous Workflows',
        description:
          'Cloudflare Workers edge runtime paired with Inngest durable queues executes long-running video generation off the request path with clear state visibility.',
      },
    ],
    faqEyebrow: 'DUE DILIGENCE FAQ',
    faqTitle: 'Frequently Addressed Questions',
    faqs: [
      {
        id: 'nda-access',
        question: 'How are document access tiers structured in the Investor Data Room?',
        answer:
          'Documents are classified into three tiers: Public, NDA Required, and Restricted. The interactive vault above reflects our current document index across Corporate, Financial, Legal, Team, Product, and Market folders.',
      },
      {
        id: 'byok-model',
        question: 'How does the BYOK architecture protect unit economics?',
        answer:
          'Customers bring their own AI inference and voice/avatar provider keys through the Setup Wizard, eliminating unhedged model pass-through risk while keeping platform operations lean.',
      },
      {
        id: 'payment-stack',
        question: 'Which payment rails are integrated in production?',
        answer:
          'NOWPayments serves as the primary international billing rail with automated IPN webhook tier activation, complemented by PayOS for domestic Vietnam settlement.',
      },
      {
        id: 'compliance',
        question: 'What security and governance controls are enforced?',
        answer:
          'Workspace-isolated tenant boundaries, encrypted BYOK credential storage, RBAC role enforcement, and alignment with Vietnam Decree 13/2023/NĐ-CP personal data protection requirements.',
      },
    ],
    contactEyebrow: 'EXECUTIVE OFFICE',
    contactTitle: 'Request Restricted Document Access',
    contactSubtitle:
      'Need credentials for Restricted folders or want to schedule a technical architecture walkthrough with the founding team? Reach out directly.',
    contactPrimaryCta: 'Explore Platform Guide',
    contactPrimaryHref: `${prefix}/guide`,
    contactSecondaryCta: 'Sign In to Studio',
    contactSecondaryHref: `${prefix}/login`,
    footerTagline:
      'Governed BYOK AI Video Factory engineered for non-technical executive teams.',
    footerStatus: 'Cloudflare Edge Runtime • NDA-Gated Investor Access',
    footerColumns: [
      {
        title: 'Platform',
        links: [
          { label: 'Features', href: `${prefix}/features` },
          { label: 'Solutions', href: `${prefix}/solutions` },
          { label: 'AI Video Studio', href: `${prefix}/ai-video` },
          { label: 'Pricing', href: `${prefix}/pricing` },
        ],
      },
      {
        title: 'Due Diligence & Resources',
        links: [
          { label: 'Investor Data Room', href: '/investor-room' },
          { label: 'Benchmarks', href: `${prefix}/benchmarks` },
          { label: 'Guide', href: `${prefix}/guide` },
          { label: 'Blog', href: `${prefix}/blog` },
        ],
      },
    ],
    footerLegalLinks: [
      { label: 'Home', href: `${prefix}` },
      { label: 'Sign In', href: `${prefix}/login` },
    ],
    footerCopyright: '© 2026 Sophia AI Factory. Confidential Investor Data Room.',
    mobNavItems: [
      { id: 'overview', label: 'Overview', icon: 'dashboard', href: `${prefix}` },
      { id: 'room', label: 'Data Room', icon: 'folder_managed', href: '#investor-data-room', active: true },
      { id: 'faq', label: 'FAQ', icon: 'help_outline', href: '#investor-faq' },
      { id: 'contact', label: 'Contact', icon: 'alternate_email', href: '#investor-contact' },
    ],
  };
}
