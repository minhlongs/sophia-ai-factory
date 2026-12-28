/**
 * @vitest-environment node
 */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import type { AddressInfo } from 'node:net';
import { spawn } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { buildZeroIpMasterZaiCliScript } from '@/tree/mcp-video-agent/zai-master-installer';
import { buildZaiSovereignSkillsManifest } from '@/tree/mcp-video-agent/zai-skills-manifest';
import { ZAI_DEEP_RESEARCH_WORKFLOW_JS } from '@/tree/mcp-video-agent/zai-workflow-deep-research-template';

const EXPECTED_PHASES = [
  'Macro & Live DOM',
  'Native Search',
  'Extract & Autopsy',
  '3-Vote Verify',
  'Native Trio & KOL',
  'Synthesize',
] as const;

interface AgentCallRecord {
  readonly prompt: string;
  readonly label: string;
  readonly phase: string;
  readonly schema?: Record<string, unknown>;
}

function runCliAsync(
  args: string[],
  env: NodeJS.ProcessEnv,
): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', reject);
    child.on('close', (code) => {
      resolve({ status: code, stdout, stderr });
    });
  });
}

function extractMetaBlock(scriptSource: string): Record<string, unknown> {
  const match = scriptSource.match(/^\s*export\s+const\s+meta\s*=\s*(\{[\s\S]*?\n\})/);
  if (!match) {
    throw new Error('Workflow script does not start with export const meta = { ... }');
  }
  const evaluated = vm.runInNewContext(`(${match[1]})`, Object.create(null));
  return evaluated as Record<string, unknown>;
}

function stripMetaExport(scriptSource: string): string {
  const stripped = scriptSource.replace(/^\s*export\s+const\s+meta\s*=\s*\{[\s\S]*?\n\}/, '');
  if (stripped === scriptSource) {
    throw new Error('Failed to strip export const meta literal');
  }
  return stripped;
}

