import { Link } from '@/navigation';
import {
  formatA01DateValue,
  formatA01Number,
  type A01Locale,
  type A01RecentSignup,
  type A01Telemetry,
} from './a01-contract';

export interface A01OverviewPanelProps {
  locale: A01Locale;
  telemetry: A01Telemetry;
  recentSignups: readonly A01RecentSignup[];
  signupsLoadFailed: boolean;
}

const COPY_BY_LOCALE = {
  vi: {
    d1Heading: 'Kết nối cơ sở dữ liệu D1',
    d1ConnectedBadge: 'Đã kết nối D1',
    d1ConnectedDesc: 'Các truy vấn quản trị đang đọc dữ liệu trực tiếp từ Cloudflare D1.',
    d1FailedBadge: 'Lỗi đọc dữ liệu D1',
    d1FailedDesc:
      'Một hoặc nhiều truy vấn D1 chưa phản hồi thành công. Không hiển thị trạng thái vận hành bình thường cho đến khi kết nối khôi phục.',
    quiescenceHeading: 'Chế độ tạm dừng xuất bản',
    quiescenceActiveBadge: 'Đang tạm dừng',
    quiescenceActiveDesc: 'Hệ thống đang chặn luồng xuất bản tự động theo cơ chế an toàn fail-closed.',
    quiescenceOpenBadge: 'Đang mở luồng',
    quiescenceOpenDesc: 'Trạng thái xác thực từ D1 cho thấy luồng xuất bản đang hoạt động bình thường.',
    quiescenceUnknownBadge: 'Chưa xác minh',
    quiescenceUnknownDesc:
      'Không đọc được trạng thái tạm dừng xuất bản từ bộ lưu trữ chính. Kiểm tra ngay tại mục Giám sát.',
    payoutHeading: 'Hàng đợi chi trả đối tác',
    payoutCaption: 'Yêu cầu chờ quản trị viên phê duyệt (affiliate_payouts)',
    payoutAction: 'Mở hàng đợi chi trả',
    monitorAction: 'Kiểm tra giám sát',
    auditAction: 'Mở kho kiểm toán',
    growthAction: 'Phân tích tăng trưởng',
    signupsHeading: 'Hồ sơ đăng ký gần đây',
    signupsSubtitle: 'Dữ liệu thực từ bảng hồ sơ người dùng (user_profiles)',
    signupsEmptyTitle: 'Chưa có hồ sơ người dùng nào',
    signupsEmptyDesc: 'Hồ sơ người dùng mới tạo trên hệ thống sẽ hiển thị tại đây ngay sau khi ghi vào D1.',
    signupsErrorTitle: 'Không thể tải danh sách hồ sơ đăng ký',
    signupsErrorDesc: 'Truy vấn bảng user_profiles thất bại trong lần tải này. Vui lòng thử lại hoặc kiểm tra D1.',
    colAccount: 'Tài khoản',
    colTier: 'Gói',
    colJoined: 'Thời điểm tạo',
    buildLabel: 'Mã bản dựng',
    buildUnset: 'Chưa gắn mã',
  },
  en: {
    d1Heading: 'D1 Database Connectivity',
    d1ConnectedBadge: 'D1 Connected',
    d1ConnectedDesc: 'Admin telemetry queries are reading live records directly from Cloudflare D1.',
    d1FailedBadge: 'D1 Read Degraded',
    d1FailedDesc:
      'One or more D1 queries failed during this render. Operational status is withheld until connectivity recovers.',
    quiescenceHeading: 'Publishing Quiescence',
    quiescenceActiveBadge: 'Paused (Fail-Closed)',
    quiescenceActiveDesc: 'Automated publishing is actively paused to protect downstream channels.',
    quiescenceOpenBadge: 'Open & Nominal',
    quiescenceOpenDesc: 'Authoritative D1 state confirms publishing pipelines are open and nominal.',
    quiescenceUnknownBadge: 'Unverified',
    quiescenceUnknownDesc:
      'Could not verify authoritative publishing quiescence state. Inspect System Monitoring immediately.',
    payoutHeading: 'Affiliate Payout Queue',
    payoutCaption: 'Pending approval requests (affiliate_payouts)',
    payoutAction: 'Review Payout Queue',
    monitorAction: 'System Monitoring',
    auditAction: 'Audit Vault',
    growthAction: 'Growth Analytics',
    signupsHeading: 'Recent User Signups',
    signupsSubtitle: 'Live records from user_profiles ordered by creation time',
    signupsEmptyTitle: 'No user profiles recorded yet',
    signupsEmptyDesc: 'New user profiles will appear here automatically once written to D1.',
    signupsErrorTitle: 'Unable to load recent user signups',
    signupsErrorDesc: 'Querying user_profiles failed during this render. Retry or inspect D1 health.',
    colAccount: 'Account',
    colTier: 'Tier',
    colJoined: 'Created',
    buildLabel: 'Build SHA',
    buildUnset: 'Unset',
  },
} as const;

