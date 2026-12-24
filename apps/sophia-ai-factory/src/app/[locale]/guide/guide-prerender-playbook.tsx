'use client';

import { useState } from 'react';
import { Link } from '@/navigation';
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Cpu,
  FileCheck2,
  ListChecks,
} from 'lucide-react';
import { GUIDE_PRERENDER_SCENARIOS, type GuidePrerenderScenario } from '@/seed/guide';
import { GuidePrerenderReferenceTables } from './guide-prerender-reference-tables';
import { GuideWaveScenariosPanel } from './guide-wave-scenarios-panel';

interface GuidePrerenderPlaybookProps {
  readonly locale: 'vi' | 'en';
}

function getPrerequisiteStatusLabel(
  status: GuidePrerenderScenario['prerequisites'][number]['status'],
  locale: 'vi' | 'en',
): string {
  if (status === 'required') return locale === 'vi' ? 'Bắt buộc' : 'Required';
  if (status === 'optional') return locale === 'vi' ? 'Tùy chọn' : 'Optional';
  return locale === 'vi' ? 'Để trống OK' : 'Leave Blank OK';
}

function ScenarioPanel({
  activeScenario,
  locale,
}: {
  readonly activeScenario: GuidePrerenderScenario;
  readonly locale: 'vi' | 'en';
}) {
  const isVi = locale === 'vi';
  return (
    <div
      role="tabpanel"
      id={`panel-${activeScenario.id}`}
      aria-labelledby={`tab-${activeScenario.id}`}
      data-testid={`scenario-panel-${activeScenario.id}`}
      className="mt-5 rounded-xl border border-primary/30 bg-background/70 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <div className="space-y-1.5">
          <span className="inline-flex rounded-md bg-primary/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-primary">
            {activeScenario.badge[locale]}
          </span>
          <h3 className="text-base font-bold leading-snug text-foreground sm:text-lg">
            {activeScenario.title[locale]}
          </h3>
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {activeScenario.profile[locale]}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-[11px] font-semibold tabular-nums text-foreground">
          {activeScenario.costSummary[locale]}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-4">
          <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-foreground">
            <ListChecks className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>
              {isVi ? '1. Điều kiện cài đặt trước khi chạy' : '1. Settings Prerequisite Checklist'}
            </span>
          </h4>
          <ul className="mt-3 space-y-2.5 text-xs">
            {activeScenario.prerequisites.map((pre) => (
              <li key={pre.item.en} className="rounded-lg border border-border bg-background/60 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-primary">
                    {getPrerequisiteStatusLabel(pre.status, locale)}
                  </span>
                  <code className="font-mono text-[11px] text-muted-foreground">
                    {pre.location}
                  </code>
                </div>
                <p className="mt-1.5 leading-relaxed text-foreground">{pre.item[locale]}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-foreground">
            <FileCheck2 className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>
              {isVi
                ? '2. Giá trị chính xác cần điền tại /video-studio'
                : '2. Exact Field Values to Enter in /video-studio'}
            </span>
          </h4>
          <ul className="mt-3 space-y-2.5 text-xs">
            {activeScenario.studioFields.map((field) => (
              <li key={field.fieldKey} className="rounded-lg border border-border bg-background/60 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <code className="font-mono text-[11px] font-semibold text-primary">
                    {field.fieldKey}
                  </code>
                  <code className="rounded bg-muted px-2 py-0.5 font-mono text-[11px] text-foreground">
                    {field.value}
                  </code>
                </div>
                <p className="mt-1.5 leading-relaxed text-muted-foreground">{field.note[locale]}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-foreground">
            <Cpu className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>
              {isVi ? '3. Luồng thực thi Backend & Bảo vệ chi phí' : '3. Backend Execution Trace & Cost Guards'}
            </span>
          </h4>
          <ol className="mt-3 space-y-2 text-xs">
            {activeScenario.beTrace.map((trace, idx) => (
              <li
                key={trace.en}
                className="flex items-start gap-2 rounded-lg border border-border bg-background/60 p-2.5 leading-relaxed text-muted-foreground"
              >
                <span className="mt-0.5 font-mono text-[11px] font-bold text-primary">
                  0{idx + 1}
                </span>
                <span>{trace[locale]}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-4">
          <div>
            <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-foreground">
              <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>
                {isVi ? '4. Trạng thái D1 & Sản phẩm nhận được' : '4. Expected D1 State & Deliverable Action'}
              </span>
            </h4>
            <p className="mt-3 rounded-lg border border-primary/30 bg-primary/10 p-3 text-xs leading-relaxed text-foreground">
              {activeScenario.expectedOutput[locale]}
            </p>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {activeScenario.ctas.map((cta) => (
              <Link
                key={cta.href + cta.label.en}
                href={cta.href}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                <span>{cta.label[locale]}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function GuidePrerenderPlaybook({ locale }: GuidePrerenderPlaybookProps) {
  const isVi = locale === 'vi';
  const [activeId, setActiveId] = useState<GuidePrerenderScenario['id']>(
    GUIDE_PRERENDER_SCENARIOS[0].id,
  );

  const activeScenario =
    GUIDE_PRERENDER_SCENARIOS.find((scenario) => scenario.id === activeId) ??
    GUIDE_PRERENDER_SCENARIOS[0];

  return (
    <section
      id="prerender-scenario-playbook"
      data-testid="guide-prerender-playbook"
      className="mb-12 rounded-2xl border border-border bg-card p-6 sm:p-8"
    >
      <div className="border-b border-border pb-5">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
          <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {isVi
            ? 'Chuẩn Docs Xương & Tuỷ Backend · Cầm Tay Chỉ Việc Trước Khi Render'
            : 'Backend-Truth Standard Docs · Pre-Render Operator Playbook'}
        </p>
        <h2 className="mt-1.5 text-xl font-bold leading-snug text-foreground sm:text-2xl">
          {isVi
            ? '5 Tình Huống Cài Đặt Trước Khi Bấm Nút Tạo Kịch Bản & Khởi Chạy Render'
            : '5 Real-World Setup Scenarios Before Pressing Generate & Launch Render'}
        </h2>
        <p className="mt-2 max-w-3xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {isVi
            ? 'Mọi quy tắc, công thức và mã lỗi dưới đây phản ánh chính xác 100% logic Backend đang chạy thực tế trên Cloudflare Workers & D1. 6 cổng kiểm định đầu tiên chạy hoàn toàn $0.00 trước khi tiêu 1 xu API.'
            : 'Every rule, formula, and error code below mirrors live Cloudflare Workers & D1 backend logic 100%. Gates 1 through 6 execute deterministically at $0.00 before spending a single API cent.'}
        </p>
      </div>

      <div
        role="tablist"
        aria-label={isVi ? 'Chọn tình huống cài đặt trước khi render' : 'Select pre-render setup scenario'}
        className="mt-5 flex flex-wrap gap-2"
      >
        {GUIDE_PRERENDER_SCENARIOS.map((scenario) => {
          const isSelected = scenario.id === activeScenario.id;
          return (
            <button
              key={scenario.id}
              type="button"
              role="tab"
              id={`tab-${scenario.id}`}
              aria-selected={isSelected}
              aria-controls={`panel-${scenario.id}`}
              data-testid={`scenario-tab-${scenario.id}`}
              onClick={() => setActiveId(scenario.id)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-3.5 py-2 text-left text-xs font-semibold transition-colors ${
                isSelected
                  ? 'border-primary/30 bg-primary text-primary-foreground'
                  : 'border-border bg-background text-foreground hover:border-primary/50'
              }`}
            >
              <span className="font-mono text-[11px] opacity-80">{scenario.stepNumber}</span>
              <span>{scenario.shortTab[locale]}</span>
            </button>
          );
        })}
      </div>

      <ScenarioPanel activeScenario={activeScenario} locale={locale} />

      <GuideWaveScenariosPanel locale={locale} />

      <GuidePrerenderReferenceTables locale={locale} />
    </section>
  );
}
