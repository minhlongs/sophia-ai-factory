'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { Trash2, Loader2, RefreshCw } from 'lucide-react';
import { Input } from '@/seed/components/ui/input';

export interface ProviderConfig {
  id: string;
  name: string;
  hint: string;
}

export const PROVIDERS: ProviderConfig[] = [
  { id: 'openrouter', name: 'OpenRouter (LLM Scripting)', hint: 'sk-or-v1-...' },
  { id: 'elevenlabs', name: 'ElevenLabs (Voice Synthesis)', hint: 'xi-api-key...' },
  { id: 'fal-ai', name: 'fal.ai (Image & Diffusion)', hint: 'key-...' },
  { id: 'd-id', name: 'D-ID (Avatar Animation)', hint: 'Basic token or email:pass' },
  { id: 'heygen', name: 'HeyGen (AI Avatar Video)', hint: 'X-Api-Key token...' },
  { id: 'anthropic', name: 'Anthropic (LLM Scripting)', hint: 'sk-ant-...' },
  { id: 'muapi', name: 'MuAPI (Media Generation)', hint: 'API key...' },
  { id: 'replicate', name: 'Replicate (Image & Video)', hint: 'r8_...' },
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
  inputKey: string;
  actionLoading: boolean;
  isVi: boolean;
  onInputKeyChange: (val: string) => void;
  onTestAndSave: (providerId: string) => void;
}

function ProviderKeyEditForm({
  provider,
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
        placeholder={isVi ? `Nhập khóa ${provider.name}` : `Enter ${provider.name} key`}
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
  const isVi = useLocale() === 'vi';
  const revokeTitle = isVi ? 'Thu hồi khóa' : 'Revoke';
  const revokeAriaLabel = isVi
    ? `Thu hồi khóa ${provider.name}`
    : `Revoke ${provider.name} key`;

  return (
    <div className="p-4 bg-surface-container-low rounded-xl border border-outline-variant/25">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-2.5 h-2.5 shrink-0 rounded-full ${isConfigured ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-on-surface truncate">{provider.name}</h4>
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
