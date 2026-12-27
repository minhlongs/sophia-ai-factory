'use client';

/**
 * Value-First B2B SaaS Stack Vault & Price-Drift Watchdog Capture Card.
 *
 * Sibling component mounted below `<GeoDeterministicRoiCalculator />` on
 * `/[locale]/review/[slug]` and `/[locale]/compare/[slug]`.
 *
 * Zen Design OS V2.1.0 (DS-MKT-01) compliant:
 * - Semantic tokens only (zero raw hex, zero violet-to-cyan gradients, zero popups/modals)
 * - Ad-Param Anti-Cloaking Invariance: initial SSR & CSR DOM is 100% identical regardless
 *   of `?gclid=` or `?utm_medium=cpc` (query params are read only on explicit user click)
 * - `min-h-[44px]` touch targets, explicit `<label htmlFor>`, 4-state async CTA
 *   (Idle, Loading, Success with clickable `/s/<scenarioId>`, inline `role="alert"` Error)
 * - JetBrains Mono strictly for scenario IDs / permalink paths
 *
 * @module components/geo/geo-b2b-stack-vault-card
 */

import { useState, type FormEvent } from 'react';
import {
  resolveSaasRoiPreset,
  type GeoLocale,
  type RoiUsageMode,
} from '@/tree/affiliate/geo-landing';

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
  readonly leadTier?: string;
  readonly emailDispatched?: boolean;
  readonly doubleOptInRequired?: boolean;
  readonly error?: string;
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

