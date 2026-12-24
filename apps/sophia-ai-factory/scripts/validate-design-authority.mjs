#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const EXPECTED_PROJECT = 'SOPHIA_AI_FACTORY';
export const EXPECTED_DNA_VERSION = '2.0.0-FE-R06.1';
export const EXPECTED_AUTHORITY = 'DS-MKT-01';
export const EXPECTED_REGISTER_SHA256 =
  '78abcaab4c9095a14c93c12ae25885095616e20909fc30df933f714559611bc1';
export const RAW_STITCH_EXPORT_DIRS = [
  'apps/sophia-ai-factory/design/stitch/stitch-marketing-v2',
  'apps/sophia-ai-factory/design/stitch/stitch-user-admin-v1',
];

function sha256File(absPath) {
  return createHash('sha256').update(readFileSync(absPath)).digest('hex');
}

export function validateDesignAuthority(repoRoot = process.cwd(), options = {}) {
  const root = resolve(repoRoot);
  const errors = [];
  const warnings = [];

  const requiredFiles = [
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
    'apps/sophia-ai-factory/scripts/validate-stitch-tsx.mjs',
  ];

  const missing = requiredFiles.filter((rel) => !existsSync(resolve(root, rel)));
  if (missing.length > 0) {
    return { status: 'DESIGN_AUTHORITY_MISSING', errors: missing.map((f) => `Missing required governance file: ${f}`), warnings };
  }

  let manifest;
  let routeMap;
  try {
    manifest = JSON.parse(readFileSync(resolve(root, 'apps/sophia-ai-factory/design/governance/APPROVAL_MANIFEST.json'), 'utf8'));
    routeMap = JSON.parse(readFileSync(resolve(root, 'apps/sophia-ai-factory/design/governance/ROUTE_SCREEN_MAP.json'), 'utf8'));
  } catch (err) {
    return { status: 'DESIGN_AUTHORITY_MISSING', errors: [`Invalid JSON in manifest/route-map: ${err.message}`], warnings };
  }

  if (manifest.project !== EXPECTED_PROJECT || routeMap.project !== EXPECTED_PROJECT) {
    return {
      status: 'DESIGN_AUTHORITY_CONFLICT',
      errors: [`Project mismatch: manifest=${manifest.project}, routeMap=${routeMap.project}, expected=${EXPECTED_PROJECT}`],
      warnings,
    };
  }

  const dnaText = readFileSync(resolve(root, 'apps/sophia-ai-factory/design/governance/DESIGN_DNA.md'), 'utf8');
  if (!dnaText.includes(`\`${EXPECTED_PROJECT}\``)) {
    return { status: 'DESIGN_AUTHORITY_CONFLICT', errors: ['DESIGN_DNA.md does not declare expected project identity'], warnings };
  }

  if (
    manifest.design_dna_version !== EXPECTED_DNA_VERSION ||
    routeMap.design_dna_version !== EXPECTED_DNA_VERSION ||
    !dnaText.includes(`\`${EXPECTED_DNA_VERSION}\``)
  ) {
    return {
      status: 'DESIGN_AUTHORITY_STALE',
      errors: [`Design DNA version mismatch: manifest=${manifest.design_dna_version}, routeMap=${routeMap.design_dna_version}, expected=${EXPECTED_DNA_VERSION}`],
      warnings,
    };
  }

  if (manifest.canonical_design_authority !== EXPECTED_AUTHORITY || routeMap.canonical_design_authority !== EXPECTED_AUTHORITY) {
    return {
      status: 'DESIGN_AUTHORITY_CONFLICT',
      errors: [`Canonical authority mismatch: expected ${EXPECTED_AUTHORITY}`],
      warnings,
    };
  }

  // Verify register file existence and SHA-256
  const regAbs = resolve(root, manifest.register_path || '');
  if (!manifest.register_path || !existsSync(regAbs)) {
    return { status: 'DESIGN_AUTHORITY_MISSING', errors: [`Missing approved register: ${manifest.register_path}`], warnings };
  }
  const actualRegSha = sha256File(regAbs);
  if (actualRegSha !== EXPECTED_REGISTER_SHA256 || manifest.register_sha256 !== EXPECTED_REGISTER_SHA256) {
    return {
      status: 'DESIGN_ARTIFACT_HASH_MISMATCH',
      errors: [`Register SHA-256 mismatch: disk=${actualRegSha}, manifest=${manifest.register_sha256}, expected=${EXPECTED_REGISTER_SHA256}`],
      warnings,
    };
  }

  // Verify route map coverage & immutable artifact hashes
  const artifacts = Array.isArray(manifest.immutable_artifacts) ? manifest.immutable_artifacts : [];
  const routes = Array.isArray(routeMap.routes) ? routeMap.routes : [];
  if (artifacts.length !== 176 || routes.length !== 176) {
    return {
      status: 'DESIGN_AUTHORITY_CONFLICT',
      errors: [`Expected 176 canonical variants; got manifest=${artifacts.length}, routeMap=${routes.length}`],
      warnings,
    };
  }

  const routeByKey = new Map(routes.map((r) => [r.logical_screen_key, r]));
  const hasRawStitchExports = RAW_STITCH_EXPORT_DIRS.some((rel) => existsSync(resolve(root, rel)));
  const shouldVerifyArtifactHashes =
    options.verifyAllHashes === true || (options.verifyAllHashes !== false && hasRawStitchExports);
  let verifiedArtifacts = 0;

  for (const item of artifacts) {
    const r = routeByKey.get(item.logical_screen_key);
    if (!r || r.stitch_screen_id !== item.stitch_screen_id || r.html_sha256 !== item.html_sha256 || r.png_sha256 !== item.png_sha256) {
      return {
        status: 'DESIGN_AUTHORITY_CONFLICT',
        errors: [`Route mapping mismatch or unapproved screen substitution for ${item.logical_screen_key}`],
        warnings,
      };
    }

    if (shouldVerifyArtifactHashes) {
      const htmlAbs = resolve(root, item.html_path || '');
      const pngAbs = resolve(root, item.png_path || '');
      if (!existsSync(htmlAbs) || !existsSync(pngAbs)) {
        return {
          status: 'DESIGN_AUTHORITY_MISSING',
          errors: [`Missing Stitch artifact for ${item.logical_screen_key}: ${item.html_path} / ${item.png_path}`],
          warnings,
        };
      }
      if (sha256File(htmlAbs) !== item.html_sha256) {
        return { status: 'DESIGN_ARTIFACT_HASH_MISMATCH', errors: [`Modified HTML artifact: ${item.html_path}`], warnings };
      }
      if (sha256File(pngAbs) !== item.png_sha256) {
        return { status: 'DESIGN_ARTIFACT_HASH_MISMATCH', errors: [`Modified PNG artifact: ${item.png_path}`], warnings };
      }
    }
    verifiedArtifacts++;
  }

  // Verify canonical real routes, existing source_files, and 44/44 archetype functional contracts
  const contracts = routeMap.archetype_contracts && typeof routeMap.archetype_contracts === 'object'
    ? routeMap.archetype_contracts
    : {};
  const seenArchetypes = new Set();
  const PLACEHOLDER_ROUTE_RE = /\(M\d+\)|^\/[ua]\d+$/i;

  for (const r of routes) {
    seenArchetypes.add(r.archetype_id);
    if (!r.route || PLACEHOLDER_ROUTE_RE.test(r.route)) {
      return {
        status: 'DESIGN_AUTHORITY_CONFLICT',
        errors: [`Placeholder or missing canonical route for ${r.logical_screen_key}: ${r.route}`],
        warnings,
      };
    }
    if (!r.source_file || !existsSync(resolve(root, r.source_file))) {
      return {
        status: 'DESIGN_AUTHORITY_MISSING',
        errors: [`Missing canonical source_file for ${r.logical_screen_key}: ${r.source_file}`],
        warnings,
      };
    }
    const archetypeEntry = contracts[r.archetype_id];
    const contract = archetypeEntry?.functional_contract;
    if (!contract || !Array.isArray(contract.data_loaders) || !contract.rbac || !contract.i18n) {
      return {
        status: 'DESIGN_AUTHORITY_CONFLICT',
        errors: [`Missing functional_contract for archetype ${r.archetype_id}`],
        warnings,
      };
    }
    if (
      archetypeEntry.route !== r.route ||
      archetypeEntry.source_file !== r.source_file
    ) {
      return {
        status: 'DESIGN_AUTHORITY_CONFLICT',
        errors: [
          `Split-brain route/source_file for ${r.logical_screen_key}: routes[]=(${r.route}, ${r.source_file}) vs archetype_contracts.${r.archetype_id}=(${archetypeEntry.route}, ${archetypeEntry.source_file})`,
        ],
        warnings,
      };
    }
  }

  let artifactHashMode;
  if (shouldVerifyArtifactHashes) {
    artifactHashMode = 'FULL_ARTIFACT_HASH_VERIFICATION_PASS';
  } else if (!hasRawStitchExports) {
    artifactHashMode = 'STRUCTURAL_CLEAN_CHECKOUT_ONLY_RAW_EXPORTS_ABSENT';
    warnings.push(
      'Raw Stitch export directories are absent on disk; verified committed governance files, manifest/route-map bindings, and register SHA-256 only.',
    );
  } else {
    artifactHashMode = 'STRUCTURAL_ONLY_HASH_CHECK_SKIPPED';
  }

  return {
    status: 'DESIGN_AUTHORITY_PASS',
    verification_scope: 'STRUCTURAL_AUTHORITY_ONLY_NOT_BEHAVIORAL_PARITY',
    artifact_hash_mode: artifactHashMode,
    project: EXPECTED_PROJECT,
    design_dna_version: EXPECTED_DNA_VERSION,
    canonical_design_authority: EXPECTED_AUTHORITY,
    register_sha256: actualRegSha,
    verified_variants: verifiedArtifacts,
    verified_files: shouldVerifyArtifactHashes ? verifiedArtifacts * 2 : 0,
    verified_archetype_contracts: seenArchetypes.size,
    errors,
    warnings,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const verifyAllHashesFlag = args.includes('--verify-all-hashes');
  const positionalArgs = args.filter((a) => !a.startsWith('--'));
  const targetRoot = positionalArgs[0] ? resolve(positionalArgs[0]) : process.cwd();
  const result = validateDesignAuthority(
    targetRoot,
    verifyAllHashesFlag ? { verifyAllHashes: true } : {},
  );
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  process.exit(result.status === 'DESIGN_AUTHORITY_PASS' ? 0 : 1);
}
