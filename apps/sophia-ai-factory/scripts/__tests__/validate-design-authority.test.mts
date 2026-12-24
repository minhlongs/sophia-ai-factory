import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { validateDesignAuthority } from '../validate-design-authority.mjs';

const REPO_ROOT = resolve(process.cwd(), '../..');

function sha256Text(content: string): string {
  return createHash('sha256').update(content).digest('hex');
}

function createTempRepoFixture(options: { includeSyntheticArtifacts?: boolean } = {}): string {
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
    'apps/sophia-ai-factory/design/stitch/fe-r06-unified-handoff/FE_R07_IMPLEMENTATION_CHECKPOINT.json',
    'apps/sophia-ai-factory/design/stitch/fe-r06-unified-handoff/FOUNDER_STITCH_APPROVAL_REGISTER.md',
    'apps/sophia-ai-factory/scripts/validate-stitch-tsx.mjs',
  ];
  for (const rel of files) {
    cpSync(resolve(REPO_ROOT, rel), resolve(dir, rel), { recursive: true });
  }

  const manifestPath = resolve(dir, 'apps/sophia-ai-factory/design/governance/APPROVAL_MANIFEST.json');
  const mapPath = resolve(dir, 'apps/sophia-ai-factory/design/governance/ROUTE_SCREEN_MAP.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const routeMap = JSON.parse(readFileSync(mapPath, 'utf8'));

  // Create minimal synthetic canonical page.tsx files for all routes
  const seen = new Set<string>();
  for (const r of routeMap.routes) {
    if (r.source_file && !seen.has(r.source_file)) {
      seen.add(r.source_file);
      const target = resolve(dir, r.source_file);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, 'export default function Page() { return null; }\n', 'utf8');
    }
  }

  if (options.includeSyntheticArtifacts) {
    const routeByKey = new Map<string, { html_sha256: string; png_sha256: string }>(
      routeMap.routes.map((r: { logical_screen_key: string; html_sha256: string; png_sha256: string }) => [
        r.logical_screen_key,
        r,
      ]),
    );
    for (const item of manifest.immutable_artifacts) {
      const htmlContent = `<html><body>${item.logical_screen_key}</body></html>`;
      const pngContent = `PNG:${item.logical_screen_key}`;
      const htmlAbs = resolve(dir, item.html_path);
      const pngAbs = resolve(dir, item.png_path);
      mkdirSync(dirname(htmlAbs), { recursive: true });
      mkdirSync(dirname(pngAbs), { recursive: true });
      writeFileSync(htmlAbs, htmlContent, 'utf8');
      writeFileSync(pngAbs, pngContent, 'utf8');
      const htmlSha = sha256Text(htmlContent);
      const pngSha = sha256Text(pngContent);
      item.html_sha256 = htmlSha;
      item.png_sha256 = pngSha;
      const routeEntry = routeByKey.get(item.logical_screen_key);
      if (routeEntry) {
        routeEntry.html_sha256 = htmlSha;
        routeEntry.png_sha256 = pngSha;
      }
    }
    writeFileSync(manifestPath, JSON.stringify(manifest), 'utf8');
    writeFileSync(mapPath, JSON.stringify(routeMap), 'utf8');
  }

  return dir;
}

