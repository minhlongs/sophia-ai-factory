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
  fal: 'fal.ai',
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
          'Khóa OpenRouter, ElevenLabs và D-ID của bạn luôn được mã hóa riêng biệt.',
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
    billingCardSubtitle: 'Hỗ trợ thanh toán linh hoạt qua NOWPayments và PayOS',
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
          'Your OpenRouter, ElevenLabs, and D-ID keys remain encrypted and scoped to your account.',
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
    billingCardSubtitle: 'Supports NOWPayments and PayOS checkout flows',
    billingActionLabel: 'Open Usage & Billing',
  },
};

function buildU30Metrics(
  locale: U30Locale,
  snapshot: U30TelemetrySnapshot,
  tierDisplay: string,
): readonly U30SummaryMetric[] {
  const isVi = locale === 'vi';
  const numberLocale = isVi ? 'vi-VN' : 'en-US';
  const providerCount = snapshot.configuredProviders.length;
  const providerCoverage = clampPercent((providerCount / 3) * 100);
  const formattedProviderCount = new Intl.NumberFormat(numberLocale).format(providerCount);
  const isTelegramPaired = Boolean(snapshot.telegramPaired);

  return [
    {
      id: 'plan-tier',
      label: isVi ? 'Gói dịch vụ' : 'Active Plan',
      value: tierDisplay,
      badge: snapshot.currentTier.toUpperCase(),
      footnote: isVi ? 'Quyền lợi không gian đang hiệu lực' : 'Active workspace entitlement',
      icon: 'workspace_premium',
      accent: 'primary',
      progressPercent: 100,
    },
    {
      id: 'byok-keys',
      label: isVi ? 'Khóa AI cá nhân' : 'Connected AI Keys',
      value: formattedProviderCount,
      badge: isVi ? `${providerCoverage}% sẵn sàng` : `${providerCoverage}% ready`,
      footnote: isVi
        ? 'OpenRouter, ElevenLabs, D-ID'
        : 'OpenRouter, ElevenLabs, D-ID',
      icon: 'vpn_key',
      accent: 'tertiary',
      progressPercent: providerCoverage,
    },
    {
      id: 'telegram-bot',
      label: isVi ? 'Trợ lý Telegram' : 'Telegram Bot',
      value: '@Sophia_Bbot',
      badge: isTelegramPaired
        ? isVi
          ? 'Đã liên kết'
          : 'Paired'
        : isVi
          ? 'Chưa liên kết'
          : 'Not paired',
      footnote: isTelegramPaired
        ? '/campaign • /status • /results'
        : isVi
          ? 'Gửi /start tới @Sophia_Bbot để ghép nối'
          : 'Send /start to @Sophia_Bbot to pair',
      icon: 'send',
      accent: 'secondary',
      progressPercent: isTelegramPaired ? 100 : 0,
    },
    {
      id: 'workspace-scope',
      label: isVi ? 'Không gian làm việc' : 'Workspace Scope',
      value: snapshot.workspaceId ? snapshot.workspaceId.slice(0, 12) : isVi ? 'Cá nhân' : 'Personal',
      badge: isVi ? 'Đã xác thực' : 'Verified',
      footnote: isVi ? 'Dữ liệu tách biệt theo tài khoản' : 'Scoped strictly to your account',
      icon: 'domain',
      accent: 'primary',
      progressPercent: 100,
    },
  ];
}

