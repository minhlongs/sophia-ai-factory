import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { validateDesignAuthority } from '../validate-design-authority.mjs';

const REPO_ROOT = resolve(import.meta.dirname, '../../../..');

function makeSandbox() {
  const dir = mkdtempSync(join(tmpdir(), 'sophia-design-guard-'));
  const toCopy = [
    'CLAUDE.md',
    'AGENTS.md',
    '.claude/rules/zen-design-os-v2.md',
    'apps/sophia-ai-factory/.claude/rules/sophia-design-authority.md',
    'apps/sophia-ai-factory/design/governance',
    'apps/sophia-ai-factory/design/stitch/fe-r06-unified-handoff/FOUNDER_STITCH_APPROVAL_REGISTER.md',
  ];
  for (const rel of toCopy) {
    cpSync(resolve(REPO_ROOT, rel), resolve(dir, rel), { recursive: true });
  }
  return dir;
}

describe('Zen Design OS V2 — Deterministic Design Authority Guard (G10 + G14)', () => {
  it('returns DESIGN_AUTHORITY_PASS on canonical repository with full 352-file SHA-256 verification', () => {
    const res = validateDesignAuthority(REPO_ROOT);
    assert.equal(res.status, 'DESIGN_AUTHORITY_PASS');
    assert.equal(res.verified_variants, 176);
    assert.equal(res.verified_files, 352);
  });

  it('detects wrong project Design DNA (DESIGN_AUTHORITY_CONFLICT)', () => {
    const dir = makeSandbox();
    try {
      const p = resolve(dir, 'apps/sophia-ai-factory/design/governance/APPROVAL_MANIFEST.json');
      const m = JSON.parse(readFileSync(p, 'utf8'));
      m.project = 'DURIOS_WRONG_PROJECT';
      writeFileSync(p, JSON.stringify(m));
      const res = validateDesignAuthority(dir, { verifyAllHashes: false });
      assert.equal(res.status, 'DESIGN_AUTHORITY_CONFLICT');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('detects missing approval manifest (DESIGN_AUTHORITY_MISSING)', () => {
    const dir = makeSandbox();
    try {
      unlinkSync(resolve(dir, 'apps/sophia-ai-factory/design/governance/APPROVAL_MANIFEST.json'));
      const res = validateDesignAuthority(dir, { verifyAllHashes: false });
      assert.equal(res.status, 'DESIGN_AUTHORITY_MISSING');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('detects modified original register artifact (DESIGN_ARTIFACT_HASH_MISMATCH)', () => {
    const dir = makeSandbox();
    try {
      const reg = resolve(dir, 'apps/sophia-ai-factory/design/stitch/fe-r06-unified-handoff/FOUNDER_STITCH_APPROVAL_REGISTER.md');
      writeFileSync(reg, `${readFileSync(reg, 'utf8')}\n<!-- tampered -->\n`);
      const res = validateDesignAuthority(dir, { verifyAllHashes: false });
      assert.equal(res.status, 'DESIGN_ARTIFACT_HASH_MISMATCH');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('detects stale design version (DESIGN_AUTHORITY_STALE)', () => {
    const dir = makeSandbox();
    try {
      const p = resolve(dir, 'apps/sophia-ai-factory/design/governance/APPROVAL_MANIFEST.json');
      const m = JSON.parse(readFileSync(p, 'utf8'));
      m.design_dna_version = '1.0.0-STALE';
      writeFileSync(p, JSON.stringify(m));
      const res = validateDesignAuthority(dir, { verifyAllHashes: false });
      assert.equal(res.status, 'DESIGN_AUTHORITY_STALE');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('detects incorrect route mapping / unapproved screen substitution (DESIGN_AUTHORITY_CONFLICT)', () => {
    const dir = makeSandbox();
    try {
      const p = resolve(dir, 'apps/sophia-ai-factory/design/governance/ROUTE_SCREEN_MAP.json');
      const rm = JSON.parse(readFileSync(p, 'utf8'));
      rm.routes[0].stitch_screen_id = 'unapproved-rogue-screen';
      writeFileSync(p, JSON.stringify(rm));
      const res = validateDesignAuthority(dir, { verifyAllHashes: false });
      assert.equal(res.status, 'DESIGN_AUTHORITY_CONFLICT');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
