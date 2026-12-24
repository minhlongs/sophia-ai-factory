// @vitest-environment node
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { lintSophiaAgents } from '../../../scripts/lint-sophia-agents.mjs';

const REPO_ROOT = path.resolve(__dirname, '../../..');

function makeValidAgent(overrides?: {
  name?: string;
  description?: string;
  tools?: string[];
  allowedPaths?: string[];
  spawnPolicy?: string;
  extraLines?: number;
}): string {
  const name = overrides?.name ?? 'cto';
  const description = overrides?.description ?? '|\n  [VN] CTO\n  [EN] CTO';
  const tools = overrides?.tools ?? ['Read', 'Edit', 'Grep', 'Glob'];
  const allowedPaths = overrides?.allowedPaths ?? ['apps/sophia-ai-factory/src/**'];
  const spawnPolicy =
    overrides?.spawnPolicy ?? '"MUST NOT spawn other agents. Escalate to orchestrator."';
  const bodyExtra = overrides?.extraLines ? '\n'.repeat(overrides.extraLines) : '';

  return [
    '---',
    `name: ${name}`,
    `description: ${description}`,
    'tools:',
    ...tools.map((tool) => `  - ${tool}`),
    'allowed-paths:',
    ...allowedPaths.map((p) => `  - "${p}"`),
    `spawn-policy: ${spawnPolicy}`,
    '---',
    '',
    `# ${name}`,
    bodyExtra,
  ].join('\n');
}

