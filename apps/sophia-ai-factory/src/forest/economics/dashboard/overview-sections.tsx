/**
 * Arbitrage Matrix and Edge Node Infrastructure Cards for Unit Economics Overview Tab.
 * @module forest/economics/dashboard/overview-sections
 */

import React from 'react';
import { Layers, Server, ShieldCheck } from 'lucide-react';
import {
  formatDashboardCurrencyUsd,
  formatDashboardInteger,
  type DashboardLocale,
} from './formatters';

export function ArbitrageMatrixCard({ locale }: { locale: DashboardLocale }) {
  const isVi = locale === 'vi';

  return (
    <div className="bg-surface-container-low border border-outline-variant/25 rounded-2xl p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="font-headline text-lg font-semibold text-on-surface flex items-center gap-2">
            <Layers className="w-5 h-5 text-primary" aria-hidden="true" />
            {isVi
              ? 'Bảng Tham Chiếu Định Tuyến Chi Phí Đa Mô Hình'
              : 'Multimodal AI Cost Arbitrage Matrix'}
          </h3>
          <p className="font-body text-xs text-on-surface-variant mt-1">
            {isVi
              ? 'So sánh đơn giá tham chiếu theo công đoạn giữa OpenRouter, fal.ai, ElevenLabs và Mekong GPU'
              : 'Reference per-stage unit pricing across OpenRouter, fal.ai, ElevenLabs and Mekong GPU'}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 w-fit font-mono text-xs bg-surface-container-high text-on-surface-variant border border-outline-variant/25 px-3 py-1.5 rounded-full">
          <ShieldCheck className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
          {isVi ? 'Chính Sách Định Tuyến' : 'Routing Policy'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-surface-container-lowest border border-outline-variant/20 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-on-surface-variant mb-2">
            <span className="font-semibold uppercase text-on-surface">
              {isVi ? '1. Kịch Bản (LLM)' : '1. Script Gen (LLM)'}
            </span>
            <span className="text-secondary font-mono tabular-nums">
              ~{formatDashboardCurrencyUsd(0.0003, locale, 4)}
            </span>
          </div>
          <div className="font-headline text-sm font-medium text-on-surface">
            OpenRouter DeepSeek
          </div>
          <div className="font-body text-xs text-on-surface-variant mt-1">
            {isVi
              ? '0,14–0,28 USD / 1 triệu token | Dự phòng: Mekong / Claude'
              : '$0.14–$0.28 / 1M tokens | Fallback: Mekong / Claude'}
          </div>
        </div>

        <div className="bg-surface-container-lowest border border-outline-variant/20 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-on-surface-variant mb-2">
            <span className="font-semibold uppercase text-on-surface">
              {isVi ? '2. Khung Hình' : '2. Visual Frames'}
            </span>
            <span className="text-secondary font-mono tabular-nums">
              {formatDashboardCurrencyUsd(0.01, locale, 3)} / {isVi ? 'khung' : 'frame'}
            </span>
          </div>
          <div className="font-headline text-sm font-medium text-on-surface">
            fal.ai Flux Schnell
          </div>
          <div className="font-body text-xs text-on-surface-variant mt-1">
            {isVi
              ? '6 khung hình = 0,06 USD | Dự phòng: Mekong SDXL (0,00 USD)'
              : '6 frames = $0.060 | Fallback: Mekong SDXL ($0.00)'}
          </div>
        </div>

        <div className="bg-surface-container-lowest border border-outline-variant/20 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-on-surface-variant mb-2">
            <span className="font-semibold uppercase text-on-surface">
              {isVi ? '3. Giọng Đọc (TTS)' : '3. Neural Voice'}
            </span>
            <span className="text-tertiary font-mono tabular-nums">
              {formatDashboardCurrencyUsd(0.00003, locale, 5)} / {isVi ? 'ký tự' : 'char'}
            </span>
          </div>
          <div className="font-headline text-sm font-medium text-on-surface">
            ElevenLabs Turbo v2.5
          </div>
          <div className="font-body text-xs text-on-surface-variant mt-1">
            {isVi
              ? '420 ký tự = 0,0126 USD | Dự phòng: Mekong Kokoro'
              : '420 chars = $0.0126 | Fallback: Mekong Kokoro'}
          </div>
        </div>

        <div className="bg-surface-container-lowest border border-outline-variant/20 rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-on-surface-variant mb-2">
            <span className="font-semibold uppercase text-on-surface">
              {isVi ? '4. Dựng & Xuất Video' : '4. Video Synthesis'}
            </span>
            <span className="text-secondary font-mono tabular-nums">
              {formatDashboardCurrencyUsd(0.005, locale, 3)} {isVi ? 'cố định' : 'flat'}
            </span>
          </div>
          <div className="font-headline text-sm font-medium text-on-surface">
            CF Worker / Mekong Edge
          </div>
          <div className="font-body text-xs text-on-surface-variant mt-1">
            {isVi
              ? 'Ghép video FFmpeg nhanh | Chi phí biên: ~0,0001 USD/giây'
              : 'Fast FFmpeg assembly | Marginal: ~$0.0001/sec'}
          </div>
        </div>
      </div>
    </div>
  );
}

interface MekongEdgeStatusCardProps {
  locale: DashboardLocale;
  activeEdgeNodes: number;
  edgeNodeSavingsUsd: number;
}

const EDGE_STATUS_COPY = {
  vi: {
    title: 'Hạ Tầng Nút Biên Mekong GPU',
    noActiveNodes: 'Chưa có nút biên trực tuyến',
    recordedSavings: 'Tiết kiệm ghi nhận:',
    activeBadge: 'Đang hoạt động',
    inactiveBadge: 'Chưa kết nối',
    tunnelProtocol: 'Giao thức kết nối:',
    encryption: 'Mã hóa đầu cuối:',
    failoverThreshold: 'Ngưỡng chuyển dự phòng:',
    failoverValue: '< 15.000 ms',
    footer:
      'Tự động kích hoạt dự phòng Cloud tự động khi nút biên mất tín hiệu hoặc độ trễ vượt quá 2,5 giây.',
  },
  en: {
    title: 'Mekong Edge Infrastructure',
    noActiveNodes: 'No active edge nodes',
    recordedSavings: 'Recorded savings:',
    activeBadge: 'Active',
    inactiveBadge: 'Inactive',
    tunnelProtocol: 'Tunnel Protocol:',
    encryption: 'Encryption:',
    failoverThreshold: 'Failover Threshold:',
    failoverValue: '< 15,000 ms',
    footer:
      'Automatic failover to Cloud BYOK when edge nodes drop heartbeat or latency exceeds 2.5s.',
  },
} as const;

function getActiveNodesLabel(
  locale: DashboardLocale,
  activeEdgeNodes: number,
  hasActiveNodes: boolean,
): string {
  if (!hasActiveNodes) {
    return EDGE_STATUS_COPY[locale].noActiveNodes;
  }
  const formattedCount = formatDashboardInteger(activeEdgeNodes, locale);
  return locale === 'vi'
    ? `${formattedCount} nút biên đang kết nối`
    : `${formattedCount} active edge node(s)`;
}

export function MekongEdgeStatusCard({
  locale,
  activeEdgeNodes,
  edgeNodeSavingsUsd,
}: MekongEdgeStatusCardProps) {
  const copy = EDGE_STATUS_COPY[locale];
  const hasActiveNodes = activeEdgeNodes > 0;

  return (
    <div className="bg-surface-container-low border border-outline-variant/25 rounded-2xl p-6">
      <h3 className="font-headline text-lg font-semibold text-on-surface flex items-center gap-2 mb-4">
        <Server className="w-5 h-5 text-secondary" aria-hidden="true" />
        {copy.title}
      </h3>
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/20">
          <div className="min-w-0">
            <div className="font-headline text-sm font-semibold text-on-surface">
              {getActiveNodesLabel(locale, activeEdgeNodes, hasActiveNodes)}
            </div>
            <div className="font-body text-xs text-on-surface-variant mt-0.5">
              {copy.recordedSavings}{' '}
              {formatDashboardCurrencyUsd(edgeNodeSavingsUsd, locale, 2)}
            </div>
          </div>
          <span
            className={`shrink-0 inline-flex items-center px-2.5 py-1 rounded-full font-mono text-xs font-semibold ${
              hasActiveNodes
                ? 'bg-primary-container text-on-primary-container border border-primary/25'
                : 'bg-surface-container-high text-on-surface-variant border border-outline-variant/25'
            }`}
          >
            {hasActiveNodes ? copy.activeBadge : copy.inactiveBadge}
          </span>
        </div>

        <div className="p-3.5 bg-surface-container-lowest rounded-xl border border-outline-variant/20 text-xs space-y-2">
          <div className="flex justify-between gap-2">
            <span className="text-on-surface-variant">{copy.tunnelProtocol}</span>
            <span className="text-on-surface font-mono">Cloudflare Tunnel</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-on-surface-variant">{copy.encryption}</span>
            <span className="text-on-surface font-mono">AES-256-GCM</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-on-surface-variant">{copy.failoverThreshold}</span>
            <span className="text-secondary font-mono">{copy.failoverValue}</span>
          </div>
        </div>

        <div className="font-body text-xs text-on-surface-variant leading-relaxed">
          {copy.footer}
        </div>
      </div>
    </div>
  );
}
