'use client';

/**
 * Value-First B2B SaaS Stack Vault & Price-Drift Watchdog Capture Card.
 *
 * Zen Design OS V2.1.0 (DS-MKT-01) compliant: semantic tokens only, Ad-Param
 * Anti-Cloaking Invariance, `min-h-[44px]` touch targets, explicit `<label htmlFor>`,
 * 4-state async CTA, and JetBrains Mono strictly for scenario IDs / permalink paths.
 *
 * @module components/geo/geo-b2b-stack-vault-card
 */

import { useEffect, useState, type FormEvent } from 'react';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import {
  resolveSaasRoiPreset,
  type GeoLocale,
  type RoiUsageMode,
} from '@/tree/affiliate/geo-landing';
import {
  GEO_ROI_STATE_EVENT,
  type GeoRoiStateEventDetail,
} from './geo-roi-state-sync';

export interface GeoB2bStackVaultCardProps {
  readonly slug: string;
  readonly brandName: string;
  readonly mode: 'review' | 'compare';
  readonly locale: GeoLocale;
  readonly defaultMonthlyUnits?: number;
  readonly defaultTeamSeats?: number;
  readonly defaultHourlyLaborRateCents?: number;
  readonly defaultUsageMode?: RoiUsageMode;
  readonly creatorRef?: string | null;
}

type SubmitStatus = 'idle' | 'loading_link' | 'loading_email' | 'success' | 'error';

interface CaptureApiResponse {
  readonly ok: boolean;
  readonly scenarioId?: string;
  readonly permalinkPath?: string;
  readonly emailDispatched?: boolean;
  readonly doubleOptInRequired?: boolean;
  readonly error?: string;
}

interface CaptureResultState {
  readonly scenarioId: string;
  readonly permalinkPath: string;
  readonly emailDispatched: boolean;
  readonly doubleOptInRequired: boolean;
}

function collectTrafficQuerySnapshot(): Record<string, string> | undefined {
  if (typeof window === 'undefined') return undefined;
  const params = new URLSearchParams(window.location.search);
  const snapshot: Record<string, string> = {};
  for (const key of ['gclid', 'msclkid', 'fbclid', 'gbraid', 'wbraid', 'utm_medium', 'utm_source', 'src']) {
    const val = params.get(key);
    if (val) snapshot[key] = val;
  }
  return Object.keys(snapshot).length > 0 ? snapshot : undefined;
}

function getVaultCardCopy(isVi: boolean, brandName: string) {
  return isVi
    ? {
        ariaLabel: 'Lưu Báo Cáo TCO & Cảnh Báo Biến Động Giá SaaS',
        heading: `Lưu Link Báo Cáo TCO ${brandName} & Bật Cảnh Báo Biến Động Giá 24/7`,
        description:
          'Tạo liên kết chia sẻ nội bộ (/s/...) hoàn toàn miễn phí không cần email, hoặc gửi báo cáo TCO kèm quyền mở khóa ưu đãi đối tác xác minh qua email công việc.',
        emailLabel: 'Email công việc (Work Email)',
        emailPlaceholder: 'ban@congty.com',
        watchdogLabel:
          'Kích hoạt 24/7 Price & Terms-Drift Watchdog (zai sentinel) — báo ngay khi nhà cung cấp đổi giá hoặc giảm ưu đãi.',
        emailCtaIdle: 'Gửi Báo Cáo TCO & Mở Khóa Stack Watchdog',
        emailCtaLoading: 'Đang gửi báo cáo TCO...',
        linkCtaIdle: 'Tạo Link Chia Sẻ ($0, Không Cần Email)',
        linkCtaLoading: 'Đang tạo link...',
        missingEmailError: 'Vui lòng nhập email công việc để nhận báo cáo TCO và kích hoạt cảnh báo giá.',
        genericError: 'Không thể lưu kịch bản lúc này. Vui lòng thử lại.',
        networkError: 'Kết nối bị gián đoạn. Vui lòng thử lại sau giây lát.',
        successTitle: 'Đã lưu kịch bản TCO thành công!',
        doubleOptInNote:
          'Kiểm tra hộp thư để xác nhận Double Opt-In (1 chạm) và kích hoạt 24/7 Price-Drift Alerts. Hủy đăng ký 1 chạm bất kỳ lúc nào.',
      }
    : {
        ariaLabel: 'Save Board-Ready TCO Permalink & Price-Drift Watchdog',
        heading: `Save Board-Ready ${brandName} TCO Permalink & Enable 24/7 Price-Drift Alerts`,
        description:
          'Generate a shareable internal TCO permalink (/s/...) with zero email required, or send the report to your work email to unlock 24/7 pricing alerts and verified partner perks.',
        emailLabel: 'Work Email Address',
        emailPlaceholder: 'you@company.com',
        watchdogLabel:
          'Enable 24/7 Price & Terms-Drift Watchdog (zai sentinel) — alert me when pricing or partner terms change.',
        emailCtaIdle: 'Email TCO Report & Unlock Stack Watchdog',
        emailCtaLoading: 'Sending TCO Report...',
        linkCtaIdle: 'Generate Shareable Link ($0, No Email)',
        linkCtaLoading: 'Generating Link...',
        missingEmailError:
          'Please enter your work email to receive the TCO report and activate price-drift alerts.',
        genericError: 'Unable to save this scenario right now. Please try again.',
        networkError: 'Network error while saving your scenario. Please try again.',
        successTitle: 'Board-Ready TCO Scenario Saved!',
        doubleOptInNote:
          'Check your inbox to confirm Double Opt-In and activate 24/7 Price-Drift Alerts. 1-click unsubscribe included on every email.',
      };
}

