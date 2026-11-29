'use client';

import React, { useEffect, useState } from 'react';
import { Link2, Unlink, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';

interface ConnectedChannel {
  id: string;
  provider: string;
  display_name?: string | null;
  status?: string | null;
}

const SOCIAL_PROVIDERS = [
  { id: 'youtube', label: 'YouTube' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'instagram', label: 'Instagram' },
] as const;

export function SettingsConnectionsSection() {
  const [channels, setChannels] = useState<ConnectedChannel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyProvider, setBusyProvider] = useState<string | null>(null);

  const loadChannels = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/integrations/channels', { credentials: 'include' });
      if (!res.ok) throw new Error(`Failed to load connections (HTTP ${res.status})`);
      const data = (await res.json()) as { channels?: ConnectedChannel[] };
      setChannels(data.channels ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load connections');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadChannels();
  }, []);

  const handleDisconnect = async (provider: string) => {
    setBusyProvider(provider);
    setError(null);
    try {
      const res = await fetch(`/api/v1/integrations/channels/${encodeURIComponent(provider)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { ...getCsrfHeaders() },
      });
      if (!res.ok) throw new Error(`Disconnect failed (HTTP ${res.status})`);
      await loadChannels();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Disconnect failed');
    } finally {
      setBusyProvider(null);
    }
  };

  return (
    <section data-testid="settings-connections-panel" className="bg-card rounded-2xl p-6 shadow-sm border border-border space-y-5">
      <div>
        <h2 className="text-lg font-bold text-foreground">Social &amp; Publishing Connections</h2>
        <p className="text-xs text-muted-foreground mt-1">
          Connect authorized OAuth channels for Omnichannel Distribution (YouTube, Facebook, TikTok, Instagram).
        </p>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-4">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading channel connections…</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SOCIAL_PROVIDERS.map(({ id, label }) => {
            const match = channels.find((c) => c.provider?.toLowerCase() === id);
            const isConnected = !!match && match.status !== 'revoked' && match.status !== 'expired';
            const stateLabel = !match
              ? 'NOT_CONNECTED'
              : match.status === 'expired'
                ? 'REAUTHORIZATION_REQUIRED'
                : 'CONNECTED';

            return (
              <div
                key={id}
                data-testid={`connection-card-${id}`}
                className="flex items-center justify-between rounded-xl border border-border bg-background p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{label}</span>
                    {isConnected && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                  </div>
                  <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                    {stateLabel}{match?.display_name ? ` • ${match.display_name}` : ''}
                  </p>
                </div>

                {isConnected ? (
                  <button
                    type="button"
                    disabled={busyProvider === id}
                    onClick={() => void handleDisconnect(id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50"
                  >
                    {busyProvider === id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Unlink className="h-3.5 w-3.5" />}
                    Disconnect
                  </button>
                ) : (
                  <a
                    href={`/api/oauth/${id}/connect`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    Connect
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