export function buildU30Content(
  locale: U30Locale,
  snapshot: U30TelemetrySnapshot,
): U30Content {
  const copy = STATIC_COPY[locale];
  const normalizedTier = (snapshot.currentTier || 'BASIC').toUpperCase();
  const tierDisplay = TIER_LABELS[locale][normalizedTier] ?? normalizedTier;
  const displayName = snapshot.userName.trim() || copy.defaultDisplayName;
  const configuredProviders: U30ProviderBadge[] = snapshot.configuredProviders.map((provider) => ({
    id: provider,
    label: formatProviderName(provider),
    statusLabel: copy.providerActiveLabel,
  }));

  const isTelegramPaired = Boolean(snapshot.telegramPaired);

  const isVi = locale === 'vi';

  const deskDarkNav: U30NavItem[] = [
    { id: 'overview', href: '/dashboard', icon: 'grid_view', label: isVi ? 'Tổng quan' : 'Overview' },
    { id: 'neural-orchestration', href: '/dashboard/campaigns', icon: 'neurology', label: isVi ? 'Điều phối AI' : 'Neural Orchestration' },
    { id: 'prompt-studio', href: '/dashboard/setup', icon: 'terminal', label: isVi ? 'Khóa AI & Prompt' : 'Prompt Studio' },
    { id: 'telemetry-metrics', href: '/dashboard/monetization', icon: 'monitoring', label: isVi ? 'Thu nhập & Chỉ số' : 'Telemetry & Metrics' },
    { id: 'system-settings', href: '/dashboard/settings', icon: 'settings', label: isVi ? 'Cài đặt hệ thống' : 'System Settings', active: true },
  ];

  const deskLightNav: U30NavItem[] = [
    { id: 'overview', href: '/dashboard', icon: 'dashboard', label: isVi ? 'Tổng quan' : 'Overview' },
    { id: 'models', href: '/dashboard/setup', icon: 'neurology', label: isVi ? 'Khóa AI' : 'Models' },
    { id: 'compute', href: '/dashboard/campaigns', icon: 'memory', label: isVi ? 'Chiến dịch' : 'Compute' },
    { id: 'content-calendar', href: '/dashboard/publishing', icon: 'calendar_month', label: isVi ? 'Lịch nội dung' : 'Content Calendar' },
    { id: 'publishing-queue', href: '/dashboard/publishing', icon: 'queue', label: isVi ? 'Hàng đợi xuất bản' : 'Publishing Queue' },
    { id: 'affiliate-discovery', href: '/dashboard/affiliates', icon: 'partner_exchange', label: isVi ? 'Tiếp thị liên kết' : 'Affiliate Discovery' },
    { id: 'revenue', href: '/dashboard/monetization', icon: 'payments', label: isVi ? 'Thu nhập & Chi phí' : 'Revenue & Cost' },
    { id: 'settings', href: '/dashboard/settings', icon: 'settings', label: isVi ? 'Cài đặt' : 'Settings', active: true },
  ];

  const deskLightTopNav: U30NavItem[] = [
    { id: 'content-calendar', href: '/dashboard/publishing', icon: 'calendar_month', label: isVi ? 'Lịch nội dung' : 'Content Calendar' },
    { id: 'publishing-queue', href: '/dashboard/publishing', icon: 'queue', label: isVi ? 'Hàng đợi' : 'Publishing Queue' },
    { id: 'affiliate-discovery', href: '/dashboard/affiliates', icon: 'partner_exchange', label: isVi ? 'Liên kết' : 'Affiliate Discovery' },
    { id: 'revenue', href: '/dashboard/monetization', icon: 'payments', label: isVi ? 'Thu nhập' : 'Revenue & Cost' },
  ];

  const mobDarkNav: U30NavItem[] = [
    { id: 'home', href: '/dashboard', icon: 'home', label: isVi ? 'Trang chủ' : 'Home' },
    { id: 'studio', href: '/dashboard/campaigns', icon: 'neurology', label: 'Studio' },
    { id: 'revenue', href: '/dashboard/monetization', icon: 'payments', label: isVi ? 'Thu nhập' : 'Revenue' },
    { id: 'discover', href: '/dashboard/affiliates', icon: 'handshake', label: isVi ? 'Liên kết' : 'Discover' },
    { id: 'calendar', href: '/dashboard/publishing', icon: 'calendar_month', label: isVi ? 'Lịch' : 'Calendar' },
    { id: 'billing', href: '/dashboard/billing', icon: 'receipt_long', label: isVi ? 'Gói' : 'Billing' },
    { id: 'settings', href: '/dashboard/settings', icon: 'settings', label: isVi ? 'Cài đặt' : 'Settings', active: true },
  ];

  const mobLightNav: U30NavItem[] = [
    { id: 'home', href: '/dashboard', icon: 'home', label: isVi ? 'Trang chủ' : 'Home' },
    { id: 'studio', href: '/dashboard/campaigns', icon: 'neurology', label: 'Studio' },
    { id: 'revenue', href: '/dashboard/monetization', icon: 'payments', label: isVi ? 'Thu nhập' : 'Revenue' },
    { id: 'publish', href: '/dashboard/publishing', icon: 'schedule_send', label: isVi ? 'Xuất bản' : 'Publish' },
    { id: 'affiliate', href: '/dashboard/affiliates', icon: 'monetization_on', label: isVi ? 'Liên kết' : 'Affiliate' },
    { id: 'billing', href: '/dashboard/billing', icon: 'receipt_long', label: isVi ? 'Gói' : 'Billing' },
    { id: 'settings', href: '/dashboard/settings', icon: 'settings', label: isVi ? 'Cài đặt' : 'Settings', active: true },
  ];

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
    studioNavigatorTitle: isVi ? 'Điều hướng Studio' : 'Studio Navigator',
    executiveStudioTitle: 'EXECUTIVE STUDIO',
    footerCopyright: '© Sophia AI Factory',
    deskDarkHeaderPath: isVi ? 'KHÔNG GIAN / CÀI ĐẶT TÀI KHOẢN' : 'WORKSPACE / ACCOUNT SETTINGS',
    deskDarkNav,
    deskLightNav,
    deskLightTopNav,
    mobDarkNav,
    mobLightNav,
  };
}
