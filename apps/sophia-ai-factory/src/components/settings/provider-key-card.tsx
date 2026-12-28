'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { Trash2, Loader2, RefreshCw } from 'lucide-react';
import { Input } from '@/seed/components/ui/input';

export type ProviderTierGroup = 'primary' | 'failover' | 'optional' | 'deprecated';

export interface ProviderConfig {
  id: string;
  name: string;
  nameVi?: string;
  badge?: string;
  badgeVi?: string;
  hint: string;
  tierGroup: ProviderTierGroup;
}

export const PROVIDERS: ProviderConfig[] = [
  {
    id: 'fal-ai',
    name: 'fal.ai — 1-Key All-in-One · Pillar #1 (LLM Script, MiniMax/ElevenLabs Voice, Chinese KOL Kling v2 / OmniHuman v2, Veo 3.1 & FAL-RTK)',
    nameVi: 'fal.ai — Khóa Duy Nhất 1-Key All-in-One · Trụ cột #1 (Kịch bản LLM, Giọng đọc MiniMax/ElevenLabs, KOL Trung Quốc Kling v2 / OmniHuman v2, Veo 3.1 & FAL-RTK)',
    badge: '1-Key Core · $10 Pay-As-You-Go · $0/mo',
    badgeVi: 'Khóa Duy Nhất 1-Key · $10 Pay-As-You-Go · $0/tháng',
    hint: 'key_id:key_secret',
    tierGroup: 'primary',
  },
  {
    id: 'wavespeed',
    name: 'WaveSpeedAI — Failover Pillar #2 (Asia GPU Cluster · Chinese KOL Kling/Wan/Seedance · auto-refund on error)',
    nameVi: 'WaveSpeedAI — Trụ cột Dự phòng #2 (Cụm GPU Châu Á KOL Trung Quốc Kling/Wan/Seedance · tự hoàn tiền khi lỗi)',
    badge: 'Pillar #2 · $0/mo',
    badgeVi: 'Trụ cột #2 · $0/tháng',
    hint: 'ws_...',
    tierGroup: 'failover',
  },
  {
    id: 'replicate',
    name: 'Replicate — Failover Pillar #3 (US Enterprise H100 Cluster · Video & Image Failover)',
    nameVi: 'Replicate — Trụ cột Dự phòng #3 (Cụm H100 Doanh nghiệp Mỹ · Dự phòng Video & Ảnh)',
    badge: 'Pillar #3 · $0/mo',
    badgeVi: 'Trụ cột #3 · $0/tháng',
    hint: 'r8_...',
    tierGroup: 'failover',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter (Optional Override — Custom LLM Script Routing)',
    nameVi: 'OpenRouter (Tùy chọn ghi đè — Định tuyến kịch bản LLM riêng)',
    hint: 'sk-or-v1-...',
    tierGroup: 'optional',
  },
  {
    id: 'elevenlabs',
    name: 'ElevenLabs (Optional Override — Direct Voice Clone & 0ms Karaoke)',
    nameVi: 'ElevenLabs (Tùy chọn ghi đè — Giọng đọc riêng & 0ms Karaoke)',
    hint: 'xi-api-key...',
    tierGroup: 'optional',
  },
  {
    id: 'anthropic',
    name: 'Anthropic (Optional Override — Direct Claude Spoken UGC Scripting)',
    nameVi: 'Anthropic (Tùy chọn ghi đè — Kịch bản Claude UGC trực tiếp)',
    hint: 'sk-ant-...',
    tierGroup: 'optional',
  },
  {
    id: 'heygen',
    name: 'HeyGen (Legacy Optional — Replaced by Chinese KOL Kling/OmniHuman)',
    nameVi: 'HeyGen (Tùy chọn cũ — Đã thay bằng KOL Trung Quốc Kling/OmniHuman)',
    hint: 'X-Api-Key token...',
    tierGroup: 'optional',
  },
  {
    id: 'screenshotone',
    name: 'ScreenshotOne (Optional Pro — Live Scrolling SaaS UI Capture)',
    nameVi: 'ScreenshotOne (Tùy chọn Pro — Chụp cuộn giao diện SaaS thực tế)',
    hint: 'access_key...',
    tierGroup: 'optional',
  },
  {
    id: 'shotstack',
    name: 'Shotstack (Optional Pro — Cloud Multi-Track NLE)',
    nameVi: 'Shotstack (Tùy chọn Pro — Dựng phim đa lớp Cloud NLE)',
    hint: 'x-api-key...',
    tierGroup: 'optional',
  },
  {
    id: 'inngest',
    name: 'Inngest (Optional BYOK Event Key — Built-in D1 runner is default)',
    nameVi: 'Inngest (Khóa sự kiện BYOK tùy chọn — Mặc định dùng D1 runner)',
    hint: 'Optional — built-in D1 runner is default',
    tierGroup: 'optional',
  },
  {
    id: 'firecrawl',
    name: 'Firecrawl (Optional Deep Research — Live Pricing & Affiliate ToS Crawler)',
    nameVi: 'Firecrawl (Tùy chọn Nghiên Cứu Sâu — Cào Bảng Giá & Điều Khoản Affiliate)',
    hint: 'fc-...',
    tierGroup: 'optional',
  },
  {
    id: 'scrapecreators',
    name: 'ScrapeCreators (Optional Deep Research — Viral Videos, Reddit VoC & Ad Library)',
    nameVi: 'ScrapeCreators (Tùy chọn Nghiên Cứu Sâu — Video Viral, Reddit & Thư Viện Quảng Cáo)',
    hint: 'x-api-key...',
    tierGroup: 'optional',
  },
  {
    id: 'monid',
    name: 'Monid.ai (Optional MASTER — 10-Country Market Intel · Free Discover/Inspect)',
    nameVi: 'Monid.ai (Tùy chọn MASTER — Tình Báo 10 Quốc Gia · Khám Phá Miễn Phí)',
    hint: 'monid_live_...',
    tierGroup: 'optional',
  },
  {
    id: 'd-id',
    name: 'D-ID (Deprecated Legacy Avatar — Revoke recommended)',
    nameVi: 'D-ID (Khóa Avatar cũ ngừng sử dụng — Khuyên thu hồi)',
    hint: 'Basic token or email:pass',
    tierGroup: 'deprecated',
  },
  {
    id: 'muapi',
    name: 'MuAPI (Deprecated Legacy Storyboard Media — Revoke recommended)',
    nameVi: 'MuAPI (Khóa media cũ ngừng sử dụng — Khuyên thu hồi)',
    hint: 'API key...',
    tierGroup: 'deprecated',
  },
];

