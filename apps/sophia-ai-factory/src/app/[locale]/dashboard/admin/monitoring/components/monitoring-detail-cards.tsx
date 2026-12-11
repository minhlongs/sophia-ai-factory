import { redactSentryDsn } from '@/components/stitch/v2/a23/a23-contract';

export function MonitoringDetailCards({
  isVi,
  sentryOk,
  sentryDsn,
}: {
  isVi: boolean;
  sentryOk: boolean;
  sentryDsn: string;
}) {
  const maskedDsn = redactSentryDsn(sentryDsn);

  return (
    <>
      {/* Health endpoint link */}
      <div className="rounded-lg border border-border bg-card text-card-foreground shadow-sm p-6">
        <h3 className="text-lg font-semibold mb-2">
          {isVi ? 'Kiểm tra sức khỏe hệ thống' : 'API Health Check'}
        </h3>
        <p className="text-sm text-muted-foreground mb-3">
          {isVi
            ? 'Kiểm tra trạng thái hoạt động của máy chủ.'
            : 'Verify the runtime is alive and responding.'}
        </p>
        <a
          href="/api/health"
          className="inline-flex min-h-[44px] items-center rounded-md bg-primary-container px-4 py-2 text-sm font-medium text-on-primary-container hover:bg-primary-container/90 transition-colors"
          target="_blank"
          rel="noopener noreferrer"
        >
          {isVi ? 'Kiểm tra trạng thái hệ thống' : 'Open /api/health'}
        </a>
      </div>

      {/* Sentry DSN detail (only when configured) */}
      {sentryOk && (
        <div className="rounded-lg border border-border bg-card text-card-foreground shadow-sm p-6">
          <h3 className="text-lg font-semibold mb-2">
            {isVi ? 'Chi Tiết Sentry' : 'Sentry Details'}
          </h3>
          <div className="text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                {isVi ? 'DSN (rút gọn)' : 'DSN (truncated)'}
              </span>
              <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono max-w-[300px] truncate">
                {maskedDsn}
              </code>
            </div>
            <div className="flex justify-between pt-1">
              <span className="text-muted-foreground">
                {isVi ? 'Phiên bản phát hành' : 'Release'}
              </span>
              <span className="font-medium">
                {process.env.COMMIT_SHA || process.env.SENTRY_RELEASE || 'local'}
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
