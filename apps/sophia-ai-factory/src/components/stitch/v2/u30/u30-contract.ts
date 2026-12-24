export type U30Locale = 'vi' | 'en';

export interface U30NavItem {
  id: string;
  href: string;
  icon: string;
  label: string;
  active?: boolean;
}

export interface U30TelemetrySnapshot {
  userName: string;
  userEmail: string;
  workspaceId: string;
  currentTier: string;
  configuredProviders: readonly string[];
  telegramPaired?: boolean;
  lastSyncedEpochMs: number;
}

export interface U30SummaryMetric {
  id: string;
  label: string;
  value: string;
  badge: string;
  footnote: string;
  icon: string;
  accent: 'primary' | 'secondary' | 'tertiary';
  progressPercent: number;
}

export interface U30GuardItem {
  id: string;
  icon: string;
  title: string;
  description: string;
  badge: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface U30ProviderBadge {
  id: string;
  label: string;
  statusLabel: string;
}

export interface U30Content {
  locale: U30Locale;
  eyebrow: string;
  breadcrumbRoot: string;
  breadcrumbCurrent: string;
  statusLabel: string;
  backToDashboardLabel: string;
  billingUsageLabel: string;
  title: string;
  subtitle: string;
  displayName: string;
  initials: string;
  email: string;
  workspaceLabel: string;
  workspaceIdDisplay: string;
  tierLabel: string;
  tierDisplay: string;
  syncedAtLabel: string;
  policyNoticeLabel: string;
  policyNoticeBody: string;
  policyNoticeBadge: string;
  metrics: readonly U30SummaryMetric[];
  settingsSectionTitle: string;
  identityCardTitle: string;
  identityCardSubtitle: string;
  byokCardTitle: string;
  byokCardSubtitle: string;
  byokEmptyMessage: string;
  configuredProviders: readonly U30ProviderBadge[];
  telegramTitle: string;
  telegramSubtitle: string;
  telegramHandle: string;
  telegramStatus: string;
  telegramGuide: string;
  guardsTitle: string;
  guardsBadge: string;
  guards: readonly U30GuardItem[];
  billingCardTitle: string;
  billingCardSubtitle: string;
  billingActionLabel: string;
  brandName: string;
  brandFullName: string;
  studioNavigatorTitle: string;
  executiveStudioTitle: string;
  footerCopyright: string;
  deskDarkHeaderPath: string;
  deskDarkNav: readonly U30NavItem[];
  deskLightNav: readonly U30NavItem[];
  deskLightTopNav: readonly U30NavItem[];
  mobDarkNav: readonly U30NavItem[];
  mobLightNav: readonly U30NavItem[];
}

const PROVIDER_DISPLAY_NAMES: Record<string, string> = {
  openrouter: 'OpenRouter',
  elevenlabs: 'ElevenLabs',
  did: 'D-ID',
  'd-id': 'D-ID',
  heygen: 'HeyGen',
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  replicate: 'Replicate',
  wavespeed: 'WaveSpeedAI',
  fal: 'fal.ai (1-Key)',
  'fal-ai': 'fal.ai (1-Key)',
  screenshotone: 'ScreenshotOne',
  shotstack: 'Shotstack',
  muapi: 'MuAPI',
  inngest: 'Inngest',
};

const TIER_LABELS: Record<U30Locale, Record<string, string>> = {
  vi: {
    BASIC: 'Gói Cơ bản',
    PREMIUM: 'Gói Chuyên nghiệp',
    ENTERPRISE: 'Gói Doanh nghiệp',
    MASTER: 'Gói Quản trị',
  },
  en: {
    BASIC: 'Basic Plan',
    PREMIUM: 'Premium Plan',
    ENTERPRISE: 'Enterprise Plan',
    MASTER: 'Master Plan',
  },
};

function clampPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 100) return 100;
  return Math.round(value);
}

