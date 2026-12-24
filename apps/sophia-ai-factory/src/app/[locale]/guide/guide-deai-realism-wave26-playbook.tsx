'use client';

/**
 * Bilingual VN+EN Wave-26 De-AI Realism Operator Playbook (Zen Design OS V2.1.0 / DS-MKT-01).
 * Zero raw hex/rgb/hsl colors; Google Sans Flex UI + JetBrains Mono technical tags; >= 44px touch targets.
 * @module app/[locale]/guide/guide-deai-realism-wave26-playbook
 */

import React, { useState } from 'react';
import { CheckCircle2, Circle, Layers, ShieldCheck, Sparkles } from 'lucide-react';

export interface GuideDeAiRealismWave26PlaybookProps {
  readonly locale: 'vi' | 'en';
}

interface DeAiChecklistCard {
  readonly id: string;
  readonly stepNumber: string;
  readonly tag: string;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly summaryVi: string;
  readonly summaryEn: string;
  readonly pointsVi: readonly string[];
  readonly pointsEn: readonly string[];
}

const CHECKLIST_CARDS: readonly DeAiChecklistCard[] = [
  {
    id: 'voice-room-tone',
    stepNumber: '01',
    tag: 'Eleven v4 Turbo · -36 dBFS · MiniMax 2.6',
    titleVi: 'Checklist 4 Tầng Giọng AI & Room-Tone Khử Mùi AI',
    titleEn: '4-Tier AI Voice & Room-Tone De-AI Checklist',
    summaryVi: 'Loại bỏ cảm giác phòng thu vô trùng bằng nền âm phòng tự nhiên và nâng cấp mô hình giọng trước hạn cuối năm.',
    summaryEn: 'Eliminate sterile studio sheen with natural room ambiance and migrate voice engines ahead of deprecation.',
    pointsVi: [
      'Ưu tiên Infinity Voices hoặc Eleven v4 Turbo trước mốc 31/12/2026 để giữ nhịp thở và ngữ điệu tự nhiên.',
      'Trộn nền Room Tone chuẩn -36 dBFS xuyên suốt track thoại; bật cờ english_normalization trên MiniMax 2.6 cho thuật ngữ SaaS.',
      'Dự phòng linh hoạt Fish Audio S3 Pro hoặc Cartesia Sonic 3.6 khi cần độ trễ thấp hoặc giọng bản địa.',
    ],
    pointsEn: [
      'Migrate to Infinity Voices or Eleven v4 Turbo before 31/12/2026 for natural breath cadence and inflection.',
      'Layer -36 dBFS Room Tone under narration and enable MiniMax 2.6 english_normalization for crisp SaaS terminology.',
      'Keep Fish Audio S3 Pro or Cartesia Sonic 3.6 as optional low-latency / accent fallbacks.',
    ],
  },
  {
    id: 'voc-hooks-routing',
    stepNumber: '02',
    tag: 'Live VoC · 1-Body × 5–7 Hooks · 1:1 vs 9:16',
    titleVi: 'Live VoC -> 1-Body × 5–7 Hooks & Định Tuyến LinkedIn 1:1',
    titleEn: 'Live VoC -> 1-Body × 5–7 Hooks & B2B LinkedIn 1:1 Routing',
    summaryVi: 'Lấy nguyên văn nỗi đau khách hàng thật làm 3 giây mở đầu, nhân bản hook trên 1 thân video và tách khung hình theo kênh.',
    summaryEn: 'Anchor the opening 3 seconds in verbatim buyer phrases, multiply hooks around one proven body, and route ratios by channel.',
    pointsVi: [
      'Trích câu chữ thật từ Reddit/TikTok VoC để dựng 3s Hook Stack — giữ 1 phần thân video và thử nghiệm 5–7 mở bài.',
      'Xuất khung hình vuông 1:1 cho B2B LinkedIn Paid Ads và giữ 9:16 dọc cho kênh Organic Reels/Shorts/TikTok.',
    ],
    pointsEn: [
      'Mine verbatim Reddit/TikTok customer phrases for the 3s Hook Stack — reuse 1 proven body across 5–7 hooks.',
      'Route 1:1 square cuts to B2B LinkedIn Paid Ads and 9:16 vertical cuts to organic Shorts, Reels, and TikTok feeds.',
    ],
  },
  {
    id: 'real-saas-aha-screencast',
    stepNumber: '03',
    tag: '50%–75% Real UI · 0% AI Text · $0 Local ZAi',
    titleVi: 'Quay Màn Hình SaaS Aha-Moment Thật ($0 Local ZAi vs Cloud BYOK)',
    titleEn: 'Real SaaS UI Aha-Moment Screencast ($0 Local ZAi vs Cloud BYOK)',
    summaryVi: 'Người mua SaaS chỉ tin khi thấy nút bấm thật giải quyết việc thật — tuyệt đối không để mô hình sinh ảnh vẽ chữ giao diện.',
    summaryEn: 'SaaS buyers convert when real buttons solve real workflows — never let generative models hallucinate UI labels.',
    pointsVi: [
      'Dành 50%–75% thời lượng thân video cho màn hình phần mềm thật (0% chữ giao diện do AI tự vẽ), tự cắt 1000ms khung trắng khởi động.',
      'Chọn $0 Local ZAi Workstation Runner (SSRF-guarded, SHA-256 SQLite) hoặc Cloud BYOK Interactive Screencast + HyperFrames 60fps zoom.',
    ],
    pointsEn: [
      'Dedicate 50%–75% of the video body to real software footage (0% AI-hallucinated UI text), auto-trimming the initial 1000ms cold white frame.',
      'Use the $0 Local ZAi Workstation Runner (SSRF-guarded, SHA-256 SQLite) or Cloud BYOK Interactive Screencast + HyperFrames 60fps cursor zoom.',
    ],
  },
  {
    id: 'vlm-qa-ftc-c2pa',
    stepNumber: '04',
    tag: '5-Pass VLM QA · FTC Part 465 · Post-FFmpeg C2PA',
    titleVi: '5-Pass VLM QA Critic, Lá Chắn FTC Part 465 & Niêm Phong C2PA Cuối Cùng',
    titleEn: '5-Pass VLM QA Critic, FTC Part 465 Guard & Final-Step C2PA MP4 Seal',
    summaryVi: 'Kiểm định từng cảnh trước khi xuất bản để tiết kiệm ngân sách BYOK và giữ nguyên chữ ký nguồn gốc C2PA trên tệp MP4 cuối.',
    summaryEn: 'Audit scenes selectively to protect BYOK spend, enforce review compliance, and apply C2PA signing only after final muxing.',
    pointsVi: [
      'Chạy 5-Pass VLM QA Critic và chỉ reroll đúng cảnh lỗi (targeted scene reroll) thay vì render lại toàn bộ video để tiết kiệm $ BYOK.',
      'Bật FTC Part 465 Guard chặn tuyên bố đánh giá giả mạo; luôn ký C2PA MP4 Seal sau bước FFmpeg vì re-encode sẽ phá vỡ chữ ký.',
    ],
    pointsEn: [
      'Run the 5-Pass VLM QA Critic and execute targeted scene rerolls instead of full-video re-renders to save BYOK $.',
      'Enforce the FTC Part 465 Guard against deceptive claims; always run C2PA MP4 sealing AFTER FFmpeg because re-encoding invalidates signatures.',
    ],
  },
];

