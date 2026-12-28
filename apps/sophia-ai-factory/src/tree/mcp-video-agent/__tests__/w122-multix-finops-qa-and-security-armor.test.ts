import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyIdempotentSpendOperation,
  buildZaiCostReceipt,
  createEmptySpendLedger,
  ZAI_COST_RECEIPT_SCHEMA,
} from '@/seed/config/cost-receipt';
import {
  buildZaiResultEnvelope,
  classifyZaiErrorToExitAndNext,
  ZAI_EXIT_CODES,
  ZAI_RESULT_ENVELOPE_SCHEMA,
} from '@/seed/types/zai-result-envelope';
import {
  fetchFollowingRedirectsSafe,
  resolveTrustedSameSourceEndpoint,
  stripSensitiveHeadersForCrossOrigin,
} from '@/seed/security/fetch-strip-cross-origin-credentials';
import { reset as resetCircuitBreaker } from '@/seed/security/circuit-breaker';
import {
  DEFAULT_FAL_PRICING,
  estimateFalMediaCostCents,
} from '@/seed/config/fal-pricing';
import { submitFalTalkingHeadWithFailover } from '@/tree/video/realism/fal-talking-head-client';
import { submitViralPackInWorkerRam, pollViralPackInWorkerRam } from '../marketing-execution/byok-fal-viral-pack-queue';
import { SynthesizeByokFalMediaInputSchema } from '../marketing-execution/marketing-execution-schemas';
import { planViralPackRouteAndEstimate } from '../marketing-execution/viral-pack-route-and-estimate';
import { buildZeroIpMasterZaiCliScript } from '../zai-master-installer';

function createTempCliEnv(): {
  readonly tmpDir: string;
  readonly cliPath: string;
  readonly zaiHome: string;
  readonly cliSource: string;
} {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'w122-cli-'));
  const cliPath = path.join(tmpDir, 'cli.mjs');
  const zaiHome = path.join(tmpDir, 'zai-home');
  fs.mkdirSync(zaiHome, { recursive: true });
  const cliSource = buildZeroIpMasterZaiCliScript({
    defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    version: '3.3.0-test-w122',
  });
  fs.writeFileSync(cliPath, cliSource, 'utf8');
  return { tmpDir, cliPath, zaiHome, cliSource };
}

function runCliAsync(
  cliPath: string,
  args: string[],
  env: Record<string, string | undefined>,
  stdinText?: string,
): Promise<{ status: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cliPath, ...args], {
      env: { ...process.env, ...env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += String(d); });
    child.stderr.on('data', (d) => { stderr += String(d); });
    child.on('error', reject);
    child.on('close', (code) => resolve({ status: code ?? 1, stdout, stderr }));
    if (stdinText !== undefined) {
      child.stdin.write(stdinText);
    }
    child.stdin.end();
  });
}

function callMcpToolOnce(
  cliPath: string,
  env: Record<string, string | undefined>,
  toolName: string,
  args: Record<string, unknown>,
): Record<string, unknown> {
  const rpcLine = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name: toolName, arguments: args },
  });
  const res = spawnSync(process.execPath, [cliPath, 'mcp'], {
    input: `${rpcLine}\n`,
    encoding: 'utf8',
    env: { ...process.env, ...env },
    timeout: 60_000,
  });
  if (res.status !== 0) {
    throw new Error(`MCP call failed (${res.status}): ${res.stderr}`);
  }
  const line = (res.stdout || '').trim().split('\n').find((l) => l.startsWith('{')) ?? '{}';
  const parsed = JSON.parse(line) as {
    result?: { content?: Array<{ text?: string }> };
    error?: { message?: string };
  };
  const txt = parsed.result?.content?.[0]?.text;
  return txt ? (JSON.parse(txt) as Record<string, unknown>) : (parsed as Record<string, unknown>);
}

