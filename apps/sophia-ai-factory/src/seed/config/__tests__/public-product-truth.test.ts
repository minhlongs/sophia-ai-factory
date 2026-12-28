import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  PUBLIC_PRODUCT_TRUTH,
  buildPublicProductUrl,
  formatDualMcpSummary,
  getPublicCapabilityPillars,
  getPublicProductTrack,
} from '../public-product-truth';
import {
  BYOK_PROVIDERS_LIST,
  buildAgentDiscoveryManifest,
  buildCorePagePayload,
} from '@/seed/aeo/ground-truth-catalog';
import { SOPHIA_MCP_TOOL_NAMES } from '@/tree/mcp-video-agent/mcp-protocol-types';
import { buildZaiSovereignSkillsManifest } from '@/tree/mcp-video-agent/zai-skills-manifest';
import { ZAI_LOCAL_MCP_TOOL_NAMES } from '@/tree/mcp-video-agent/zai-zero-ip-local-media-muscle';

const APP_ROOT = process.cwd();
const REPO_ROOT = path.resolve(APP_ROOT, '../..');

const FORBIDDEN_VAULT_TOKENS = [
  ['ZAI', 'CANARY', 'PEPPER'].join('_'),
  ['ZAI', 'CORE', '12', 'MCP', 'TOOL', 'NAMES'].join('_'),
  ['weakest', 'link', 'hook', 'and', 'packaging', 'linter'].join('-'),
  ['six', 'r', 'veto', 'and', 'cooldown', 'gate'].join('-'),
  ['outlier', 'os', 'generator'].join('-'),
] as const;

const BANNED_PRE_AIRGAP_DOC_TOKENS = [
  'agencyos-openclaw.workers.dev',
  'LICENSE-COMMERCIAL.md',
  'FSL-1.1',
  '$4,999',
  '$4999',
  '$199 – $799/mo',
  'NOWPayments',
  'NOWPAYMENTS_API_KEY',
  'PAYOS_CLIENT_ID',
  'RESEND_API_KEY',
  'D-ID',
  'MuAPI',
  '../../../plans/',
  'cd apps/zen-affiliate-intelligence',
] as const;

const PUBLIC_OSS_DOCS = [
  'README.md',
  'apps/sophia-ai-factory/README.md',
  'ARCHITECTURE.md',
  'PROJECT.md',
  '.env.example',
  '.env.community.example',
] as const;

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

describe('PUBLIC_PRODUCT_TRUTH, 40-Word GEO Catalog & Sanitized OSS Docs', () => {
  it('enforces verified PUBLIC_PRODUCT_TRUTH invariants and zero private vault leaks', () => {
    const { counts, urls, capabilityPillars } = PUBLIC_PRODUCT_TRUTH;
    expect(urls.canonicalOrigin).toBe('https://aff.mekongmind.com');
    expect(urls.publicGithubRepoUrl).toBe('https://github.com/minhlongs/sophia-ai-factory');
    expect(urls.quickstartPath).toBe('/guide');
    expect(urls.turnkeyContactPath).toBe('/contact?intent=turnkey-zai-key');
    expect(urls.operatorLoginPath).toBe('/login');

    expect(counts.sophiaCloudMcpTools).toBe(18);
    expect(counts.sophiaCloudMcpTools).toBe(SOPHIA_MCP_TOOL_NAMES.length);
    expect(counts.zaiLocalMcpTools).toBe(33);
    expect(counts.zaiZeroIpLocalMcpTools).toBe(ZAI_LOCAL_MCP_TOOL_NAMES.length);
    expect(counts.zaiCoreProfileMcpTools).toBe(12);
    expect(counts.sophiaCloudMcpTools + counts.zaiLocalMcpTools).toBe(counts.dualTotalMcpTools);
    expect(counts.dualTotalMcpTools).toBe(51);
    expect(counts.zeroIpDualTotalMcpTools).toBe(
      SOPHIA_MCP_TOOL_NAMES.length + ZAI_LOCAL_MCP_TOOL_NAMES.length,
    );
    expect(counts.zaiCliTopCommands).toBe(31);
    expect(counts.zaiMktSubcommands).toBe(23);
    expect(counts.zaikitManifestEntries).toBe(buildZaiSovereignSkillsManifest().entries.length);
    expect(counts.directBrandStacks).toBe(6);
    expect(counts.buyerVideoLocales).toBe(12);

    expect(capabilityPillars).toHaveLength(6);
    expect(getPublicCapabilityPillars('en')).toHaveLength(6);
    expect(getPublicCapabilityPillars('vi')).toHaveLength(6);
    expect(getPublicProductTrack('community', 'en').id).toBe('community_apache2_byoc');
    expect(getPublicProductTrack('turnkey', 'vi').id).toBe('turnkey_handover_zai_mcp');
    expect(formatDualMcpSummary('en')).toContain('31 CLI commands + 51 Dual MCP tools');
    expect(buildPublicProductUrl('/guide')).toBe('https://aff.mekongmind.com/guide');

    const serialized = JSON.stringify(PUBLIC_PRODUCT_TRUTH);
    for (const token of FORBIDDEN_VAULT_TOKENS) {
      expect(serialized).not.toContain(token);
    }
  });

  it('enforces 20–45 word Wave-36 GEO leads, clean grammar, and real AI providers in ground-truth-catalog', () => {
    for (const locale of ['vi', 'en'] as const) {
      const payload = buildCorePagePayload('home', locale);
      const words = countWords(payload.answerFirstSummary);
      expect(words).toBeGreaterThanOrEqual(20);
      expect(words).toBeLessThanOrEqual(45);

      const fullPayload = JSON.stringify(payload);
      expect(fullPayload).not.toContain('settled exclusively via Apache-2.0');
      expect(fullPayload).not.toContain('NOWPayments');
      expect(fullPayload).not.toContain('D-ID');
      for (const token of FORBIDDEN_VAULT_TOKENS) {
        expect(fullPayload).not.toContain(token);
      }
    }

    const manifest = buildAgentDiscoveryManifest();
    const manifestWords = countWords(manifest.description);
    expect(manifestWords).toBeGreaterThanOrEqual(20);
    expect(manifestWords).toBeLessThanOrEqual(45);

    expect(BYOK_PROVIDERS_LIST).toEqual([
      'fal.ai (1-Key Unified Primary)',
      'WaveSpeed',
      'Replicate',
      'OpenRouter',
      'Anthropic',
      'ElevenLabs',
      'HeyGen',
    ]);
    expect(BYOK_PROVIDERS_LIST.join(' ')).not.toContain('Apache-2.0');
  });

  it.each(PUBLIC_OSS_DOCS)(
    'verifies %s exists and contains zero banned pre-airgap or private vault tokens',
    (relPath) => {
      const fullPath = path.join(REPO_ROOT, relPath);
      expect(fs.existsSync(fullPath)).toBe(true);
      const content = fs.readFileSync(fullPath, 'utf8');
      expect(content).toContain('https://aff.mekongmind.com');

      for (const banned of [...BANNED_PRE_AIRGAP_DOC_TOKENS, ...FORBIDDEN_VAULT_TOKENS]) {
        expect(content, `${relPath} must not contain "${banned}"`).not.toContain(banned);
      }
    },
  );
});