function VaultCardFeedback({
  status,
  errorMessage,
  result,
  successTitle,
  doubleOptInNote,
}: {
  readonly status: SubmitStatus;
  readonly errorMessage: string | null;
  readonly result: CaptureResultState | null;
  readonly successTitle: string;
  readonly doubleOptInNote: string;
}) {
  if (status === 'error' && errorMessage) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-destructive/40 bg-muted px-4 py-3 text-xs font-medium text-destructive"
      >
        {errorMessage}
      </div>
    );
  }
  if (status !== 'success' || !result) return null;
  return (
    <div
      role="status"
      className="rounded-xl border border-primary/40 bg-muted p-4 space-y-2 text-xs text-foreground"
    >
      <p className="font-semibold">{successTitle}</p>
      <p className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground">Permalink:</span>
        <a
          href={result.permalinkPath}
          className="font-mono font-semibold text-primary underline underline-offset-4"
        >
          {result.permalinkPath}
        </a>
      </p>
      {result.emailDispatched && result.doubleOptInRequired ? (
        <p className="text-muted-foreground">{doubleOptInNote}</p>
      ) : null}
    </div>
  );
}

export function GeoB2bStackVaultCard(props: GeoB2bStackVaultCardProps) {
  const copy = getVaultCardCopy(props.locale === 'vi', props.brandName);
  const preset = resolveSaasRoiPreset(props.slug);
  const emailInputId = `b2b-vault-email-${props.mode}-${props.slug}`;
  const watchCheckboxId = `b2b-vault-watchdog-${props.mode}-${props.slug}`;

  const [email, setEmail] = useState('');
  const [watchPriceDrift, setWatchPriceDrift] = useState(true);
  const [monthlyUnits, setMonthlyUnits] = useState(
    props.defaultMonthlyUnits ?? preset.defaultUnits,
  );
  const [teamSeats, setTeamSeats] = useState(props.defaultTeamSeats ?? 3);
  const [hourlyLaborRateCents, setHourlyLaborRateCents] = useState(
    props.defaultHourlyLaborRateCents ?? 3_500,
  );
  const [usageMode, setUsageMode] = useState<RoiUsageMode>(
    props.defaultUsageMode ?? 'scheduled_recurring',
  );
  const [status, setStatus] = useState<SubmitStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<CaptureResultState | null>(null);

  useEffect(() => {
    const onRoiState = (event: Event) => {
      const detail = (event as CustomEvent<GeoRoiStateEventDetail>).detail;
      if (!detail || detail.slug !== props.slug || detail.mode !== props.mode) return;
      setMonthlyUnits(detail.monthlyUnits);
      setTeamSeats(detail.teamSeats);
      setHourlyLaborRateCents(detail.hourlyLaborRateCents);
      setUsageMode(detail.usageMode);
    };
    window.addEventListener(GEO_ROI_STATE_EVENT, onRoiState);
    return () => window.removeEventListener(GEO_ROI_STATE_EVENT, onRoiState);
  }, [props.slug, props.mode]);

  async function submitCapture(includeEmail: boolean) {
    setErrorMessage(null);
    const trimmedEmail = email.trim();
    if (includeEmail && !trimmedEmail) {
      setStatus('error');
      setErrorMessage(copy.missingEmailError);
      return;
    }

    setStatus(includeEmail ? 'loading_email' : 'loading_link');
    try {
      const response = await fetch('/api/geo/b2b-vault/capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
        body: JSON.stringify({
          slug: props.slug,
          mode: props.mode,
          locale: props.locale,
          monthlyUnits,
          teamSeats,
          hourlyLaborRateCents,
          usageMode,
          email: includeEmail ? trimmedEmail : undefined,
          watchPriceDrift,
          trafficQuerySnapshot: collectTrafficQuerySnapshot(),
          creatorRef: props.creatorRef ?? undefined,
        }),
      });

      const payload = (await response.json()) as CaptureApiResponse;
      if (!response.ok || !payload.ok || !payload.scenarioId || !payload.permalinkPath) {
        setStatus('error');
        setErrorMessage(payload.error || copy.genericError);
        return;
      }

      setResult({
        scenarioId: payload.scenarioId,
        permalinkPath: payload.permalinkPath,
        emailDispatched: Boolean(payload.emailDispatched),
        doubleOptInRequired: Boolean(payload.doubleOptInRequired),
      });
      setStatus('success');
    } catch {
      setStatus('error');
      setErrorMessage(copy.networkError);
    }
  }

  function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void submitCapture(true);
  }

  const isLoading = status === 'loading_email' || status === 'loading_link';

  return (
    <section aria-label={copy.ariaLabel} className="rounded-2xl border border-border bg-card p-6 space-y-4">
      <div className="space-y-1.5">
        <span className="inline-flex items-center rounded-full border border-border bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
          B2B STACK VAULT • $0 PERMALINK &amp; WATCHDOG
        </span>
        <h2 className="text-lg font-bold tracking-tight text-foreground">{copy.heading}</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{copy.description}</p>
      </div>

      <form onSubmit={handleFormSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor={emailInputId} className="block text-xs font-semibold text-foreground">
            {copy.emailLabel}
          </label>
          <input
            id={emailInputId}
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={copy.emailPlaceholder}
            disabled={isLoading}
            className="min-h-[44px] w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <label
          htmlFor={watchCheckboxId}
          className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-border bg-muted px-3.5 py-2 text-xs text-foreground"
        >
          <input
            id={watchCheckboxId}
            type="checkbox"
            checked={watchPriceDrift}
            onChange={(e) => setWatchPriceDrift(e.target.checked)}
            disabled={isLoading}
            className="h-4 w-4 accent-primary"
          />
          <span>{copy.watchdogLabel}</span>
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={isLoading}
            aria-busy={status === 'loading_email'}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm disabled:opacity-60"
          >
            {status === 'loading_email' ? copy.emailCtaLoading : copy.emailCtaIdle}
          </button>
          <button
            type="button"
            disabled={isLoading}
            aria-busy={status === 'loading_link'}
            onClick={() => void submitCapture(false)}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-60"
          >
            {status === 'loading_link' ? copy.linkCtaLoading : copy.linkCtaIdle}
          </button>
        </div>

        <VaultCardFeedback
          status={status}
          errorMessage={errorMessage}
          result={result}
          successTitle={copy.successTitle}
          doubleOptInNote={copy.doubleOptInNote}
        />
      </form>
    </section>
  );
}