export function GeoB2bStackVaultCard(props: GeoB2bStackVaultCardProps) {
  const isVi = props.locale === 'vi';
  const preset = resolveSaasRoiPreset(props.slug);
  const emailInputId = `b2b-vault-email-${props.mode}-${props.slug}`;
  const watchCheckboxId = `b2b-vault-watchdog-${props.mode}-${props.slug}`;

  const [email, setEmail] = useState('');
  const [watchPriceDrift, setWatchPriceDrift] = useState(true);
  const [status, setStatus] = useState<SubmitStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<{
    readonly scenarioId: string;
    readonly permalinkPath: string;
    readonly emailDispatched: boolean;
    readonly doubleOptInRequired: boolean;
  } | null>(null);

  async function submitCapture(includeEmail: boolean) {
    setErrorMessage(null);
    const trimmedEmail = email.trim();
    if (includeEmail && !trimmedEmail) {
      setStatus('error');
      setErrorMessage(
        isVi
          ? 'Vui lòng nhập email công việc để nhận báo cáo TCO và kích hoạt cảnh báo giá.'
          : 'Please enter your work email to receive the TCO report and activate price-drift alerts.',
      );
      return;
    }

    setStatus(includeEmail ? 'loading_email' : 'loading_link');
    try {
      const response = await fetch('/api/geo/b2b-vault/capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: props.slug,
          mode: props.mode,
          locale: props.locale,
          monthlyUnits: props.defaultMonthlyUnits ?? preset.defaultUnits,
          teamSeats: props.defaultTeamSeats ?? 3,
          hourlyLaborRateCents: props.defaultHourlyLaborRateCents ?? 3_500,
          usageMode: props.defaultUsageMode ?? 'scheduled_recurring',
          email: includeEmail ? trimmedEmail : undefined,
          watchPriceDrift,
          trafficQuerySnapshot: collectTrafficQuerySnapshot(),
          creatorRef: props.creatorRef ?? undefined,
        }),
      });

      const payload = (await response.json()) as CaptureApiResponse;
      if (!response.ok || !payload.ok || !payload.scenarioId || !payload.permalinkPath) {
        setStatus('error');
        setErrorMessage(
          payload.error ||
            (isVi
              ? 'Không thể lưu kịch bản lúc này. Vui lòng thử lại.'
              : 'Unable to save this scenario right now. Please try again.'),
        );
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
      setErrorMessage(
        isVi
          ? 'Kết nối bị gián đoạn. Vui lòng thử lại sau giây lát.'
          : 'Network error while saving your scenario. Please try again.',
      );
    }
  }

  function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void submitCapture(true);
  }

  const isLoading = status === 'loading_email' || status === 'loading_link';

  return (
    <section
      aria-label={
        isVi
          ? 'Lưu Báo Cáo TCO & Cảnh Báo Biến Động Giá SaaS'
          : 'Save Board-Ready TCO Permalink & Price-Drift Watchdog'
      }
      className="rounded-2xl border border-border bg-card p-6 space-y-4"
    >
      <div className="space-y-1.5">
        <span className="inline-flex items-center rounded-full border border-border bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
          {isVi ? 'B2B STACK VAULT • $0 PERMALINK & WATCHDOG' : 'B2B STACK VAULT • $0 PERMALINK & WATCHDOG'}
        </span>
        <h2 className="text-lg font-bold tracking-tight text-foreground">
          {isVi
            ? `Lưu Link Báo Cáo TCO ${props.brandName} & Bật Cảnh Báo Biến Động Giá 24/7`
            : `Save Board-Ready ${props.brandName} TCO Permalink & Enable 24/7 Price-Drift Alerts`}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {isVi
            ? 'Tạo liên kết chia sẻ nội bộ (/s/...) hoàn toàn miễn phí không cần email, hoặc gửi báo cáo TCO kèm quyền mở khóa ưu đãi đối tác xác minh qua email công việc.'
            : 'Generate a shareable internal TCO permalink (/s/...) with zero email required, or send the report to your work email to unlock 24/7 pricing alerts and verified partner perks.'}
        </p>
      </div>

      <form onSubmit={handleFormSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor={emailInputId} className="block text-xs font-semibold text-foreground">
            {isVi ? 'Email công việc (Work Email)' : 'Work Email Address'}
          </label>
          <input
            id={emailInputId}
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={isVi ? 'ban@congty.com' : 'you@company.com'}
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
          <span>
            {isVi
              ? 'Kích hoạt 24/7 Price & Terms-Drift Watchdog (zai sentinel) — báo ngay khi nhà cung cấp đổi giá hoặc giảm ưu đãi.'
              : 'Enable 24/7 Price & Terms-Drift Watchdog (zai sentinel) — alert me when pricing or partner terms change.'}
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={isLoading}
            aria-busy={status === 'loading_email'}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm disabled:opacity-60"
          >
            {status === 'loading_email'
              ? isVi
                ? 'Đang gửi báo cáo TCO...'
                : 'Sending TCO Report...'
              : isVi
                ? 'Gửi Báo Cáo TCO & Mở Khóa Stack Watchdog'
                : 'Email TCO Report & Unlock Stack Watchdog'}
          </button>

          <button
            type="button"
            disabled={isLoading}
            aria-busy={status === 'loading_link'}
            onClick={() => void submitCapture(false)}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-60"
          >
            {status === 'loading_link'
              ? isVi
                ? 'Đang tạo link...'
                : 'Generating Link...'
              : isVi
                ? 'Tạo Link Chia Sẻ ($0, Không Cần Email)'
                : 'Generate Shareable Link ($0, No Email)'}
          </button>
        </div>

        {status === 'error' && errorMessage ? (
          <div
            role="alert"
            className="rounded-xl border border-destructive/40 bg-muted px-4 py-3 text-xs font-medium text-destructive"
          >
            {errorMessage}
          </div>
        ) : null}

        {status === 'success' && result ? (
          <div
            role="status"
            className="rounded-xl border border-primary/40 bg-muted p-4 space-y-2 text-xs text-foreground"
          >
            <p className="font-semibold">
              {isVi
                ? 'Đã lưu kịch bản TCO thành công!'
                : 'Board-Ready TCO Scenario Saved!'}
            </p>
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground">
                {isVi ? 'Permalink:' : 'Permalink:'}
              </span>
              <a
                href={result.permalinkPath}
                className="font-mono font-semibold text-primary underline underline-offset-4"
              >
                {result.permalinkPath}
              </a>
            </p>
            {result.emailDispatched && result.doubleOptInRequired ? (
              <p className="text-muted-foreground">
                {isVi
                  ? 'Kiểm tra hộp thư để xác nhận Double Opt-In (1 chạm) và kích hoạt 24/7 Price-Drift Alerts. Hủy đăng ký 1 chạm bất kỳ lúc nào.'
                  : 'Check your inbox to confirm Double Opt-In and activate 24/7 Price-Drift Alerts. 1-click unsubscribe included on every email.'}
              </p>
            ) : null}
          </div>
        ) : null}
      </form>
    </section>
  );
}