export interface ProviderKeyCardProps {
  provider: ProviderConfig;
  isConfigured: boolean;
  isEditing: boolean;
  inputKey: string;
  actionLoading: boolean;
  onStartEdit: (providerId: string) => void;
  onCancelEdit: () => void;
  onInputKeyChange: (val: string) => void;
  onTestAndSave: (providerId: string) => void;
  onRevoke: (providerId: string) => void;
}

function useSafeIsVi(): boolean {
  try {
    return useLocale() === 'vi';
  } catch {
    return false;
  }
}

function getDisplayName(provider: ProviderConfig, isVi: boolean): string {
  return isVi && provider.nameVi ? provider.nameVi : provider.name;
}

function getDisplayBadge(provider: ProviderConfig, isVi: boolean): string | undefined {
  return isVi && provider.badgeVi ? provider.badgeVi : provider.badge;
}

function getEditTriggerLabel(isConfigured: boolean, isVi: boolean): string {
  if (isConfigured) {
    return isVi ? 'Đổi khóa' : 'Replace Key';
  }
  return isVi ? 'Kết nối' : 'Connect';
}

function getSaveKeyLabel(actionLoading: boolean, isVi: boolean): string {
  if (actionLoading) {
    return isVi ? 'Đang kiểm tra…' : 'Testing…';
  }
  return isVi ? 'Kiểm tra & Lưu' : 'Test & Save';
}

interface ProviderKeyEditFormProps {
  provider: ProviderConfig;
  displayName: string;
  inputKey: string;
  actionLoading: boolean;
  isVi: boolean;
  onInputKeyChange: (val: string) => void;
  onTestAndSave: (providerId: string) => void;
}

