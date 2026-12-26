import { describe, it, expect } from 'vitest';
import {
  JSON_RPC_ERROR_CODES,
  MCP_CLIENT_OPTIONS,
  MCP_ENDPOINT_URL,
  MCP_TOOL_DESCRIPTORS,
  SOPHIA_MCP_INSPIRATION_GALLERY,
  ZAI_SOVEREIGN_TOOL_ARSENAL,
  ZAI_THREE_GATE_BLUEPRINT,
  buildJsonRpcError,
  buildJsonRpcSuccess,
  buildMcpClientConfigSnippet,
  buildZaiSovereignToolArsenal,
  executeSophiaMcpTool,
  synthesizeZaiAtozMission,
} from '@/tree/mcp-video-agent';
import {
  buildClaudeCodeCliAddCommands,
  buildZaiMasterSelfInstallCommands,
  buildZaiNativeCockpitCommands,
  normalizeOperatorHandle,
} from '@/tree/mcp-video-agent/mcp-inspiration-gallery';
import { BLOCKED_INTERMEDIARY_NETWORKS } from '@/tree/affiliate/zai-radar/zai-radar-types';

const CTX = { ownerId: 'user_test_owner_01', keyId: 'key_01' };

describe('mcp-protocol-types helpers', () => {
  it('builds JSON-RPC 2.0 success and error envelopes', () => {
    expect(buildJsonRpcSuccess(1, { ok: true })).toEqual({
      jsonrpc: '2.0',
      id: 1,
      result: { ok: true },
    });
    expect(buildJsonRpcError('req-2', JSON_RPC_ERROR_CODES.INVALID_PARAMS, 'bad')).toEqual({
      jsonrpc: '2.0',
      id: 'req-2',
      error: { code: -32602, message: 'bad' },
    });
    expect(buildJsonRpcError(null, -32603, 'boom', { detail: 'x' })).toEqual({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32603, message: 'boom', data: { detail: 'x' } },
    });
  });
});

