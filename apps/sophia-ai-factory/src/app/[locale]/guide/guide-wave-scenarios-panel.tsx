'use client';

import { useState } from 'react';
import { Link } from '@/navigation';
import { ArrowRight, CheckCircle2, Compass, Layers, SlidersHorizontal } from 'lucide-react';
import { WAVE_OPERATOR_SCENARIOS, type WaveOperatorScenario } from './guide-wave-operator-scenarios';

interface GuideWaveScenariosPanelProps {
  readonly locale: 'vi' | 'en';
}

export function GuideWaveScenariosPanel({ locale }: GuideWaveScenariosPanelProps) {
  const isVi = locale === 'vi';
  const [activeId, setActiveId] = useState<WaveOperatorScenario['id']>(
    WAVE_OPERATOR_SCENARIOS[0].id,
  );

  const active =
    WAVE_OPERATOR_SCENARIOS.find((item) => item.id === activeId) ?? WAVE_OPERATOR_SCENARIOS[0];

  return (
    <div
      id="hand-holding-operator-scenarios"
      data-testid="guide-wave-operator-scenarios"
      className="mt-8 rounded-xl border border-primary/25 bg-primary/5 p-5 sm:p-6"
    >
      <div className="border-b border-border pb-4">
        <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          {isVi
            ? 'Kịch Bản Cầm Tay Chỉ Việc · 4-Tab Video Studio, 12 Ngôn Ngữ & 5-Gate Viral'
            : 'Scenario-by-Scenario Hand-Holding Playbooks · 4-Tab Studio, 12 Languages & 5-Gate Viral'}
        </p>
        <h3 className="mt-1 text-base font-bold leading-snug text-foreground sm:text-lg">
          {isVi
            ? '6 Kịch Bản Vận Hành Thực Chiến (A → F) Theo Chuẩn Nền Tảng Mới Nhất'
            : '6 End-to-End Operator Playbooks (Scenarios A → F)'}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {isVi
            ? 'Chọn đúng mục tiêu bên dưới để xem từng bước thao tác cụ thể trên 4-Tab /video-studio, tham số chuẩn và sản phẩm đầu ra.'
            : 'Select your current operating goal below for step-by-step instructions across the 4-Tab /video-studio cockpit, exact parameters, and deliverables.'}
        </p>
      </div>

      <div
        role="tablist"
        aria-label={isVi ? 'Chọn kịch bản vận hành A đến F' : 'Select operator playbook scenario A to F'}
        className="mt-4 flex flex-wrap gap-2"
      >
        {WAVE_OPERATOR_SCENARIOS.map((scenario) => {
          const isSelected = scenario.id === active.id;
          return (
            <button
              key={scenario.id}
              type="button"
              role="tab"
              id={`wave-tab-${scenario.id}`}
              aria-selected={isSelected}
              aria-controls={`wave-panel-${scenario.id}`}
              data-testid={`wave-scenario-tab-${scenario.id}`}
              onClick={() => setActiveId(scenario.id)}
              className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-3.5 py-2 text-left text-xs font-semibold transition-colors ${
                isSelected
                  ? 'border-primary/30 bg-primary text-primary-foreground'
                  : 'border-border bg-card text-foreground hover:border-primary/50'
              }`}
            >
              <span className="font-mono text-[11px] opacity-85">{scenario.code}</span>
              <span>{scenario.shortTab[locale]}</span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`wave-panel-${active.id}`}
        aria-labelledby={`wave-tab-${active.id}`}
        data-testid={`wave-scenario-panel-${active.id}`}
        className="mt-4 rounded-xl border border-border bg-card p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
          <div className="space-y-1">
            <span className="inline-flex rounded-md bg-primary/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-primary">
              {active.badge[locale]}
            </span>
            <h4 className="text-sm font-bold leading-snug text-foreground sm:text-base">
              {active.title[locale]}
            </h4>
            <p className="text-xs leading-relaxed text-muted-foreground">{active.goal[locale]}</p>
          </div>
          <div className="flex flex-col items-end gap-1.5 text-right">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-foreground">
              {active.costBadge[locale]}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-primary">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              {active.studioTab[locale]}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-border bg-background/60 p-4">
            <h5 className="text-xs font-bold uppercase tracking-wide text-foreground">
              {isVi ? 'Các bước thao tác chi tiết' : 'Step-by-Step Operator Actions'}
            </h5>
            <ol className="mt-2.5 space-y-2 text-xs">
              {active.steps.map((step, idx) => (
                <li key={step.en} className="flex items-start gap-2 leading-relaxed text-muted-foreground">
                  <span className="mt-0.5 font-mono text-[11px] font-bold text-primary">
                    0{idx + 1}
                  </span>
                  <span>{step[locale]}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-background/60 p-4">
            <div>
              <h5 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-foreground">
                <SlidersHorizontal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>{isVi ? 'Tham số chuẩn & Đầu ra' : 'Exact Parameters & Deliverable'}</span>
              </h5>
              <ul className="mt-2.5 space-y-2 text-xs">
                {active.exactSettings.map((setting) => (
                  <li key={setting.key} className="rounded-md border border-border bg-card p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <code className="font-mono text-[11px] font-semibold text-primary">
                        {setting.key}
                      </code>
                      <code className="rounded bg-muted px-2 py-0.5 font-mono text-[11px] text-foreground">
                        {setting.value}
                      </code>
                    </div>
                    <p className="mt-1 leading-relaxed text-muted-foreground">
                      {setting.note[locale]}
                    </p>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex items-start gap-2 rounded-md border border-primary/25 bg-primary/10 p-2.5 text-xs leading-relaxed text-foreground">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>{active.deliverable[locale]}</span>
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {active.ctas.map((cta) => (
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
    </div>
  );
}
