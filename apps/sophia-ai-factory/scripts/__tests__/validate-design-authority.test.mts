import { describe, it, expect } from 'vitest';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { validateDesignAuthority } from '../validate-design-authority.mjs';

const REPO_ROOT = resolve(process.cwd(), '../..');

function createTempRepoFixture(): string {
  const dir = mkdtempSync(join(tmpdir(), 'zen-design-auth-'));
  const files = [
    'CLAUDE.md',
    'AGENTS.md',
    '.claude/rules/zen-design-os-v2.md',
    'apps/sophia-ai-factory/.claude/rules/sophia-design-authority.md',
    'apps/sophia-ai-factory/design/governance/DESIGN_DNA.md',
    'apps/sophia-ai-factory/design/governance/EXPERIENCE_RULES.md',
    'apps/sophia-ai-factory/design/governance/DESIGN_DECISIONS.md',
    'apps/sophia-ai-factory/design/governance/DESIGN_ANTI_PATTERNS.md',
    'apps/sophia-ai-factory/design/governance/APPROVAL_MANIFEST.json',
    'apps/sophia-ai-factory/design/governance/ROUTE_SCREEN_MAP.json',
    'apps/sophia-ai-factory/design/governance/STITCH_SKILLS_COMPATIBILITY.md',
    'apps/sophia-ai-factory/scripts/validate-stitch-tsx.mjs',
    'apps/sophia-ai-factory/design/stitch/fe-r06-unified-handoff/FOUNDER_STITCH_APPROVAL_REGISTER.md',
  ];
  for (const rel of files) {
    cpSync(resolve(REPO_ROOT, rel), resolve(dir, rel), { recursive: true });
  }
  // Copy referenced artifact directories and canonical page.tsx files
  cpSync(
    resolve(REPO_ROOT, 'apps/sophia-ai-factory/design/stitch'),
    resolve(dir, 'apps/sophia-ai-factory/design/stitch'),
    { recursive: true },
  );
  const routeMap = JSON.parse(
    readFileSync(resolve(dir, 'apps/sophia-ai-factory/design/governance/ROUTE_SCREEN_MAP.json'), 'utf8'),
  );
  const seen = new Set<string>();
  for (const r of routeMap.routes) {
    if (r.source_file && !seen.has(r.source_file)) {
      seen.add(r.source_file);
      cpSync(resolve(REPO_ROOT, r.source_file), resolve(dir, r.source_file), { recursive: true });
    }
  }
  return dir;
}

describe('validateDesignAuthority (Zen Design OS V2 Dual Inheritance)', () => {
  it('passes on real repository root with 44/44 functional contracts and structural-only scope', () => {
    const res = validateDesignAuthority(REPO_ROOT, { verifyAllHashes: false });
    expect(res.status).toBe('DESIGN_AUTHORITY_PASS');
    expect(res.verification_scope).toBe('STRUCTURAL_AUTHORITY_ONLY_NOT_BEHAVIORAL_PARITY');
    expect(res.verified_variants).toBe(176);
    expect(res.verified_archetype_contracts).toBe(44);
  });

  it('rejects placeholder route in ROUTE_SCREEN_MAP.json', () => {
    const tmp = createTempRepoFixture();
    try {
      const mapPath = resolve(tmp, 'apps/sophia-ai-factory/design/governance/ROUTE_SCREEN_MAP.json');
      const data = JSON.parse(readFileSync(mapPath, 'utf8'));
      data.routes[0].route = '/[locale] (M01)';
      writeFileSync(mapPath, JSON.stringify(data), 'utf8');
      const res = validateDesignAuthority(tmp, { verifyAllHashes: false });
      expect(res.status).toBe('DESIGN_AUTHORITY_CONFLICT');
      expect(res.errors[0]).toContain('Placeholder');
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('rejects missing canonical source_file', () => {
    const tmp = createTempRepoFixture();
    try {
      const mapPath = resolve(tmp, 'apps/sophia-ai-factory/design/governance/ROUTE_SCREEN_MAP.json');
      const data = JSON.parse(readFileSync(mapPath, 'utf8'));
      data.routes[0].source_file = 'apps/sophia-ai-factory/src/app/does-not-exist/page.tsx';
      writeFileSync(mapPath, JSON.stringify(data), 'utf8');
      const res = validateDesignAuthority(tmp, { verifyAllHashes: false });
      expect(res.status).toBe('DESIGN_AUTHORITY_MISSING');
      expect(res.errors[0]).toContain('Missing canonical source_file');
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('rejects missing functional_contract for an archetype', () => {
    const tmp = createTempRepoFixture();
    try {
      const mapPath = resolve(tmp, 'apps/sophia-ai-factory/design/governance/ROUTE_SCREEN_MAP.json');
      const data = JSON.parse(readFileSync(mapPath, 'utf8'));
      delete data.archetype_contracts.M06.functional_contract;
      writeFileSync(mapPath, JSON.stringify(data), 'utf8');
      const res = validateDesignAuthority(tmp, { verifyAllHashes: false });
      expect(res.status).toBe('DESIGN_AUTHORITY_CONFLICT');
      expect(res.errors[0]).toContain('Missing functional_contract for archetype M06');
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('rejects split-brain route/source_file mismatch between routes[] and archetype_contracts', () => {
    const tmp = createTempRepoFixture();
    try {
      const mapPath = resolve(tmp, 'apps/sophia-ai-factory/design/governance/ROUTE_SCREEN_MAP.json');
      const data = JSON.parse(readFileSync(mapPath, 'utf8'));
      const u06Route = data.routes.find((r: { archetype_id: string }) => r.archetype_id === 'U06');
      u06Route.route = '/dashboard';
      writeFileSync(mapPath, JSON.stringify(data), 'utf8');
      const res = validateDesignAuthority(tmp, { verifyAllHashes: false });
      expect(res.status).toBe('DESIGN_AUTHORITY_CONFLICT');
      expect(res.errors[0]).toContain('Split-brain route/source_file');
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});
