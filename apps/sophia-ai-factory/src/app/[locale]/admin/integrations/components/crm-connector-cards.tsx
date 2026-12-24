import React from 'react';
import { Server, Zap, ArrowRightLeft, RefreshCw } from 'lucide-react';
import type { EnterpriseCrmConfig, CrmProvider } from '@/tree/integrations/types';

interface CrmConnectorCardsProps {
  isVi: boolean;
  isPending: boolean;
  configs: EnterpriseCrmConfig[];
  onTriggerSync: (provider: CrmProvider) => void;
}

const CRM_PROVIDERS: readonly CrmProvider[] = ['salesforce', 'hubspot', 'zapier'];

const CRM_PROVIDER_SUBTITLES: Record<CrmProvider, string> = {
  salesforce: 'Opportunity & Account Sync',
  hubspot: 'Deal & Pipeline Sync',
  zapier: 'Webhook Automations',
  custom: 'Webhook Automations',
};

function CrmProviderIcon({ provider }: { provider: CrmProvider }) {
  if (provider === 'salesforce') return <Server className="h-5 w-5 text-blue-400" />;
  if (provider === 'hubspot') return <Zap className="h-5 w-5 text-orange-400" />;
  return <ArrowRightLeft className="h-5 w-5 text-amber-400" />;
}

function CrmConnectorCard({
  provider,
  cfg,
  isVi,
  isPending,
  onTriggerSync,
}: {
  provider: CrmProvider;
  cfg: EnterpriseCrmConfig | undefined;
  isVi: boolean;
  isPending: boolean;
  onTriggerSync: (provider: CrmProvider) => void;
}) {
  const isConfigured = Boolean(cfg?.isActive);
  const statusLabel = isConfigured
    ? (isVi ? 'Đang Hoạt Động' : 'Active')
    : (isVi ? 'Chưa Kết Nối' : 'Inactive');

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 backdrop-blur-sm transition-all hover:border-zinc-700">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-zinc-800 p-2 text-cyan-400">
            <CrmProviderIcon provider={provider} />
          </div>
          <div>
            <h3 className="font-semibold text-white capitalize">{provider}</h3>
            <p className="text-xs text-zinc-400">{CRM_PROVIDER_SUBTITLES[provider]}</p>
          </div>
        </div>

        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium border ${
            isConfigured
              ? 'border-emerald-800 bg-emerald-950/60 text-emerald-400'
              : 'border-zinc-800 bg-zinc-950 text-zinc-500'
          }`}
        >
          {statusLabel}
        </span>
      </div>

      <div className="mt-4 border-t border-zinc-800/80 pt-3 text-xs text-zinc-400 space-y-1.5">
        <div className="flex justify-between">
          <span>{isVi ? 'Hướng Đồng Bộ' : 'Sync Direction'}:</span>
          <span className="font-mono text-zinc-200">
            {cfg?.syncDirection || 'bidirectional'}
          </span>
        </div>
        <div className="flex justify-between">
          <span>{isVi ? 'Endpoint API' : 'API Endpoint'}:</span>
          <span className="truncate max-w-[160px] font-mono text-zinc-300">
            {cfg?.apiEndpoint || (isVi ? 'Chưa thiết lập' : 'Not set')}
          </span>
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        <button
          onClick={() => onTriggerSync(provider)}
          disabled={isPending}
          className="flex-1 rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 transition disabled:opacity-50 flex items-center justify-center gap-1.5"
        >
          <RefreshCw className={`h-3 w-3 ${isPending ? 'animate-spin' : ''}`} />
          {isVi ? 'Đồng Bộ Thử' : 'Trigger Sync'}
        </button>
      </div>
    </div>
  );
}

export function CrmConnectorCards({
  isVi,
  isPending,
  configs,
  onTriggerSync,
}: CrmConnectorCardsProps) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {CRM_PROVIDERS.map((prov) => (
        <CrmConnectorCard
          key={prov}
          provider={prov}
          cfg={configs.find((c) => c.provider === prov)}
          isVi={isVi}
          isPending={isPending}
          onTriggerSync={onTriggerSync}
        />
      ))}
    </div>
  );
}
