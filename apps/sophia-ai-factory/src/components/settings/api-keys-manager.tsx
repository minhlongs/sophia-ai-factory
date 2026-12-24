'use client';

import React, { useState, useEffect } from 'react';
import { useLocale } from 'next-intl';
import { Key, CheckCircle, XCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { PROVIDERS, ProviderKeyCard, type ProviderConfig } from './provider-key-card';
import { ByokArchitectureStrip } from './byok-architecture-strip';
import { handleTestAndSave, handleRevoke } from './api-keys-manager-handlers';

export {
  PROVIDERS,
  ProviderKeyCard,
  type ProviderConfig,
  type ProviderKeyCardProps,
  type ProviderTierGroup,
} from './provider-key-card';

function useIsVi(): boolean {
  try {
    return useLocale() === 'vi';
  } catch {
    return false;
  }
}

function CollapsibleProviderDrawer({
  testId,
  title,
  badgeText,
  tone = 'neutral',
  open,
  onToggle,
  children,
}: {
  testId: string;
  title: string;
  badgeText?: string;
  tone?: 'neutral' | 'danger';
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const buttonStyle =
    tone === 'danger'
      ? 'border-destructive/25 bg-destructive/5 text-destructive hover:bg-destructive/10'
      : 'border-border bg-muted/40 text-foreground hover:bg-muted/70';

  return (
    <div className="pt-4 border-t border-border" data-testid={testId}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={`flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-left text-xs font-semibold transition-colors ${buttonStyle}`}
      >
        <span className="flex items-center gap-2">
          {title}
          {badgeText && (
            <span className="inline-flex items-center rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-bold text-primary-text">
              {badgeText}
            </span>
          )}
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
      </button>
      {open && <div className="mt-3 space-y-3">{children}</div>}
    </div>
  );
}

export function ApiKeysManager() {
  const isVi = useIsVi();
  const [configuredProviders, setConfiguredProviders] = useState<string[]>([]);
  const [editingProvider, setEditingProvider] = useState<string | null>(null);
  const [inputKey, setInputKey] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [showOptional, setShowOptional] = useState(false);
  const [showDeprecated, setShowDeprecated] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchConfigured = async () => {
    try {
      const res = await fetch('/api/user/byok');
      if (res.ok) {
        const data = (await res.json()) as { providers: string[] };
        setConfiguredProviders(data.providers || []);
      }
    } catch {
      // Graceful fallback
    }
  };

  useEffect(() => {
    void fetchConfigured();
  }, []);

  const handleTestAndSaveWrapper = async (providerId: string) => {
    setActionLoading(true);
    setStatusMessage(null);
    const result = await handleTestAndSave(providerId, inputKey, isVi ? 'vi' : 'en');
    if (result.ok) {
      setStatusMessage({
        type: 'success',
        text: result.message || (isVi ? `Đã kết nối ${providerId} thành công!` : `Connected ${providerId}!`),
      });
      setInputKey('');
      setEditingProvider(null);
      await fetchConfigured();
    } else {
      setStatusMessage({
        type: 'error',
        text: result.message || (isVi ? 'Không thể lưu khóa API. Vui lòng thử lại.' : 'Failed to save key'),
      });
    }
    setActionLoading(false);
  };

  const handleRevokeWrapper = async (providerId: string) => {
    setActionLoading(true);
    const result = await handleRevoke(providerId, isVi ? 'vi' : 'en');
    if (result.ok) {
      setStatusMessage({
        type: 'success',
        text: result.message || (isVi ? `Đã thu hồi khóa ${providerId}.` : `Revoked ${providerId} key.`),
      });
      await fetchConfigured();
    } else if (result.message) {
      setStatusMessage({ type: 'error', text: result.message });
    }
    setActionLoading(false);
  };

  const primaryProviders = PROVIDERS.filter((p) => p.tierGroup === 'primary');
  const failoverProviders = PROVIDERS.filter((p) => p.tierGroup === 'failover');
  const optionalProviders = PROVIDERS.filter((p) => p.tierGroup === 'optional');
  const configuredDeprecated = PROVIDERS.filter(
    (p) => p.tierGroup === 'deprecated' && configuredProviders.includes(p.id),
  );
  const activeOptionalCount = optionalProviders.filter((p) => configuredProviders.includes(p.id)).length;
  const optionalBadge =
    activeOptionalCount > 0
      ? isVi
        ? `${activeOptionalCount} đang bật`
        : `${activeOptionalCount} active`
      : undefined;

  const renderCard = (p: ProviderConfig) => (
    <ProviderKeyCard
      key={p.id}
      provider={p}
      isConfigured={configuredProviders.includes(p.id)}
      isEditing={editingProvider === p.id}
      inputKey={inputKey}
      actionLoading={actionLoading}
      onStartEdit={(id) => {
        setEditingProvider(id);
        setInputKey('');
      }}
      onCancelEdit={() => setEditingProvider(null)}
      onInputKeyChange={setInputKey}
      onTestAndSave={handleTestAndSaveWrapper}
      onRevoke={handleRevokeWrapper}
    />
  );

  return (
    <section className="md3-surface-card p-6 shadow-sm border border-border">
      <div className="flex justify-between items-center mb-5">
        <div>
          <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Key className="w-5 h-5 text-secondary" />
            {isVi ? 'Khóa kết nối nhà cung cấp AI (BYOK)' : 'AI Provider Credentials (BYOK)'}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isVi
              ? 'Khóa API được mã hóa lưu trữ bằng AES-GCM-256 và không bao giờ ghi nhật ký hay hiển thị lại.'
              : 'Keys are encrypted at rest with AES-GCM-256 and never logged or exposed in plaintext.'}
          </p>
        </div>
      </div>

      <ByokArchitectureStrip configuredProviders={configuredProviders} isVi={isVi} />

      {statusMessage && (
        <div
          role={statusMessage.type === 'error' ? 'alert' : 'status'}
          className={`mb-4 p-3 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
            statusMessage.type === 'success'
              ? 'bg-primary/10 text-primary-text border-primary/25'
              : 'bg-destructive/10 text-destructive border-destructive/25'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle className="w-4 h-4 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 shrink-0" />
          )}
          {statusMessage.text}
        </div>
      )}

      <div className="space-y-6">
        <div className="space-y-3" data-testid="byok-section-primary">
          <h4 className="text-xs font-bold uppercase tracking-wider text-primary-text">
            {isVi ? '1. Khóa Duy Nhất 1-Key Core (Khuyên dùng)' : '1. Primary 1-Key Core (Recommended)'}
          </h4>
          {primaryProviders.map(renderCard)}
        </div>

        <div className="space-y-3 pt-4 border-t border-border" data-testid="byok-section-failover">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
              {isVi
                ? '2. Đường lui Sinh tồn 3 Đám mây ($0/tháng — Tự động chuyển mạch)'
                : '2. 3-Pillar Multi-Cloud Survival Failover ($0/mo — Auto-Failover)'}
            </h4>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isVi
                ? 'Nếu Trụ cột #1 (fal.ai) quá tải hoặc bảo trì, hệ thống tự động chuyển sang WaveSpeedAI (#2) rồi Replicate (#3).'
                : 'If Pillar #1 (fal.ai) is throttled or down, jobs automatically fail over to WaveSpeedAI (#2) and then Replicate (#3).'}
            </p>
          </div>
          <div className="space-y-3">{failoverProviders.map(renderCard)}</div>
        </div>

        <CollapsibleProviderDrawer
          testId="byok-section-optional"
          title={
            isVi
              ? '3. Khóa ghi đè tùy chọn & Tiện ích Pro (Không bắt buộc)'
              : '3. Optional Overrides & Pro Add-ons (Not required)'
          }
          badgeText={optionalBadge}
          open={showOptional}
          onToggle={() => setShowOptional((prev) => !prev)}
        >
          {optionalProviders.map(renderCard)}
        </CollapsibleProviderDrawer>

        {configuredDeprecated.length > 0 && (
          <CollapsibleProviderDrawer
            testId="byok-section-deprecated"
            title={
              isVi
                ? 'Khóa di sản cũ ngừng sử dụng (D-ID / MuAPI — Nhấn để thu hồi)'
                : 'Deprecated Legacy Keys (D-ID / MuAPI — Click to revoke)'
            }
            tone="danger"
            open={showDeprecated}
            onToggle={() => setShowDeprecated((prev) => !prev)}
          >
            {configuredDeprecated.map(renderCard)}
          </CollapsibleProviderDrawer>
        )}
      </div>
    </section>
  );
}
