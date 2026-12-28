/**
 * @vitest-environment node
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { SOPHIA_MCP_TOOL_NAMES } from '@/tree/mcp-video-agent/mcp-protocol-types';
import { handlePullMarketingTelemetry } from '@/tree/mcp-video-agent/marketing-execution/pull-marketing-telemetry';
import { buildZeroIpMasterZaiCliScript } from '@/tree/mcp-video-agent/zai-master-installer';
import {
  buildZaiSovereignSkillsManifest,
  ZAI_HARNESS_PROTOCOL_VERSION,
} from '@/tree/mcp-video-agent/zai-skills-manifest';
import { ZAI_LOCAL_MCP_TOOL_NAMES } from '@/tree/mcp-video-agent/zai-zero-ip-local-media-muscle';

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0, tempDirs.length)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('Wave 98 Sophia Cloud Post-Publish Flywheel & Zero-IP OPC CLI Parity', () => {
  it('evaluates 6-window postPublishSnapshots in sophia_pull_marketing_telemetry while preserving exact 18+9=27 MCP tool counts', () => {
    expect(SOPHIA_MCP_TOOL_NAMES).toHaveLength(18);
    expect(ZAI_LOCAL_MCP_TOOL_NAMES).toHaveLength(9);

    const res = handlePullMarketingTelemetry(
      {
        campaignId: 'camp_w98_01',
        brandName: 'Cometly',
        network: 'firstpromoter',
        hookVariants: [
          {
            variantId: 'short_01',
            subId: 'cmt_sh1',
            impressions3s: 4200,
            retainedAt3s: 3100,
            bridgeClicks: 140,
            couponCopies: 42,
            outboundVendorClicks: 98,
            attributedRevenueUsd: 540,
          },
        ],
        postPublishSnapshots: [
          {
            platform: 'youtube_long',
            elapsedHours: 24,
            impressions: 2400,
            views: 68,
            ctrPct: 2.8,
            retention3sPct: 68,
            bodyWatchTimeSharePct: 58,
            pinnedLinkAlive: true,
            bridgeClicks: 14,
          },
          {
            platform: 'tiktok',
            elapsedHours: 24,
            impressions: 4800,
            views: 2900,
            retention3sPct: 71,
            bodyWatchTimeSharePct: 51,
            pinnedLinkAlive: false,
            bridgeClicks: 0,
            topComments: ['Is Cometly actually better than hyros for B2B SaaS?'],
          },
        ],
      },
      { ownerId: 'owner_master_w98', tier: 'MASTER' },
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const data = res.data as {
      postPublishPatrol?: {
        activeWindow: string;
        prescriptions: Array<{ code: string }>;
      };
    };
    expect(data.postPublishPatrol?.activeWindow).toBe('T+24h');
    const codes = data.postPublishPatrol?.prescriptions.map((p) => p.code) ?? [];
    expect(codes).toContain('PACKAGING_RESCUE_SWAP_B');
    expect(codes).toContain('PINNED_BRIDGE_GHOSTED_ALERT');
    expect(codes).toContain('COMMENT_OBJECTION_TO_SHORT_SPINOFF');
  });

  it('executes Zero-IP cli.mjs zai opc init/patrol/brief in isolated HOME and maintains 56-entry manifest parity', () => {
    const manifest = buildZaiSovereignSkillsManifest();
    expect(ZAI_HARNESS_PROTOCOL_VERSION).toBe('2026.12.98');
    expect(manifest.entries).toHaveLength(56);
    expect(manifest.entries.some((e) => e.relativePath === '.claude/skills/zai-opc/SKILL.md')).toBe(true);
    expect(manifest.entries.some((e) => e.relativePath === '.claude/commands/zai-opc.md')).toBe(true);

    const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'zai-w98-zeroip-'));
    tempDirs.push(fakeHome);
    const cliPath = path.join(fakeHome, 'cli.mjs');
    fs.writeFileSync(
      cliPath,
      buildZeroIpMasterZaiCliScript({ defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp' }),
      'utf8',
    );

    const env = { ...process.env, HOME: fakeHome };
    const run = (args: string[]) => {
      const out = spawnSync(process.execPath, [cliPath, ...args], { env, encoding: 'utf8' });
      expect(out.status).toBe(0);
      return JSON.parse(out.stdout) as Record<string, unknown>;
    };

    expect(run(['opc', 'init', '--json']).ok).toBe(true);
    const patrol = run(['opc', 'patrol', '--twin', 'ghosted_pinned_link', '--json']);
    expect(patrol.ok).toBe(true);
    const report = patrol.report as { prescriptions: Array<{ code: string }> };
    expect(report.prescriptions.some((p) => p.code === 'PINNED_BRIDGE_GHOSTED_ALERT')).toBe(true);
    expect(run(['opc', 'brief', '--json']).ok).toBe(true);
  });
});