describe('mcp-inspiration-gallery & client snippets', () => {
  it('exposes 7 bilingual workflows, 4 client options, and 18 direct-brand MCP tools', () => {
    expect(SOPHIA_MCP_INSPIRATION_GALLERY).toHaveLength(7);
    expect(MCP_CLIENT_OPTIONS).toHaveLength(4);
    expect(MCP_TOOL_DESCRIPTORS).toHaveLength(18);

    const huntDescriptor = MCP_TOOL_DESCRIPTORS.find((t) => t.name === 'sophia_zai_hunt_deals');
    expect(huntDescriptor).toBeDefined();
    expect(JSON.stringify(huntDescriptor?.inputSchema)).not.toContain('partnerstack');
    expect(JSON.stringify(huntDescriptor?.inputSchema)).toContain('firstpromoter');
  });

  it('generates valid JSON configs for all 4 clients and Zero-IP partner thin-client config for claude_code', () => {
    expect(MCP_CLIENT_OPTIONS.map((c) => c.id)).toEqual([
      'claude_code',
      'cursor',
      'codex_windsurf',
      'claude_desktop',
    ]);

    for (const client of MCP_CLIENT_OPTIONS) {
      const snippet = buildMcpClientConfigSnippet(client.id, 'sk_test_123');
      const parsed = JSON.parse(snippet) as { mcpServers: Record<string, Record<string, unknown>> };
      const entry = parsed.mcpServers['sophia-video-affiliate'];
      expect(entry).toBeDefined();
      if (client.id === 'claude_desktop') {
        expect(entry.command).toBe('npx');
        expect(entry.args).toContain(MCP_ENDPOINT_URL);
        expect(entry.args).toContain('Authorization: Bearer sk_test_123');
      } else {
        expect(entry.url).toBe(MCP_ENDPOINT_URL);
        expect(entry.headers).toEqual({ Authorization: 'Bearer sk_test_123' });
      }
      if (client.id === 'claude_code') {
        const localZaiServer = parsed.mcpServers['zai-local'];
        expect(localZaiServer).toEqual({
          type: 'stdio',
          command: 'zsh',
          args: ['-lc', '~/.zai/bin/zai mcp'],
        });
      }
    }

    // Legacy openclaw client ID remains accepted for backward compatibility
    const legacyOpenclaw = JSON.parse(buildMcpClientConfigSnippet('openclaw', 'sk_legacy')) as {
      mcpServers: Record<string, Record<string, unknown>>;
    };
    expect(legacyOpenclaw.mcpServers['sophia-video-affiliate']?.url).toBe(MCP_ENDPOINT_URL);

    const defaultSnippet = buildMcpClientConfigSnippet('cursor', '   ');
    expect(defaultSnippet).toContain('Bearer YOUR_SOPHIA_API_KEY');

    const cliCommands = buildClaudeCodeCliAddCommands('sk_live_abc');
    expect(cliCommands).toContain(
      `claude mcp add --transport http sophia-video-affiliate '${MCP_ENDPOINT_URL}' --header 'Authorization: Bearer sk_live_abc'`,
    );
    expect(cliCommands).toContain(
      'claude mcp add --transport stdio zai-local -- ~/.zai/bin/zai mcp',
    );
    expect(buildClaudeCodeCliAddCommands('   ')).toContain('YOUR_SOPHIA_API_KEY');

    // Shell metacharacters and newlines must be safely single-quoted & stripped
    const hostileCli = buildClaudeCodeCliAddCommands("sk_$(id)'`uname`\nrm -rf /", 'https://aff.mekongmind.com/api/mcp;id');
    expect(hostileCli.split('\n')).toHaveLength(2);
    expect(hostileCli).toContain("'Authorization: Bearer sk_$(id)'\\''`uname`rm -rf /'");
    expect(hostileCli).toContain("'https://aff.mekongmind.com/api/mcp;id'");
  });

  it('normalizes operator handles from emails and builds 1-click MASTER ZAi self-install commands', () => {
    expect(normalizeOperatorHandle('huuthong.dongthap@gmail.com')).toBe('huuthong.dongthap');
    expect(normalizeOperatorHandle('  alice+prod@example.com  ')).toBe('alice-prod');
    expect(normalizeOperatorHandle('alex.nguyen_01-pro')).toBe('alex.nguyen_01-pro');
    expect(normalizeOperatorHandle(null)).toBe('YOUR_OPERATOR_HANDLE');
    expect(normalizeOperatorHandle('alex;rm@evil.com')).toBe('YOUR_OPERATOR_HANDLE');
    expect(normalizeOperatorHandle('a..b@gmail.com')).toBe('YOUR_OPERATOR_HANDLE');

    const selfInstall = buildZaiMasterSelfInstallCommands(
      'raas_live_master_01',
      'https://aff.mekongmind.com/api/mcp',
      'huuthong.dongthap@gmail.com',
    );
    expect(selfInstall.split('\n')).toEqual([
      "curl -fsSL 'https://aff.mekongmind.com/api/zai/install' -H 'Authorization: Bearer raas_live_master_01' | bash",
      "~/.zai/bin/zai cockpit --profile 'huuthong.dongthap'",
    ]);

    const defaultInstall = buildZaiMasterSelfInstallCommands();
    expect(defaultInstall.split('\n')).toEqual([
      "curl -fsSL 'https://aff.mekongmind.com/api/zai/install' -H 'Authorization: Bearer YOUR_SOPHIA_API_KEY' | bash",
      "~/.zai/bin/zai cockpit --profile 'YOUR_OPERATOR_HANDLE'",
    ]);

    // Hostile/non-HTTP(S) origins fall back to canonical HTTPS origin
    for (const hostileOrigin of ['-K /etc/passwd', 'file:///etc/passwd', 'http://evil.example/api/mcp']) {
      const safeCmd = buildZaiMasterSelfInstallCommands('sk_1', hostileOrigin, 'huuthong.dongthap');
      expect(safeCmd.split('\n')[0]).toBe(
        "curl -fsSL 'https://aff.mekongmind.com/api/zai/install' -H 'Authorization: Bearer sk_1' | bash",
      );
    }
  });

  it('builds sanitized 2-line macOS native Terminal.app hermetic ZAi cockpit commands', () => {
    const defaultCmds = buildZaiNativeCockpitCommands();
    expect(defaultCmds.split('\n')).toEqual([
      "~/.zai/bin/zai cockpit --profile 'YOUR_OPERATOR_HANDLE'",
      "~/.zai/bin/zai atoz preflight-and-run --profile 'YOUR_OPERATOR_HANDLE' --target example.com --pack 1_long_3_short",
    ]);

    const emailCmds = buildZaiNativeCockpitCommands('huuthong.dongthap@gmail.com');
    expect(emailCmds.split('\n')).toEqual([
      "~/.zai/bin/zai cockpit --profile 'huuthong.dongthap'",
      "~/.zai/bin/zai atoz preflight-and-run --profile 'huuthong.dongthap' --target example.com --pack 1_long_3_short",
    ]);

    const customCmds = buildZaiNativeCockpitCommands('  alex.nguyen_01-pro  ');
    expect(customCmds.split('\n')).toEqual([
      "~/.zai/bin/zai cockpit --profile 'alex.nguyen_01-pro'",
      "~/.zai/bin/zai atoz preflight-and-run --profile 'alex.nguyen_01-pro' --target example.com --pack 1_long_3_short",
    ]);

    for (const hostile of [
      '',
      '   ',
      '.',
      '..',
      'a..b',
      '--eval',
      '-f',
      'a'.repeat(65),
      'alex; rm -rf /',
      "alex'$(id)",
      'alex\nwhoami',
      'alex/../../etc',
    ]) {
      const sanitized = buildZaiNativeCockpitCommands(hostile);
      expect(sanitized.split('\n')).toEqual([
        "~/.zai/bin/zai cockpit --profile 'YOUR_OPERATOR_HANDLE'",
        "~/.zai/bin/zai atoz preflight-and-run --profile 'YOUR_OPERATOR_HANDLE' --target example.com --pack 1_long_3_short",
      ]);
    }
  });
});

