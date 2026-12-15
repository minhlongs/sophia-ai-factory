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
    <section className="rounded-2xl border border-[#E2E8F0] dark:border-white/10 bg-white dark:bg-[#121319] p-6">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-[#F8F9FC]">
          {copy.listTitle}
        </h2>
        <span className="rounded-full bg-slate-100 dark:bg-[#1A1B22] px-3 py-1 font-mono text-xs text-slate-700 dark:text-slate-300">
          {entries.length}
        </span>
      </div>

      {entries.length === 0 ? (
        <p className="text-sm text-slate-600 dark:text-slate-400">{copy.emptyList}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] dark:border-white/10 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 pr-4">{copy.colCidr}</th>
                <th className="py-3 pr-4">{copy.colLabel}</th>
                <th className="py-3 pr-4">{copy.colAddedAt}</th>
                <th className="py-3 text-right">{copy.colAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10">
              {entries.map((entry) => {
                const matchesSelf = Boolean(currentIp && isIpInCidr(currentIp, entry.cidr));
                return (
                  <tr key={entry.cidr} className="align-middle">
                    <td className="py-3 pr-4 font-mono text-xs text-slate-900 dark:text-[#F8F9FC]">
                      <div>{entry.cidr}</div>
                      {enabled && matchesSelf && (
                        <p className="mt-1 font-sans text-xs text-[#B45309] dark:text-[#F59E0B]">
                          {copy.selfRemoveWarning}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-slate-700 dark:text-slate-300">
                      {entry.label || '—'}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {entry.addedAt ? entry.addedAt.slice(0, 19).replace('T', ' ') : '—'}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onRemove(entry.cidr)}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-red-500/30 bg-red-500/10 px-4 text-xs font-medium text-red-700 dark:text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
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