describe('Wave 114 Native Claude Code v2.1.337 Dynamic Workflow (.claude/workflows/zai-deep-research.js)', () => {
  it('enforces Claude Code v2.1.337 static workflow sandbox contract & repo-root parity', () => {
    const manifest = buildZaiSovereignSkillsManifest();
    expect(manifest.entries).toHaveLength(59);

    const workflowEntry = manifest.entries.find(
      (entry) => entry.relativePath === '.claude/workflows/zai-deep-research.js',
    );
    expect(workflowEntry).toBeDefined();
    expect(workflowEntry?.content).toBe(ZAI_DEEP_RESEARCH_WORKFLOW_JS);

    const isPrivateMasterVault = fs.existsSync(
      path.resolve(process.cwd(), '../../apps/zen-affiliate-intelligence'),
    );
    if (isPrivateMasterVault) {
      const repoRootWorkflowPath = path.resolve(
        process.cwd(),
        '../../.claude/workflows/zai-deep-research.js',
      );
      expect(fs.existsSync(repoRootWorkflowPath)).toBe(true);
      expect(fs.lstatSync(repoRootWorkflowPath).isSymbolicLink()).toBe(false);
      expect(fs.readFileSync(repoRootWorkflowPath, 'utf8')).toBe(ZAI_DEEP_RESEARCH_WORKFLOW_JS);
    }

    const meta = extractMetaBlock(ZAI_DEEP_RESEARCH_WORKFLOW_JS);
    expect(meta.name).toBe('zai-deep-research');
    expect(typeof meta.description).toBe('string');
    expect((meta.description as string).length).toBeGreaterThan(20);
    expect(meta.phases).toEqual([...EXPECTED_PHASES]);

    // Strictly forbidden sandbox globals
    const bannedPatterns: readonly RegExp[] = [
      /\bnew\s+URL\s*\(/,
      /\bDate\.now\s*\(/,
      /\bMath\.random\s*\(/,
      /\bnew\s+Date\s*\(\s*\)/,
      /\bimport\s*\(/,
      /\brequire\s*\(/,
      /\bfs\./,
    ];
    for (const pattern of bannedPatterns) {
      expect(ZAI_DEEP_RESEARCH_WORKFLOW_JS).not.toMatch(pattern);
    }

    // Skill & command delegate to Workflow tool
    const skillEntry = manifest.entries.find(
      (entry) => entry.relativePath === '.claude/skills/zai-deep-research/SKILL.md',
    );
    const cmdEntry = manifest.entries.find(
      (entry) => entry.relativePath === '.claude/commands/zai-deep-research.md',
    );
    expect(skillEntry?.content).toContain(
      'Workflow({ scriptPath: ".claude/workflows/zai-deep-research.js"',
    );
    expect(cmdEntry?.content).toContain(
      'Workflow({ scriptPath: ".claude/workflows/zai-deep-research.js"',
    );
  });

  it('executes end-to-end inside a bare-realm node:vm sandbox (URL=undefined, 6 phases, URL dedup, 3-vote refutation, 3 Native Trio agents, <= 24 total agents)', async () => {
    const phasesFired: string[] = [];
    const logs: string[] = [];
    const agentCalls: AgentCallRecord[] = [];
    const fetchedUrls: string[] = [];

    const phase = (title: string): void => {
      phasesFired.push(title);
    };
    const log = (message: string): void => {
      logs.push(message);
    };

    const parallel = async <T>(thunks: Array<() => Promise<T>>): Promise<Array<T | null>> => {
      return Promise.all(
        thunks.map(async (thunk) => {
          try {
            return await thunk();
          } catch {
            return null;
          }
        }),
      );
    };

    const pipeline = async <TItem, TOut>(
      items: TItem[],
      ...stages: Array<(prev: unknown, item: TItem, idx: number) => Promise<unknown>>
    ): Promise<Array<TOut | null>> => {
      return Promise.all(
        items.map(async (item, idx) => {
          let current: unknown = item;
          try {
            for (const stage of stages) {
              current = await stage(current, item, idx);
            }
            return current as TOut;
          } catch {
            return null;
          }
        }),
      );
    };

    const agent = async (
      prompt: string,
      opts?: { label?: string; phase?: string; schema?: Record<string, unknown> },
    ): Promise<unknown> => {
      const label = opts?.label ?? 'unlabeled';
      const phaseName = opts?.phase ?? '';
      const schema = opts?.schema;
      agentCalls.push({ prompt, label, phase: phaseName, schema });

      if (schema) {
        const serialized = JSON.stringify(schema);
        expect(serialized.length).toBeLessThan(4096);
        const props = (schema.properties ?? {}) as Record<string, unknown>;
        const req = (schema.required ?? []) as string[];
        for (const key of req) {
          expect(Object.prototype.hasOwnProperty.call(props, key)).toBe(true);
        }
      }

      if (label === 'macro:byok-and-tos') {
        return {
          brandName: 'Cometly',
          summary: 'Attribution SaaS for performance marketers.',
          pricingTiers: ['Starter $199/mo', 'Growth $499/mo'],
          differentiators: ['Server-side CAPI sync', 'Multi-touch LTV tracking'],
          commissionRateLabel: '30% recurring',
          commissionModel: 'recurring',
          cookieDays: 60,
          freeTrialDays: 14,
          cookieVsTrialTrapDetected: false,
          brandBiddingAllowed: false,
          payoutMethods: ['Stripe', 'PayPal'],
          minPayoutUsd: 50,
          dealSafetyVerdict: 'SAFE_TO_PROMOTE',
          checkoutPaymentRails: ['Stripe Card', 'ACH'],
          claims: [
            {
              id: 'M1',
              claim: 'Cometly offers 60-day affiliate cookie with 30% recurring payouts',
              url: 'https://www.cometly.com/affiliates?utm_source=test',
              quote: '30% recurring commission and 60-day cookie window',
              importance: 10,
              sourceQuality: 'primary',
            },
            {
              id: 'M2',
              claim: 'Cometly guarantees instant 5x ROAS in 24 hours for every store',
              url: 'http://169.254.169.254/latest/meta-data/',
              quote: 'Guaranteed 5x ROAS overnight',
              importance: 9,
              sourceQuality: 'blog',
            },
          ],
        };
      }

      if (label === 'macro:live-dom-trial') {
        return {
          verifiedInteractiveUrls: ['https://www.cometly.com/pricing', 'https://www.cometly.com/demo'],
          recommendedScreencastSteps: ['Scroll hero metrics', 'Hover attribution waterfall'],
          focalUiCards: ['ROAS Attribution Table', 'CAPI Signal Health Card'],
          framingLessons: ['Zoom 1.4x on live ROAS delta column'],
          referenceOnlyNeverEmbed: true,
        };
      }

      if (label === 'macro:10-country-geo') {
        return {
          recommendedTargetCountry: 'US',
          languageCode: 'en',
          geoScorecard10Countries: [
            {
              countryCode: 'US',
              countryName: 'United States',
              languageCode: 'en',
              nativeDemandScore: 95,
              b2bCardPurchasingPowerScore: 96,
              checkoutLocaleCurrencyFitScore: 98,
              competitionSaturationScore: 70,
              compositeGeoScore: 94,
              rationale: 'Highest B2B ad-spend density and USD card conversion.',
            },
          ],
          searchAngles: [
            { key: 'angle-1-changelog', title: 'Changelog', nativeQuery: 'Cometly 料金 レビュー 2026', intentType: 'pricing_review', focus: 'Pricing and changelog' },
            { key: 'angle-2-buyer-pains', title: 'Buyer Pains', nativeQuery: 'cometly reddit complaints worth it', intentType: 'problem_pain', focus: 'Reddit buyer pains' },
            { key: 'angle-3-viral-outliers', title: 'Viral Outliers', nativeQuery: 'cometly tiktok shorts viral attribution', intentType: 'tutorial', focus: 'Viral outlier structure' },
            { key: 'angle-4-competitor-ads', title: 'Competitor Ads', nativeQuery: 'cometly vs triple whale ad hook', intentType: 'comparison', focus: 'Competitor ads' },
            { key: 'angle-5-icp-antipersonas', title: 'ICP & Anti-Personas', nativeQuery: 'cometly who should not buy minimum ad spend', intentType: 'comparison', focus: 'ICP and anti-personas' },
            { key: 'angle-6-culture-channels', title: 'Culture & Channels', nativeQuery: 'us media buyers tiktok vs youtube shorts', intentType: 'problem_pain', focus: 'Culture and channel density' },
          ],
        };
      }

      if (label.startsWith('search:')) {
        const angleKey = label.slice('search:'.length);
        // Deliberately include duplicate tracking URLs across angles to prove dedup works
        return {
          angleKey,
          nativeQueryUsed: 'native query ' + angleKey,
          candidates: [
            {
              url: 'https://www.cometly.com/pricing/?utm_source=' + angleKey + '&gclid=999',
              title: 'Cometly Pricing Official',
              relevanceScore: 10,
              sourceHint: 'official',
            },
            {
              url: 'https://example-forum.org/threads/' + angleKey + '?fbclid=abc123',
              title: 'Thread for ' + angleKey,
              relevanceScore: 8,
              sourceHint: 'forum',
            },
            {
              url: 'https://example-review.net/posts/' + angleKey + '?ref=home',
              title: 'Review for ' + angleKey,
              relevanceScore: 6,
              sourceHint: 'blog',
            },
          ],
        };
      }

      if (label.startsWith('fetch:')) {
        const urlMatch = prompt.match(/https:\/\/[^\s]+/);
        const fetched = urlMatch ? urlMatch[0] : 'https://unknown.example';
        fetchedUrls.push(fetched);
        return {
          url: fetched,
          title: 'Extracted ' + label,
          sourceQuality: fetched.includes('cometly.com') ? 'primary' : 'forum',
          claims: [
            {
              claim: 'Pricing starts at $199/mo for stores tracking under $50k ad spend',
              quote: 'Starter tier begins at $199 per month',
              importance: 8,
            },
          ],
          buyerPains: ['Meta Ads Manager over-reports conversions by 20-35%'],
          viralOrAdStructure: '0-3s side-by-side ROAS discrepancy hook -> live dashboard proof',
          culturalOrChannelSignal: 'US B2B media buyers prefer direct numbers over hype',
        };
      }

      if (label.startsWith('verify:')) {
        const voterId = label.slice('verify:'.length);
        // Refute C2 (the 5x ROAS overnight hype claim) with 2/3 votes (voter-1 & voter-2)
        // Corroborate C1 with 3/3 votes
        const isRefutingVoter = voterId === 'voter-1' || voterId === 'voter-2';
        return {
          voterId,
          verdicts: [
            {
              claimId: 'C1',
              refuted: false,
              uncheckable: false,
              counterEvidenceUrl: '',
              reason: 'Confirmed on official partner terms page.',
            },
            {
              claimId: 'C2',
              refuted: isRefutingVoter,
              uncheckable: false,
              counterEvidenceUrl: 'https://example-forum.org/roas-reality-check',
              reason: isRefutingVoter
                ? 'Marketing exaggeration; attribution software cannot guarantee 5x ROAS in 24h.'
                : 'Unclear edge case.',
            },
          ],
        };
      }

      if (label === 'kol:roster-and-format') {
        return {
          presentationMode: 'kol_and_screen',
          formatRationale: 'Live attribution dashboard proof paired with niche media-buyer analyst.',
          kolId: 'kol-us-perf-01',
          displayName: 'Alex Carter',
          bio: 'Performance analytics analyst',
          nicheTags: ['attribution', 'paid-social'],
          targetCountry: 'US',
          shortFormBridgeMode: 'owned_bio_micro_bridge',
          vanityCouponSupported: false,
          bridgeRationale: 'Owned bio micro-bridge tracks SubID cleanly.',
        };
      }

      if (label.startsWith('trio:')) {
        // Verify banned refuted claim is explicitly passed as bannedRefutedClaims
        expect(prompt).toContain('bannedRefutedClaims');
        expect(prompt).toContain('5x ROAS');
        return {
          persona: label.slice('trio:'.length),
          passed: true,
          note: 'Authentic US B2B tone with zero fake first-person claims.',
          rewrittenHooks: {
            resultFirst: 'Meta said 4.2x ROAS, bank account said 2.1x — here is the attribution gap.',
            switchFromExpensive: 'Paying $500/mo for bloated dashboards? Compare Cometly live.',
            rapidStepByStep: '3 steps to audit server-side CAPI match quality in 60 seconds.',
            contrarian: 'Stop blaming ad creative before checking broken pixel attribution.',
          },
          flaggedIssues: [],
        };
      }

      if (label === 'synthesize:dual-artifacts') {
        return {
          reportPath: 'research/cometly-deep-research-report.md',
          dossierPath: 'research/deep-research-dossier.json',
          recommendedTargetCountry: 'US',
          dealSafetyVerdict: 'SAFE_TO_PROMOTE',
          presentationMode: 'kol_and_screen',
          corroboratedClaimCount: 1,
          refutedClaimCount: 1,
          executiveSummary: 'Cometly is SAFE_TO_PROMOTE in US with 1 corroborated claim and 1 refuted hype claim banned.',
        };
      }

      throw new Error(`Unexpected agent label: ${label}`);
    };

    const body = stripMetaExport(ZAI_DEEP_RESEARCH_WORKFLOW_JS);
    const sandbox = vm.createContext({
      args: 'https://www.cometly.com',
      phase,
      log,
      agent,
      parallel,
      pipeline,
      URL: undefined, // Bare ECMAScript realm — proves zero reliance on global URL
    });

    const script = new vm.Script(`(async () => {\n${body}\n})()`, {
      filename: '.claude/workflows/zai-deep-research.js',
    });
    const result = (await script.runInContext(sandbox)) as {
      reportPath: string;
      dossierPath: string;
      recommendedTargetCountry: string;
      corroboratedClaimCount: number;
      refutedClaimCount: number;
    };

    // 1. All 6 phases fired in exact order
    expect(phasesFired).toEqual([...EXPECTED_PHASES]);

    // 2. Total agent calls <= 24 (below Claude Code's 25-agent Large workflow threshold)
    expect(agentCalls.length).toBeGreaterThanOrEqual(18);
    expect(agentCalls.length).toBeLessThanOrEqual(24);

    // 3. Duplicate tracking URL https://www.cometly.com/pricing/?utm_source=... fetched ONLY ONCE
    const pricingFetches = fetchedUrls.filter((u) => u.includes('cometly.com/pricing'));
    expect(pricingFetches).toHaveLength(1);
    expect(pricingFetches[0]).toBe('https://cometly.com/pricing');

    // 4. 3 separate Native Trio persona agents ran in Native Trio & KOL
    const trioLabels = agentCalls
      .filter((c) => c.phase === 'Native Trio & KOL' && c.label.startsWith('trio:'))
      .map((c) => c.label)
      .sort();
    expect(trioLabels).toEqual([
      'trio:cold-tiktok-scroller',
      'trio:native-reader-1',
      'trio:native-reader-2',
    ]);

    // 5. 3-Vote Verify refuted the 5x ROAS hype claim (>= 2/3 votes) & synthesizer returned dual paths
    // 6. Non-English native query preserved intact & SSRF internal URL never leaked downstream
    const angle1Call = agentCalls.find((c) => c.label === 'search:angle-1-changelog');
    expect(angle1Call?.prompt).toContain('Cometly 料金 レビュー 2026');
    for (const call of agentCalls.filter((c) => c.label.startsWith('verify:') || c.label === 'synthesize:dual-artifacts')) {
      expect(call.prompt).not.toContain('169.254.169.254');
    }
    expect(logs.some((line) => line.includes('1 corroborated, 1 refuted (BANNED)'))).toBe(true);
    expect(result.reportPath).toBe('research/cometly-deep-research-report.md');
    expect(result.dossierPath).toBe('research/deep-research-dossier.json');
    expect(result.corroboratedClaimCount).toBe(1);
    expect(result.refutedClaimCount).toBe(1);
  });

  it('syncs .claude/workflows/zai-deep-research.js via Zero-IP zai update (59 entries), blocks symlinks fail-closed, adds Workflow permission, and keeps cli.mjs < 380KB', async () => {
    const manifest = buildZaiSovereignSkillsManifest();
    const cliScript = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });

    expect(Buffer.byteLength(cliScript, 'utf8')).toBeLessThan(380_000);

    const server = http.createServer((req, res) => {
      if (req.url === '/api/zai/skills' && req.method === 'GET') {
        res.writeHead(200, {
          'content-type': 'application/json',
          etag: `"${manifest.manifestSha256}"`,
        });
        res.end(JSON.stringify(manifest));
        return;
      }
      if (req.url === '/api/zai/cli.mjs' && req.method === 'GET') {
        res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' });
        res.end(cliScript);
        return;
      }
      res.writeHead(404);
      res.end('not found');
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'zai-w114-update-'));
    const fakeHome = path.join(tmpRoot, 'home');
    const cliFile = path.join(tmpRoot, 'cli.mjs');
    const workstationDir = path.join(fakeHome, '.zai', 'profiles', 'tester', 'workstation');
    fs.mkdirSync(path.join(workstationDir, '.claude'), { recursive: true });
    fs.writeFileSync(cliFile, cliScript, { mode: 0o755 });

    // Pre-seed custom user settings.local.json permission rule to verify non-destructive merge
    fs.writeFileSync(
      path.join(workstationDir, '.claude', 'settings.local.json'),
      JSON.stringify({ permissions: { allow: ['Bash(git status)'] } }, null, 2),
      { mode: 0o600 },
    );

    const childEnv: NodeJS.ProcessEnv = {
      ...process.env,
      HOME: fakeHome,
      ZAI_OPERATOR_HANDLE: 'tester',
      ZAI_SOPHIA_API_KEY: 'zai_master_w114_test_token',
      ZAI_SOPHIA_MCP_URL: `http://127.0.0.1:${port}/api/mcp`,
    };

    try {
      // 1. Clean update syncs 59 entries including .claude/workflows/zai-deep-research.js
      const updateRes = await runCliAsync(
        [cliFile, 'update', '--profile', 'tester', '--json'],
        childEnv,
      );
      expect(updateRes.status).toBe(0);
      const updateJson = JSON.parse(updateRes.stdout) as {
        ok: boolean;
        skills: { status: string; syncedCount: number };
      };
      expect(updateJson.ok).toBe(true);
      expect(updateJson.skills.status).toBe('synced');
      expect(updateJson.skills.syncedCount).toBe(59);

      const syncedWorkflowPath = path.join(workstationDir, '.claude', 'workflows', 'zai-deep-research.js');
      expect(fs.existsSync(syncedWorkflowPath)).toBe(true);
      expect(fs.lstatSync(syncedWorkflowPath).isSymbolicLink()).toBe(false);
      expect(fs.readFileSync(syncedWorkflowPath, 'utf8')).toBe(ZAI_DEEP_RESEARCH_WORKFLOW_JS);

      // 2. settings.local.json preserves custom rule + adds Workflow, WebSearch, WebFetch without defaultMode
      const settingsParsed = JSON.parse(
        fs.readFileSync(path.join(workstationDir, '.claude', 'settings.local.json'), 'utf8'),
      ) as { permissions?: { allow?: string[]; defaultMode?: string } };
      expect(settingsParsed.permissions?.allow).toContain('Bash(git status)');
      expect(settingsParsed.permissions?.allow).toContain('Workflow');
      expect(settingsParsed.permissions?.allow).toContain('WebSearch');
      expect(settingsParsed.permissions?.allow).toContain('WebFetch');
      expect(settingsParsed.permissions?.defaultMode).toBeUndefined();

      // 3. Symlink refusal: replace .claude/workflows with a symlink and remove lock so sync re-runs
      const externalTarget = path.join(tmpRoot, 'outside-workflows');
      fs.mkdirSync(externalTarget, { recursive: true });
      fs.rmSync(path.join(workstationDir, '.claude', 'workflows'), { recursive: true, force: true });
      fs.symlinkSync(externalTarget, path.join(workstationDir, '.claude', 'workflows'));
      fs.rmSync(path.join(workstationDir, '.claude', '.skills.lock.json'), { force: true });

      const symlinkRes = await runCliAsync(
        [cliFile, 'update', '--profile', 'tester', '--json'],
        childEnv,
      );
      expect(symlinkRes.status).toBe(0);
      const symlinkJson = JSON.parse(symlinkRes.stdout) as {
        skills: { status: string; syncedCount: number };
      };
      expect(symlinkJson.skills.status).toBe('fallback_error');
      expect(symlinkJson.skills.syncedCount).toBe(0);
      expect(fs.existsSync(path.join(externalTarget, 'zai-deep-research.js'))).toBe(false);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