describe('executeSophiaMcpTool — all 8 tools', () => {
  it('sophia_zai_hunt_deals filters by minScore, category, query, and limit', () => {
    const res = executeSophiaMcpTool(
      'sophia_zai_hunt_deals',
      { minScore: 60, category: 'firstpromoter', query: 'pictory', limit: 3 },
      CTX,
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      const data = res.data as { ownerId: string; totalMatched: number; deals: Array<{ slug: string }> };
      expect(data.ownerId).toBe(CTX.ownerId);
      expect(data.totalMatched).toBe(1);
      expect(data.deals[0]?.slug).toBe('pictory');
    }

    const bad = executeSophiaMcpTool('sophia_zai_hunt_deals', { limit: 99 }, CTX);
    expect(bad.ok).toBe(false);

    const defaults = executeSophiaMcpTool('sophia_zai_hunt_deals', undefined, CTX);
    expect(defaults.ok).toBe(true);
    if (defaults.ok) {
      const data = defaults.data as { totalMatched: number; deals: unknown[] };
      expect(data.totalMatched).toBeGreaterThanOrEqual(8);
      expect(data.deals).toHaveLength(8);
    }

    const noMatch = executeSophiaMcpTool(
      'sophia_zai_hunt_deals',
      { category: 'nonexistent-category-xyz' },
      CTX,
    );
    expect(noMatch.ok).toBe(true);
    if (noMatch.ok) {
      expect((noMatch.data as { totalMatched: number }).totalMatched).toBe(0);
    }
  });

  it('sophia_plan_1long_3short_funnel returns 4 slots with unique sub_ids in VI and EN', () => {
    const viRes = executeSophiaMcpTool(
      'sophia_plan_1long_3short_funnel',
      {
        productName: 'ElevenLabs Voice',
        productUrl: 'https://elevenlabs.io',
        vanityCoupon: 'VOICE22',
        baseSubId: 'el_q4',
        locale: 'vi',
      },
      CTX,
    );
    expect(viRes.ok).toBe(true);
    if (viRes.ok) {
      const data = viRes.data as {
        packRatio: string;
        slots: Array<{ subId: string; format: string; targetDurationSec: number }>;
      };
      expect(data.packRatio).toBe('1_long_3_short');
      expect(data.slots).toHaveLength(4);
      expect(data.slots[0]?.format).toBe('16:9');
      expect(data.slots[0]?.targetDurationSec).toBe(105);
      expect(data.slots.slice(1).every((s) => s.format === '9:16')).toBe(true);
      expect(new Set(data.slots.map((s) => s.subId)).size).toBe(4);
    }

    const enRes = executeSophiaMcpTool(
      'sophia_plan_1long_3short_funnel',
      { productName: '!!!', productUrl: 'https://framer.com' },
      CTX,
    );
    expect(enRes.ok).toBe(true);
    if (enRes.ok) {
      const data = enRes.data as { slots: Array<{ subId: string }> };
      expect(data.slots[0]?.subId).toBe('sophia_offer_yt_long');
    }

    const invalid = executeSophiaMcpTool(
      'sophia_plan_1long_3short_funnel',
      { productName: 'Test', productUrl: 'http://insecure.example.com' },
      CTX,
    );
    expect(invalid.ok).toBe(false);
  });

  it('sophia_score_video_conversion scores high vs low quality scripts and emits autoFixes', () => {
    const strongTranscript =
      'Watch this live screen demo inside ElevenLabs dashboard. In 30 seconds you clone studio voiceovers with zero mic setup. Click the pinned comment link and apply code VOICE22 to start your free trial today. ' +
      'Every step is shown on screen so you can replicate the workflow immediately and save hours every week on video production without hiring voice actors.';
    const high = executeSophiaMcpTool(
      'sophia_score_video_conversion',
      {
        hookText: 'Stop wasting 4 hours recording voiceovers — watch this 30s live demo!',
        fullTranscript: strongTranscript,
        durationSec: 30,
        vanityCoupon: 'VOICE22',
        hasLiveUiProof: true,
        locale: 'en',
      },
      CTX,
    );
    expect(high.ok).toBe(true);
    if (high.ok) {
      const data = high.data as { score: number; grade: string; autoFixes: string[] };
      expect(data.score).toBeGreaterThanOrEqual(85);
      expect(data.grade).toBe('A');
      expect(data.autoFixes).toHaveLength(0);
    }

    const weak = executeSophiaMcpTool(
      'sophia_score_video_conversion',
      {
        hookText: 'Xin chào',
        fullTranscript: 'Kiếm tiền tỷ chắc chắn ngay hôm nay rất dễ dàng.',
        durationSec: 12,
        vanityCoupon: 'CODE99',
        hasLiveUiProof: false,
        locale: 'vi',
      },
      CTX,
    );
    expect(weak.ok).toBe(true);
    if (weak.ok) {
      const data = weak.data as { score: number; autoFixes: string[] };
      expect(data.score).toBeLessThan(60);
      expect(data.autoFixes.length).toBeGreaterThanOrEqual(4);
    }

    const invalid = executeSophiaMcpTool(
      'sophia_score_video_conversion',
      { hookText: '', fullTranscript: '', durationSec: 1 },
      CTX,
    );
    expect(invalid.ok).toBe(false);

    const weakEn = executeSophiaMcpTool(
      'sophia_score_video_conversion',
      {
        hookText: 'Hello friends',
        fullTranscript: 'Get rich overnight with this app.',
        durationSec: 100,
        vanityCoupon: 'SAVE10',
        hasLiveUiProof: false,
        locale: 'en',
      },
      CTX,
    );
    expect(weakEn.ok).toBe(true);
    if (weakEn.ok) {
      const data = weakEn.data as { grade: string; autoFixes: string[] };
      expect(data.grade).toBe('D');
      expect(data.autoFixes.length).toBeGreaterThanOrEqual(5);
    }

    const midLong = executeSophiaMcpTool(
      'sophia_score_video_conversion',
      {
        hookText: 'How to cut editing time by 50% with this live workflow',
        fullTranscript: `${'Watch this dashboard screen demo and click the pinned link. '.repeat(60)}`,
        durationSec: 300,
        hasLiveUiProof: true,
        locale: 'en',
      },
      CTX,
    );
    expect(midLong.ok).toBe(true);
    if (midLong.ok) {
      const data = midLong.data as { grade: string };
      expect(['A', 'B']).toContain(data.grade);
    }
  });

  it('sophia_export_fcpxml_110 produces DTD-valid FCPXML 1.10 and rejects non-HTTPS URLs', () => {
    const res = executeSophiaMcpTool(
      'sophia_export_fcpxml_110',
      {
        projectId: 'proj_15a',
        title: 'Affiliate Hook Cut',
        videoTracks: [
          {
            id: 'v1',
            name: 'Hook Clip',
            sourceUri: 'https://cdn.example.com/hook.mp4',
            startMs: 0,
            durationMs: 5000,
          },
        ],
        audioTracks: [
          {
            id: 'a1',
            name: 'Voiceover',
            sourceUri: 'https://cdn.example.com/vo.mp3',
            startMs: 0,
            durationMs: 5000,
          },
        ],
        subtitleCues: [
          { id: 'c1', text: 'Use VOICE22', startMs: 1000, durationMs: 2000 },
        ],
      },
      CTX,
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      const data = res.data as { format: string; fcpxml: string; tracks: { video: number; audio: number; subtitles: number } };
      expect(data.format).toBe('fcpxml-1.10');
      expect(data.fcpxml).toContain('<fcpxml version="1.10">');
      expect(data.tracks).toEqual({ video: 1, audio: 1, subtitles: 1 });
    }

    const ssrfBlocked = executeSophiaMcpTool(
      'sophia_export_fcpxml_110',
      {
        projectId: 'proj_bad',
        title: 'Bad Clip',
        videoTracks: [
          {
            id: 'v1',
            name: 'Localhost',
            sourceUri: 'https://127.0.0.1/secret.mp4',
            startMs: 0,
            durationMs: 2000,
          },
        ],
      },
      CTX,
    );
    expect(ssrfBlocked.ok).toBe(false);

    const emptyTracks = executeSophiaMcpTool(
      'sophia_export_fcpxml_110',
      { projectId: 'p', title: 't', videoTracks: [] },
      CTX,
    );
    expect(emptyTracks.ok).toBe(false);
  });

  it('sophia_compute_prime_schedule computes staggered buyer timestamps', () => {
    const res = executeSophiaMcpTool(
      'sophia_compute_prime_schedule',
      {
        videoLocale: 'vi',
        nowUnixSec: 1_766_500_000,
        seedKey: 'campaign-15a',
      },
      CTX,
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      const data = res.data as {
        ownerId: string;
        schedule: { videoLocale: string; timezone: string; youtubeUnixSec: number; tiktokUnixSec: number; instagramUnixSec: number };
      };
      expect(data.ownerId).toBe(CTX.ownerId);
      expect(data.schedule.videoLocale).toBe('vi');
      expect(data.schedule.timezone).toBe('Asia/Ho_Chi_Minh');
      expect(data.schedule.tiktokUnixSec).toBeGreaterThan(data.schedule.youtubeUnixSec);
      expect(data.schedule.instagramUnixSec).toBeGreaterThan(data.schedule.tiktokUnixSec);
    }

    const invalid = executeSophiaMcpTool(
      'sophia_compute_prime_schedule',
      { videoLocale: 'xx', seedKey: 's' },
      CTX,
    );
    expect(invalid.ok).toBe(false);

    const defaultNow = executeSophiaMcpTool(
      'sophia_compute_prime_schedule',
      { videoLocale: 'en', seedKey: 'default-now-seed' },
      CTX,
    );
    expect(defaultNow.ok).toBe(true);
  });

  it('sophia_list_inspiration_workflows returns localized blueprints and supports category filter', () => {
    const allVi = executeSophiaMcpTool('sophia_list_inspiration_workflows', { locale: 'vi' }, CTX);
    expect(allVi.ok).toBe(true);
    if (allVi.ok) {
      const data = allVi.data as { count: number; locale: string };
      expect(data.count).toBe(7);
      expect(data.locale).toBe('vi');
    }

    const filtered = executeSophiaMcpTool(
      'sophia_list_inspiration_workflows',
      { locale: 'en', category: 'nle_export' },
      CTX,
    );
    expect(filtered.ok).toBe(true);
    if (filtered.ok) {
      const data = filtered.data as { count: number; workflows: Array<{ id: string }> };
      expect(data.count).toBe(1);
      expect(data.workflows[0]?.id).toBe('premiere-resolve-fcpxml-bridge');
    }

    const badCat = executeSophiaMcpTool(
      'sophia_list_inspiration_workflows',
      { category: 'not_a_category' },
      CTX,
    );
    expect(badCat.ok).toBe(false);
  });

  it('sophia_zai_reconcile_direct_usd audits variance, enforces payoutHandledBySophia=false, and rejects all 13 intermediaries', () => {
    const underRes = executeSophiaMcpTool(
      'sophia_zai_reconcile_direct_usd',
      {
        brandName: 'Pictory',
        network: 'firstpromoter',
        vendorPortalUrl: 'https://pictory.firstpromoter.com',
        periodLabel: '2026-12',
        expectedUsd: 1000,
        reportedPortalUsd: 820,
        trackedClicks: 420,
        trackedConversions: 18,
        locale: 'vi',
      },
      CTX,
    );
    expect(underRes.ok).toBe(true);
    if (underRes.ok) {
      const data = underRes.data as {
        ownerId: string;
        payoutHandledBySophia: boolean;
        status: string;
        varianceUsd: number;
        variancePct: number;
        leakDiagnostics: string[];
        selfWithdrawalChecklist: string[];
      };
      expect(data.ownerId).toBe(CTX.ownerId);
      expect(data.payoutHandledBySophia).toBe(false);
      expect(data.status).toBe('under_reported');
      expect(data.varianceUsd).toBe(-180);
      expect(data.variancePct).toBe(-18);
      expect(data.leakDiagnostics.length).toBeGreaterThanOrEqual(2);
      expect(data.selfWithdrawalChecklist.length).toBeGreaterThanOrEqual(3);
    }

    const matchedRes = executeSophiaMcpTool(
      'sophia_zai_reconcile_direct_usd',
      {
        brandName: 'ElevenLabs',
        network: 'direct',
        expectedUsd: 500,
        reportedPortalUsd: 500,
        locale: 'en',
      },
      CTX,
    );
    expect(matchedRes.ok).toBe(true);
    if (matchedRes.ok) {
      expect((matchedRes.data as { status: string }).status).toBe('matched');
    }

    const overRes = executeSophiaMcpTool(
      'sophia_zai_reconcile_direct_usd',
      {
        brandName: 'Framer',
        network: 'rewardful',
        expectedUsd: 0,
        reportedPortalUsd: 120,
        locale: 'en',
      },
      CTX,
    );
    expect(overRes.ok).toBe(true);
    if (overRes.ok) {
      const data = overRes.data as { status: string; variancePct: number };
      expect(data.status).toBe('over_reported');
      expect(data.variancePct).toBe(100);
    }

    for (const blocked of BLOCKED_INTERMEDIARY_NETWORKS) {
      const rejected = executeSophiaMcpTool(
        'sophia_zai_reconcile_direct_usd',
        {
          brandName: 'BlockedVendor',
          network: blocked,
          expectedUsd: 200,
          reportedPortalUsd: 200,
        },
        CTX,
      );
      expect(rejected.ok, `Expected intermediary ${blocked} to be rejected`).toBe(false);
    }

    const unknownNet = executeSophiaMcpTool(
      'sophia_zai_reconcile_direct_usd',
      { brandName: 'Mystery', network: 'custom_middleman', expectedUsd: 100, reportedPortalUsd: 100 },
      CTX,
    );
    expect(unknownNet.ok).toBe(false);

    const insecureUrl = executeSophiaMcpTool(
      'sophia_zai_reconcile_direct_usd',
      {
        brandName: 'Pictory',
        network: 'firstpromoter',
        vendorPortalUrl: 'http://insecure.example.com',
        expectedUsd: 100,
        reportedPortalUsd: 100,
      },
      CTX,
    );
    expect(insecureUrl.ok).toBe(false);

    // High-value 2% shortfall ($200 on $10,000) must flag under_reported, not matched
    const largeShortfall = executeSophiaMcpTool(
      'sophia_zai_reconcile_direct_usd',
      {
        brandName: 'Pictory',
        network: ' FirstPromoter ',
        expectedUsd: 10_000,
        reportedPortalUsd: 9_800,
        locale: 'en',
      },
      CTX,
    );
    expect(largeShortfall.ok).toBe(true);
    if (largeShortfall.ok) {
      expect((largeShortfall.data as { status: string }).status).toBe('under_reported');
    }

    // Zero expected & zero reported is matched with 0% variance
    const zeroBoth = executeSophiaMcpTool(
      'sophia_zai_reconcile_direct_usd',
      { brandName: 'Zero', network: 'tolt', expectedUsd: 0, reportedPortalUsd: 0 },
      CTX,
    );
    expect(zeroBoth.ok).toBe(true);
    if (zeroBoth.ok) {
      expect((zeroBoth.data as { status: string; variancePct: number }).status).toBe('matched');
      expect((zeroBoth.data as { variancePct: number }).variancePct).toBe(0);
    }
  });

  it('sophia_ingest_zai_handoff enforces direct-brand & humanApprovalProof and returns 1-Long+3-Short + HyperFrames + schedule', () => {
    const okRes = executeSophiaMcpTool(
      'sophia_ingest_zai_handoff',
      {
        schemaVersion: 'zai.sophia_handoff.v1',
        dealSlug: 'pictory',
        brandName: 'Pictory AI',
        productUrl: 'https://pictory.ai',
        network: 'firstpromoter',
        humanApprovalProof: 'zai-approval-2026-12-24-alexnguyen',
        vanityCoupon: 'PICTORY20',
        commissionTerms: '30% recurring lifetime',
        evBaseUsd: 420,
        locale: 'vi',
        nowUnixSec: 1_766_500_000,
      },
      CTX,
    );
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      const data = okRes.data as {
        ownerId: string;
        schemaVersion: string;
        payoutHandledBySophia: boolean;
        humanApprovalProof: string;
        funnel: {
          packRatio: string;
          longResolution: string;
          shortResolution: string;
          slots: Array<{ format: string; resolution: string; subId: string }>;
        };
        hyperframesMotionBlock: { engine: string; fps: number; recommendedBlocks: unknown[] };
        primeSchedule: { videoLocale: string; youtubeUnixSec: number; tiktokUnixSec: number };
        geoHubAssets: {
          shopifyRequired: boolean;
          locale: string;
          brandSlug: string;
          reviewUrl: string;
          reviewMarkdownUrl: string;
          compareUrl: string;
          compareMarkdownUrl: string;
          bestCategoryUrl: string;
          bestCategoryMarkdownUrl: string;
          dealsNicheUrl: string;
          dealsNicheMarkdownUrl: string;
        };
      };
      expect(data.ownerId).toBe(CTX.ownerId);
      expect(data.schemaVersion).toBe('zai.sophia_handoff.v1');
      expect(data.payoutHandledBySophia).toBe(false);
      expect(data.humanApprovalProof).toBe('zai-approval-2026-12-24-alexnguyen');
      expect(data.funnel.packRatio).toBe('1_long_3_short');
      expect(data.funnel.longResolution).toBe('1920x1080');
      expect(data.funnel.shortResolution).toBe('1080x1920');
      expect(data.funnel.slots).toHaveLength(4);
      expect(data.funnel.slots[0]?.resolution).toBe('1920x1080');
      expect(data.funnel.slots.slice(1).every((s) => s.resolution === '1080x1920')).toBe(true);
      expect(data.hyperframesMotionBlock.engine).toBe('hyperframes');
      expect(data.hyperframesMotionBlock.fps).toBe(60);
      expect(data.hyperframesMotionBlock.recommendedBlocks).toHaveLength(3);
      expect(data.primeSchedule.videoLocale).toBe('vi');
      expect(data.primeSchedule.tiktokUnixSec).toBeGreaterThan(data.primeSchedule.youtubeUnixSec);
      expect(data.geoHubAssets.shopifyRequired).toBe(false);
      expect(data.geoHubAssets.locale).toBe('vi');
      expect(data.geoHubAssets.brandSlug).toBe('pictory');
      expect(data.geoHubAssets.reviewUrl).toContain('/vi/review/pictory');
      expect(data.geoHubAssets.reviewMarkdownUrl).toContain('/vi/review/pictory/md');
      expect(data.geoHubAssets.compareUrl).toContain('/vi/compare/pictory-vs-');
      expect(data.geoHubAssets.compareMarkdownUrl).toContain('/vi/compare/pictory-vs-');
      expect(data.geoHubAssets.compareMarkdownUrl.endsWith('/md')).toBe(true);
      expect(data.geoHubAssets.bestCategoryUrl).toContain('/vi/best/ai-video-tools');
      expect(data.geoHubAssets.bestCategoryMarkdownUrl).toContain('/vi/best/ai-video-tools/md');
      expect(data.geoHubAssets.dealsNicheUrl).toContain('/vi/deals/ai-video');
      expect(data.geoHubAssets.dealsNicheMarkdownUrl).toContain('/vi/deals/ai-video/md');
    }

    const automationRes = executeSophiaMcpTool(
      'sophia_ingest_zai_handoff',
      {
        schemaVersion: 'zai.sophia_handoff.v1',
        dealSlug: '!!!',
        brandName: 'Make',
        productUrl: 'https://make.com',
        network: 'firstpromoter',
        humanApprovalProof: 'zai-approval-2026-12-24-alexnguyen',
        locale: 'ja',
        nowUnixSec: 1_766_500_000,
      },
      CTX,
    );
    expect(automationRes.ok).toBe(true);
    if (automationRes.ok) {
      const data = automationRes.data as {
        geoHubAssets: {
          shopifyRequired: boolean;
          locale: string;
          brandSlug: string;
          reviewUrl: string;
          compareUrl: string;
          bestCategoryUrl: string;
          dealsNicheUrl: string;
        };
      };
      expect(data.geoHubAssets.shopifyRequired).toBe(false);
      expect(data.geoHubAssets.locale).toBe('en');
      expect(data.geoHubAssets.brandSlug).toBe('make');
      expect(data.geoHubAssets.reviewUrl).toContain('/en/review/make');
      expect(data.geoHubAssets.compareUrl).toContain('/en/compare/make-vs-');
      expect(data.geoHubAssets.bestCategoryUrl).toContain('/en/best/automation-tools');
      expect(data.geoHubAssets.dealsNicheUrl).toContain('/en/deals/b2b-saas');
    }

    const missingProof = executeSophiaMcpTool(
      'sophia_ingest_zai_handoff',
      {
        brandName: 'Pictory AI',
        productUrl: 'https://pictory.ai',
        network: 'firstpromoter',
        humanApprovalProof: '   ',
      },
      CTX,
    );
    expect(missingProof.ok).toBe(false);

    const blockedMarketplace = executeSophiaMcpTool(
      'sophia_ingest_zai_handoff',
      {
        brandName: 'IntermediarySaaS',
        productUrl: 'https://example.com',
        network: ' PartnerStack ',
        humanApprovalProof: 'proof-123',
      },
      CTX,
    );
    expect(blockedMarketplace.ok).toBe(false);

    const invalidSchemaVersion = executeSophiaMcpTool(
      'sophia_ingest_zai_handoff',
      {
        schemaVersion: 'zai.sophia_handoff.v999',
        brandName: 'Pictory',
        productUrl: 'https://pictory.ai',
        network: 'firstpromoter',
        humanApprovalProof: 'proof-123',
      },
      CTX,
    );
    expect(invalidSchemaVersion.ok).toBe(false);

    const localhostProductUrl = executeSophiaMcpTool(
      'sophia_ingest_zai_handoff',
      {
        brandName: 'Pictory',
        productUrl: 'https://localhost/internal',
        network: 'firstpromoter',
        humanApprovalProof: 'proof-123',
      },
      CTX,
    );
    expect(localhostProductUrl.ok).toBe(false);
  });
});