export function GuideDeAiRealismWave26Playbook({ locale }: GuideDeAiRealismWave26PlaybookProps) {
  const isVi = locale === 'vi';
  const [checkedIds, setCheckedIds] = useState<ReadonlySet<string>>(() => new Set());

  const toggleCard = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <section
      id="wave26-deai-realism-playbook"
      data-testid="guide-deai-realism-wave26-playbook"
      aria-labelledby="wave26-deai-realism-heading"
      className="my-8 rounded-2xl border border-primary/30 bg-card p-6 sm:p-8 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div className="max-w-3xl space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isVi ? 'Wave-26 De-AI Realism · Checklist Vận Hành Trước Khi Render' : 'Wave-26 De-AI Realism · Pre-Render Operator Playbook'}
            </span>
          </div>
          <h2 id="wave26-deai-realism-heading" className="text-xl font-bold leading-relaxed text-foreground sm:text-2xl">
            {isVi ? '4 Checklist Khử Mùi AI & Quay Aha-Moment SaaS Thật Trước Khi Xuất Bản' : '4 Pre-Render De-AI Realism & Real SaaS Aha-Moment Checklists'}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {isVi
              ? 'Kiểm tra đủ 4 bước trước khi chạy lệnh render cuối: giọng nói có hơi thở phòng thật, hook từ VoC khách hàng, màn hình phần mềm thật 1080p/30fps và niêm phong C2PA sau FFmpeg.'
              : 'Verify all 4 operator gates before final render: room-tone natural voice, live VoC hook multiplication, real 1080p/30fps SaaS UI footage, and post-FFmpeg C2PA sealing.'}
          </p>
        </div>

        <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{isVi ? 'Tiến Độ Pre-Render' : 'Pre-Render Readiness'}</span>
          </div>
          <p className="text-base font-bold tabular-nums text-foreground" data-testid="wave26-readiness-count">
            {checkedIds.size}/{CHECKLIST_CARDS.length}{' '}
            <span className="text-xs font-medium text-muted-foreground">{isVi ? 'cổng đã xác nhận' : 'gates confirmed'}</span>
          </p>
          <p className="font-mono text-[11px] text-muted-foreground">50%–75% real UI · 0% AI UI text · post-FFmpeg C2PA</p>
        </div>
      </div>

      <ol className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {CHECKLIST_CARDS.map((card) => {
          const isChecked = checkedIds.has(card.id);
          const points = isVi ? card.pointsVi : card.pointsEn;
          return (
            <li
              key={card.id}
              data-testid={`wave26-checklist-${card.id}`}
              className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-background/70 p-5"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-bold tabular-nums text-primary-foreground">
                    {card.stepNumber}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-primary">
                    <Layers className="h-3 w-3" aria-hidden="true" />
                    {card.tag}
                  </span>
                </div>
                <h3 className="text-base font-bold leading-relaxed text-foreground">{isVi ? card.titleVi : card.titleEn}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{isVi ? card.summaryVi : card.summaryEn}</p>
                <ul className="space-y-2">
                  {points.map((point) => (
                    <li key={point} className="rounded-lg border border-border bg-card px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
                      {point}
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                aria-pressed={isChecked}
                onClick={() => toggleCard(card.id)}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-4 py-2 text-xs font-bold text-secondary-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                {isChecked ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <Circle className="h-4 w-4" aria-hidden="true" />}
                {isChecked ? (isVi ? 'Đã xác nhận cổng này' : 'Gate Confirmed') : (isVi ? 'Đánh dấu đã kiểm tra' : 'Mark Gate Verified')}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