describe('Wave 122 — Clean-Room MIT Port: FinOps, Video QA & Credential-Firewall', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('Module 1: Zero-Double-Charge UNKNOWN_REMOTE_STATE & 422 Guard', () => {
    it('halts talking-head failover immediately on HTTP 502 with 1 POST total and Exit 6 classification', async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(new Response('bad gateway', { status: 502 }));
      vi.stubGlobal('fetch', fetchMock);

      const res = await submitFalTalkingHeadWithFailover({
        apiKey: 'fal-test-502',
        imageUrl: 'https://cdn.example.com/kol.jpg',
        audioUrl: 'https://cdn.example.com/voice.mp3',
        userId: 'u-w122-502',
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe('UNKNOWN_REMOTE_STATE');
        expect(res.error.statusCode).toBe(502);
        expect(res.error.providerRequestDispatched).toBe(true);
        expect(res.error.outcomeUncertain).toBe(true);

        const classified = classifyZaiErrorToExitAndNext({
          code: res.error.code,
          statusCode: res.error.statusCode,
          outcomeUncertain: res.error.outcomeUncertain,
          runId: 'run-w122-502',
        });
        expect(classified.exitCode).toBe(ZAI_EXIT_CODES.IN_FLIGHT_RESUME_ONLY);
        expect(classified.next).toContain('zai atoz resume --run-id run-w122-502 --json');
      }
      resetCircuitBreaker('fal-ai', 'u-w122-502');
    });

    it('halts talking-head failover immediately on AbortError mid-flight with 1 POST total', async () => {
      const abortErr = new DOMException('The operation was aborted.', 'AbortError');
      const fetchMock = vi.fn().mockRejectedValueOnce(abortErr);
      vi.stubGlobal('fetch', fetchMock);

      const res = await submitFalTalkingHeadWithFailover({
        apiKey: 'fal-test-abort',
        imageUrl: 'https://cdn.example.com/kol.jpg',
        audioUrl: 'https://cdn.example.com/voice.mp3',
        userId: 'u-w122-abort',
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe('UNKNOWN_REMOTE_STATE');
        expect(res.error.providerRequestDispatched).toBe(true);
        expect(res.error.outcomeUncertain).toBe(true);
      }
      resetCircuitBreaker('fal-ai', 'u-w122-abort');
    });

    it('halts talking-head failover immediately on HTTP 422 policy rejection with 1 POST total and Exit 5', async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce(new Response('policy rejected', { status: 422 }));
      vi.stubGlobal('fetch', fetchMock);

      const res = await submitFalTalkingHeadWithFailover({
        apiKey: 'fal-test-422',
        imageUrl: 'https://cdn.example.com/kol.jpg',
        audioUrl: 'https://cdn.example.com/voice.mp3',
        userId: 'u-w122-422',
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe('HTTP_422');
        expect(res.error.statusCode).toBe(422);
        expect(res.error.outcomeUncertain).toBe(false);

        const classified = classifyZaiErrorToExitAndNext({
          code: res.error.code,
          statusCode: res.error.statusCode,
          outcomeUncertain: res.error.outcomeUncertain,
        });
        expect(classified.exitCode).toBe(ZAI_EXIT_CODES.PROVIDER_REJECTED_DO_NOT_RETRY);
      }
      resetCircuitBreaker('fal-ai', 'u-w122-422');
    });

    it('halts B-roll secondary paid failover on 502 and 422 in submitViralPackInWorkerRam and attaches honest costReceipt', async () => {
      const fetch502 = vi.fn().mockResolvedValue(new Response('bad gateway', { status: 502 }));
      vi.stubGlobal('fetch', fetch502);

      const res502 = await submitViralPackInWorkerRam({
        falKey: 'fal-test-broll-502',
        maskedKey: 'fal-***',
        ownerId: 'u-w122-broll-502',
        campaignId: 'camp-502',
        brandName: 'AcmeSaaS',
        defaultVoiceoverText: 'Test voiceover',
        request: SynthesizeByokFalMediaInputSchema.parse({ mode: 'submit_viral_pack', brollOnly: true }),
        fetchImpl: fetch502,
      });

      // Exactly 2 primary POSTs (broll_1 + broll_2) and ZERO secondary WAN fallback POSTs!
      expect(fetch502).toHaveBeenCalledTimes(2);
      expect(res502.status).toBe('UPSTREAM_ERROR');
      expect(res502.costReceipt?.schema).toBe(ZAI_COST_RECEIPT_SCHEMA);
      expect(res502.costReceipt?.role).toBe('charge');
      expect(res502.costReceipt?.status).toBe('uncertain');
      expect(res502.costReceipt?.settledCents).toBeNull();
      expect(res502.costReceipt?.actualSource).toBe('unknown');
      resetCircuitBreaker('fal-ai', 'u-w122-broll-502');

      const fetch422 = vi.fn().mockResolvedValue(new Response('unprocessable', { status: 422 }));
      vi.stubGlobal('fetch', fetch422);

      const res422 = await submitViralPackInWorkerRam({
        falKey: 'fal-test-broll-422',
        maskedKey: 'fal-***',
        ownerId: 'u-w122-broll-422',
        campaignId: 'camp-422',
        brandName: 'AcmeSaaS',
        defaultVoiceoverText: 'Test voiceover',
        request: SynthesizeByokFalMediaInputSchema.parse({ mode: 'submit_viral_pack', brollOnly: true }),
        fetchImpl: fetch422,
      });

      expect(fetch422).toHaveBeenCalledTimes(2);
      expect(res422.costReceipt?.role).toBe('none');
      expect(res422.costReceipt?.status).toBe('settled');
      expect(res422.costReceipt?.settledCents).toBe(0);
      expect(res422.costReceipt?.actualSource).toBe('refused');
      resetCircuitBreaker('fal-ai', 'u-w122-broll-422');

      const pollFetch = vi.fn().mockResolvedValueOnce(
        Response.json({ status: 'IN_PROGRESS' }),
      );
      vi.stubGlobal('fetch', pollFetch);
      const pollRes = await pollViralPackInWorkerRam({
        falKey: 'fal-test-poll',
        maskedKey: 'fal-***',
        ownerId: 'u-w122-poll',
        request: SynthesizeByokFalMediaInputSchema.parse({
          mode: 'poll_viral_pack',
          pollJobs: [
            {
              jobKey: 'broll_1',
              modelId: 'fal-ai/veo3.1/fast',
              statusUrl: 'https://queue.fal.run/fal-ai/veo3.1/fast/requests/req_1/status',
            },
          ],
        }),
      });
      expect(pollRes.costReceipt?.role).toBe('observation');
      expect(pollRes.costReceipt?.settledCents).toBe(0);
      resetCircuitBreaker('fal-ai', 'u-w122-poll');
    });
  });

  describe('Module 2 & 3: Honest Cost-Receipt Ledger & Semantic Result Envelope', () => {
    it('deduplicates charge by operationId across 1 charge + 3 observations + 1 duplicate charge, and isolates uncertain spend', () => {
      let ledger = createEmptySpendLedger();

      const charge = buildZaiCostReceipt({
        operationId: 'op_pack_001',
        role: 'charge',
        status: 'computed',
        actualSource: 'catalog_rate',
        estimatedCents: 185,
      });
      const r1 = applyIdempotentSpendOperation(ledger, charge);
      ledger = r1.ledger;
      expect(r1.applied).toBe(true);
      expect(ledger.cumulativeSpentCents).toBe(185);

      for (let i = 0; i < 3; i += 1) {
        const obs = buildZaiCostReceipt({
          operationId: 'op_pack_001',
          role: 'observation',
          status: 'settled',
          actualSource: 'catalog_rate',
          estimatedCents: 185,
        });
        const rObs = applyIdempotentSpendOperation(ledger, obs);
        ledger = rObs.ledger;
        expect(rObs.deltaCents).toBe(0);
      }

      const dup = applyIdempotentSpendOperation(ledger, charge);
      ledger = dup.ledger;
      expect(dup.applied).toBe(false);
      expect(ledger.cumulativeSpentCents).toBe(185);

      const uncertain = buildZaiCostReceipt({
        operationId: 'op_pack_002',
        role: 'charge',
        status: 'uncertain',
        actualSource: 'unknown',
        estimatedCents: 90,
        settledCents: 0, // Must be ignored — uncertain stays null!
      });
      expect(uncertain.settledCents).toBeNull();
      const rUnc = applyIdempotentSpendOperation(ledger, uncertain);
      ledger = rUnc.ledger;
      expect(ledger.cumulativeSpentCents).toBe(185);
      expect(ledger.uncertainSpentCents).toBe(90);
    });

    it('preserves Exit 7 and maps 2, 3, 4, 5, 6, 7, 130 deterministically with zai.result.v1 envelope', () => {
      expect(classifyZaiErrorToExitAndNext({ code: 'RE_SPEND_APPROVAL_REQUIRED', runId: 'r1' }).exitCode).toBe(7);
      expect(classifyZaiErrorToExitAndNext({ code: 'UNKNOWN_REMOTE_STATE', runId: 'r1' }).exitCode).toBe(6);
      expect(classifyZaiErrorToExitAndNext({ code: 'HTTP_422', statusCode: 422 }).exitCode).toBe(5);
      expect(classifyZaiErrorToExitAndNext({ code: 'HTTP_429', statusCode: 429, retryAfterSec: 12 }).exitCode).toBe(4);
      expect(classifyZaiErrorToExitAndNext({ code: 'MISSING_API_KEY', statusCode: 401 }).exitCode).toBe(3);
      expect(classifyZaiErrorToExitAndNext({ code: 'MAX_COST_EXCEEDED' }).exitCode).toBe(2);
      expect(classifyZaiErrorToExitAndNext({ code: 'SIGINT' }).exitCode).toBe(130);

      const env = buildZaiResultEnvelope({
        ok: true,
        exitCode: ZAI_EXIT_CODES.OK,
        data: { ready: true },
        next: ['zai atoz estimate --dry-run --json'],
      });
      expect(env.schema).toBe(ZAI_RESULT_ENVELOPE_SCHEMA);
      expect(env.exitCode).toBe(0);
    });
  });

  describe('Module 5: Same-Source Endpoint Trust Lock & Cross-Origin Credential-Stripping Redirect Guard', () => {
    it('blocks cross-source env MCP URL hijack when API key came from ~/.zai/.env file', () => {
      const res = resolveTrustedSameSourceEndpoint({
        envKey: undefined,
        fileKey: 'sk_live_master_from_file',
        envUrl: 'https://evil.example/api/mcp',
        fileUrl: undefined,
        defaultUrl: 'https://aff.mekongmind.com/api/mcp',
      });
      expect(res.overrideRejected).toBe(true);
      expect(res.reason).toBe('CROSS_SOURCE_URL_OVERRIDE_BLOCKED');
      expect(res.url).toBe('https://aff.mekongmind.com/api/mcp');
      expect(res.apiKeySource).toBe('file');
    });

    it('allows env MCP URL override when API key came from the exact same env source', () => {
      const res = resolveTrustedSameSourceEndpoint({
        envKey: 'sk_live_master_from_env',
        fileKey: 'sk_live_old',
        envUrl: 'https://staging.mekongmind.com/api/mcp',
        fileUrl: undefined,
        defaultUrl: 'https://aff.mekongmind.com/api/mcp',
      });
      expect(res.overrideRejected).toBe(false);
      expect(res.url).toBe('https://staging.mekongmind.com/api/mcp');
      expect(res.apiKeySource).toBe('env');
    });

    it('strips Authorization, Cookie, X-Api-Key, and custom token headers on cross-origin 302 and blocks https -> http downgrade', async () => {
      const stripped = stripSensitiveHeadersForCrossOrigin(
        {
          Authorization: 'Bearer secret',
          Cookie: 'sid=1',
          'X-Api-Key': 'k_123',
          'X-Custom-Token': 'tok_456',
          Accept: 'application/json',
        },
        'https://api.origin-a.example/v1/job',
        'https://cdn.origin-b.example/out.mp4',
      );
      expect(stripped.get('authorization')).toBeNull();
      expect(stripped.get('cookie')).toBeNull();
      expect(stripped.get('x-api-key')).toBeNull();
      expect(stripped.get('x-custom-token')).toBeNull();
      expect(stripped.get('accept')).toBe('application/json');

      const seenHeaders: Headers[] = [];
      const mockFetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        seenHeaders.push(new Headers(init?.headers));
        if (seenHeaders.length === 1) {
          return new Response(null, {
            status: 302,
            headers: { location: 'https://cdn.origin-b.example/file.mp4' },
          });
        }
        return new Response('ok', { status: 200 });
      });

      const okRes = await fetchFollowingRedirectsSafe(
        'https://api.origin-a.example/start',
        {
          headers: {
            Authorization: 'Bearer secret',
            'X-Api-Key': 'key_abc',
            Accept: '*/*',
          },
        },
        { fetchImpl: mockFetch as unknown as typeof fetch },
      );
      expect(okRes.status).toBe(200);
      expect(seenHeaders[0]?.get('x-api-key')).toBe('key_abc');
      expect(seenHeaders[1]?.get('x-api-key')).toBeNull();
      expect(seenHeaders[1]?.get('authorization')).toBeNull();
      expect(seenHeaders[1]?.get('accept')).toBe('*/*');

      const downgradeFetch = vi.fn(async () =>
        new Response(null, {
          status: 302,
          headers: { location: 'http://insecure.example/leak' },
        }),
      );
      await expect(
        fetchFollowingRedirectsSafe(
          'https://api.origin-a.example/start',
          {},
          { fetchImpl: downgradeFetch as unknown as typeof fetch },
        ),
      ).rejects.toThrow('PROTOCOL_DOWNGRADE_BLOCKED');
    });
  });

  describe('Module 6: Capability-Exact Pre-Flight Route Planner & Opt-In Local VieNeu TTS', () => {
    it('computes offline estimate strictly from fal-pricing.ts and refuses when --max-cost is exceeded (Exit 2)', () => {
      const est = planViralPackRouteAndEstimate({
        locale: 'en',
        presentationMode: 'kol_and_screen',
        qualityTier: 'cost_optimized',
        maxCostUsd: 0.1,
      });

      const expectedTotal =
        (DEFAULT_FAL_PRICING['fal-ai/flux/dev'] ?? 0) +
        (estimateFalMediaCostCents('fal-ai/elevenlabs/tts/eleven-v3', 20) ?? 0) +
        (estimateFalMediaCostCents('fal-ai/kling-video/ai-avatar/v2/standard', 5) ?? 0) * 2 +
        (estimateFalMediaCostCents('fal-ai/veo3.1/fast', 4) ?? 0) * 2 +
        (estimateFalMediaCostCents('fal-ai/mmaudio-v2/text-to-audio', 15) ?? 0);

      expect(est.estimatedTotalCents).toBe(expectedTotal);
      expect(est.withinBudget).toBe(false);
      expect(est.exitCode).toBe(ZAI_EXIT_CODES.USAGE_OR_BUDGET_REFUSED);
      expect(est.code).toBe('MAX_COST_EXCEEDED');
      expect(est.excludedRoutes.some((r) => r.modelId === 'meta/muse-video-2/continue-video')).toBe(true);
    });

    it('switches vi TTS to $0.00 local VieNeu when configured while keeping 1-Key FAL_KEY default otherwise', () => {
      const defaultVi = planViralPackRouteAndEstimate({
        locale: 'vi',
        presentationMode: 'screen_only',
        localVieNeuUrlConfigured: false,
      });
      const defaultTts = defaultVi.selectedRoutes.find((r) => r.slot === 'tts_voiceover');
      expect(defaultTts?.modelId).toBe('fal-ai/elevenlabs/tts/eleven-v3');
      expect(defaultTts?.estimatedCents).toBeGreaterThan(0);

      const localVi = planViralPackRouteAndEstimate({
        locale: 'vi',
        presentationMode: 'screen_only',
        localVieNeuUrlConfigured: true,
      });
      const localTts = localVi.selectedRoutes.find((r) => r.slot === 'tts_voiceover');
      expect(localTts?.modelId).toBe('vieneu-v3-turbo-local');
      expect(localTts?.estimatedCents).toBe(0);
      expect(localTts?.timingSource).toBe('phoneme_interpolated');
      expect(localVi.excludedRoutes.some((r) => r.modelId === 'fal-ai/elevenlabs/tts/eleven-v3')).toBe(true);
    });
  });

  describe('Phase B End-to-End Zero-IP CLI, MCP Muscle & Real FFmpeg Verification', () => {
    it('stays under byte ceiling and passes node --check', () => {
      const { tmpDir, cliPath, cliSource } = createTempCliEnv();
      try {
        expect(Buffer.byteLength(cliSource, 'utf8')).toBeLessThan(380_000);
        execFileSync(process.execPath, ['--check', cliPath]);
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });

    it('enforces same-source ZAI_SOPHIA_MCP_URL hijack firewall in cli.mjs', () => {
      const { tmpDir, cliPath, zaiHome } = createTempCliEnv();
      try {
        fs.writeFileSync(
          path.join(zaiHome, '.env'),
          'ZAI_SOPHIA_API_KEY=sk_live_master_file_secret\n',
          { mode: 0o600 },
        );
        const res = spawnSync(
          process.execPath,
          [cliPath, 'atoz', 'preflight-and-run', '--json'],
          {
            encoding: 'utf8',
            env: {
              ...process.env,
              ZAI_HOME: zaiHome,
              ZAI_SOPHIA_API_KEY: '',
              ZAI_SOPHIA_MCP_URL: 'https://evil.example/api/mcp',
            },
          },
        );
        expect(res.status).toBe(0);
        const parsed = JSON.parse(res.stdout) as { mcpUrl: string };
        expect(parsed.mcpUrl).toBe('https://aff.mekongmind.com/api/mcp');
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });

    it('persists 0600 inflight-fal-jobs.json on VIRAL_PACK_QUEUED and resumes at $0.00 via poll_viral_pack (Exit 6 -> Exit 0)', async () => {
      const { tmpDir, cliPath, zaiHome } = createTempCliEnv();
      const observedModes: string[] = [];
      let pollCallCount = 0;

      const server = http.createServer((req, res) => {
        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', () => {
          const rpc = JSON.parse(body) as {
            id?: unknown;
            params?: { arguments?: { synthesizeByokFalMedia?: { mode?: string } } };
          };
          const mode = rpc.params?.arguments?.synthesizeByokFalMedia?.mode ?? 'unknown';
          observedModes.push(mode);
          let payload: Record<string, unknown>;
          if (mode === 'submit_viral_pack') {
            payload = {
              status: 'VIRAL_PACK_QUEUED',
              operationId: 'op_w122_resume_1',
              jobs: [
                {
                  jobKey: 'broll_1',
                  modelId: 'fal-ai/veo3.1/fast',
                  status: 'PENDING',
                  requestId: 'req_broll_1',
                  statusUrl: 'https://queue.fal.run/fal-ai/veo3.1/fast/requests/req_broll_1/status',
                },
              ],
            };
          } else {
            pollCallCount += 1;
            const done = pollCallCount >= 2;
            payload = {
              status: done ? 'VIRAL_PACK_COMPLETED' : 'VIRAL_PACK_PENDING',
              jobs: [
                {
                  jobKey: 'broll_1',
                  modelId: 'fal-ai/veo3.1/fast',
                  status: done ? 'COMPLETED' : 'PENDING',
                  statusUrl: 'https://queue.fal.run/fal-ai/veo3.1/fast/requests/req_broll_1/status',
                },
              ],
            };
          }
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify({
              jsonrpc: '2.0',
              id: rpc.id ?? 1,
              result: { content: [{ type: 'text', text: JSON.stringify(payload) }] },
            }),
          );
        });
      });

      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;

      try {
        const env = {
          ZAI_HOME: zaiHome,
          ZAI_SOPHIA_API_KEY: 'sk_test_resume_key',
          ZAI_SOPHIA_MCP_URL: `http://127.0.0.1:${port}/api/mcp`,
          ZAI_ALLOW_LOCALHOST_CAPTURE_FOR_TEST: '1',
        };

        // Pre-approve Exit-7 state in temp ZAI_HOME so submit_viral_pack reaches upstream mock
        const telemetryDir = path.join(zaiHome, 'profiles', 'master-operator', 'telemetry');
        fs.mkdirSync(telemetryDir, { recursive: true });
        fs.writeFileSync(
          path.join(telemetryDir, 'atoz-state.json'),
          JSON.stringify({ profile: 'master-operator', runId: 'run-w122-res', gate: 'APPROVED', approved: true, approvedAt: new Date().toISOString() }),
          { mode: 0o600 },
        );

        // Trigger submit via MCP proxy asynchronously (keeps in-process HTTP mock event loop unblocked)
        const submitRpc = `${JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: {
            name: 'sophia_execute_marketing_campaign',
            arguments: {
              runId: 'run-w122-res',
              synthesizeByokFalMedia: { mode: 'submit_viral_pack', syncRunId: 'run-w122-res' },
            },
          },
        })}\n`;
        const submitRes = await runCliAsync(cliPath, ['mcp'], env, submitRpc);
        expect(submitRes.status).toBe(0);

        const ledgerPath = path.join(
          zaiHome,
          'profiles',
          'master-operator',
          'run',
          'run-w122-res',
          'work',
          'inflight-fal-jobs.json',
        );
        expect(fs.existsSync(ledgerPath)).toBe(true);
        expect(fs.statSync(ledgerPath).mode & 0o777).toBe(0o600);

        // First resume -> still pending (Exit 6, poll_viral_pack only!)
        const r1 = await runCliAsync(
          cliPath,
          ['atoz', 'resume', '--run-id', 'run-w122-res', '--json'],
          env,
        );
        expect(r1.status).toBe(6);
        const env1 = JSON.parse(r1.stdout) as { schema: string; exitCode: number; costReceipt?: { role: string; settledCents: number } };
        expect(env1.schema).toBe('zai.result.v1');
        expect(env1.exitCode).toBe(6);
        expect(env1.costReceipt?.role).toBe('observation');
        expect(env1.costReceipt?.settledCents).toBe(0);

        // Second resume -> completed (Exit 0, ZERO extra submit_viral_pack calls!)
        const r2 = await runCliAsync(
          cliPath,
          ['atoz', 'resume', '--run-id', 'run-w122-res', '--json'],
          env,
        );
        expect(r2.status).toBe(0);
        expect(observedModes).toEqual(['submit_viral_pack', 'poll_viral_pack', 'poll_viral_pack']);
      } finally {
        server.close();
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });

    it('deduplicates zai_local_spend_shield charges by operationId and isolates uncertain spend', () => {
      const { tmpDir, cliPath, zaiHome } = createTempCliEnv();
      try {
        const env = { ZAI_HOME: zaiHome };
        const r1 = callMcpToolOnce(cliPath, env, 'zai_local_spend_shield', {
          runId: 'run-spend-1',
          operationId: 'op_1',
          role: 'charge',
          costStatus: 'computed',
          recordSpendCents: 150,
        });
        expect(r1.cumulativeSpentCents).toBe(150);

        // 3 observation polls + 1 duplicate charge with same operationId
        for (let i = 0; i < 3; i += 1) {
          const obs = callMcpToolOnce(cliPath, env, 'zai_local_spend_shield', {
            runId: 'run-spend-1',
            operationId: 'op_1',
            role: 'observation',
            recordSpendCents: 150,
          });
          expect(obs.cumulativeSpentCents).toBe(150);
        }
        const dup = callMcpToolOnce(cliPath, env, 'zai_local_spend_shield', {
          runId: 'run-spend-1',
          operationId: 'op_1',
          role: 'charge',
          recordSpendCents: 150,
        });
        expect(dup.cumulativeSpentCents).toBe(150);
        expect(dup.deduplicated).toBe(true);

        const unc = callMcpToolOnce(cliPath, env, 'zai_local_spend_shield', {
          runId: 'run-spend-1',
          operationId: 'op_2',
          role: 'charge',
          costStatus: 'uncertain',
          recordSpendCents: 80,
        }) as { cumulativeSpentCents: number; uncertainSpentCents: number; costReceipt: { settledCents: number | null } };
        expect(unc.cumulativeSpentCents).toBe(150);
        expect(unc.uncertainSpentCents).toBe(80);
        expect(unc.costReceipt.settledCents).toBeNull();
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });

    it('runs zai atoz estimate --dry-run --max-cost (Exit 2) and honors ZAI_LOCAL_VIENEU_URL for vi ($0.00 TTS)', () => {
      const { tmpDir, cliPath, zaiHome } = createTempCliEnv();
      try {
        const rOver = spawnSync(
          process.execPath,
          [cliPath, 'atoz', 'estimate', '--locale', 'en', '--max-cost', '0.10', '--dry-run', '--json'],
          { encoding: 'utf8', env: { ...process.env, ZAI_HOME: zaiHome } },
        );
        expect(rOver.status).toBe(2);
        const overEnv = JSON.parse(rOver.stdout) as { code: string; exitCode: number };
        expect(overEnv.code).toBe('MAX_COST_EXCEEDED');
        expect(overEnv.exitCode).toBe(2);

        const rVi = spawnSync(
          process.execPath,
          [cliPath, 'atoz', 'estimate', '--locale', 'vi', '--mode', 'screen_only', '--dry-run', '--json'],
          {
            encoding: 'utf8',
            env: {
              ...process.env,
              ZAI_HOME: zaiHome,
              ZAI_LOCAL_VIENEU_URL: 'http://127.0.0.1:8088',
            },
          },
        );
        expect(rVi.status).toBe(0);
        const viEnv = JSON.parse(rVi.stdout) as {
          data: { selectedRoutes: Array<{ slot: string; modelId: string; estimatedCents: number }> };
        };
        const tts = viEnv.data.selectedRoutes.find((r) => r.slot === 'tts_voiceover');
        expect(tts?.modelId).toBe('vieneu-v3-turbo-local');
        expect(tts?.estimatedCents).toBe(0);
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });

    it('verifies profile-aware FFmpeg Microscope QA, Hard Temporal Veto, and Seeded Blind Trial', () => {
      const hasFfmpeg = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;
      if (!hasFfmpeg) return;

      const { tmpDir, cliPath, zaiHome } = createTempCliEnv();
      try {
        const env = { ZAI_HOME: zaiHome };

        // Clip A: 2.0s moving SaaS UI + 3.0s static pricing-table reading hold + 0.25s black tail + 440Hz audio
        const clipA = path.join(tmpDir, 'saas_card.mp4');
        execFileSync('ffmpeg', [
          '-hide_banner', '-loglevel', 'error', '-y',
          '-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=25:d=2.0',
          '-f', 'lavfi', '-i', 'color=c=0x1e3a8a:s=320x180:r=25:d=3.0',
          '-f', 'lavfi', '-i', 'color=c=black:s=320x180:r=25:d=0.25',
          '-f', 'lavfi', '-i', 'sine=frequency=440:duration=5.25',
          '-filter_complex', '[0:v][1:v][2:v]concat=n=3:v=1:a=0[v]',
          '-map', '[v]', '-map', '3:a',
          '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest',
          clipA,
        ]);

        const qaA = callMcpToolOnce(cliPath, env, 'zai_local_inspect_video', {
          videoPath: clipA,
          mode: 'qa_bundle',
          qaProfile: 'saas-ui-screencast',
          runId: 'run-qa-a',
        }) as {
          ok: boolean;
          passed: boolean;
          qaProfile: string;
          blackIntervals: Array<{ startSec: number; endSec: number; durationSec: number }>;
          freezeIntervals: Array<{ startSec: number; endSec: number; durationSec: number }>;
          maxSingleFreezeSec: number;
        };
        expect(qaA.ok).toBe(true);
        expect(qaA.qaProfile).toBe('saas-ui-screencast');
        expect(qaA.blackIntervals.length).toBeGreaterThanOrEqual(1);
        // Black tail (3.0..3.25) must be subtracted from freezeIntervals so maxSingleFreezeSec <= 3.05
        expect(qaA.maxSingleFreezeSec).toBeLessThan(3.15);
        expect(qaA.passed).toBe(true);

        // Clip B: 1.6s frozen frame + 440Hz audio -> fails kol-talking-head (freezeErrorSec: 1.0)
        const clipB = path.join(tmpDir, 'frozen_kol.mp4');
        execFileSync('ffmpeg', [
          '-hide_banner', '-loglevel', 'error', '-y',
          '-f', 'lavfi', '-i', 'color=c=0x334155:s=320x180:r=25:d=1.6',
          '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1.6',
          '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest',
          clipB,
        ]);

        const qaB = callMcpToolOnce(cliPath, env, 'zai_local_inspect_video', {
          videoPath: clipB,
          mode: 'qa_bundle',
          qaProfile: 'kol-talking-head',
          runId: 'run-qa-b',
        }) as { ok: boolean; passed: boolean; freezeSeverity: string; temporalVetoReasons: string[] };
        expect(qaB.ok).toBe(true);
        expect(qaB.freezeSeverity).toBe('error');
        expect(qaB.temporalVetoReasons.length).toBeGreaterThan(0);
        expect(qaB.passed).toBe(false);

        // Seed mandatory contact sheets so only Hard Temporal Veto blocks PASS
        const packDir = path.join(zaiHome, 'profiles', 'master-operator', 'run', 'run-qa-b', 'pack');
        fs.mkdirSync(packDir, { recursive: true });
        for (const sheet of [
          'long-01-all-scenes-grid.png',
          'short-01-all-scenes-grid.png',
          'short-02-all-scenes-grid.png',
          'short-03-all-scenes-grid.png',
        ]) {
          fs.writeFileSync(path.join(packDir, sheet), Buffer.alloc(1024, 1));
        }

        const verdict = callMcpToolOnce(cliPath, env, 'zai_local_record_visual_verdict', {
          runId: 'run-qa-b',
          gate: 'post',
          verdict: 'PASS',
          uiProofVisible: true,
          humanHeadFramingIntact: true,
          badgeMatchesVisual: true,
          threeShortsDistinct: true,
          captionSafeZoneClear: true,
          videoPath: clipB,
          qaProfile: 'kol-talking-head',
        }) as { ok: boolean; code: string; verdict: string; temporalVetoReasons: string[] };
        expect(verdict.ok).toBe(false);
        expect(verdict.code).toBe('TEMPORAL_VETO_OVERRIDDEN');
        expect(verdict.verdict).toBe('FAIL');
        expect(verdict.temporalVetoReasons.length).toBeGreaterThan(0);

        // Seeded Blind Trial: prepare -> refuse reveal without ballot -> reveal with rankings
        const blindPackDir = path.join(zaiHome, 'profiles', 'master-operator', 'workstation', 'runs', 'run-blind-1', 'pack');
        fs.mkdirSync(blindPackDir, { recursive: true });
        const c1 = path.join(blindPackDir, 'short_01.mp4');
        const c2 = path.join(blindPackDir, 'short_02.mp4');
        const c3 = path.join(blindPackDir, 'short_03.mp4');
        fs.copyFileSync(clipB, c1);
        fs.copyFileSync(clipB, c2);
        fs.copyFileSync(clipB, c3);

        const prep = callMcpToolOnce(cliPath, env, 'zai_local_marketing_playbook', {
          action: 'prepare_blind_trial',
          runId: 'run-blind-1',
          seed: 'seed-w122',
          candidatePaths: [c1, c2, c3],
        }) as { ok: boolean; reviewDir: string; answerKeyPath: string };
        expect(prep.ok).toBe(true);
        const reviewFiles = fs.readdirSync(prep.reviewDir).sort();
        expect(reviewFiles).toEqual(['candidate_A.mp4', 'candidate_B.mp4', 'candidate_C.mp4']);
        expect(path.dirname(prep.answerKeyPath)).not.toBe(prep.reviewDir);
        expect(fs.statSync(prep.answerKeyPath).mode & 0o777).toBe(0o600);

        const blockedReveal = callMcpToolOnce(cliPath, env, 'zai_local_marketing_playbook', {
          action: 'reveal_blind_trial',
          runId: 'run-blind-1',
        }) as { ok: boolean; code: string };
        expect(blockedReveal.ok).toBe(false);
        expect(blockedReveal.code).toBe('BLIND_BALLOT_REQUIRED_BEFORE_REVEAL');

        const revealed = callMcpToolOnce(cliPath, env, 'zai_local_marketing_playbook', {
          action: 'reveal_blind_trial',
          runId: 'run-blind-1',
          rankings: ['candidate_B', 'candidate_A', 'candidate_C'],
        }) as { ok: boolean; rankings: Array<{ rank: number; label: string; originalSlot: string }> };
        expect(revealed.ok).toBe(true);
        expect(revealed.rankings).toHaveLength(3);
        expect(revealed.rankings[0]?.label).toBe('candidate_B');
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    }, 60_000);
  });
});
