export type U20Locale = 'vi' | 'en';

export interface U20RecentRecord {
  id: string;
  assetId: string;
  action: string;
  actorType: 'agent' | 'human';
  model: string | null;
  sourceAssetId: string | null;
  createdAt: number;
}

export interface U20TelemetryStats {
  workspaceId: string;
  totalRecordsCount: number;
  distinctAssetsCount: number;
  approvedOrPublishedCount: number;
  derivedCount: number;
  agentActorsCount: number;
  humanActorsCount: number;
  recentRecords: readonly U20RecentRecord[];
}

export interface U20KpiCard {
  id: string;
  label: string;
  value: string;
  delta: string;
  footnote: string;
  icon: string;
  accent: 'primary' | 'secondary' | 'tertiary';
  progressPercent: number;
}

export interface U20PillarItem {
  id: string;
  icon: string;
  title: string;
  description: string;
  badge: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface U20FormattedRecord {
  id: string;
  assetId: string;
  actionLabel: string;
  actorLabel: string;
  actorType: 'agent' | 'human';
  modelLabel: string;
  sourceLabel: string;
  formattedDate: string;
}

export interface U20Content {
  locale: U20Locale;
  eyebrow: string;
  breadcrumbRoot: string;
  breadcrumbCurrent: string;
  statusLabel: string;
  backToDashboardLabel: string;
  title: string;
  subtitle: string;
  workspaceBadgeLabel: string;
  policyNoticeLabel: string;
  policyNoticeBody: string;
  policyNoticeBadge: string;
  kpis: readonly U20KpiCard[];
  traceSectionTitle: string;
  recentTitle: string;
  recentCountBadge: string;
  recentEmptyMessage: string;
  recentRecords: readonly U20FormattedRecord[];
  pillarsTitle: string;
  pillarsBadge: string;
  pillars: readonly U20PillarItem[];
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 100) return 100;
  return Math.round(value);
}

const ACTION_LABELS: Record<U20Locale, Record<string, string>> = {
  vi: {
    created: 'Đã tạo',
    generated: 'Tạo bằng AI',
    edited: 'Đã chỉnh sửa',
    approved: 'Đã phê duyệt',
    rejected: 'Đã từ chối',
    published: 'Đã xuất bản',
    derived: 'Bản phái sinh',
    archived: 'Đã lưu trữ',
  },
  en: {
    created: 'Created',
    generated: 'AI Generated',
    edited: 'Edited',
    approved: 'Approved',
    rejected: 'Rejected',
    published: 'Published',
    derived: 'Derived',
    archived: 'Archived',
  },
};

const STATIC_COPY: Record<
  U20Locale,
  {
    eyebrow: string;
    breadcrumbRoot: string;
    breadcrumbCurrent: string;
    statusLabel: string;
    backToDashboardLabel: string;
    title: string;
    subtitle: string;
    defaultWorkspace: string;
    policyNoticeLabel: string;
    policyNoticeBody: string;
    policyNoticeBadge: string;
    traceSectionTitle: string;
    recentTitle: string;
    recentEmptyMessage: string;
    pillarsTitle: string;
    pillarsBadge: string;
    actorAgent: string;
    actorHuman: string;
    manualModel: string;
    pillars: readonly U20PillarItem[];
  }