describe('lint-sophia-agents', () => {
  const tempDirs: string[] = [];

  function createFixtureRoot(files: Record<string, string>): string {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'sophia-agents-lint-'));
    tempDirs.push(dir);
    for (const [relPath, content] of Object.entries(files)) {
      const fullPath = path.join(dir, relPath);
      mkdirSync(path.dirname(fullPath), { recursive: true });
      writeFileSync(fullPath, content, 'utf8');
    }
    return dir;
  }

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) rmSync(dir, { recursive: true, force: true });
    }
  });

  it('passes on live repository .sophia-factory/ with 8 files and 0 errors (when private vault directory is present)', () => {
    if (!existsSync(path.join(REPO_ROOT, '.sophia-factory'))) {
      // .sophia-factory/ is air-gapped out of the public Apache-2.0 OSS repository
      return;
    }
    const result = lintSophiaAgents(REPO_ROOT);
    expect(result.ok).toBe(true);
    expect(result.filesChecked).toBe(8);
    expect(result.errors).toEqual([]);
  });

  it('fails when zero target files are found', () => {
    const dir = createFixtureRoot({});
    const result = lintSophiaAgents(dir);
    expect(result.ok).toBe(false);
    expect(result.filesChecked).toBe(0);
    expect(result.errors.some((e) => e.message.includes('No Sophia agent files found'))).toBe(true);
  });

  it('fails deterministically on CRLF line endings', () => {
    const crlfContent = makeValidAgent({ name: 'cto' }).replace(/\n/g, '\r\n');
    const dir = createFixtureRoot({ '.sophia-factory/agents/cto.md': crlfContent });
    const result = lintSophiaAgents(dir);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.message.includes('CRLF'))).toBe(true);
  });

  it('fails deterministically on missing YAML frontmatter', () => {
    const dir = createFixtureRoot({
      '.sophia-factory/agents/cto.md': '# CTO Agent\n\nNo frontmatter here.\n',
    });
    const result = lintSophiaAgents(dir);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.message.includes('frontmatter'))).toBe(true);
  });

  it('fails deterministically on missing required key spawn-policy', () => {
    const raw = '---\nname: cto\ndescription: "CTO"\ntools:\n  - Read\nallowed-paths:\n  - "apps/**"\n---\n# CTO\n';
    const result = lintSophiaAgents(createFixtureRoot({ '.sophia-factory/agents/cto.md': raw }));
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.message.includes('spawn-policy'))).toBe(true);
  });

  it('fails deterministically on folded scalar (>) for description or spawn-policy', () => {
    const folded = makeValidAgent({ name: 'cto', description: '>\n  Folded description is disallowed.' });
    const result = lintSophiaAgents(createFixtureRoot({ '.sophia-factory/agents/cto.md': folded }));
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.message.includes('Folded scalar'))).toBe(true);
  });

  it('fails deterministically on unauthorized Write, Skill, and Bash tools (RED TEAM #14)', () => {
    const dir = createFixtureRoot({
      '.sophia-factory/agents/cto.md': makeValidAgent({ name: 'cto', tools: ['Read', 'Write', 'Skill'] }),
      '.sophia-factory/agents/cmo.md': makeValidAgent({ name: 'cmo', tools: ['Read', 'Edit', 'Bash'] }),
    });
    const result = lintSophiaAgents(dir);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.message.includes('"Write" tool is forbidden'))).toBe(true);
    expect(result.errors.some((e) => e.message.includes('"Skill" tool is restricted'))).toBe(true);
    expect(result.errors.some((e) => e.message.includes('"Bash" tool is forbidden'))).toBe(true);
  });

  it('fails deterministically on duplicate agent name across files', () => {
    const dir = createFixtureRoot({
      '.sophia-factory/agents/cto.md': makeValidAgent({ name: 'cto' }),
      '.sophia-factory/agents/cto-copy.md': makeValidAgent({ name: 'cto' }),
    });
    const result = lintSophiaAgents(dir);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.message.includes('Duplicate agent name "cto"'))).toBe(true);
  });

  it('blocks inline YAML comment bypasses on tools and agent name (RED TEAM #14)', () => {
    const dir = createFixtureRoot({
      '.sophia-factory/agents/cto.md': makeValidAgent({
        name: 'cto',
        tools: ['Read', 'Write # temporary', '"Write" # quoted'],
      }),
      '.sophia-factory/agents/cmo.md': makeValidAgent({
        name: 'cmo # marketing',
        tools: ['Read', 'Bash # bypass'],
      }),
    });
    const result = lintSophiaAgents(dir);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.message.includes('"Write" tool is forbidden'))).toBe(true);
    expect(result.errors.some((e) => e.message.includes('"Bash" tool is forbidden'))).toBe(true);
  });

  it('rejects duplicate YAML keys and catches inline array Write tool', () => {
    const dup = '---\nname: cto\ndescription: "CTO"\ntools:\n  - Write\ntools:\n  - Read\nallowed-paths:\n  - "apps/**"\nspawn-policy: "none"\n---\n# CTO\n';
    const arr = '---\nname: cso\ndescription: "CSO"\ntools: [Read, Write] # inline\nallowed-paths: ["docs/**"]\nspawn-policy: "none"\n---\n# CSO\n';
    const result = lintSophiaAgents(createFixtureRoot({ '.sophia-factory/agents/cto.md': dup, '.sophia-factory/agents/cso.md': arr }));
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.message.includes('Duplicate YAML key "tools"'))).toBe(true);
    expect(result.errors.some((e) => e.message.includes('"Write" tool is forbidden'))).toBe(true);
  });

  it('enforces <=200 lines strictly for cmo/marketing-team and warns for others', () => {
    const dir = createFixtureRoot({
      '.sophia-factory/agents/cmo.md': makeValidAgent({ name: 'cmo', extraLines: 205 }),
      '.sophia-factory/agents/cto.md': makeValidAgent({ name: 'cto', extraLines: 205 }),
    });
    const result = lintSophiaAgents(dir);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.file.includes('cmo.md') && e.message.includes('200 lines'))).toBe(true);
    expect(result.warnings.some((w) => w.file.includes('cto.md') && w.message.includes('200 lines'))).toBe(true);
  });

  it('fails closed on non-allowlisted, case-variant, or scoped tool names (RED TEAM #14)', () => {
    const dir = createFixtureRoot({
      '.sophia-factory/agents/cto.md': makeValidAgent({
        name: 'cto',
        tools: ['Read', 'write', 'Write(*)', 'Bash(rm -rf *)', 'MultiEdit', '" Write "'],
      }),
    });
    const result = lintSophiaAgents(dir);
    expect(result.ok).toBe(false);
    expect(result.errors.filter((e) => e.message.includes('"Write" tool is forbidden')).length).toBe(3);
    expect(result.errors.some((e) => e.message.includes('Unrecognized or non-allowlisted tool "Bash(rm -rf *)"'))).toBe(true);
    expect(result.errors.some((e) => e.message.includes('Unrecognized or non-allowlisted tool "MultiEdit"'))).toBe(true);
  });
});