type OverviewCopy = (typeof COPY_BY_LOCALE)[A01Locale];

function resolveQuiescenceMeta(telemetry: A01Telemetry, copy: OverviewCopy) {
  if (!telemetry.quiescenceKnown) {
    return {
      badge: copy.quiescenceUnknownBadge,
      desc: copy.quiescenceUnknownDesc,
      isError: true,
    };
  }
  if (telemetry.quiescenceActive) {
    return {
      badge: copy.quiescenceActiveBadge,
      desc: copy.quiescenceActiveDesc,
      isError: true,
    };
  }
  return {
    badge: copy.quiescenceOpenBadge,
    desc: copy.quiescenceOpenDesc,
    isError: false,
  };
}

function RecentSignupsBody({
  locale,
  copy,
  recentSignups,
  signupsLoadFailed,
}: {
  locale: A01Locale;
  copy: OverviewCopy;
  recentSignups: readonly A01RecentSignup[];
  signupsLoadFailed: boolean;
}) {
  if (signupsLoadFailed) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-error/35 bg-error-container text-on-error-container p-3.5"
      >
        <p className="font-headline text-xs font-semibold text-on-error-container">
          {copy.signupsErrorTitle}
        </p>
        <p className="font-body text-xs text-on-error-container mt-1">
          {copy.signupsErrorDesc}
        </p>
      </div>
    );
  }

  if (recentSignups.length === 0) {
    return (
      <div className="rounded-xl border border-outline-variant/20 bg-surface-container-low p-4 text-center">
        <p className="font-headline text-xs font-semibold text-on-surface">
          {copy.signupsEmptyTitle}
        </p>
        <p className="font-body text-xs text-on-surface-variant mt-1">
          {copy.signupsEmptyDesc}
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-outline-variant/20">
            <th className="py-2 pr-3 font-body text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
              {copy.colAccount}
            </th>
            <th className="py-2 px-3 font-body text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
              {copy.colTier}
            </th>
            <th className="py-2 pl-3 text-right font-body text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
              {copy.colJoined}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant/15">
          {recentSignups.map((signup) => (
            <tr key={signup.userId}>
              <td className="py-2.5 pr-3 font-body text-xs font-medium text-on-surface">
                <span className="block truncate max-w-[240px]">{signup.displayLabel}</span>
              </td>
              <td className="py-2.5 px-3">
                <span className="inline-flex rounded-full bg-surface-container-low border border-outline-variant/25 px-2.5 py-0.5 font-mono text-[11px] font-medium text-on-surface-variant">
                  {signup.tier}
                </span>
              </td>
              <td className="py-2.5 pl-3 text-right font-body text-xs tabular-nums text-on-surface-variant whitespace-nowrap">
                {formatA01DateValue(signup.createdAtRaw, locale)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function A01OverviewPanel({
  locale,
  telemetry,
  recentSignups,
  signupsLoadFailed,
}: A01OverviewPanelProps) {
  const copy = COPY_BY_LOCALE[locale];
  const quiescenceMeta = resolveQuiescenceMeta(telemetry, copy);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          role={telemetry.dataLoadFailed ? 'alert' : undefined}
          className={`rounded-2xl p-4 border flex flex-col justify-between gap-3 ${
            telemetry.dataLoadFailed
              ? 'bg-surface-container border-error/40 text-on-surface'
              : 'bg-surface-container border-outline-variant/25 text-on-surface'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-headline text-sm font-semibold text-on-surface">
              {copy.d1Heading}
            </h3>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 font-body text-[11px] font-semibold ${
                telemetry.dataLoadFailed
                  ? 'bg-error-container text-on-error-container'
                  : 'bg-primary-container text-on-primary-container'
              }`}
            >
              {telemetry.dataLoadFailed ? copy.d1FailedBadge : copy.d1ConnectedBadge}
            </span>
          </div>
          <p className="font-body text-xs leading-relaxed text-on-surface-variant">
            {telemetry.dataLoadFailed ? copy.d1FailedDesc : copy.d1ConnectedDesc}
          </p>
          <p className="font-mono text-[11px] text-on-surface-variant">
            {copy.buildLabel}: {telemetry.deploySha ?? copy.buildUnset}
          </p>
        </div>

        <div
          role={!telemetry.quiescenceKnown ? 'alert' : undefined}
          className={`rounded-2xl p-4 border flex flex-col justify-between gap-3 ${
            quiescenceMeta.isError
              ? 'bg-surface-container border-error/40 text-on-surface'
              : 'bg-surface-container border-outline-variant/25 text-on-surface'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-headline text-sm font-semibold text-on-surface">
              {copy.quiescenceHeading}
            </h3>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 font-body text-[11px] font-semibold ${
                quiescenceMeta.isError
                  ? 'bg-error-container text-on-error-container'
                  : 'bg-primary-container text-on-primary-container'
              }`}
            >
              {quiescenceMeta.badge}
            </span>
          </div>
          <p className="font-body text-xs leading-relaxed text-on-surface-variant">
            {quiescenceMeta.desc}
          </p>
          <Link
            href="/dashboard/admin/monitoring"
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-outline-variant/30 bg-surface-container-low px-4 font-body text-xs font-semibold text-on-surface hover:border-secondary/40 hover:text-secondary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {copy.monitorAction}
          </Link>
        </div>

        <div className="rounded-2xl p-4 border border-outline-variant/25 bg-surface-container flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-headline text-sm font-semibold text-on-surface">
              {copy.payoutHeading}
            </h3>
            <span className="font-headline text-xl font-bold tabular-nums text-on-surface">
              {formatA01Number(telemetry.pendingPayoutsCount, locale)}
            </span>
          </div>
          <p className="font-body text-xs leading-relaxed text-on-surface-variant">
            {copy.payoutCaption}
          </p>
          <Link
            href="/admin/affiliate-payouts"
            className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary-container px-4 font-body text-xs font-semibold text-on-primary-container hover:brightness-110 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {copy.payoutAction}
          </Link>
        </div>
      </div>

      <div className="rounded-2xl border border-outline-variant/25 bg-surface-container p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-headline text-sm font-semibold text-on-surface">
              {copy.signupsHeading}
            </h3>
            <p className="font-body text-xs text-on-surface-variant">{copy.signupsSubtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/audit-vault"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-outline-variant/30 bg-surface-container-low px-4 font-body text-xs font-semibold text-on-surface hover:border-secondary/40 hover:text-secondary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {copy.auditAction}
            </Link>
            <Link
              href="/admin/growth-analytics"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-outline-variant/30 bg-surface-container-low px-4 font-body text-xs font-semibold text-on-surface hover:border-secondary/40 hover:text-secondary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {copy.growthAction}
            </Link>
          </div>
        </div>

        <RecentSignupsBody
          locale={locale}
          copy={copy}
          recentSignups={recentSignups}
          signupsLoadFailed={signupsLoadFailed}
        />
      </div>
    </div>
  );
}