> = {
  vi: {
    eyebrow: 'NGUỒN GỐC NỘI DUNG',
    breadcrumbRoot: 'BẢNG ĐIỀU KHIỂN',
    breadcrumbCurrent: 'Chuỗi nguồn gốc',
    statusLabel: 'Nhật ký đồng bộ trực tiếp',
    backToDashboardLabel: 'Bảng điều khiển',
    title: 'Chuỗi nguồn gốc & Xác thực tài sản',
    subtitle:
      'Theo dõi nguồn gốc tạo mới, lịch sử xử lý bằng AI, chỉnh sửa thủ công và phê duyệt cho từng tài sản sáng tạo.',
    defaultWorkspace: 'Không gian mặc định',
    policyNoticeLabel: 'Nguyên tắc toàn vẹn:',
    policyNoticeBody:
      'Mọi bản ghi nguồn gốc đều ở chế độ chỉ ghi thêm và gắn chặt với không gian làm việc được cấp quyền.',
    policyNoticeBadge: 'CHỈ GHI THÊM',
    traceSectionTitle: 'Tra cứu chuỗi nguồn gốc tài sản',
    recentTitle: 'Bản ghi gần đây trong không gian',
    recentEmptyMessage:
      'Chưa có bản ghi nguồn gốc nào trong không gian làm việc này. Hãy nhập mã tài sản ở trên để tra cứu.',
    pillarsTitle: 'Cam kết truy xuất nguồn gốc',
    pillarsBadge: '3 Nguyên tắc',
    actorAgent: 'Trợ lý AI',
    actorHuman: 'Thành viên',
    manualModel: 'Thủ công',
    pillars: [
      {
        id: 'lineage-trace',
        icon: 'account_tree',
        title: 'Truy xuất đầu cuối',
        description:
          'Kết nối tài sản gốc với mọi phiên bản chỉnh sửa và bản phái sinh theo thứ tự thời gian.',
        badge: 'Chuỗi thời gian',
        accent: 'primary',
      },
      {
        id: 'actor-attribution',
        icon: 'badge',
        title: 'Phân tách AI & Con người',
        description:
          'Ghi nhận rõ thao tác do trợ lý AI hay thành viên thực hiện cùng mô hình sử dụng.',
        badge: 'Minh bạch',
        accent: 'secondary',
      },
      {
        id: 'immutable-ledger',
        icon: 'verified_user',
        title: 'Nhật ký kiểm toán bất biến',
        description:
          'Dữ liệu chỉ ghi thêm và kiểm tra quyền truy cập theo từng không gian làm việc.',
        badge: 'Kiểm toán',
        accent: 'tertiary',
      },
    ],
  },
  en: {
    eyebrow: 'CONTENT PROVENANCE',
    breadcrumbRoot: 'DASHBOARD',
    breadcrumbCurrent: 'Content Provenance',
    statusLabel: 'Ledger Live Sync',
    backToDashboardLabel: 'Dashboard',
    title: 'Asset Lineage & Content Provenance',
    subtitle:
      'Trace creation origin, AI generation history, human edits, and approvals behind every creative asset.',
    defaultWorkspace: 'Default Workspace',
    policyNoticeLabel: 'Integrity Policy:',
    policyNoticeBody:
      'All provenance entries are append-only and scoped strictly to authorized workspace access.',
    policyNoticeBadge: 'APPEND-ONLY',
    traceSectionTitle: 'Interactive Asset Lineage Tracer',
    recentTitle: 'Recent Workspace Lineage',
    recentEmptyMessage:
      'No provenance records found in this workspace yet. Enter an asset ID above to trace its lineage.',
    pillarsTitle: 'Provenance Guarantees',
    pillarsBadge: '3 Pillars',
    actorAgent: 'AI Agent',
    actorHuman: 'Team Member',
    manualModel: 'Manual',
    pillars: [
      {
        id: 'lineage-trace',
        icon: 'account_tree',
        title: 'End-to-End Lineage',
        description:
          'Links every source asset to downstream edits and derivative outputs in chronological order.',
        badge: 'Timeline',
        accent: 'primary',
      },
      {
        id: 'actor-attribution',
        icon: 'badge',
        title: 'AI & Human Attribution',
        description:
          'Distinguishes automated AI agent runs from manual human reviews and records the model used.',
        badge: 'Attribution',
        accent: 'secondary',
      },
      {
        id: 'immutable-ledger',
        icon: 'verified_user',
        title: 'Immutable Audit Trail',
        description:
          'Append-only ledger entries protected by per-workspace authorization checks on every lookup.',
        badge: 'Audit',
        accent: 'tertiary',
      },
    ],
  },
};

