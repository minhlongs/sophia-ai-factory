import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const APP_ROOT = resolve(THIS_DIR, '../..');
const REPO_ROOT = resolve(APP_ROOT, '../..');

const RULE_DIRS = [
  resolve(REPO_ROOT, '.claude/rules'),
  resolve(APP_ROOT, '.claude/rules'),
];

const ACTIVE_INSTRUCTION_FILES = [
  'CLAUDE.md',
  'AGENTS.md',
  'GEMINI.md',
  'apps/sophia-ai-factory/CLAUDE.md',
  'apps/sophia-ai-factory/AGENTS.md',
];

describe('agent-instructions-hygiene (Phase 2 anti-drift & anti-bloat guard)', () => {
  it('has zero broken or machine-local absolute symlinks in .claude/rules directories', () => {
    const violations: string[] = [];

    for (const dir of RULE_DIRS) {
      if (!existsSync(dir)) continue;
      for (const entry of readdirSync(dir)) {
        const fullPath = resolve(dir, entry);
        const stat = lstatSync(fullPath);
        if (!stat.isSymbolicLink()) continue;
        const target = readlinkSync(fullPath);
        if (isAbsolute(target)) {
          violations.push(`absolute symlink: ${fullPath} -> ${target}`);
        } else if (!existsSync(fullPath)) {
          violations.push(`broken symlink: ${fullPath} -> ${target}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('contains no active https://sophia.agencyos.network URLs in agent instruction files', () => {
    const filesToCheck: string[] = ACTIVE_INSTRUCTION_FILES.map((rel) =>
      resolve(REPO_ROOT, rel),
    );
    for (const dir of RULE_DIRS) {
      if (!existsSync(dir)) continue;
      for (const entry of readdirSync(dir)) {
        const fullPath = resolve(dir, entry);
        if (entry.endsWith('.md') && existsSync(fullPath)) {
          filesToCheck.push(fullPath);
        }
      }
    }

    const hits: string[] = [];
    for (const absPath of filesToCheck) {
      const text = readFileSync(absPath, 'utf8');
      if (/https?:\/\/sophia\.agencyos\.network/i.test(text)) {
        hits.push(absPath);
      }
    }

    expect(hits).toEqual([]);
  });

  it('preserves constitutional invariants in root CLAUDE.md and AGENTS.md', () => {
    const rootClaude = readFileSync(resolve(REPO_ROOT, 'CLAUDE.md'), 'utf8');
    const rootAgents = readFileSync(resolve(REPO_ROOT, 'AGENTS.md'), 'utf8');

    // Working directory rule
    expect(rootAgents).toContain('Repo này là phạm vi làm việc duy nhất');

    // Affiliate Video ONLY North Star
    expect(rootClaude).toMatch(/Affiliate Video/i);
    expect(rootAgents).toMatch(/Affiliate Video/i);

    // 3 Protected Flows
    for (const text of [rootClaude, rootAgents]) {
      expect(text).toContain('Setup Wizard');
      expect(text).toContain('@Sophia_Bbot');
      expect(text).toContain('NOWPayments');
      expect(text).toContain('validate-design-authority.mjs');
      expect(text).toContain('EMERGENCY_CF_DIRECT=1');
      expect(text).toContain('.github/workflows/deploy.yml');
      expect(text).toContain('shortSha');
    }

    // Payment bans
    expect(rootAgents).toContain('PayOS');
    expect(rootAgents).toMatch(/Polar\.sh/i);
    expect(rootAgents).toMatch(/PayPal/i);
  });

  it('retains Next.js auto-generated agent marker in app instruction files', () => {
    const appAgents = readFileSync(
      resolve(APP_ROOT, 'AGENTS.md'),
      'utf8',
    );
    const appClaude = readFileSync(
      resolve(APP_ROOT, 'CLAUDE.md'),
      'utf8',
    );

    expect(appAgents).toContain('<!-- BEGIN:nextjs-agent-rules -->');
    expect(appClaude).toContain('<!-- BEGIN:nextjs-agent-rules -->');
  });

  it('enforces lean byte budgets on root and app agent instruction files (anti-prose-creep)', () => {
    const budgets: Array<[string, number]> = [
      ['CLAUDE.md', 3500],
      ['AGENTS.md', 3500],
      ['GEMINI.md', 800],
      ['apps/sophia-ai-factory/CLAUDE.md', 6500],
    ];

    for (const [rel, maxBytes] of budgets) {
      const size = Buffer.byteLength(
        readFileSync(resolve(REPO_ROOT, rel), 'utf8'),
        'utf8',
      );
      expect(
        size,
        `${rel} is ${size} bytes, exceeding lean budget of ${maxBytes} bytes`,
      ).toBeLessThanOrEqual(maxBytes);
    }
  });
});
