export type U05Locale = 'vi' | 'en';

export interface U05StepHighlight {
  id: string;
  stepNumber: string;
  stepCode: string;
  icon: string;
  title: string;
  description: string;
  badge: string;
}

export interface U05SecurityItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  accent: 'primary' | 'tertiary' | 'secondary';
}

export interface U05NavItem {
  id: string;
  label: string;
  href: string;
  icon: string;
  active?: boolean;
}

export interface U05Content {
  locale: U05Locale;
  brandName: string;
  brandExecutive: string;
  workspaceLabel: string;
  searchPlaceholder: string;
  navAriaLabel: string;
  mobileNavAriaLabel: string;
  deskDarkNav: readonly U05NavItem[];
  deskLightNav: readonly U05NavItem[];
  mobDarkNav: readonly U05NavItem[];
  mobLightNav: readonly U05NavItem[];
  eyebrow: string;
  pilotEyebrow: string;
  pilotModeBadge: string;
  workspaceModeBadge: string;
  sovereigntyEyebrow: string;
  sovereigntyTitle: string;
  workspaceSectionTitle: string;
  workspaceSectionSubtitle: string;
  stepperAriaLabel: string;
  stepsTitle: string;
  stepsBadge: string;
  steps: readonly U05StepHighlight[];
  securityTitle: string;
  securitySubtitle: string;
  securityItems: readonly U05SecurityItem[];
}

