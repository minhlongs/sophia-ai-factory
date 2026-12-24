/**
 * cmd-k-action-builder — builds action list items for CmdK palette
 *
 * @module components/cmd-k/cmd-k-action-builder
 */

'use client';

import type { CmdKAction } from './cmd-k-action-types';

/** Static dashboard page routes (canonical Affiliate Video workflow) */
export const STATIC_PAGES: Array<{ label: string; href: string }> = [
  { label: 'Overview', href: '/dashboard' },
  { label: 'Video Studio & ZAi Radar', href: '/video-studio' },
  { label: 'Approvals & Pinned Links', href: '/dashboard/approvals' },
  { label: 'Campaigns', href: '/dashboard/campaigns' },
  { label: 'Commissions & USDT Payouts', href: '/dashboard/monetization' },
  { label: '1-Key BYOK Setup', href: '/setup' },
  { label: 'Settings', href: '/dashboard/settings' },
  { label: 'Guides & Operational SOPs', href: '/dashboard/docs/runbooks' },
];

export interface SopInstallation {
  id: string;
  sop_name: string;
}

export interface MissionSummary {
  id: string;
  command: string;
}

export interface BuildCmdKActionsInput {
  isAdmin: boolean;
  installations: SopInstallation[];
  missions: MissionSummary[];
  onNavigate: (href: string) => void;
  onRunSop?: (installationId: string, sopName: string) => void;
  labels: {
    openMarketplace: string;
    adminOps: string;
    showQueueDepth: string;
  };
}

export function buildCmdKActionList({
  isAdmin,
  installations,
  missions,
  onNavigate,
  onRunSop,
  labels,
}: BuildCmdKActionsInput): CmdKAction[] {
  const actions: CmdKAction[] = [];

  for (const page of STATIC_PAGES) {
    actions.push({
      id: `page:${page.href}`,
      label: page.label,
      group: 'pages',
      description: page.href,
      onSelect: () => onNavigate(page.href),
    });
  }

  if (isAdmin) {
    for (const inst of installations) {
      actions.push({
        id: `sop:run:${inst.id}`,
        label: `Run ${inst.sop_name}`,
        group: 'sops',
        adminOnly: true,
        onSelect: () => onRunSop?.(inst.id, inst.sop_name),
      });
    }

    actions.push({
      id: 'page:sop-marketplace',
      label: labels.openMarketplace,
      group: 'sops',
      adminOnly: true,
      onSelect: () => onNavigate('/dashboard/sop-marketplace'),
    });

    for (const mission of missions) {
      actions.push({
        id: `mission:${mission.id}`,
        label: mission.command.slice(0, 60),
        group: 'missions',
        description: `#${mission.id.slice(0, 8)}`,
        adminOnly: true,
        onSelect: () => onNavigate(`/dashboard/missions/${mission.id}`),
      });
    }

    actions.push(
      {
        id: 'admin:ops',
        label: labels.adminOps,
        group: 'admin',
        adminOnly: true,
        onSelect: () => onNavigate('/dashboard/admin/monitoring'),
      },
      {
        id: 'admin:queue',
        label: labels.showQueueDepth,
        group: 'admin',
        adminOnly: true,
        onSelect: () => onNavigate('/dashboard/admin/monitoring?tab=queue'),
      },
    );
  }

  return actions;
}
