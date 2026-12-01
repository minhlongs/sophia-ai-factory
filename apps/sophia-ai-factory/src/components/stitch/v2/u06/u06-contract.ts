export type U06Locale = 'vi' | 'en';

export interface U06QuickAction {
  id: string;
  href: string;
  icon: string;
  label: string;
  description: string;
}

export interface U06PlatformPillar {
  id: string;
  eyebrow: string;
  icon: string;
  title: string;
  description: string;
  footerLabel: string;
  footerValue: string;
}

export interface U06Content {
  locale: U06Locale;
  eyebrow: string;
  consoleTitle: string;
  greetingPrefix: string;
  defaultGreetingName: string;
  subtitle: string;
  statusActive: string;
  statusGuest: string;
  vaultBadge: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  workspaceSectionLabel: string;
  quickActionsTitle: string;
  quickActions: readonly U06QuickAction[];
  pillarsTitle: string;
  platformPillars: readonly U06PlatformPillar[];
}

export function buildU06Content(locale: U06Locale): U06Content {
  const isVi = locale === 'vi';

  return {
    locale,
    eyebrow: isVi ? 'BẢNG ĐIỀU KHIỂN WORKSPACE' : 'WORKSPACE CONSOLE',
    consoleTitle: isVi ? 'Trung tâm điều hành Sophia AI' : 'Sophia AI Executive Console',
    greetingPrefix: isVi ? 'Xin chào' : 'Welcome back',
    defaultGreetingName: isVi ? 'Nhà sáng lập' : 'Founder',
    subtitle: isVi
      ? 'Theo dõi hiệu suất chiến dịch, chỉ số thực tế và vận hành quy trình sản xuất video AI trên hạ tầng BYOK.'
      : 'Monitor live campaign performance, verified metrics, and AI video production workflows on your BYOK workspace.',
    statusActive: isVi ? 'Phiên đang hoạt động' : 'Session Active',
    statusGuest: isVi ? 'Chưa đăng nhập' : 'Sign In Required',
    vaultBadge: isVi ? 'Kho khóa BYOK AES-256-GCM' : 'AES-256-GCM BYOK Vault',
    primaryCtaLabel: isVi ? 'Tạo chiến dịch mới' : 'New Campaign',
    primaryCtaHref: '/dashboard/campaigns',
    workspaceSectionLabel: isVi ? 'Dữ liệu bảng điều khiển' : 'Dashboard Workspace Data',
    quickActionsTitle: isVi ? 'Lối tắt vận hành' : 'Quick Actions',
    quickActions: [
      {
        id: 'campaigns',
        href: '/dashboard/campaigns',
        icon: 'videocam',
        label: isVi ? 'Chiến dịch Video' : 'Video Campaigns',
        description: isVi ? 'Quản lý và khởi chạy chiến dịch' : 'Manage and launch campaigns',
      },
      {
        id: 'first-value',
        href: '/dashboard/first-value',
        icon: 'auto_awesome',
        label: isVi ? 'Luồng giá trị đầu tiên' : 'First-Value Studio',
        description: isVi ? 'Tạo kịch bản & video nhanh' : 'Guided script & video flow',
      },
      {
        id: 'analytics',
        href: '/dashboard/youtube/analytics',
        icon: 'analytics',
        label: isVi ? 'Phân tích hiệu suất' : 'Analytics',
        description: isVi ? 'Xem báo cáo và xuất CSV' : 'Inspect reports and export CSV',
      },
      {
        id: 'settings',
        href: '/dashboard/settings',
        icon: 'vpn_key',
        label: isVi ? 'Cấu hình BYOK' : 'BYOK Settings',
        description: isVi ? 'Kết nối khóa AI & thanh toán' : 'Connect AI & payment keys',
      },
    ],
    pillarsTitle: isVi ? 'Kiến trúc hạ tầng' : 'Platform Architecture',
    platformPillars: [
      {
        id: 'compute',
        eyebrow: isVi ? 'Nút tính toán' : 'Compute Node',
        icon: 'bolt',
        title: 'Cloudflare Workers',
        description: isVi
          ? 'Thực thi biên toàn cầu với độ trễ thấp và cô lập theo workspace.'
          : 'Global edge execution with low-latency workspace isolation.',
        footerLabel: isVi ? 'Môi trường' : 'Runtime',
        footerValue: 'Edge V8',
      },
      {
        id: 'state',
        eyebrow: isVi ? 'Lớp dữ liệu' : 'State Layer',
        icon: 'database',
        title: 'Cloudflare D1',
        description: isVi
          ? 'Cơ sở dữ liệu SQLite biên lưu trữ chiến dịch, hạn mức và nhật ký.'
          : 'Edge SQLite database storing campaigns, quotas, and ledgers.',
        footerLabel: isVi ? 'Độ tin cậy' : 'Integrity',
        footerValue: 'ACID SQL',
      },
      {
        id: 'vault',
        eyebrow: isVi ? 'Bảo mật BYOK' : 'BYOK Security',
        icon: 'shield_lock',
        title: isVi ? 'Mã hóa khóa độc lập' : 'Isolated Key Vault',
        description: isVi
          ? 'Khóa API OpenRouter, ElevenLabs và D-ID được mã hóa AES-256-GCM.'
          : 'Customer OpenRouter, ElevenLabs, and D-ID keys encrypted with AES-256-GCM.',
        footerLabel: isVi ? 'Chuẩn mã hóa' : 'Cipher',
        footerValue: 'AES-256-GCM',
      },
      {
        id: 'workflows',
        eyebrow: isVi ? 'Điều phối bất đồng bộ' : 'Async Orchestration',
        icon: 'account_tree',
        title: 'Inngest Workflows',
        description: isVi
          ? 'Xử lý tác vụ tạo video dài hạn theo từng bước bền vững.'
          : 'Durable step-based execution for long-running video pipelines.',
        footerLabel: isVi ? 'Chế độ' : 'Execution',
        footerValue: 'Durable Steps',
      },
    ],
  };
}