describe('validateDesignAuthority (Zen Design OS V2 Dual Inheritance)', () => {
  it('passes on real repository root with 44/44 functional contracts and structural-only scope', () => {
    const res = validateDesignAuthority(REPO_ROOT, { verifyAllHashes: false });
    expect(res.status).toBe('DESIGN_AUTHORITY_PASS');
    expect(res.verification_scope).toBe('STRUCTURAL_AUTHORITY_ONLY_NOT_BEHAVIORAL_PARITY');
    expect(res.artifact_hash_mode).not.toBe('FULL_ARTIFACT_HASH_VERIFICATION_PASS');
    expect(res.verified_variants).toBe(176);
    expect(res.verified_archetype_contracts).toBe(44);
  });

  it('passes clean-checkout structural validation when raw Stitch exports are absent, and fails closed with verifyAllHashes: true', () => {
    const tmp = createTempRepoFixture({ includeSyntheticArtifacts: false });
    try {
      const structural = validateDesignAuthority(tmp);
      expect(structural.status).toBe('DESIGN_AUTHORITY_PASS');
      expect(structural.verification_scope).toBe('STRUCTURAL_AUTHORITY_ONLY_NOT_BEHAVIORAL_PARITY');
      expect(structural.artifact_hash_mode).toBe('STRUCTURAL_CLEAN_CHECKOUT_ONLY_RAW_EXPORTS_ABSENT');
      expect(structural.verified_variants).toBe(176);
      expect(structural.verified_files).toBe(0);
      expect(structural.warnings.length).toBeGreaterThan(0);

      const strict = validateDesignAuthority(tmp, { verifyAllHashes: true });
      expect(strict.status).toBe('DESIGN_AUTHORITY_MISSING');
      expect(strict.errors[0]).toContain('Missing Stitch artifact');
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('performs full artifact hash verification when raw Stitch exports exist on disk', () => {
    const tmp = createTempRepoFixture({ includeSyntheticArtifacts: true });
    try {
      const res = validateDesignAuthority(tmp);
      expect(res.status).toBe('DESIGN_AUTHORITY_PASS');
      expect(res.artifact_hash_mode).toBe('FULL_ARTIFACT_HASH_VERIFICATION_PASS');
      expect(res.verified_variants).toBe(176);
      expect(res.verified_files).toBe(352);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('rejects tampered Stitch artifact with DESIGN_ARTIFACT_HASH_MISMATCH', () => {
    const tmp = createTempRepoFixture({ includeSyntheticArtifacts: true });
    try {
      const manifest = JSON.parse(
        readFileSync(resolve(tmp, 'apps/sophia-ai-factory/design/governance/APPROVAL_MANIFEST.json'), 'utf8'),
      );
      const firstHtml = resolve(tmp, manifest.immutable_artifacts[0].html_path);
      writeFileSync(firstHtml, '<html>tampered</html>', 'utf8');
      const res = validateDesignAuthority(tmp);
      expect(res.status).toBe('DESIGN_ARTIFACT_HASH_MISMATCH');
      expect(res.errors[0]).toContain('Modified HTML artifact');
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('rejects missing required governance file', () => {
    const tmp = createTempRepoFixture();
    try {
      rmSync(resolve(tmp, 'apps/sophia-ai-factory/design/governance/DESIGN_DNA.md'));
      const res = validateDesignAuthority(tmp);
      expect(res.status).toBe('DESIGN_AUTHORITY_MISSING');
      expect(res.errors[0]).toContain('DESIGN_DNA.md');
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('rejects register SHA-256 mismatch', () => {
    const tmp = createTempRepoFixture();
    try {
      const regPath = resolve(
        tmp,
        'apps/sophia-ai-factory/design/stitch/fe-r06-unified-handoff/FOUNDER_STITCH_APPROVAL_REGISTER.md',
      );
      writeFileSync(regPath, 'tampered register\n', 'utf8');
      const res = validateDesignAuthority(tmp);
      expect(res.status).toBe('DESIGN_ARTIFACT_HASH_MISMATCH');
      expect(res.errors[0]).toContain('Register SHA-256 mismatch');
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('rejects stale Design DNA version', () => {
    const tmp = createTempRepoFixture();
    try {
      const manifestPath = resolve(tmp, 'apps/sophia-ai-factory/design/governance/APPROVAL_MANIFEST.json');
      const data = JSON.parse(readFileSync(manifestPath, 'utf8'));
      data.design_dna_version = '1.0.0-STALE';
      writeFileSync(manifestPath, JSON.stringify(data), 'utf8');
      const res = validateDesignAuthority(tmp);
      expect(res.status).toBe('DESIGN_AUTHORITY_STALE');
      expect(res.errors[0]).toContain('Design DNA version mismatch');
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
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
