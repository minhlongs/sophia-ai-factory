'use client';

import React from 'react';
import { isIpInCidr } from '@/seed/security/ip-cidr-matcher';
import type { GeoBlockCopy, GeoBlockEntry } from './geo-block-copy';

interface GeoBlockAllowlistTableProps {
  entries: GeoBlockEntry[];
  currentIp: string | null;
  enabled: boolean;
  busy: boolean;
  copy: GeoBlockCopy;
  onRemove: (cidr: string) => void;
}

export function GeoBlockAllowlistTable({
  entries,
  currentIp,
  enabled,
  busy,
  copy,
  onRemove,
}: GeoBlockAllowlistTableProps) {
  return (
    <section className="rounded-2xl border border-border bg-card p-6">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold text-foreground">
          {copy.listTitle}
        </h2>
        <span className="rounded-full bg-muted px-3 py-1 font-mono text-xs text-muted-foreground">
          {entries.length}
        </span>
      </div>

      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">{copy.emptyList}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                <th className="py-3 pr-4">{copy.colCidr}</th>
                <th className="py-3 pr-4">{copy.colLabel}</th>
                <th className="py-3 pr-4">{copy.colAddedAt}</th>
                <th className="py-3 text-right">{copy.colAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {entries.map((entry) => {
                const matchesSelf = Boolean(currentIp && isIpInCidr(currentIp, entry.cidr));
                return (
                  <tr key={entry.cidr} className="align-middle">
                    <td className="py-3 pr-4 font-mono text-xs text-foreground">
                      <div>{entry.cidr}</div>
                      {enabled && matchesSelf && (
                        <p className="mt-1 font-sans text-xs text-accent">
                          {copy.selfRemoveWarning}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground">
                      {entry.label || '—'}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-muted-foreground">
                      {entry.addedAt ? entry.addedAt.slice(0, 19).replace('T', ' ') : '—'}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onRemove(entry.cidr)}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 px-4 text-xs font-medium text-destructive transition hover:bg-destructive/20 disabled:opacity-50"
                      >
                        {copy.removeButton}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