describe('zai-sovereign-cockpit-catalog (18-tool arsenal, 3-gate blueprint & /zai-atoz synthesizer)', () => {
  it('maps all 18 MCP_TOOL_DESCRIPTORS into ZAI_SOVEREIGN_TOOL_ARSENAL with scopes, pillars, and bilingual copy', () => {
    const built = buildZaiSovereignToolArsenal();
    expect(built).toHaveLength(MCP_TOOL_DESCRIPTORS.length);
    expect(ZAI_SOVEREIGN_TOOL_ARSENAL).toHaveLength(18);
    expect(ZAI_SOVEREIGN_TOOL_ARSENAL.map((t) => t.name)).toEqual(
      MCP_TOOL_DESCRIPTORS.map((d) => d.name),
    );

    const pillars = new Set(ZAI_SOVEREIGN_TOOL_ARSENAL.map((t) => t.pillar));
    expect(pillars).toEqual(
      new Set([
        'deal_radar_347',
        'funnel_script_nle',
        'preflight_byok_social',
        'prime_geo_distribution',
        'reconcile_sovereign_moat',
      ]),
    );

    for (const tool of ZAI_SOVEREIGN_TOOL_ARSENAL) {
      expect(tool.titleVi.trim().length).toBeGreaterThan(0);
      expect(tool.titleEn.trim().length).toBeGreaterThan(0);
      expect(tool.summaryVi.trim().length).toBeGreaterThan(0);
      expect(tool.summaryEn.trim().length).toBeGreaterThan(0);
      expect(tool.samplePromptVi.trim().length).toBeGreaterThan(0);
      expect(tool.samplePromptEn.trim().length).toBeGreaterThan(0);
      expect(tool.sovereignTierOnly).toBe(tool.requiredScope === 'mcp:sovereign_oracle');
    }

    const sovereignTools = ZAI_SOVEREIGN_TOOL_ARSENAL.filter((t) => t.sovereignTierOnly).map(
      (t) => t.name,
    );
    expect(sovereignTools).toEqual(
      expect.arrayContaining([
        'sophia_issue_zai_sovereign_lease',
        'sophia_sync_zai_sovereign_oracle',
        'sophia_sync_master_347_policy_ledger',
      ]),
    );
  });

  it('exposes the 3-Gate x Exit-7 closed-loop blueprint with bilingual guardrails and valid linked tools', () => {
    expect(ZAI_THREE_GATE_BLUEPRINT).toHaveLength(3);
    expect(ZAI_THREE_GATE_BLUEPRINT.map((g) => g.id)).toEqual([
      'gate1_lock',
      'gate2_prepare',
      'gate3_execute_exit7_publish',
    ]);

    const validToolNames = new Set(MCP_TOOL_DESCRIPTORS.map((d) => d.name));
    for (const gate of ZAI_THREE_GATE_BLUEPRINT) {
      expect(gate.moneyProtectionBadgeVi.length).toBeGreaterThan(5);
      expect(gate.moneyProtectionBadgeEn.length).toBeGreaterThan(5);
      expect(gate.guardrailsVi.length).toBeGreaterThanOrEqual(3);
      expect(gate.guardrailsEn.length).toBeGreaterThanOrEqual(3);
      expect(gate.linkedTools.length).toBeGreaterThanOrEqual(3);
      for (const linked of gate.linkedTools) {
        expect(validToolNames.has(linked)).toBe(true);
      }
    }
  });

  it('blocks banned intermediary domains and localhost/private IP literals in synthesizeZaiAtozMission', () => {
    const partnerStack = synthesizeZaiAtozMission({
      targetDomain: 'https://app.partnerstack.com/offers/acme',
      locale: 'en',
    });
    expect(partnerStack.intermediaryBlocked).toBe(true);
    expect(partnerStack.blockReasonEn).toContain('partnerstack');
    expect(partnerStack.blockReasonVi).toContain('partnerstack');
    expect(partnerStack.terminalAtozCommand.startsWith('# BLOCKED:')).toBe(true);

    for (const blockedTarget of [
      'impact.com',
      'clickbank.net',
      'shareasale.com',
      'localhost',
      '127.0.0.1',
      '192.168.1.42',
    ]) {
      const res = synthesizeZaiAtozMission({ targetDomain: blockedTarget, locale: 'vi' });
      expect(res.intermediaryBlocked, `Expected ${blockedTarget} to be blocked`).toBe(true);
      expect(res.blockReasonVi).toBeTruthy();
    }
  });

  it('evaluates Cookie-vs-Trial shield states accurately (SAFE, COUPON_LOCK_PROTECTED, AT_RISK, UNVERIFIED)', () => {
    const safe = synthesizeZaiAtozMission({
      targetDomain: 'elevenlabs.io',
      cookieDays: 60,
      freeTrialDays: 14,
      locale: 'en',
    });
    expect(safe.intermediaryBlocked).toBe(false);
    expect(safe.cookieArmorStatus).toBe('SAFE');

    const atRisk = synthesizeZaiAtozMission({
      targetDomain: 'pictory.ai',
      cookieDays: 14,
      freeTrialDays: 14,
      locale: 'vi',
    });
    expect(atRisk.cookieArmorStatus).toBe('AT_RISK');

    const couponProtected = synthesizeZaiAtozMission({
      targetDomain: 'pictory.ai',
      cookieDays: 14,
      freeTrialDays: 14,
      vanityCoupon: 'PICTORY20',
      locale: 'en',
    });
    expect(couponProtected.cookieArmorStatus).toBe('COUPON_LOCK_PROTECTED');

    const unverified = synthesizeZaiAtozMission({
      targetDomain: 'framer.com',
      cookieDays: null,
      freeTrialDays: 7,
      locale: 'en',
    });
    expect(unverified.cookieArmorStatus).toBe('UNVERIFIED');
  });

  it('computes deterministic BYOK campaign economics + 10% holdback and clamps hookCount to [3..7]', () => {
    // lean_1key_fal with clamped low hookCount (1 -> 3): 19 + 14*3 = 61; holdback = ceil(6.1) = 7; total = 68
    const lean = synthesizeZaiAtozMission({
      targetDomain: 'elevenlabs.io',
      productionTier: 'lean_1key_fal',
      hookCount: 1,
      locale: 'en',
    });
    expect(lean.economics.realUiBodyRatioPct).toBe(65);
    expect(lean.economics.clampedHookCount).toBe(3);
    expect(lean.economics.baseCents).toBe(61);
    expect(lean.economics.holdbackCents).toBe(7);
    expect(lean.economics.totalBufferedCents).toBe(68);

    // standard_deai_hybrid default hookCount (5): 35 + 28*5 = 175; holdback = ceil(17.5) = 18; total = 193
    const standard = synthesizeZaiAtozMission({
      targetDomain: 'elevenlabs.io',
      locale: 'vi',
    });
    expect(standard.economics.productionTier).toBe('standard_deai_hybrid');
    expect(standard.economics.clampedHookCount).toBe(5);
    expect(standard.economics.baseCents).toBe(175);
    expect(standard.economics.holdbackCents).toBe(18);
    expect(standard.economics.totalBufferedCents).toBe(193);

    // flagship_pro_kling4_v4 with clamped high hookCount (99 -> 7): 78 + 52*7 = 442; holdback = ceil(44.2) = 45; total = 487
    const flagship = synthesizeZaiAtozMission({
      targetDomain: 'elevenlabs.io',
      productionTier: 'flagship_pro_kling4_v4',
      hookCount: 99,
      locale: 'en',
    });
    expect(flagship.economics.clampedHookCount).toBe(7);
    expect(flagship.economics.baseCents).toBe(442);
    expect(flagship.economics.holdbackCents).toBe(45);
    expect(flagship.economics.totalBufferedCents).toBe(487);
  });

  it('shell-escapes hostile flags and emits 3-step partner command, slash command, and 5-tool MCP prompt', () => {
    const mission = synthesizeZaiAtozMission({
      targetDomain: 'https://www.ElevenLabs.io/pricing?ref=abc',
      brandName: 'ElevenLabs',
      commissionRatePct: 22,
      isRecurring: true,
      affiliateCode: "aff_$(id)'\nrm -rf /",
      vanityCoupon: "SAVE'22`uname`",
      locale: 'vi',
      marketCountry: 'vn',
      publishPolicy: 'preauthorized_vlm_grade_a',
    });

    expect(mission.intermediaryBlocked).toBe(false);
    expect(mission.cleanDomain).toBe('elevenlabs.io');
    expect(mission.marketCountry).toBe('VN');

    const lines = mission.terminalAtozCommand.split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("~/.zai/bin/zai atoz lock-and-plan --domain 'elevenlabs.io'");
    expect(lines[0]).toContain("--affiliate-code 'aff_$(id)'\\'' rm -rf /'");
    expect(lines[0]).toContain("--coupon 'SAVE'\\''22`uname`'");
    expect(lines[1]).toBe('~/.zai/bin/zai atoz approve --draft-id latest');
    expect(lines[2]).toBe('~/.zai/bin/zai atoz push-sophia --draft-id latest');

    expect(mission.claudeSlashCommand).toBe('/zai-atoz elevenlabs.io --locale vi --country VN');

    for (const toolName of [
      'sophia_check_byok_balance',
      'sophia_check_social_channel_readiness',
      'sophia_plan_1long_3short_funnel',
      'sophia_score_video_conversion',
      'sophia_compute_prime_schedule',
    ]) {
      expect(mission.agentMcpPrompt).toContain(toolName);
    }
  });
});
