import { describe, it, expect, vi } from 'vitest';
import { STATIC_PAGES, buildCmdKActionList } from '../cmd-k-action-builder';

const LABELS = {
  openMarketplace: 'Open SOP Marketplace',
  adminOps: 'Admin Ops',
  showQueueDepth: 'Queue Depth',
};

describe('cmd-k-action-builder — canonical Affiliate Video pages & admin gating', () => {
  it('exposes clean Affiliate Video pages in STATIC_PAGES without legacy Missions or SOP Marketplace', () => {
    const hrefs = STATIC_PAGES.map((p) => p.href);
    expect(hrefs).toEqual([
      '/dashboard',
      '/video-studio',
      '/dashboard/approvals',
      '/dashboard/campaigns',
      '/dashboard/monetization',
      '/setup',
      '/dashboard/settings',
      '/dashboard/docs/runbooks',
    ]);
    expect(hrefs).not.toContain('/dashboard/missions');
    expect(hrefs).not.toContain('/dashboard/sop-marketplace');
    expect(hrefs).not.toContain('/dashboard/sops');
  });

  it('excludes legacy sops, missions, and admin actions for regular non-admin users', () => {
    const onNavigate = vi.fn();
    const actions = buildCmdKActionList({
      isAdmin: false,
      installations: [{ id: 'inst-1', sop_name: 'Legacy SOP' }],
      missions: [{ id: 'mis-1', command: 'Legacy Mission' }],
      onNavigate,
      onRunSop: vi.fn(),
      labels: LABELS,
    });

    expect(actions.every((a) => a.group === 'pages')).toBe(true);
    expect(actions.some((a) => a.group === 'sops')).toBe(false);
    expect(actions.some((a) => a.group === 'missions')).toBe(false);
    expect(actions.some((a) => a.group === 'admin')).toBe(false);
    expect(actions.some((a) => a.id === 'page:sop-marketplace')).toBe(false);
  });

  it('includes sops, missions, and admin groups when isAdmin is true', () => {
    const onNavigate = vi.fn();
    const onRunSop = vi.fn();
    const actions = buildCmdKActionList({
      isAdmin: true,
      installations: [{ id: 'inst-1', sop_name: 'Daily Audit' }],
      missions: [{ id: 'mis-1', command: 'Run audit mission' }],
      onNavigate,
      onRunSop,
      labels: LABELS,
    });

    expect(actions.some((a) => a.id === 'sop:run:inst-1' && a.group === 'sops')).toBe(true);
    expect(actions.some((a) => a.id === 'page:sop-marketplace' && a.group === 'sops')).toBe(true);
    expect(actions.some((a) => a.id === 'mission:mis-1' && a.group === 'missions')).toBe(true);
    expect(actions.some((a) => a.id === 'admin:ops' && a.group === 'admin')).toBe(true);
    expect(actions.some((a) => a.id === 'admin:queue' && a.group === 'admin')).toBe(true);

    // Exercise onSelect handlers for static, SOP, mission, and admin actions
    actions.find((a) => a.id === 'page:/video-studio')?.onSelect();
    actions.find((a) => a.id === 'sop:run:inst-1')?.onSelect();
    actions.find((a) => a.id === 'page:sop-marketplace')?.onSelect();
    actions.find((a) => a.id === 'mission:mis-1')?.onSelect();
    actions.find((a) => a.id === 'admin:ops')?.onSelect();
    actions.find((a) => a.id === 'admin:queue')?.onSelect();

    expect(onRunSop).toHaveBeenCalledWith('inst-1', 'Daily Audit');
    expect(onNavigate).toHaveBeenCalledWith('/video-studio');
    expect(onNavigate).toHaveBeenCalledWith('/dashboard/sop-marketplace');
    expect(onNavigate).toHaveBeenCalledWith('/dashboard/missions/mis-1');
    expect(onNavigate).toHaveBeenCalledWith('/dashboard/admin/monitoring');
    expect(onNavigate).toHaveBeenCalledWith('/dashboard/admin/monitoring?tab=queue');
  });
});
