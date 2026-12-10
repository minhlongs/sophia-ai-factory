export type U03Locale = 'vi' | 'en';

export interface U03StepItem {
  id: string;
  stepNumber: string;
  icon: string;
  title: string;
  description: string;
  badge: string;
}

export interface U03GuaranteeItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  accent: 'primary' | 'tertiary' | 'secondary';
}

export interface U03Content {
  locale: U03Locale;
  eyebrow: string;
  statusLabel: string;
  backToAgencyLabel: string;
  wizardSectionTitle: string;
  stepsTitle: string;
  stepsBadge: string;
  steps: readonly U03StepItem[];
  guaranteesTitle: string;
  guarantees: readonly U03GuaranteeItem[];
}

function pick<T>(isVi: boolean, vi: T, en: T): T {
  return isVi ? vi : en;
}

export function buildU03Content(locale: U03Locale): U03Content {
  const isVi = locale === 'vi';

  return {
    locale,
    eyebrow: pick(isVi, 'KHỞI TẠO ĐẠI LÝ • 5 BƯỚC', 'AGENCY ONBOARDING • 5 STEPS'),
    statusLabel: pick(isVi, 'Sẵn sàng triển khai', 'Sovereign Provisioning'),
    backToAgencyLabel: pick(isVi, 'Quay lại Agency', 'Back to Agency'),
    wizardSectionTitle: pick(
      isVi,
      'Trình hướng dẫn khởi tạo khách hàng',
      'Client Provisioning Wizard',
    ),
    stepsTitle: pick(isVi, 'Quy trình 5 bước chuẩn', '5-Step Onboarding Flow'),
    stepsBadge: pick(isVi, '5 bước', '5 Steps'),
    steps: [
      {
        id: 'profile',
        stepNumber: '01',
        icon: 'badge',
        title: pick(isVi, 'Hồ sơ & Workspace Slug', 'Client Profile & Slug'),
        description: pick(
          isVi,
          'Thiết lập thông tin khách hàng và định danh workspace độc lập.',
          'Configure client identity and an isolated workspace slug.',
        ),
        badge: pick(isVi, 'Bước 1', 'Step 1'),
      },
      {
        id: 'branding',
        stepNumber: '02',
        icon: 'palette',
        title: pick(isVi, 'Thương hiệu White-Label', 'White-Label Branding'),
        description: pick(
          isVi,
          'Tùy chỉnh logo, màu chủ đạo và xem trước giao diện thương hiệu riêng.',
          'Customize logo, primary palette, and live unbranded preview.',
        ),
        badge: pick(isVi, 'Bước 2', 'Step 2'),
      },
      {
        id: 'domain',
        stepNumber: '03',
        icon: 'dns',
        title: pick(isVi, 'Tên miền & DNS CNAME', 'Custom Domain & DNS'),
        description: pick(
          isVi,
          'Ánh xạ tên miền tùy chỉnh và xác thực bản ghi CNAME an toàn.',
          'Map a sovereign custom domain with verified DNS CNAME routing.',
        ),
        badge: pick(isVi, 'Bước 3', 'Step 3'),
      },
      {
        id: 'agents',
        stepNumber: '04',
        icon: 'smart_toy',
        title: pick(isVi, 'Triển khai Seed Agent', 'Seed Agent Deployment'),
        description: pick(
          isVi,
          'Kích hoạt trợ lý AI tự động theo chính sách an toàn AGY.',
          'Deploy autonomous seed agents governed by AGY safety policies.',
        ),
        badge: pick(isVi, 'Bước 4', 'Step 4'),
      },
      {
        id: 'launch',
        stepNumber: '05',
        icon: 'rocket_launch',
        title: pick(isVi, 'Kiểm tra & Khởi chạy', 'Review & Launch'),
        description: pick(
          isVi,
          'Xác nhận toàn bộ cấu hình và kích hoạt workspace cho khách hàng.',
          'Verify final configuration and launch the live client workspace.',
        ),
        badge: pick(isVi, 'Bước 5', 'Step 5'),
      },
    ],
    guaranteesTitle: pick(isVi, 'Kiến trúc & Bảo mật', 'Architecture & Isolation'),
    guarantees: [
      {
        id: 'isolation',
        icon: 'verified_user',
        title: pick(isVi, 'Phân tách Workspace D1', 'D1 Workspace Isolation'),
        subtitle: pick(
          isVi,
          'Dữ liệu và phiên đăng nhập tách biệt theo tổ chức',
          'Org-scoped data and session boundaries',
        ),
        accent: 'primary',
      },
      {
        id: 'whitelabel',
        icon: 'language',
        title: pick(isVi, 'Thương hiệu & Tên miền riêng', 'Sovereign White-Label'),
        subtitle: pick(
          isVi,
          'Hỗ trợ giao diện tùy chỉnh và CNAME độc lập',
          'Custom branding and dedicated CNAME routing',
        ),
        accent: 'tertiary',
      },
      {
        id: 'safety',
        icon: 'shield_lock',
        title: pick(isVi, 'Chính sách an toàn AGY', 'AGY Safety Policies'),
        subtitle: pick(
          isVi,
          'Kiểm soát quyền hạn và giới hạn của Seed Agent',
          'Guardrailed permissions for autonomous agents',
        ),
        accent: 'secondary',
      },
    ],
  };
}