function formatEpochSeconds(epochSeconds: number, locale: U20Locale): string {
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  if (!Number.isFinite(epochSeconds) || epochSeconds <= 0) {
    return '—';
  }
  return new Date(epochSeconds * 1000).toLocaleString(dateLocale, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildU20Kpis(locale: U20Locale, stats: U20TelemetryStats): readonly U20KpiCard[] {
  const isVi = locale === 'vi';
  const assetCoverage = clampPercent((stats.distinctAssetsCount / 25) * 100);
  const recordCoverage = clampPercent((stats.totalRecordsCount / 100) * 100);
  const approvalRate =
    stats.totalRecordsCount > 0
      ? clampPercent((stats.approvedOrPublishedCount / stats.totalRecordsCount) * 100)
      : 0;

  return [
    {
      id: 'assets',
      label: isVi ? 'Tài sản đã ghi nhận' : 'Tracked Assets',
      value: String(stats.distinctAssetsCount),
      delta: isVi ? 'Không gian' : 'Workspace',
      footnote: isVi ? 'Tài sản có chuỗi nguồn gốc' : 'Assets with lineage entries',
      icon: 'inventory_2',
      accent: 'primary',
      progressPercent: assetCoverage,
    },
    {
      id: 'records',
      label: isVi ? 'Bản ghi nguồn gốc' : 'Provenance Records',
      value: String(stats.totalRecordsCount),
      delta: isVi
        ? `${stats.agentActorsCount} AI • ${stats.humanActorsCount} người`
        : `${stats.agentActorsCount} AI • ${stats.humanActorsCount} human`,
      footnote: isVi ? 'Nhật ký kiểm toán chỉ ghi thêm' : 'Append-only audit trail',
      icon: 'verified',
      accent: 'secondary',
      progressPercent: recordCoverage,
    },
    {
      id: 'approvals',
      label: isVi ? 'Đã duyệt & Phái sinh' : 'Approved & Derived',
      value: `${stats.approvedOrPublishedCount} / ${stats.derivedCount}`,
      delta: `${approvalRate}%`,
      footnote: isVi
        ? 'Bản duyệt xuất bản / bản phái sinh'
        : 'Published approvals / derivatives',
      icon: 'account_tree',
      accent: 'tertiary',
      progressPercent: approvalRate,
    },
  ];
}

export function buildU20Content(
  locale: U20Locale,
  stats: U20TelemetryStats,
): U20Content {
  const copy = STATIC_COPY[locale];
  const actionLabels = ACTION_LABELS[locale];

  const recentRecords: U20FormattedRecord[] = stats.recentRecords.map((rec) => ({
    id: rec.id,
    assetId: rec.assetId,
    actionLabel: actionLabels[rec.action] ?? rec.action,
    actorLabel: rec.actorType === 'agent' ? copy.actorAgent : copy.actorHuman,
    actorType: rec.actorType,
    modelLabel: rec.model ?? copy.manualModel,
    sourceLabel: rec.sourceAssetId ?? '—',
    formattedDate: formatEpochSeconds(rec.createdAt, locale),
  }));

  return {
    locale,
    eyebrow: copy.eyebrow,
    breadcrumbRoot: copy.breadcrumbRoot,
    breadcrumbCurrent: copy.breadcrumbCurrent,
    statusLabel: copy.statusLabel,
    backToDashboardLabel: copy.backToDashboardLabel,
    title: copy.title,
    subtitle: copy.subtitle,
    workspaceBadgeLabel: stats.workspaceId || copy.defaultWorkspace,
    policyNoticeLabel: copy.policyNoticeLabel,
    policyNoticeBody: copy.policyNoticeBody,
    policyNoticeBadge: copy.policyNoticeBadge,
    kpis: buildU20Kpis(locale, stats),
    traceSectionTitle: copy.traceSectionTitle,
    recentTitle: copy.recentTitle,
    recentCountBadge:
      locale === 'vi'
        ? `${recentRecords.length} bản ghi gần nhất`
        : `${recentRecords.length} latest`,
    recentEmptyMessage: copy.recentEmptyMessage,
    recentRecords,
    pillarsTitle: copy.pillarsTitle,
    pillarsBadge: copy.pillarsBadge,
    pillars: copy.pillars,
  };
}
