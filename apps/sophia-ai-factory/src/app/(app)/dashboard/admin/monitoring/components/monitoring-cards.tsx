import { redactSentryDsn } from '@/components/stitch/v2/a23/a23-contract';
import { StatusPill } from './status-pill';
import { MonitoringDetailCards } from './monitoring-detail-cards';

interface MonitoringCardsProps {
  isVi: boolean;
  sentryOk: boolean;
  sentryDsn: string;
  honeycombKeyOk: boolean;
  honeycombDataset: string;
  sampleRate: string;
}

function getMonitoringCardLabels(isVi: boolean) {
  return {
    dsn: isVi ? 'Mã kết nối (DSN)' : 'DSN',
    notSet: isVi ? 'Chưa cấu hình' : 'Not set',
    configured: isVi ? 'Đã cấu hình' : 'Configured',
    environment: isVi ? 'Môi trường' : 'Environment',
    unknownEnv: isVi ? 'không xác định' : 'unknown',
    tracesSampleRate: isVi ? 'Tỉ lệ lấy mẫu theo dõi' : 'Traces Sample Rate',
    dataset: isVi ? 'Tập dữ liệu' : 'Dataset',
    samplingRate: isVi ? 'Tỉ lệ lấy mẫu' : 'Sampling Rate',
    apiKey: isVi ? 'Khóa kết nối' : 'API Key',
    service: isVi ? 'Dịch vụ' : 'Service',
  };
}

export function MonitoringCards({
  isVi,
  sentryOk,
  sentryDsn,
  honeycombKeyOk,
  honeycombDataset,
  sampleRate,
}: MonitoringCardsProps) {
  const labels = getMonitoringCardLabels(isVi);
  const maskedSentryDsn = redactSentryDsn(sentryDsn);

  return (
    <>
      <div className="grid gap-6 md:grid-cols-2">
        {/* Sentry Status Card */}
        <div className="rounded-lg border border-border bg-card text-card-foreground shadow-sm">
          <div className="flex items-center justify-between p-6 pb-3">
            <h3 className="text-lg font-semibold">Sentry</h3>
            <StatusPill ok={sentryOk} isVi={isVi} />
          </div>
          <div className="px-6 pb-6 space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{labels.dsn}</span>
              <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono max-w-[200px] truncate">
                {sentryOk ? maskedSentryDsn : labels.notSet}
              </code>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{labels.environment}</span>
              <span className="font-medium">{process.env.NODE_ENV ?? labels.unknownEnv}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{labels.tracesSampleRate}</span>
              <span className="font-medium">
                {process.env.NODE_ENV === 'production' ? '0.05 (5%)' : '1.0 (100%)'}
              </span>
            </div>
          </div>
        </div>

        {/* OTEL / Honeycomb Status Card */}
        <div className="rounded-lg border border-border bg-card text-card-foreground shadow-sm">
          <div className="flex items-center justify-between p-6 pb-3">
            <h3 className="text-lg font-semibold">OpenTelemetry (Honeycomb)</h3>
            <StatusPill ok={honeycombKeyOk} isVi={isVi} />
          </div>
          <div className="px-6 pb-6 space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{labels.dataset}</span>
              <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono">
                {honeycombDataset}
              </code>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{labels.samplingRate}</span>
              <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono">
                {sampleRate}
              </code>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{labels.apiKey}</span>
              <span className="font-medium">
                {honeycombKeyOk ? labels.configured : labels.notSet}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{labels.service}</span>
              <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-mono">
                {process.env.OTEL_SERVICE_NAME || 'sophia-api'}
              </code>
            </div>
          </div>
        </div>
      </div>

      <MonitoringDetailCards
        isVi={isVi}
        sentryOk={sentryOk}
        sentryDsn={sentryDsn}
      />
    </>
  );
}