function deriveInitials(name: string, email: string): string {
  const source = name.trim() || email.trim();
  if (!source) return 'SP';
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function formatSyncTimestamp(epochMs: number, locale: U30Locale): string {
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  if (!Number.isFinite(epochMs) || epochMs <= 0) {
    return '—';
  }
  return new Date(epochMs).toLocaleString(dateLocale, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatProviderName(providerId: string): string {
  const normalized = providerId.trim().toLowerCase();
  return PROVIDER_DISPLAY_NAMES[normalized] ?? providerId;
}

const STATIC_COPY: Record<
  U30Locale,
  {
    eyebrow: string;
    breadcrumbRoot: string;
    breadcrumbCurrent: string;
    statusLabel: string;
    backToDashboardLabel: string;
    billingUsageLabel: string;
    title: string;
    subtitle: string;
    defaultDisplayName: string;
    workspaceLabel: string;
    defaultWorkspace: string;
    tierLabel: string;
    policyNoticeLabel: string;
    policyNoticeBody: string;
    policyNoticeBadge: string;
    settingsSectionTitle: string;
    identityCardTitle: string;
    identityCardSubtitle: string;
    byokCardTitle: string;
    byokCardSubtitle: string;
    byokEmptyMessage: string;
    providerActiveLabel: string;
    telegramTitle: string;
    telegramSubtitle: string;
    telegramStatusPaired: string;
    telegramStatusUnpaired: string;
    telegramGuidePaired: string;
    telegramGuideUnpaired: string;
    guardsTitle: string;
    guardsBadge: string;
    guards: readonly U30GuardItem[];
    billingCardTitle: string;
    billingCardSubtitle: string;
    billingActionLabel: string;
  }
> = {
  vi: {
    eyebrow: 'CÀI ĐẶT TÀI KHOẢN & KHÔNG GIAN',
    breadcrumbRoot: 'BẢNG ĐIỀU KHIỂN',
    breadcrumbCurrent: 'Cài đặt tài khoản',
    statusLabel: 'Phiên đăng nhập an toàn',
    backToDashboardLabel: 'Bảng điều khiển',
    billingUsageLabel: 'Gói & Mức sử dụng',
    title: 'Cài đặt tài khoản & Không gian làm việc',
    subtitle:
      'Quản lý hồ sơ cá nhân, khóa dịch vụ AI của riêng bạn, kết nối kênh xuất bản, bảo mật đăng nhập và tùy chọn ngôn ngữ.',
    defaultDisplayName: 'Chủ không gian',
    workspaceLabel: 'Mã không gian',
    defaultWorkspace: 'Không gian cá nhân',
    tierLabel: 'Gói hiện tại',
    policyNoticeLabel: 'Bảo vệ khóa cá nhân:',
    policyNoticeBody:
      'Mọi khóa dịch vụ AI do bạn tự nhập đều được mã hóa an toàn khi lưu trữ và không bao giờ hiển thị lại dưới dạng văn bản thuần.',
    policyNoticeBadge: 'MÃ HÓA RIÊNG TƯ',
    settingsSectionTitle: 'Bảng điều khiển cấu hình chi tiết',
    identityCardTitle: 'Hồ sơ & Không gian làm việc',
    identityCardSubtitle: 'Thông tin tài khoản và gói dịch vụ đang hoạt động',
    byokCardTitle: 'Khóa dịch vụ AI cá nhân',
    byokCardSubtitle: 'Các nhà cung cấp AI đã kết nối bằng khóa của bạn',
    byokEmptyMessage:
      'Chưa có khóa dịch vụ AI nào được kết nối. Chọn thẻ Khóa AI bên dưới để thiết lập.',
    providerActiveLabel: 'Đã kết nối',
    telegramTitle: 'Trợ lý Telegram',
    telegramSubtitle: 'Điều khiển chiến dịch trực tiếp qua tin nhắn',
    telegramStatusPaired: 'Đã liên kết',
    telegramStatusUnpaired: 'Chưa liên kết',
    telegramGuidePaired: 'Hỗ trợ lệnh nhanh /campaign, /status và /results qua @Sophia_Bbot.',
    telegramGuideUnpaired:
      'Mở @Sophia_Bbot trên Telegram và gửi lệnh /start để liên kết tài khoản của bạn.',
    guardsTitle: 'Lớp bảo vệ tài khoản',
    guardsBadge: '3 Lớp bảo vệ',
    guards: [
      {
        id: 'session-guard',
        icon: 'verified_user',
        title: 'Phiên đăng nhập bảo mật',
        description:
          'Xác thực phiên làm việc theo tài khoản riêng và hỗ trợ bảo vệ hai lớp.',
        badge: 'Đang bật',
        accent: 'primary',
      },
      {
        id: 'byok-vault',
        icon: 'lock',
        title: 'Két khóa AI mã hóa',
        description:
          '1-Key fal.ai (FAL-RTK), cụm dự phòng WaveSpeedAI / Replicate luôn được mã hóa riêng biệt theo tài khoản của bạn.',
        badge: 'Riêng tư',
        accent: 'tertiary',
      },
      {
        id: 'workspace-isolation',
        icon: 'shield',
        title: 'Tách biệt không gian làm việc',
        description:
          'Dữ liệu kênh xuất bản, lưu trữ và đội ngũ chỉ hiển thị trong không gian của bạn.',
        badge: 'Độc lập',
        accent: 'secondary',
      },
    ],
    billingCardTitle: 'Thanh toán & Hạn mức',
    billingCardSubtitle: 'Hỗ trợ thanh toán tự động qua Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key',
    billingActionLabel: 'Xem gói & hạn mức',
  },
  en: {
    eyebrow: 'ACCOUNT & WORKSPACE SETTINGS',
    breadcrumbRoot: 'DASHBOARD',
    breadcrumbCurrent: 'Account Settings',
    statusLabel: 'Protected Session',
    backToDashboardLabel: 'Dashboard',
    billingUsageLabel: 'Usage & Billing',
    title: 'Account & Workspace Settings',
    subtitle:
      'Manage your profile, personal AI provider keys (BYOK), connected publishing channels, session security, and workspace preferences.',
    defaultDisplayName: 'Workspace Owner',
    workspaceLabel: 'Workspace ID',
    defaultWorkspace: 'Personal Workspace',
    tierLabel: 'Current Plan',
    policyNoticeLabel: 'BYOK Key Protection:',
    policyNoticeBody:
      'All personal AI keys you enter are encrypted at rest and never exposed back in plaintext.',
    policyNoticeBadge: 'ENCRYPTED VAULT',
    settingsSectionTitle: 'Interactive Settings Workspace',
    identityCardTitle: 'Workspace Profile & Plan',
    identityCardSubtitle: 'Active account identity and subscription entitlement',
    byokCardTitle: 'Personal AI Keys (BYOK)',
    byokCardSubtitle: 'AI providers currently connected with your own credentials',
    byokEmptyMessage:
      'No personal AI provider keys configured yet. Open the API Keys tab below to connect one.',
    providerActiveLabel: 'Connected',
    telegramTitle: 'Telegram Bot Assistant',
    telegramSubtitle: 'Manage campaigns directly from Telegram',
    telegramStatusPaired: 'Paired',
    telegramStatusUnpaired: 'Not paired',
    telegramGuidePaired: 'Supports /campaign, /status, and /results commands via @Sophia_Bbot.',
    telegramGuideUnpaired:
      'Open @Sophia_Bbot on Telegram and send /start to pair your account.',
    guardsTitle: 'Account Security Layers',
    guardsBadge: '3 Safeguards',
    guards: [
      {
        id: 'session-guard',
        icon: 'verified_user',
        title: 'Verified Session Guard',
        description:
          'Authenticated user sessions with optional two-factor and passkey protection.',
        badge: 'Active',
        accent: 'primary',
      },
      {
        id: 'byok-vault',
        icon: 'lock',
        title: 'Encrypted BYOK Vault',
        description:
          'Your 1-Key fal.ai (FAL-RTK), WaveSpeedAI, and Replicate keys remain encrypted and scoped strictly to your account.',
        badge: 'Private',
        accent: 'tertiary',
      },
      {
        id: 'workspace-isolation',
        icon: 'shield',
        title: 'Workspace Isolation',
        description:
          'Connected channels, storage configuration, and team roles stay strictly isolated.',
        badge: 'Isolated',
        accent: 'secondary',
      },
    ],
    billingCardTitle: 'Billing & Metering',
    billingCardSubtitle: 'Supports automated Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key checkout flows',
    billingActionLabel: 'Open Usage & Billing',
  },
};

const U30_METRICS_COPY = {
  vi: {
    planLabel: 'Gói dịch vụ',
    planFootnote: 'Quyền lợi không gian đang hiệu lực',
    keysLabel: 'Khóa AI cá nhân',
    readySuffix: 'sẵn sàng',
    telegramLabel: 'Trợ lý Telegram',
    pairedBadge: 'Đã liên kết',
    unpairedBadge: 'Chưa liên kết',
    unpairedFootnote: 'Gửi /start tới @Sophia_Bbot để ghép nối',
    workspaceLabel: 'Không gian làm việc',
    personalWorkspace: 'Cá nhân',
    verifiedBadge: 'Đã xác thực',
    workspaceFootnote: 'Dữ liệu tách biệt theo tài khoản',
  },
  en: {
    planLabel: 'Active Plan',
    planFootnote: 'Active workspace entitlement',
    keysLabel: 'Connected AI Keys',
    readySuffix: 'ready',
    telegramLabel: 'Telegram Bot',
    pairedBadge: 'Paired',
    unpairedBadge: 'Not paired',
    unpairedFootnote: 'Send /start to @Sophia_Bbot to pair',
    workspaceLabel: 'Workspace Scope',
    personalWorkspace: 'Personal',
    verifiedBadge: 'Verified',
    workspaceFootnote: 'Scoped strictly to your account',
  },
} as const;

function buildU30Metrics(
  locale: U30Locale,
  snapshot: U30TelemetrySnapshot,
  tierDisplay: string,
): readonly U30SummaryMetric[] {
  const copy = U30_METRICS_COPY[locale];
  const numberLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const providerCount = snapshot.configuredProviders.length;
  const providerCoverage = clampPercent((providerCount / 4) * 100);
  const formattedProviderCount = new Intl.NumberFormat(numberLocale).format(providerCount);
  const isTelegramPaired = Boolean(snapshot.telegramPaired);

  return [
    {
      id: 'plan-tier',
      label: copy.planLabel,
      value: tierDisplay,
      badge: snapshot.currentTier.toUpperCase(),
      footnote: copy.planFootnote,
      icon: 'workspace_premium',
      accent: 'primary',
      progressPercent: 100,
    },
    {
      id: 'byok-keys',
      label: copy.keysLabel,
      value: formattedProviderCount,
      badge: `${providerCoverage}% ${copy.readySuffix}`,
      footnote: '1-Key fal.ai · WaveSpeedAI · Replicate',
      icon: 'vpn_key',
      accent: 'tertiary',
      progressPercent: providerCoverage,
    },
    {
      id: 'telegram-bot',
      label: copy.telegramLabel,
      value: '@Sophia_Bbot',
      badge: isTelegramPaired ? copy.pairedBadge : copy.unpairedBadge,
      footnote: isTelegramPaired ? '/campaign • /status • /results' : copy.unpairedFootnote,
      icon: 'send',
      accent: 'secondary',
      progressPercent: isTelegramPaired ? 100 : 0,
    },
    {
      id: 'workspace-scope',
      label: copy.workspaceLabel,
      value: snapshot.workspaceId ? snapshot.workspaceId.slice(0, 12) : copy.personalWorkspace,
      badge: copy.verifiedBadge,
      footnote: copy.workspaceFootnote,
      icon: 'domain',
      accent: 'primary',
      progressPercent: 100,
    },
  ];
}

const U30_NAV_COPY: Record<
  U30Locale,
  {
    studioNavigatorTitle: string;
    deskDarkHeaderPath: string;
    deskDarkNav: readonly U30NavItem[];
    deskLightNav: readonly U30NavItem[];
    deskLightTopNav: readonly U30NavItem[];
    mobDarkNav: readonly U30NavItem[];
    mobLightNav: readonly U30NavItem[];
  }
> = {
  vi: {
    studioNavigatorTitle: 'Điều hướng Studio',
    deskDarkHeaderPath: 'KHÔNG GIAN / CÀI ĐẶT TÀI KHOẢN',
    deskDarkNav: [
      { id: 'overview', href: '/dashboard', icon: 'grid_view', label: 'Tổng quan' },
      { id: 'neural-orchestration', href: '/video-studio', icon: 'videocam', label: 'Video Studio' },
      { id: 'prompt-studio', href: '/dashboard/campaigns', icon: 'account_tree', label: 'Chiến dịch' },
      { id: 'telemetry-metrics', href: '/dashboard/monetization', icon: 'payments', label: 'Hoa hồng S2S' },
      { id: 'system-settings', href: '/dashboard/settings', icon: 'settings', label: 'Cài đặt', active: true },
    ],
    deskLightNav: [
      { id: 'overview', href: '/dashboard', icon: 'dashboard', label: 'Tổng quan' },
      { id: 'models', href: '/video-studio', icon: 'videocam', label: 'Video Studio' },
      { id: 'compute', href: '/dashboard/campaigns', icon: 'account_tree', label: 'Chiến dịch' },
      { id: 'content-calendar', href: '/dashboard/approvals', icon: 'fact_check', label: 'Duyệt & Xuất bản' },
      { id: 'publishing-queue', href: '/dashboard/publish/queue', icon: 'queue', label: 'Hàng đợi xuất bản' },
      { id: 'affiliate-discovery', href: '/dashboard/affiliates', icon: 'partner_exchange', label: 'Kèo Affiliate' },
      { id: 'revenue', href: '/dashboard/monetization', icon: 'payments', label: 'Hoa hồng S2S' },
      { id: 'settings', href: '/dashboard/settings', icon: 'settings', label: 'Cài đặt', active: true },
    ],
    deskLightTopNav: [
      { id: 'content-calendar', href: '/video-studio', icon: 'videocam', label: 'Video Studio' },
      { id: 'publishing-queue', href: '/dashboard/approvals', icon: 'fact_check', label: 'Duyệt & Xuất bản' },
      { id: 'affiliate-discovery', href: '/dashboard/affiliates', icon: 'partner_exchange', label: 'Kèo Affiliate' },
      { id: 'revenue', href: '/dashboard/monetization', icon: 'payments', label: 'Hoa hồng S2S' },
    ],
    mobDarkNav: [
      { id: 'home', href: '/dashboard', icon: 'home', label: 'Tổng quan' },
      { id: 'studio', href: '/video-studio', icon: 'videocam', label: 'Video Studio' },
      { id: 'revenue', href: '/dashboard/monetization', icon: 'payments', label: 'Hoa hồng S2S' },
      { id: 'discover', href: '/dashboard/affiliates', icon: 'handshake', label: 'Kèo Affiliate' },
      { id: 'calendar', href: '/dashboard/approvals', icon: 'fact_check', label: 'Duyệt' },
      { id: 'billing', href: '/dashboard/campaigns', icon: 'account_tree', label: 'Chiến dịch' },
      { id: 'settings', href: '/dashboard/settings', icon: 'settings', label: 'Cài đặt', active: true },
    ],
    mobLightNav: [
      { id: 'home', href: '/dashboard', icon: 'home', label: 'Tổng quan' },
      { id: 'studio', href: '/video-studio', icon: 'videocam', label: 'Video Studio' },
      { id: 'revenue', href: '/dashboard/monetization', icon: 'payments', label: 'Hoa hồng S2S' },
      { id: 'publish', href: '/dashboard/approvals', icon: 'fact_check', label: 'Duyệt' },
      { id: 'affiliate', href: '/dashboard/affiliates', icon: 'handshake', label: 'Kèo Affiliate' },
      { id: 'billing', href: '/dashboard/campaigns', icon: 'account_tree', label: 'Chiến dịch' },
      { id: 'settings', href: '/dashboard/settings', icon: 'settings', label: 'Cài đặt', active: true },
    ],
  },
  en: {
    studioNavigatorTitle: 'Studio Navigator',
    deskDarkHeaderPath: 'WORKSPACE / ACCOUNT SETTINGS',
    deskDarkNav: [
      { id: 'overview', href: '/dashboard', icon: 'grid_view', label: 'Overview' },
      { id: 'neural-orchestration', href: '/video-studio', icon: 'videocam', label: 'Video Studio' },
      { id: 'prompt-studio', href: '/dashboard/campaigns', icon: 'account_tree', label: 'Campaigns' },
      { id: 'telemetry-metrics', href: '/dashboard/monetization', icon: 'payments', label: 'Monetization' },
      { id: 'system-settings', href: '/dashboard/settings', icon: 'settings', label: 'Settings', active: true },
    ],
    deskLightNav: [
      { id: 'overview', href: '/dashboard', icon: 'dashboard', label: 'Overview' },
      { id: 'models', href: '/video-studio', icon: 'videocam', label: 'Video Studio' },
      { id: 'compute', href: '/dashboard/campaigns', icon: 'account_tree', label: 'Campaigns' },
      { id: 'content-calendar', href: '/dashboard/approvals', icon: 'fact_check', label: 'Approvals' },
      { id: 'publishing-queue', href: '/dashboard/publish/queue', icon: 'queue', label: 'Publishing Queue' },
      { id: 'affiliate-discovery', href: '/dashboard/affiliates', icon: 'partner_exchange', label: 'Affiliates' },
      { id: 'revenue', href: '/dashboard/monetization', icon: 'payments', label: 'Monetization' },
      { id: 'settings', href: '/dashboard/settings', icon: 'settings', label: 'Settings', active: true },
    ],
    deskLightTopNav: [
      { id: 'content-calendar', href: '/video-studio', icon: 'videocam', label: 'Video Studio' },
      { id: 'publishing-queue', href: '/dashboard/approvals', icon: 'fact_check', label: 'Approvals' },
      { id: 'affiliate-discovery', href: '/dashboard/affiliates', icon: 'partner_exchange', label: 'Affiliates' },
      { id: 'revenue', href: '/dashboard/monetization', icon: 'payments', label: 'Monetization' },
    ],
    mobDarkNav: [
      { id: 'home', href: '/dashboard', icon: 'home', label: 'Overview' },
      { id: 'studio', href: '/video-studio', icon: 'videocam', label: 'Video Studio' },
      { id: 'revenue', href: '/dashboard/monetization', icon: 'payments', label: 'Monetization' },
      { id: 'discover', href: '/dashboard/affiliates', icon: 'handshake', label: 'Affiliates' },
      { id: 'calendar', href: '/dashboard/approvals', icon: 'fact_check', label: 'Approvals' },
      { id: 'billing', href: '/dashboard/campaigns', icon: 'account_tree', label: 'Campaigns' },
      { id: 'settings', href: '/dashboard/settings', icon: 'settings', label: 'Settings', active: true },
    ],
    mobLightNav: [
      { id: 'home', href: '/dashboard', icon: 'home', label: 'Overview' },
      { id: 'studio', href: '/video-studio', icon: 'videocam', label: 'Video Studio' },
      { id: 'revenue', href: '/dashboard/monetization', icon: 'payments', label: 'Monetization' },
      { id: 'publish', href: '/dashboard/approvals', icon: 'fact_check', label: 'Approvals' },
      { id: 'affiliate', href: '/dashboard/affiliates', icon: 'handshake', label: 'Affiliates' },
      { id: 'billing', href: '/dashboard/campaigns', icon: 'account_tree', label: 'Campaigns' },
      { id: 'settings', href: '/dashboard/settings', icon: 'settings', label: 'Settings', active: true },
    ],
  },
};

export function buildU30Content(
  locale: U30Locale,
  snapshot: U30TelemetrySnapshot,
): U30Content {
  const copy = STATIC_COPY[locale];
  const nav = U30_NAV_COPY[locale];
  const normalizedTier = (snapshot.currentTier || 'BASIC').toUpperCase();
  const tierDisplay = TIER_LABELS[locale][normalizedTier] ?? normalizedTier;
  const displayName = snapshot.userName.trim() || copy.defaultDisplayName;
  const configuredProviders: U30ProviderBadge[] = snapshot.configuredProviders.map((provider) => ({
    id: provider,
    label: formatProviderName(provider),
    statusLabel: copy.providerActiveLabel,
  }));

  const isTelegramPaired = Boolean(snapshot.telegramPaired);

  return {
    locale,
    eyebrow: copy.eyebrow,
    breadcrumbRoot: copy.breadcrumbRoot,
    breadcrumbCurrent: copy.breadcrumbCurrent,
    statusLabel: copy.statusLabel,
    backToDashboardLabel: copy.backToDashboardLabel,
    billingUsageLabel: copy.billingUsageLabel,
    title: copy.title,
    subtitle: copy.subtitle,
    displayName,
    initials: deriveInitials(displayName, snapshot.userEmail),
    email: snapshot.userEmail,
    workspaceLabel: copy.workspaceLabel,
    workspaceIdDisplay: snapshot.workspaceId || copy.defaultWorkspace,
    tierLabel: copy.tierLabel,
    tierDisplay,
    syncedAtLabel: formatSyncTimestamp(snapshot.lastSyncedEpochMs, locale),
    policyNoticeLabel: copy.policyNoticeLabel,
    policyNoticeBody: copy.policyNoticeBody,
    policyNoticeBadge: copy.policyNoticeBadge,
    metrics: buildU30Metrics(locale, snapshot, tierDisplay),
    settingsSectionTitle: copy.settingsSectionTitle,
    identityCardTitle: copy.identityCardTitle,
    identityCardSubtitle: copy.identityCardSubtitle,
    byokCardTitle: copy.byokCardTitle,
    byokCardSubtitle: copy.byokCardSubtitle,
    byokEmptyMessage: copy.byokEmptyMessage,
    configuredProviders,
    telegramTitle: copy.telegramTitle,
    telegramSubtitle: copy.telegramSubtitle,
    telegramHandle: '@Sophia_Bbot',
    telegramStatus: isTelegramPaired ? copy.telegramStatusPaired : copy.telegramStatusUnpaired,
    telegramGuide: isTelegramPaired ? copy.telegramGuidePaired : copy.telegramGuideUnpaired,
    guardsTitle: copy.guardsTitle,
    guardsBadge: copy.guardsBadge,
    guards: copy.guards,
    billingCardTitle: copy.billingCardTitle,
    billingCardSubtitle: copy.billingCardSubtitle,
    billingActionLabel: copy.billingActionLabel,
    brandName: 'Sophia AI',
    brandFullName: 'Sophia AI Factory',
    studioNavigatorTitle: nav.studioNavigatorTitle,
    executiveStudioTitle: 'EXECUTIVE STUDIO',
    footerCopyright: '© Sophia AI Factory',
    deskDarkHeaderPath: nav.deskDarkHeaderPath,
    deskDarkNav: nav.deskDarkNav,
    deskLightNav: nav.deskLightNav,
    deskLightTopNav: nav.deskLightTopNav,
    mobDarkNav: nav.mobDarkNav,
    mobLightNav: nav.mobLightNav,
  };
}
