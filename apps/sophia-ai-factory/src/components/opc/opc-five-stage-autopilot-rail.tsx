/**
 * Shared 5-Stage One-Person Company (OPC) Autopilot Stepper Rail.
 *
 * Maps every Web workspace route 1-to-1 with its ZAi MASTER CLI equivalent
 * under Zen Design OS V2.1.0 (`DS-MKT-01`) semantic tokens & >= 44px touch targets.
 *
 * @module components/opc/opc-five-stage-autopilot-rail
 */

import React from 'react';
import Link from 'next/link';

export type OpcAutopilotStage = 1 | 2 | 3 | 4 | 5;

export interface OpcFiveStageAutopilotRailProps {
  readonly locale: 'vi' | 'en';
  readonly activeStage: OpcAutopilotStage;
  readonly className?: string;
}

interface StageDescriptor {
  readonly stage: OpcAutopilotStage;
  readonly labelVi: string;
  readonly labelEn: string;
  readonly href: string;
  readonly cliBadge: string;
}

const OPC_STAGES: readonly StageDescriptor[] = [
  {
    stage: 1,
    labelVi: '01 · Khóa ICP & Kèo',
    labelEn: '01 · Lock ICP & Deal',
    href: '/video-studio',
    cliBadge: '/zai-play',
  },
  {
    stage: 2,
    labelVi: '02 · Đúc Gói 4K (1 Dài + 3 Ngắn)',
    labelEn: '02 · Produce 4K Pack',
    href: '/video-studio',
    cliBadge: '/zai-atoz',
  },
  {
    stage: 3,
    labelVi: '03 · Duyệt Exit-7 & Lên Sóng',
    labelEn: '03 · Approve & Publish',
    href: '/dashboard/approvals',
    cliBadge: '[A] / Option+A',
  },
  {
    stage: 4,
    labelVi: '04 · Tuần Tra Hậu Kỳ & GBrain',
    labelEn: '04 · Post-Publish Patrol',
    href: '/dashboard/youtube/analytics',
    cliBadge: '/zai-opc patrol',
  },
  {
    stage: 5,
    labelVi: '05 · Kho Tệp B2B & Thu USD',
    labelEn: '05 · Owned Vault & USD',
    href: '/dashboard/monetization',
    cliBadge: '/zai-opc brief',
  },
];

export function OpcFiveStageAutopilotRail({
  locale,
  activeStage,
  className = '',
}: OpcFiveStageAutopilotRailProps) {
  const isVi = locale === 'vi';

  return (
    <nav
      aria-label={
        isVi
          ? 'Lộ trình 5 chặng tự vận hành OPC (Web & CLI đồng bộ 1-1)'
          : '5-Stage OPC Autopilot Rail (Web & CLI 1-to-1 map)'
      }
      data-testid="opc-five-stage-autopilot-rail"
      data-active-stage={String(activeStage)}
      className={`rounded-2xl border border-border bg-card p-3 sm:p-4 shadow-sm ${className}`.trim()}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {isVi
            ? 'Vòng Lặp Tự Vận Hành OPC 5 Chặng · Web Không Code ↔ Buồng Lái CLI'
            : '5-Stage One-Person Company Autopilot · Web No-Code ↔ CLI War-Room'}
        </p>
        <span className="rounded-full border border-border bg-muted/50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
          {isVi ? `Chặng ${activeStage}/5` : `Stage ${activeStage}/5`}
        </span>
      </div>

      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {OPC_STAGES.map((item) => {
          const isCurrent = item.stage === activeStage;
          const isCompleted = item.stage < activeStage;
          const cardStateClass = isCurrent
            ? 'border-primary bg-primary/10 text-foreground ring-1 ring-primary/40'
            : isCompleted
              ? 'border-border bg-muted/40 text-foreground hover:bg-muted/70'
              : 'border-border/70 bg-background text-muted-foreground hover:border-border hover:text-foreground';

          return (
            <li key={item.stage} className="min-w-0">
              <Link
                href={`/${locale}${item.href}`}
                aria-current={isCurrent ? 'step' : undefined}
                className={`flex min-h-[44px] flex-col justify-between gap-1.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${cardStateClass}`}
              >
                <span className="truncate text-xs font-semibold leading-snug">
                  {isVi ? item.labelVi : item.labelEn}
                </span>
                <span
                  className={`inline-flex w-fit items-center rounded-md px-1.5 py-0.5 font-mono text-[11px] leading-none ${
                    isCurrent
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {item.cliBadge}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