const U05_CONTENT_BY_LOCALE: Record<U05Locale, U05Content> = {
  vi: {
    locale: 'vi',
    brandName: 'Sophia AI',
    brandExecutive: 'EXECUTIVE STUDIO',
    workspaceLabel: 'Workspace mặc định',
    searchPlaceholder: 'Tìm chiến dịch, video, nhật ký…',
    navAriaLabel: 'Điều hướng không gian làm việc',
    mobileNavAriaLabel: 'Điều hướng di động',
    deskDarkNav: [
      { id: 'studio', label: 'Studio', href: '/dashboard/first-value', icon: 'smart_toy', active: true },
      { id: 'video-studio', label: 'Video Studio', href: '/video-studio', icon: 'videocam' },
      { id: 'pipeline', label: 'Chiến dịch', href: '/dashboard/campaigns', icon: 'account_tree' },
      { id: 'analytics', label: 'Phân tích', href: '/dashboard/youtube/analytics', icon: 'analytics' },
      { id: 'billing', label: 'Thanh toán', href: '/checkout', icon: 'receipt_long' },
      { id: 'settings', label: 'Cài đặt', href: '/dashboard/settings', icon: 'settings' },
    ],
    deskLightNav: [
      { id: 'overview', label: 'Tổng quan', href: '/dashboard', icon: 'dashboard' },
      { id: 'studio', label: 'Giá trị đầu tiên', href: '/dashboard/first-value', icon: 'smart_toy', active: true },
      { id: 'campaigns', label: 'Chiến dịch', href: '/dashboard/campaigns', icon: 'account_tree' },
      { id: 'settings', label: 'Cài đặt', href: '/dashboard/settings', icon: 'settings' },
    ],
    mobDarkNav: [
      { id: 'home', label: 'Trang chủ', href: '/dashboard', icon: 'home' },
      { id: 'studio', label: 'Studio', href: '/dashboard/first-value', icon: 'neurology', active: true },
      { id: 'templates', label: 'Chiến dịch', href: '/dashboard/campaigns', icon: 'grid_view' },
      { id: 'profile', label: 'Hồ sơ', href: '/dashboard/settings', icon: 'account_circle' },
    ],
    mobLightNav: [
      { id: 'home', label: 'Trang chủ', href: '/dashboard', icon: 'home' },
      { id: 'studio', label: 'Studio', href: '/dashboard/first-value', icon: 'neurology', active: true },
      { id: 'templates', label: 'Chiến dịch', href: '/dashboard/campaigns', icon: 'grid_view' },
      { id: 'settings', label: 'Cài đặt', href: '/dashboard/settings', icon: 'settings' },
    ],
    eyebrow: 'LUỒNG GIÁ TRỊ ĐẦU TIÊN',
    pilotEyebrow: 'PRIVATE BETA • GIÁ TRỊ ĐẦU TIÊN',
    pilotModeBadge: 'Pilot Private Beta',
    workspaceModeBadge: 'Workspace đang hoạt động',
    sovereigntyEyebrow: 'BẢO MẬT KHÓA RIÊNG',
    sovereigntyTitle: 'Kho mã hóa AES-256-GCM',
    workspaceSectionTitle: 'Khởi tạo video đầu tiên của bạn',
    workspaceSectionSubtitle:
      'Hoàn tất kịch bản, xem trước nội dung, cấu hình khóa BYOK và xuất video trực tiếp.',
    stepperAriaLabel: 'Tiến trình 4 bước giá trị đầu tiên',
    stepsTitle: 'Quy trình 4 bước chuẩn',
    stepsBadge: '4 bước',
    steps: [
      {
        id: 'script',
        stepNumber: '01',
        stepCode: 'STEP 01',
        icon: 'edit_note',
        title: 'Nhập kịch bản',
        description: 'Nhập ý tưởng hoặc chọn mẫu để tạo kịch bản De-AI Spoken UGC song ngữ.',
        badge: 'Bước 1',
      },
      {
        id: 'preview',
        stepNumber: '02',
        stepCode: 'STEP 02',
        icon: 'play_circle',
        title: 'Xem trước & Duyệt',
        description: 'Kiểm tra nhịp Spoken UGC, bố cục cảnh và phê duyệt trước khi tạo.',
        badge: 'Bước 2',
      },
      {
        id: 'byok',
        stepNumber: '03',
        stepCode: 'STEP 03',
        icon: 'key',
        title: 'Kết nối BYOK',
        description: 'Lưu 4 khóa BYOK cốt lõi (OpenRouter, ElevenLabs, HeyGen, fal.ai) mã hóa AES-256-GCM.',
        badge: 'Bước 3',
      },
      {
        id: 'export',
        stepNumber: '04',
        stepCode: 'STEP 04',
        icon: 'download',
        title: 'Xuất MP4',
        description: 'Theo dõi tiến độ dựng thực tế và tải xuống tệp MP4 30fps/60fps hoàn chỉnh.',
        badge: 'Bước 4',
      },
    ],
    securityTitle: 'Bảo mật & Kho BYOK',
    securitySubtitle: 'Bảo vệ phiên đăng nhập và khóa API độc lập theo workspace.',
    securityItems: [
      {
        id: 'auth',
        icon: 'verified_user',
        title: 'Better Auth Session Guard',
        subtitle: 'Phiên đăng nhập bảo vệ theo workspace',
        accent: 'primary',
      },
      {
        id: 'vault',
        icon: 'shield_lock',
        title: 'AES-256-GCM BYOK Vault',
        subtitle: 'Khóa API khách hàng mã hóa độc lập',
        accent: 'tertiary',
      },
      {
        id: 'pipeline',
        icon: 'account_tree',
        title: 'Cloudflare Edge & Inngest',
        subtitle: 'Xử lý bất đồng bộ tin cậy theo từng bước',
        accent: 'secondary',
      },
    ],
  },
  en: {
    locale: 'en',
    brandName: 'Sophia AI',
    brandExecutive: 'EXECUTIVE STUDIO',
    workspaceLabel: 'Default Workspace',
    searchPlaceholder: 'Search pipelines, videos, logs…',
    navAriaLabel: 'Workspace navigation',
    mobileNavAriaLabel: 'Mobile navigation',
    deskDarkNav: [
      { id: 'studio', label: 'Studio', href: '/dashboard/first-value', icon: 'smart_toy', active: true },
      { id: 'video-studio', label: 'Video Studio', href: '/video-studio', icon: 'videocam' },
      { id: 'pipeline', label: 'Pipeline', href: '/dashboard/campaigns', icon: 'account_tree' },
      { id: 'analytics', label: 'Analytics', href: '/dashboard/youtube/analytics', icon: 'analytics' },
      { id: 'billing', label: 'Billing', href: '/checkout', icon: 'receipt_long' },
      { id: 'settings', label: 'Settings', href: '/dashboard/settings', icon: 'settings' },
    ],
    deskLightNav: [
      { id: 'overview', label: 'Overview', href: '/dashboard', icon: 'dashboard' },
      { id: 'studio', label: 'First Value', href: '/dashboard/first-value', icon: 'smart_toy', active: true },
      { id: 'campaigns', label: 'Campaigns', href: '/dashboard/campaigns', icon: 'account_tree' },
      { id: 'settings', label: 'Settings', href: '/dashboard/settings', icon: 'settings' },
    ],
    mobDarkNav: [
      { id: 'home', label: 'Home', href: '/dashboard', icon: 'home' },
      { id: 'studio', label: 'Studio', href: '/dashboard/first-value', icon: 'neurology', active: true },
      { id: 'templates', label: 'Campaigns', href: '/dashboard/campaigns', icon: 'grid_view' },
      { id: 'profile', label: 'Profile', href: '/dashboard/settings', icon: 'account_circle' },
    ],
    mobLightNav: [
      { id: 'home', label: 'Home', href: '/dashboard', icon: 'home' },
      { id: 'studio', label: 'Studio', href: '/dashboard/first-value', icon: 'neurology', active: true },
      { id: 'templates', label: 'Campaigns', href: '/dashboard/campaigns', icon: 'grid_view' },
      { id: 'settings', label: 'Settings', href: '/dashboard/settings', icon: 'settings' },
    ],
    eyebrow: 'FIRST-VALUE FLOW',
    pilotEyebrow: 'PRIVATE BETA • FIRST VALUE',
    pilotModeBadge: 'Pilot Private Beta',
    workspaceModeBadge: 'Workspace Active',
    sovereigntyEyebrow: 'BYOK KEY ISOLATION',
    sovereigntyTitle: 'AES-256-GCM Vault',
    workspaceSectionTitle: 'Initialize Your First Video',
    workspaceSectionSubtitle:
      'Complete your script, preview scenes, connect BYOK credentials, and export your first video.',
    stepperAriaLabel: '4-step first-value progress',
    stepsTitle: '4-Step Guided Flow',
    stepsBadge: '4 Steps',
    steps: [
      {
        id: 'script',
        stepNumber: '01',
        stepCode: 'STEP 01',
        icon: 'edit_note',
        title: 'Script Input',
        description: 'Enter your prompt or select a guided De-AI Spoken UGC bilingual script template.',
        badge: 'Step 1',
      },
      {
        id: 'preview',
        stepNumber: '02',
        stepCode: 'STEP 02',
        icon: 'play_circle',
        title: 'Review & Preview',
        description: 'Inspect Spoken UGC scene pacing and approve the script before rendering.',
        badge: 'Step 2',
      },
      {
        id: 'byok',
        stepNumber: '03',
        stepCode: 'STEP 03',
        icon: 'key',
        title: 'Connect BYOK',
        description: 'Store the 4-Key BYOK stack (OpenRouter, ElevenLabs, HeyGen, fal.ai) in the encrypted vault.',
        badge: 'Step 3',
      },
      {
        id: 'export',
        stepNumber: '04',
        stepCode: 'STEP 04',
        icon: 'download',
        title: 'Export MP4',
        description: 'Track live render dispatch and download your finished 30fps/60fps MP4 asset.',
        badge: 'Step 4',
      },
    ],
    securityTitle: 'Security & BYOK Vault',
    securitySubtitle: 'Isolated session guards and workspace-scoped API key storage.',
    securityItems: [
      {
        id: 'auth',
        icon: 'verified_user',
        title: 'Better Auth Session Guard',
        subtitle: 'Workspace-scoped session protection',
        accent: 'primary',
      },
      {
        id: 'vault',
        icon: 'shield_lock',
        title: 'AES-256-GCM BYOK Vault',
        subtitle: 'Isolated customer key encryption',
        accent: 'tertiary',
      },
      {
        id: 'pipeline',
        icon: 'account_tree',
        title: 'Cloudflare Edge & Inngest',
        subtitle: 'Durable step-based async orchestration',
        accent: 'secondary',
      },
    ],
  },
};

export function buildU05Content(locale: U05Locale): U05Content {
  return U05_CONTENT_BY_LOCALE[locale];
}