function ProviderKeyEditForm({
  provider,
  displayName,
  inputKey,
  actionLoading,
  isVi,
  onInputKeyChange,
  onTestAndSave,
}: ProviderKeyEditFormProps) {
  return (
    <div className="mt-3 pt-3 border-t border-outline-variant/25 flex flex-col sm:flex-row gap-2">
      <Input
        type="password"
        placeholder={isVi ? `Nhập khóa ${displayName}` : `Enter ${displayName} key`}
        value={inputKey}
        onChange={(e) => onInputKeyChange(e.target.value)}
        className="flex-1 min-h-[44px] bg-surface-container text-on-surface border-outline-variant/25 text-xs font-mono"
      />
      <button
        type="button"
        onClick={() => onTestAndSave(provider.id)}
        disabled={actionLoading || !inputKey.trim()}
        className="min-h-[44px] bg-primary-container hover:bg-primary-container/90 disabled:opacity-50 text-on-primary-container font-bold text-xs px-4 py-2 rounded-lg flex items-center justify-center gap-1.5 shadow-sm transition-colors"
      >
        {actionLoading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <RefreshCw className="w-3.5 h-3.5" />
        )}
        {getSaveKeyLabel(actionLoading, isVi)}
      </button>
    </div>
  );
}

export function ProviderKeyCard({
  provider,
  isConfigured,
  isEditing,
  inputKey,
  actionLoading,
  onStartEdit,
  onCancelEdit,
  onInputKeyChange,
  onTestAndSave,
  onRevoke,
}: ProviderKeyCardProps) {
  const isVi = useSafeIsVi();
  const displayName = getDisplayName(provider, isVi);
  const displayBadge = getDisplayBadge(provider, isVi);
  const revokeTitle = isVi ? 'Thu hồi khóa' : 'Revoke';
  const revokeAriaLabel = isVi
    ? `Thu hồi khóa ${displayName}`
    : `Revoke ${displayName} key`;

  return (
    <div
      data-testid={`provider-key-card-${provider.id}`}
      className="p-4 bg-surface-container-low rounded-xl border border-outline-variant/25"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-2.5 h-2.5 shrink-0 rounded-full ${
              isConfigured ? 'bg-primary' : 'bg-muted-foreground/40'
            }`}
          />
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-bold text-on-surface leading-snug">{displayName}</h4>
              {displayBadge && (
                <span className="inline-flex items-center rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary-text">
                  {displayBadge}
                </span>
              )}
            </div>
            <p className="text-xs text-on-surface-variant font-mono truncate">
              {isConfigured ? '••••••••••••••••••••••••••••' : provider.hint}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isConfigured && !isEditing && (
            <button
              type="button"
              onClick={() => onRevoke(provider.id)}
              disabled={actionLoading}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-on-surface-variant hover:text-destructive hover:bg-surface-container transition-colors"
              title={revokeTitle}
              aria-label={revokeAriaLabel}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          {!isEditing ? (
            <button
              type="button"
              onClick={() => onStartEdit(provider.id)}
              className="inline-flex min-h-[44px] items-center justify-center text-xs font-semibold text-primary dark:text-secondary hover:underline px-3.5 py-2 border border-primary/30 rounded-lg hover:bg-primary/10 transition-colors"
            >
              {getEditTriggerLabel(isConfigured, isVi)}
            </button>
          ) : (
            <button
              type="button"
              onClick={onCancelEdit}
              className="inline-flex min-h-[44px] items-center justify-center text-xs font-semibold text-on-surface-variant hover:text-on-surface px-3 rounded-lg hover:bg-surface-container transition-colors"
            >
              {isVi ? 'Hủy' : 'Cancel'}
            </button>
          )}
        </div>
      </div>

      {isEditing && (
        <ProviderKeyEditForm
          provider={provider}
          displayName={displayName}
          inputKey={inputKey}
          actionLoading={actionLoading}
          isVi={isVi}
          onInputKeyChange={onInputKeyChange}
          onTestAndSave={onTestAndSave}
        />
      )}
    </div>
  );
}
