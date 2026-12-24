import {
  getSentryDsn,
  getHoneycombDataset,
  getOtelSampleRate,
  hasHoneycombApiKey,
  hasSentryDsn,
} from './monitoring-env';
import { MonitoringCards } from './monitoring-cards';

export function MonitoringDashboardView({ locale }: { locale?: string }): React.JSX.Element {
  const isVi = (locale ?? 'vi').startsWith('vi');
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">
          {isVi ? 'Giám Sát Hệ Thống' : 'System Monitoring'}
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          {isVi
            ? 'Trạng thái cấu hình Sentry và OpenTelemetry'
            : 'Sentry and OpenTelemetry configuration status'}
        </p>
      </div>

      <MonitoringCards
        isVi={isVi}
        sentryOk={hasSentryDsn()}
        sentryDsn={getSentryDsn()}
        honeycombKeyOk={hasHoneycombApiKey()}
        honeycombDataset={getHoneycombDataset()}
        sampleRate={getOtelSampleRate()}
      />
    </div>
  );
}
