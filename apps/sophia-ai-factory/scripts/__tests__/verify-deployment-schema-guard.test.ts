import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'
import { describe, it, expect } from 'vitest'
import {
  CASCADE_PARENT_REBUILD_ENFORCEMENT_THRESHOLD,
  EQUIVALENT_SCHEMA_RECONCILED,
  buildCascadeChildrenMap,
  discoverDiskMigrations,
  evaluateDeploymentSchemaGuard,
  evaluatePhysicalSchemaInvariants,
  loadManifest,
  normalizeLedgerSet,
  parseAndValidateSnapshot,
  runCli,
  validateTableRebuildMigrationSafety,
} from '../verify-deployment-schema-guard.mjs'

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url))
const APP_ROOT = path.resolve(THIS_DIR, '../..')
const REPO_ROOT = path.resolve(APP_ROOT, '../..')
const MIGRATIONS_DIR = path.join(APP_ROOT, 'migrations')
const MANIFEST_PATH = path.join(MIGRATIONS_DIR, 'manifest.json')
const DEPLOY_WORKFLOW_PATH = path.join(REPO_ROOT, '.github/workflows/deploy.yml')
const APPLY_MIGRATIONS_SCRIPT_PATH = path.join(APP_ROOT, 'scripts/apply-migrations.sh')

const REAL_MANIFEST = loadManifest(MANIFEST_PATH)
const REAL_DISK_MIGRATIONS = discoverDiskMigrations(MIGRATIONS_DIR)

const FOUNDER_0483_APPROVAL = [
  {
    filename: '0483_better_auth_two_factor_user_column.sql',
    status: EQUIVALENT_SCHEMA_RECONCILED,
    approvedBy: 'founder@sophia',
    reason: 'Verified user.twoFactorEnabled exists physically; never execute raw 0483.',
  },
]

interface PhysicalSchemaState {
  tables: string[]
  columns: Record<string, string[]>
  indexes: string[]
  indexSql?: Record<string, string>
  tableSql?: Record<string, string>
  columnDetails?: Record<
    string,
    Record<string, { type?: string; notnull?: number; dflt_value?: string | null }>
  >
}

function buildCompletePhysicalSchema(
  migrations: Array<{
    filename: string
    requiredSchema?: {
      tables?: string[]
      columns?: Array<{ table: string; column: string }>
      indexes?: string[]
    }
  }>,
  excludeFilenames: Set<string> = new Set()
): PhysicalSchemaState {
  const tables = new Set<string>()
  const columns: Record<string, Set<string>> = {}
  const indexes = new Set<string>()

  for (const m of migrations) {
    if (excludeFilenames.has(m.filename) || !m.requiredSchema) continue
    for (const t of m.requiredSchema.tables ?? []) tables.add(t)
    for (const c of m.requiredSchema.columns ?? []) {
      if (!columns[c.table]) columns[c.table] = new Set<string>()
      columns[c.table].add(c.column)
    }
    for (const idx of m.requiredSchema.indexes ?? []) indexes.add(idx)
  }

  return {
    tables: [...tables],
    columns: Object.fromEntries(
      Object.entries(columns).map(([table, cols]) => [table, [...cols]])
    ),
    indexes: [...indexes],
    indexSql: {
      idx_ws_external_commissions_lifecycle: "CREATE UNIQUE INDEX idx_ws_external_commissions_lifecycle ON workspace_external_commissions(tenant_id, network, external_tx_id, status)",
      idx_pilot_aff_perf_org_user_created: "CREATE INDEX idx_pilot_aff_perf_org_user_created ON pilot_affiliate_performance_entries(org_id, user_id, created_at_iso DESC)",
      idx_pilot_aff_perf_campaign: "CREATE INDEX idx_pilot_aff_perf_campaign ON pilot_affiliate_performance_entries(org_id, campaign_id)",
    },
    tableSql: {
      pilot_affiliate_performance_entries: "CREATE TABLE pilot_affiliate_performance_entries (id TEXT PRIMARY KEY, org_id TEXT NOT NULL, user_id TEXT NOT NULL, external_ref_id TEXT NOT NULL, UNIQUE (org_id, user_id, external_ref_id))",
    },
    columnDetails: {
      user: {
        twoFactorEnabled: { type: 'INTEGER', notnull: 0, dflt_value: '0' },
      },
    },
  }
}

const MANIFEST_FILENAMES = REAL_MANIFEST.migrations.map((m: { filename: string }) => m.filename)
const TRACKED_DISK_MIGRATIONS = REAL_DISK_MIGRATIONS.filter((m: { filename: string }) =>
  MANIFEST_FILENAMES.includes(m.filename)
)

describe('Permanent Deployment Schema Guard', () => {
  it('verifies migrations/manifest.json SHA-256 hashes match actual files on disk bit-for-bit', () => {
    const diskByName = new Map(
      REAL_DISK_MIGRATIONS.map((m: { filename: string; sha256: string }) => [m.filename, m.sha256])
    )
    expect(REAL_MANIFEST.migrations.length).toBeGreaterThanOrEqual(12)

    for (const entry of REAL_MANIFEST.migrations) {
      expect(diskByName.has(entry.filename)).toBe(true)
      expect(diskByName.get(entry.filename)).toBe(entry.sha256)
    }
  })

  it('1. reproduces Nov 25 incident: Commit A skipped 0516-0524, COMMIT_SHA advanced, Commit B applied 0525+0526 -> earlier pending 0516-0524 still detected & block release', () => {
    const skipped0516To0524 = new Set([
      '0516_b2_compliance_publish_gate.sql',
      '0517_customer_pilot_first_value.sql',
      '0518_brand_domain_registry.sql',
      '0519_pilot_support_requests.sql',
      '0520_pilot_affiliate_revenue_studio.sql',
      '0521_pilot_commercial_validation.sql',
      '0522_pilot_affiliate_performance_tenant_isolation.sql',
      '0523_pilot_feedback_status_reply.sql',
      '0524_pilot_feedback_screenshot.sql',
    ])

    const historicalApplied = MANIFEST_FILENAMES.filter(
      (f: string) =>
        f !== '0483_better_auth_two_factor_user_column.sql' &&
        !skipped0516To0524.has(f) &&
        f !== '0525_publishing_jobs_execution_ownership.sql' &&
        f !== '0526_publishing_jobs_dispatch_generation.sql'
    )
    const ledgerWithOnly0525And0526 = [
      ...historicalApplied,
      '0525_publishing_jobs_execution_ownership.sql',
      '0526_publishing_jobs_dispatch_generation.sql',
    ]

    const result = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'commit-b-after-0526',
      skipMigrations: false,
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledgerWithOnly0525And0526,
      physicalSchema: buildCompletePhysicalSchema(REAL_MANIFEST.migrations, skipped0516To0524),
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })

    expect(result.ok).toBe(false)
    expect(result.status).toBe('BLOCKED')
    expect(result.pendingMigrations).toEqual([
      '0516_b2_compliance_publish_gate.sql',
      '0518_brand_domain_registry.sql',
    ])
    expect(result.notApplicableMigrations).toEqual([
      '0517_customer_pilot_first_value.sql',
      '0519_pilot_support_requests.sql',
      '0520_pilot_affiliate_revenue_studio.sql',
      '0521_pilot_commercial_validation.sql',
      '0522_pilot_affiliate_performance_tenant_isolation.sql',
      '0523_pilot_feedback_status_reply.sql',
      '0524_pilot_feedback_screenshot.sql',
    ])
  })

  it('2. blocks when Worker COMMIT_SHA advances without migration execution', () => {
    const result = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'worker-sha-advanced-no-migrate',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: [],
      physicalSchema: { tables: ['user'], columns: { user: ['twoFactorEnabled'] }, indexes: [] },
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })

    expect(result.ok).toBe(false)
    expect(result.pendingMigrations).toContain('0516_b2_compliance_publish_gate.sql')
    expect(result.pendingMigrations).toContain('0526_publishing_jobs_dispatch_generation.sql')
  })

  it('3. ensures later migrations do not hide earlier pending migrations', () => {
    const missingEarlier = new Set(['0518_brand_domain_registry.sql'])
    const ledger = MANIFEST_FILENAMES.filter(
      (f: string) =>
        f !== '0483_better_auth_two_factor_user_column.sql' && !missingEarlier.has(f)
    )

    const result = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-with-0526-applied',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledger,
      physicalSchema: buildCompletePhysicalSchema(REAL_MANIFEST.migrations, missingEarlier),
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })

    expect(result.ok).toBe(false)
    expect(result.pendingMigrations).toEqual(['0518_brand_domain_registry.sql'])
  })

  it('4. detects ghost ledger: required schema missing despite ledger presence', () => {
    const ledger = MANIFEST_FILENAMES.filter(
      (f: string) => f !== '0483_better_auth_two_factor_user_column.sql'
    )
    const schemaMissing0525 = buildCompletePhysicalSchema(
      REAL_MANIFEST.migrations,
      new Set(['0525_publishing_jobs_execution_ownership.sql'])
    )

    const result = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-ghost-ledger',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledger,
      physicalSchema: schemaMissing0525,
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })

    expect(result.ok).toBe(false)
    expect(
      result.violations.some(
        (v: { code: string; migration?: string }) =>
          v.code === 'GHOST_LEDGER_MISSING_SCHEMA' &&
          v.migration === '0525_publishing_jobs_execution_ownership.sql'
      )
    ).toBe(true)
  })

  it('5. detects existing physical schema without ledger entry (0483 continue-before-ledger defect)', () => {
    const ledger = MANIFEST_FILENAMES.filter(
      (f: string) => f !== '0483_better_auth_two_factor_user_column.sql'
    )

    const result = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-0483-drift',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledger,
      physicalSchema: buildCompletePhysicalSchema(REAL_MANIFEST.migrations),
      founderApprovedExceptions: [],
    })

    expect(result.ok).toBe(false)
    expect(
      result.violations.some(
        (v: { code: string; migration?: string }) =>
          v.code === 'UNRECORDED_PHYSICAL_DRIFT' &&
          v.migration === '0483_better_auth_two_factor_user_column.sql'
      )
    ).toBe(true)
  })

  it('6. preserves legitimate historical ledger records without false positives', () => {
    const historicalLedger = [
      '0001_initial_schema.sql',
      '0100_legacy_billing.sql',
      '0482_better_auth_core.sql',
      ...MANIFEST_FILENAMES.filter(
        (f: string) => f !== '0483_better_auth_two_factor_user_column.sql'
      ),
    ]

    const result = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-clean',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: historicalLedger,
      physicalSchema: buildCompletePhysicalSchema(REAL_MANIFEST.migrations),
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })

    expect(result.ok).toBe(true)
    expect(result.status).toBe('PASS')
    expect(result.preservedHistoricalLedgerCount).toBe(3)
  })

  it('7. excludes archived migrations (_archive/) cleanly', () => {
    const diskWithArchive = [
      ...TRACKED_DISK_MIGRATIONS,
      {
        filename: '_archive/0099_deprecated_experiment.sql',
        sha256: 'deadbeef',
        path: '/migrations/_archive/0099_deprecated_experiment.sql',
      },
    ]
    const ledger = MANIFEST_FILENAMES.filter(
      (f: string) => f !== '0483_better_auth_two_factor_user_column.sql'
    )

    const result = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-archive-clean',
      diskMigrations: diskWithArchive,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledger,
      physicalSchema: buildCompletePhysicalSchema(REAL_MANIFEST.migrations),
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })

    expect(result.ok).toBe(true)
    expect(result.pendingMigrations).toEqual([])
  })

  it('8. rejects migration SHA-256 hash mismatch', () => {
    const tamperedDisk = TRACKED_DISK_MIGRATIONS.map(
      (m: { filename: string; sha256: string }) =>
        m.filename === '0526_publishing_jobs_dispatch_generation.sql'
          ? { ...m, sha256: '0000000000000000000000000000000000000000000000000000000000000000' }
          : m
    )
    const ledger = MANIFEST_FILENAMES.filter(
      (f: string) => f !== '0483_better_auth_two_factor_user_column.sql'
    )

    const result = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-tampered',
      diskMigrations: tamperedDisk,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledger,
      physicalSchema: buildCompletePhysicalSchema(REAL_MANIFEST.migrations),
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })

    expect(result.ok).toBe(false)
    expect(
      result.violations.some(
        (v: { code: string; migration?: string }) =>
          v.code === 'MIGRATION_HASH_MISMATCH' &&
          v.migration === '0526_publishing_jobs_dispatch_generation.sql'
      )
    ).toBe(true)
  })

  it('9. rejects wrong environment database binding (sophia-pilot-db for production and vice versa)', () => {
    const ledger = MANIFEST_FILENAMES.filter(
      (f: string) => f !== '0483_better_auth_two_factor_user_column.sql'
    )
    const fullSchema = buildCompletePhysicalSchema(REAL_MANIFEST.migrations)

    const prodWithPilotDb = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-pilot-db',
      commitSha: 'sha-wrong-db',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledger,
      physicalSchema: fullSchema,
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })
    expect(prodWithPilotDb.ok).toBe(false)
    expect(
      prodWithPilotDb.violations.some(
        (v: { code: string }) => v.code === 'WRONG_ENVIRONMENT_DB_BINDING'
      )
    ).toBe(true)

    const pilotWithProdDb = evaluateDeploymentSchemaGuard({
      env: 'pilot',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-wrong-db',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledger,
      physicalSchema: fullSchema,
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })
    expect(pilotWithProdDb.ok).toBe(false)
    expect(
      pilotWithProdDb.violations.some(
        (v: { code: string }) => v.code === 'WRONG_ENVIRONMENT_DB_BINDING'
      )
    ).toBe(true)
  })

  it('10. blocks unsafe skip_migrations=true request when required schema is missing', () => {
    const missing0526 = new Set(['0526_publishing_jobs_dispatch_generation.sql'])
    const ledger = MANIFEST_FILENAMES.filter(
      (f: string) =>
        f !== '0483_better_auth_two_factor_user_column.sql' && !missing0526.has(f)
    )

    const result = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-unsafe-skip',
      skipMigrations: true,
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledger,
      physicalSchema: buildCompletePhysicalSchema(REAL_MANIFEST.migrations, missing0526),
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })

    expect(result.ok).toBe(false)
    expect(
      result.violations.some((v: { code: string }) => v.code === 'UNSAFE_SKIP_MIGRATIONS')
    ).toBe(true)
    expect(
      result.violations.some((v: { code: string }) => v.code === 'MISSING_REQUIRED_SCHEMA')
    ).toBe(true)
  })

  it('11. supports partial migration failure detection and safe resumption once remaining migrations apply', () => {
    const remaining = new Set([
      '0524_pilot_feedback_screenshot.sql',
      '0525_publishing_jobs_execution_ownership.sql',
      '0526_publishing_jobs_dispatch_generation.sql',
    ])
    const partialLedger = MANIFEST_FILENAMES.filter(
      (f: string) => f !== '0483_better_auth_two_factor_user_column.sql' && !remaining.has(f)
    )

    const partialResult = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-partial',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: partialLedger,
      physicalSchema: buildCompletePhysicalSchema(REAL_MANIFEST.migrations, remaining),
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })

    expect(partialResult.ok).toBe(false)
    expect(partialResult.pendingMigrations).toEqual([
      '0525_publishing_jobs_execution_ownership.sql',
      '0526_publishing_jobs_dispatch_generation.sql',
    ])
    expect(partialResult.notApplicableMigrations).toContain('0524_pilot_feedback_screenshot.sql')

    // After resuming and applying the remaining 3 migrations:
    const resumedLedger = MANIFEST_FILENAMES.filter(
      (f: string) => f !== '0483_better_auth_two_factor_user_column.sql'
    )
    const resumedResult = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-partial',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: resumedLedger,
      physicalSchema: buildCompletePhysicalSchema(REAL_MANIFEST.migrations),
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })

    expect(resumedResult.ok).toBe(true)
    expect(resumedResult.status).toBe('PASS')
  })

  it('12. blocks unauthorized 0483 reconciliation and allows explicit Founder-approved EQUIVALENT_SCHEMA_RECONCILED without raw SQL execution', () => {
    const ledger = MANIFEST_FILENAMES.filter(
      (f: string) => f !== '0483_better_auth_two_factor_user_column.sql'
    )
    const fullSchema = buildCompletePhysicalSchema(REAL_MANIFEST.migrations)

    const unauthorized = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-0483-unauth',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledger,
      physicalSchema: fullSchema,
      founderApprovedExceptions: [],
    })
    expect(unauthorized.ok).toBe(false)
    expect(
      unauthorized.violations.some(
        (v: { code: string }) => v.code === 'UNAUTHORIZED_EXCEPTION_RECONCILIATION'
      )
    ).toBe(true)

    const authorized = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-0483-auth',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledger,
      physicalSchema: fullSchema,
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })
    expect(authorized.ok).toBe(true)
    expect(authorized.reconciledExceptions).toEqual([
      {
        filename: '0483_better_auth_two_factor_user_column.sql',
        status: EQUIVALENT_SCHEMA_RECONCILED,
        approvedBy: 'founder@sophia',
        neverExecuteRawSql: true,
      },
    ])
  })

  it('13. allows explicit environment-owned migration deferral only under explicit policy', () => {
    const customManifest = {
      ...REAL_MANIFEST,
      migrations: [
        ...REAL_MANIFEST.migrations,
        {
          filename: '0527_pilot_only_experiment.sql',
          sha256: 'abc123',
          environmentOwnership: 'pilot',
          deferralPolicy: {
            allowed: true,
            allowedEnvironments: ['production'],
            reason: 'Pilot-only experiment explicitly deferred from production.',
          },
          requiredSchema: { tables: ['pilot_only_experiment'] },
        },
      ],
    }
    const disk = [
      ...TRACKED_DISK_MIGRATIONS,
      { filename: '0527_pilot_only_experiment.sql', sha256: 'abc123' },
    ]
    const ledger = MANIFEST_FILENAMES.filter(
      (f: string) => f !== '0483_better_auth_two_factor_user_column.sql'
    )
    const fullSchema = buildCompletePhysicalSchema(REAL_MANIFEST.migrations)

    const prodResult = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-defer-prod',
      diskMigrations: disk,
      manifest: customManifest,
      ledgerEntries: ledger,
      physicalSchema: fullSchema,
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })
    expect(prodResult.ok).toBe(true)
    expect(prodResult.notApplicableMigrations).toContain('0527_pilot_only_experiment.sql')
    expect(prodResult.deferredMigrations).not.toContain('0527_pilot_only_experiment.sql')

    // In pilot, 0527 is owned by pilot and NOT deferred -> must block!
    const pilotResult = evaluateDeploymentSchemaGuard({
      env: 'pilot',
      dbName: 'sophia-pilot-db',
      commitSha: 'sha-defer-pilot',
      diskMigrations: disk,
      manifest: customManifest,
      ledgerEntries: ledger,
      physicalSchema: fullSchema,
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })
    expect(pilotResult.ok).toBe(false)
    expect(pilotResult.pendingMigrations).toContain('0527_pilot_only_experiment.sql')
  })

  it('14. rejects containment exception outside approved scope (wrong SHA, wrong env, or unlisted gap) and allows exact bounded scope', () => {
    const missing0526 = new Set(['0526_publishing_jobs_dispatch_generation.sql'])
    const ledger = MANIFEST_FILENAMES.filter(
      (f: string) =>
        f !== '0483_better_auth_two_factor_user_column.sql' && !missing0526.has(f)
    )
    const schema = buildCompletePhysicalSchema(REAL_MANIFEST.migrations, missing0526)

    const baseInput = {
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-containment-target',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledger,
      physicalSchema: schema,
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
      nowIso: '2026-11-30T12:00:00.000Z',
    }

    // Wrong SHA -> rejected
    const wrongSha = evaluateDeploymentSchemaGuard({
      ...baseInput,
      containmentException: {
        approved: true,
        approvedBy: 'founder@sophia',
        reason: 'Emergency containment',
        commitSha: 'sha-different',
        env: 'production',
        allowedGaps: ['0526_publishing_jobs_dispatch_generation.sql'],
      },
    })
    expect(wrongSha.ok).toBe(false)
    expect(
      wrongSha.violations.some((v: { code: string }) => v.code === 'CONTAINMENT_EXCEPTION_REJECTED')
    ).toBe(true)

    // Wrong env -> rejected
    const wrongEnv = evaluateDeploymentSchemaGuard({
      ...baseInput,
      containmentException: {
        approved: true,
        approvedBy: 'founder@sophia',
        reason: 'Emergency containment',
        commitSha: 'sha-containment-target',
        env: 'pilot',
        allowedGaps: ['0526_publishing_jobs_dispatch_generation.sql'],
      },
    })
    expect(wrongEnv.ok).toBe(false)

    // Unlisted gap -> rejected
    const unlistedGap = evaluateDeploymentSchemaGuard({
      ...baseInput,
      containmentException: {
        approved: true,
        approvedBy: 'founder@sophia',
        reason: 'Emergency containment',
        commitSha: 'sha-containment-target',
        env: 'production',
        allowedGaps: ['0525_publishing_jobs_execution_ownership.sql'],
      },
    })
    expect(unlistedGap.ok).toBe(false)

    // Exact SHA + exact env + exact allowlist -> allowed with containment status
    const exactBounded = evaluateDeploymentSchemaGuard({
      ...baseInput,
      containmentException: {
        approved: true,
        approvedBy: 'founder@sophia',
        reason: 'One-time bounded containment for 0526',
        commitSha: 'sha-containment-target',
        env: 'production',
        allowedGaps: ['0526_publishing_jobs_dispatch_generation.sql'],
        expiresAtIso: '2026-12-01T00:00:00.000Z',
      },
    })
    expect(exactBounded.ok).toBe(true)
    expect(exactBounded.status).toBe('ALLOWED_WITH_CONTAINMENT_EXCEPTION')
    expect(exactBounded.containmentApplied).toBe(true)
  })

  it('15. verifies .github/workflows/deploy.yml invokes verify-deployment-schema-guard.mjs before Stage 3a without skip_migrations bypass', () => {
    const workflow = fs.readFileSync(DEPLOY_WORKFLOW_PATH, 'utf8')
    const guardStepIdx = workflow.indexOf('Stage 2d: Permanent Deployment Schema Guard (Fail-Closed)')
    const stage3aIdx = workflow.indexOf('Stage 3a: Deploy Worker to Cloudflare Edge')

    expect(guardStepIdx).toBeGreaterThan(-1)
    expect(stage3aIdx).toBeGreaterThan(guardStepIdx)

    const guardSection = workflow.slice(guardStepIdx, stage3aIdx)
    expect(guardSection).toContain('verify-deployment-schema-guard.mjs')
    expect(guardSection).toContain('--target-env production')
    expect(guardSection).toContain('--db-name sophia-raas-db')
    expect(guardSection).toContain('--manifest migrations/manifest.json')
    expect(guardSection).toContain('--skip-migrations "${{ inputs.skip_migrations }}"')
    expect(guardSection).toContain('if: ${{ inputs.dry_run != true }}')
    expect(guardSection).not.toContain('skip_migrations != true')
  })

  it('16. verifies scripts/apply-migrations.sh uses target-aware manifest discovery instead of git diff for primary migration selection', () => {
    const script = fs.readFileSync(APPLY_MIGRATIONS_SCRIPT_PATH, 'utf8')
    expect(script).toContain('--resolve-target-migrations')
    expect(script).toContain('--target-env "$TARGET_ENV"')
    expect(script).toContain('--db-name "$DB_NAME"')
    expect(script).not.toMatch(/MIGRATIONS=\$\(git diff[^\n]*migrations\//)
  })

  it('17. verifies migrations/manifest.json covers all 492/492 top-level canonical SQL files on disk with 0 unregistered files and exact SHA-256 parity', () => {
    expect(REAL_DISK_MIGRATIONS.length).toBe(492)
    expect(REAL_MANIFEST.migrations.length).toBe(492)

    const manifestByName = new Map(
      REAL_MANIFEST.migrations.map((m: { filename: string; sha256: string; env: string; lifecycle: string }) => [m.filename, m])
    )
    const unregistered = REAL_DISK_MIGRATIONS.filter(
      (d: { filename: string }) => !manifestByName.has(d.filename)
    )
    expect(unregistered).toEqual([])

    for (const diskEntry of REAL_DISK_MIGRATIONS) {
      const manifestEntry = manifestByName.get(diskEntry.filename) as {
        filename: string
        sha256: string
        env: string
        lifecycle: string
      }
      expect(manifestEntry).toBeDefined()
      expect(manifestEntry.sha256).toBe(diskEntry.sha256)
      expect(typeof manifestEntry.env).toBe('string')
      expect(typeof manifestEntry.lifecycle).toBe('string')
    }
  })

  it('18. verifies 0483 has remoteLedgerReconciliation=NOT_EXECUTED and rawSqlExecutionAllowed=false', () => {
    const entry0483 = REAL_MANIFEST.migrations.find(
      (m: { filename: string }) => m.filename === '0483_better_auth_two_factor_user_column.sql'
    )
    expect(entry0483).toBeDefined()
    expect(entry0483.physicalEquivalence).toBe('VERIFIED')
    expect(entry0483.reconciliationRequired).toBe(true)
    expect(entry0483.remoteLedgerReconciliation).toBe('NOT_EXECUTED')
    expect(entry0483.rawSqlExecutionAllowed).toBe(false)
    expect(entry0483.founderApprovalRequired).toBe(true)
    expect(entry0483.provenance).toBe('0480_auth_2027_clean_slate.sql')
  })

  it('19. verifies 0522 physical invariant check rejects an index with expected name but wrong SQL definition', () => {
    const entry0522 = REAL_MANIFEST.migrations.find(
      (m: { filename: string }) =>
        m.filename === '0522_pilot_affiliate_performance_tenant_isolation.sql'
    )
    expect(entry0522).toBeDefined()
    expect(entry0522.physicalInvariants).toBeDefined()

    const wrongIndexResult = evaluatePhysicalSchemaInvariants({
      physicalInvariants: entry0522.physicalInvariants,
      physicalSchema: {
        tables: ['workspace_external_commissions', 'pilot_affiliate_performance_entries'],
        columns: {},
        indexes: [
          'idx_ws_external_commissions_lifecycle',
          'idx_pilot_aff_perf_org_user_created',
          'idx_pilot_aff_perf_campaign',
        ],
        tableSql: {
          pilot_affiliate_performance_entries:
            'CREATE TABLE pilot_affiliate_performance_entries (id TEXT PRIMARY KEY, org_id TEXT NOT NULL, user_id TEXT NOT NULL, external_ref_id TEXT NOT NULL, UNIQUE (org_id, user_id, external_ref_id))',
        },
        indexSql: {
          idx_ws_external_commissions_lifecycle:
            'CREATE UNIQUE INDEX idx_ws_external_commissions_lifecycle ON workspace_external_commissions(tenant_id, network, external_tx_id, status)',
          idx_pilot_aff_perf_org_user_created:
            'CREATE INDEX idx_pilot_aff_perf_org_user_created ON pilot_affiliate_performance_entries(org_id, created_at_iso ASC)',
          idx_pilot_aff_perf_campaign:
            'CREATE INDEX idx_pilot_aff_perf_campaign ON pilot_affiliate_performance_entries(org_id, campaign_id)',
        },
      },
    })

    expect(wrongIndexResult.checked).toBe(true)
    expect(wrongIndexResult.satisfied).toBe(false)
    expect(wrongIndexResult.mismatchedIndexDefinitions).toHaveLength(1)
    expect(wrongIndexResult.mismatchedIndexDefinitions[0].name).toBe(
      'idx_pilot_aff_perf_org_user_created'
    )
  })

  it('20. negative schema metadata regression: rejects missing/absent/incorrect indexSql, tableSql, UNIQUE constraint, and null/incomplete metadata', () => {
    const entry0522 = REAL_MANIFEST.migrations.find(
      (m: { filename: string }) =>
        m.filename === '0522_pilot_affiliate_performance_tenant_isolation.sql'
    )
    expect(entry0522).toBeDefined()
    expect(entry0522.physicalInvariants).toBeDefined()

    const validSchema = {
      tables: ['workspace_external_commissions', 'pilot_affiliate_performance_entries'],
      columns: {},
      indexes: [
        'idx_ws_external_commissions_lifecycle',
        'idx_pilot_aff_perf_org_user_created',
        'idx_pilot_aff_perf_campaign',
      ],
      indexSql: {
        idx_ws_external_commissions_lifecycle:
          'CREATE UNIQUE INDEX idx_ws_external_commissions_lifecycle ON workspace_external_commissions(tenant_id, network, external_tx_id, status)',
        idx_pilot_aff_perf_org_user_created:
          'CREATE INDEX idx_pilot_aff_perf_org_user_created ON pilot_affiliate_performance_entries(org_id, user_id, created_at_iso DESC)',
        idx_pilot_aff_perf_campaign:
          'CREATE INDEX idx_pilot_aff_perf_campaign ON pilot_affiliate_performance_entries(org_id, campaign_id)',
      },
      tableSql: {
        pilot_affiliate_performance_entries:
          'CREATE TABLE pilot_affiliate_performance_entries (id TEXT PRIMARY KEY, org_id TEXT NOT NULL, user_id TEXT NOT NULL, external_ref_id TEXT NOT NULL, UNIQUE (org_id, user_id, external_ref_id))',
      },
    }

    // Baseline passes
    expect(
      evaluatePhysicalSchemaInvariants({
        physicalInvariants: entry0522.physicalInvariants,
        physicalSchema: validSchema,
      }).satisfied
    ).toBe(true)

    // (a) indexSql is missing (undefined)
    const missingIndexSql = evaluatePhysicalSchemaInvariants({
      physicalInvariants: entry0522.physicalInvariants,
      physicalSchema: { ...validSchema, indexSql: undefined },
    })
    expect(missingIndexSql.satisfied).toBe(false)
    expect(missingIndexSql.mismatchedIndexDefinitions.length).toBeGreaterThan(0)

    // (b) tableSql is missing (undefined)
    const missingTableSql = evaluatePhysicalSchemaInvariants({
      physicalInvariants: entry0522.physicalInvariants,
      physicalSchema: { ...validSchema, tableSql: undefined },
    })
    expect(missingTableSql.satisfied).toBe(false)
    expect(missingTableSql.mismatchedTableConstraints.length).toBeGreaterThan(0)

    // (c) required index definition is absent from indexSql
    const absentIndexDef = evaluatePhysicalSchemaInvariants({
      physicalInvariants: entry0522.physicalInvariants,
      physicalSchema: {
        ...validSchema,
        indexSql: {
          idx_ws_external_commissions_lifecycle:
            validSchema.indexSql.idx_ws_external_commissions_lifecycle,
          idx_pilot_aff_perf_campaign: validSchema.indexSql.idx_pilot_aff_perf_campaign,
        },
      },
    })
    expect(absentIndexDef.satisfied).toBe(false)
    expect(
      absentIndexDef.mismatchedIndexDefinitions.some(
        (d: { name: string }) => d.name === 'idx_pilot_aff_perf_org_user_created'
      )
    ).toBe(true)

    // (d) required table definition is absent from tableSql
    const absentTableDef = evaluatePhysicalSchemaInvariants({
      physicalInvariants: entry0522.physicalInvariants,
      physicalSchema: {
        ...validSchema,
        tableSql: {},
      },
    })
    expect(absentTableDef.satisfied).toBe(false)
    expect(
      absentTableDef.mismatchedTableConstraints.some(
        (c: { table: string }) => c.table === 'pilot_affiliate_performance_entries'
      )
    ).toBe(true)

    // (e) index name exists but SQL definition is incorrect
    const wrongIndexDef = evaluatePhysicalSchemaInvariants({
      physicalInvariants: entry0522.physicalInvariants,
      physicalSchema: {
        ...validSchema,
        indexSql: {
          ...validSchema.indexSql,
          idx_pilot_aff_perf_campaign:
            'CREATE INDEX idx_pilot_aff_perf_campaign ON pilot_affiliate_performance_entries(campaign_id)',
        },
      },
    })
    expect(wrongIndexDef.satisfied).toBe(false)
    expect(
      wrongIndexDef.mismatchedIndexDefinitions.some(
        (d: { name: string }) => d.name === 'idx_pilot_aff_perf_campaign'
      )
    ).toBe(true)

    // (f) required UNIQUE (org_id, user_id, external_ref_id) constraint is absent from tableSql
    const missingUniqueConstraint = evaluatePhysicalSchemaInvariants({
      physicalInvariants: entry0522.physicalInvariants,
      physicalSchema: {
        ...validSchema,
        tableSql: {
          pilot_affiliate_performance_entries:
            'CREATE TABLE pilot_affiliate_performance_entries (id TEXT PRIMARY KEY, org_id TEXT NOT NULL, user_id TEXT NOT NULL, external_ref_id TEXT NOT NULL)',
        },
      },
    })
    expect(missingUniqueConstraint.satisfied).toBe(false)
    expect(
      missingUniqueConstraint.mismatchedTableConstraints.some(
        (c: { table: string; expected: string }) =>
          c.table === 'pilot_affiliate_performance_entries' &&
          c.expected.includes('UNIQUE (org_id, user_id, external_ref_id)')
      )
    ).toBe(true)

    // (g) schema metadata is incomplete/null
    const nullMetadata = evaluatePhysicalSchemaInvariants({
      physicalInvariants: entry0522.physicalInvariants,
      physicalSchema: null,
    })
    expect(nullMetadata.satisfied).toBe(false)
    expect(nullMetadata.missingTables.length).toBeGreaterThan(0)
    expect(nullMetadata.missingIndexes.length).toBeGreaterThan(0)
  })

  it('21. verifies --mode pre-mutation validates DB binding, 483-file manifest parity & hashes before SQL mutation without failing on pending migrations', () => {
    // Passes with empty ledger when DB binding, ownership, and 483-file hashes are valid
    const prePass = evaluateDeploymentSchemaGuard({
      mode: 'pre-mutation',
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-pre-mutation-ok',
      diskMigrations: REAL_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: [],
    })
    expect(prePass.ok).toBe(true)
    expect(prePass.status).toBe('PASS')
    expect(prePass.mode).toBe('pre-mutation')
    expect(prePass.diskMigrationCount).toBe(492)
    expect(prePass.manifestMigrationCount).toBe(492)

    // Rejects wrong DB binding
    const wrongDb = evaluateDeploymentSchemaGuard({
      mode: 'pre-mutation',
      env: 'production',
      dbName: 'sophia-pilot-db',
      diskMigrations: REAL_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
    })
    expect(wrongDb.ok).toBe(false)
    expect(
      wrongDb.violations.some((v: { code: string }) => v.code === 'WRONG_ENVIRONMENT_DB_BINDING')
    ).toBe(true)

    // Rejects unregistered disk migration
    const unregistered = evaluateDeploymentSchemaGuard({
      mode: 'pre-mutation',
      env: 'production',
      dbName: 'sophia-raas-db',
      diskMigrations: [
        ...REAL_DISK_MIGRATIONS,
        { filename: '0999_unregistered_rogue.sql', sha256: 'deadbeef' },
      ],
      manifest: REAL_MANIFEST,
    })
    expect(unregistered.ok).toBe(false)
    expect(
      unregistered.violations.some(
        (v: { code: string; migration?: string }) =>
          v.code === 'UNREGISTERED_DISK_MIGRATION' &&
          v.migration === '0999_unregistered_rogue.sql'
      )
    ).toBe(true)

    // Rejects tampered SHA-256 hash
    const tampered = evaluateDeploymentSchemaGuard({
      mode: 'pre-mutation',
      env: 'production',
      dbName: 'sophia-raas-db',
      diskMigrations: REAL_DISK_MIGRATIONS.map((m: { filename: string; sha256: string }) =>
        m.filename === '0526_publishing_jobs_dispatch_generation.sql'
          ? { ...m, sha256: '0000000000000000000000000000000000000000000000000000000000000000' }
          : m
      ),
      manifest: REAL_MANIFEST,
    })
    expect(tampered.ok).toBe(false)
    expect(
      tampered.violations.some(
        (v: { code: string; migration?: string }) =>
          v.code === 'MIGRATION_HASH_MISMATCH' &&
          v.migration === '0526_publishing_jobs_dispatch_generation.sql'
      )
    ).toBe(true)
  })

  it('22. verifies .github/workflows/deploy.yml enforces BOTH Stage 2a-pre BEFORE Stage 2a AND Stage 2d BEFORE Stage 3a without skip_migrations bypass', () => {
    const workflow = fs.readFileSync(DEPLOY_WORKFLOW_PATH, 'utf8')
    const stage2aPreIdx = workflow.indexOf(
      'Stage 2a-pre: Pre-Mutation Binding & Manifest Guard (Fail-Closed)'
    )
    const stage2aIdx = workflow.indexOf('Stage 2a: D1 Delta Migration (sophia-raas-db)')
    const stage2dIdx = workflow.indexOf(
      'Stage 2d: Permanent Deployment Schema Guard (Fail-Closed)'
    )
    const stage3aIdx = workflow.indexOf('Stage 3a: Deploy Worker to Cloudflare Edge')

    expect(stage2aPreIdx).toBeGreaterThan(-1)
    expect(stage2aIdx).toBeGreaterThan(stage2aPreIdx)
    expect(stage2dIdx).toBeGreaterThan(stage2aIdx)
    expect(stage3aIdx).toBeGreaterThan(stage2dIdx)

    const preSection = workflow.slice(stage2aPreIdx, stage2aIdx)
    expect(preSection).toContain('verify-deployment-schema-guard.mjs')
    expect(preSection).toContain('--mode pre-mutation')
    expect(preSection).toContain('--target-env production')
    expect(preSection).toContain('--db-name sophia-raas-db')
    expect(preSection).toContain('--manifest migrations/manifest.json')
    expect(preSection).toContain('if: ${{ inputs.dry_run != true }}')
    expect(preSection).not.toContain('skip_migrations != true')

    const postSection = workflow.slice(stage2dIdx, stage3aIdx)
    expect(postSection).toContain('verify-deployment-schema-guard.mjs')
    expect(postSection).toContain('if: ${{ inputs.dry_run != true }}')
    expect(postSection).not.toContain('skip_migrations != true')
  })

  it('23. normalizes bare and .sql-suffixed ledger entries cleanly to canonical <name>.sql', () => {
    const bareAndSuffixedLedger = MANIFEST_FILENAMES.filter(
      (f: string) => f !== '0483_better_auth_two_factor_user_column.sql'
    ).map((f: string, idx: number) => {
      const bare = f.replace(/\.sql$/, '')
      if (idx % 3 === 0) return bare
      if (idx % 3 === 1) return { name: bare }
      return { name: f }
    })

    const result = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-bare-ledger',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: bareAndSuffixedLedger,
      physicalSchema: buildCompletePhysicalSchema(REAL_MANIFEST.migrations),
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })

    expect(result.ok).toBe(true)
    expect(result.status).toBe('PASS')
    expect(result.pendingMigrations).toEqual([])
    expect(result.violations).toEqual([])
  })

  it('24. accepts exact historical dual-format pair (<stem> + <stem>.sql) with telemetry while rejecting duplicate identical raw entries and ambiguous/malformed entries', () => {
    const baseLedger = MANIFEST_FILENAMES.filter(
      (f: string) => f !== '0483_better_auth_two_factor_user_column.sql'
    )

    // Exact historical dual-format pair: "0001-init" + "0001-init.sql" -> accepted as ONE canonical identity
    const ledgerWithDualFormatPair = [...baseLedger, '0001-init']
    const dualResult = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-dual-format-ledger',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledgerWithDualFormatPair,
      physicalSchema: buildCompletePhysicalSchema(REAL_MANIFEST.migrations),
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })
    expect(dualResult.ok).toBe(true)
    expect(dualResult.status).toBe('PASS')
    expect(dualResult.dualFormatEntries).toEqual(['0001-init.sql'])
    expect(dualResult.violations).toEqual([])

    // Duplicate identical raw entries -> DUPLICATE_LEDGER_ENTRY
    const ledgerWithExactDuplicate = [...baseLedger, '0001-init.sql']
    const dupResult = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-dup-ledger',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledgerWithExactDuplicate,
      physicalSchema: buildCompletePhysicalSchema(REAL_MANIFEST.migrations),
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })
    expect(dupResult.ok).toBe(false)
    expect(dupResult.status).toBe('BLOCKED')
    expect(
      dupResult.violations.some(
        (v: { code: string; migration?: string }) =>
          v.code === 'DUPLICATE_LEDGER_ENTRY' && v.migration === '0001-init.sql'
      )
    ).toBe(true)

    // Duplicate bare raw entries -> DUPLICATE_LEDGER_ENTRY
    const dupBare = normalizeLedgerSet(['0526_publishing_jobs_dispatch_generation', '0526_publishing_jobs_dispatch_generation'], {
      manifestFilenames: MANIFEST_FILENAMES,
    })
    expect(
      dupBare.violations.some((v: { code: string }) => v.code === 'DUPLICATE_LEDGER_ENTRY')
    ).toBe(true)

    const ambiguousCheck = normalizeLedgerSet(
      ['0001-init.sql', 'migrations/0002-payment-events.sql', '0003-better-auth.sql.sql', '0004-bad.SQL', ''],
      { manifestFilenames: MANIFEST_FILENAMES }
    )
    expect(
      ambiguousCheck.violations.some((v: { code: string }) => v.code === 'AMBIGUOUS_LEDGER_ENTRY')
    ).toBe(true)
    expect(
      ambiguousCheck.violations.some((v: { code: string }) => v.code === 'INVALID_LEDGER_ENTRY')
    ).toBe(true)
  })

  it('25. detects unexpected ledger entries not in manifest.json and blocks in strict ledger mode', () => {
    const ledgerWithUnexpected = [
      ...MANIFEST_FILENAMES.filter(
        (f: string) => f !== '0483_better_auth_two_factor_user_column.sql'
      ),
      '9999_rogue_manual_patch',
    ]

    const normalized = normalizeLedgerSet(ledgerWithUnexpected, {
      manifestFilenames: MANIFEST_FILENAMES,
      strictUnexpected: true,
    })
    expect(normalized.unexpectedEntries).toEqual(['9999_rogue_manual_patch.sql'])
    expect(
      normalized.violations.some(
        (v: { code: string; migration?: string }) =>
          v.code === 'UNEXPECTED_LEDGER_ENTRY' &&
          v.migration === '9999_rogue_manual_patch.sql'
      )
    ).toBe(true)

    const strictResult = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-unexpected-ledger',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledgerWithUnexpected,
      physicalSchema: buildCompletePhysicalSchema(REAL_MANIFEST.migrations),
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
      strictLedgerEntries: true,
    })

    expect(strictResult.ok).toBe(false)
    expect(strictResult.unexpectedLedgerEntries).toEqual(['9999_rogue_manual_patch.sql'])
    expect(
      strictResult.violations.some(
        (v: { code: string; migration?: string }) =>
          v.code === 'UNEXPECTED_LEDGER_ENTRY' &&
          v.migration === '9999_rogue_manual_patch.sql'
      )
    ).toBe(true)
  })

  it('26. fails closed with MISSING_SNAPSHOT_INPUT when --ledger-file or --schema-file is omitted in post-mutation mode', () => {
    const result = runCli(
      [
        '--mode',
        'post-mutation',
        '--target-env',
        'production',
        '--db-name',
        'sophia-raas-db',
        '--manifest',
        MANIFEST_PATH,
        '--migrations-dir',
        MIGRATIONS_DIR,
      ],
      { silent: true, setExitCode: false }
    )

    expect(result.ok).toBe(false)
    expect(result.status).toBe('BLOCKED')
    const missingViolations = result.violations.filter(
      (v: { code: string }) => v.code === 'MISSING_SNAPSHOT_INPUT'
    )
    expect(missingViolations).toHaveLength(2)
  })

  it('27. validates structured snapshot metadata (dbName, targetEnv, collectedAt) and fails closed on mismatch or staleness', () => {
    const nowIso = '2026-12-02T01:45:00.000Z'
    const freshIso = '2026-12-02T01:40:00.000Z'
    const staleIso = '2026-12-02T01:00:00.000Z'

    // Wrong dbName in ledger snapshot
    const wrongDb = parseAndValidateSnapshot({
      payload: {
        dbName: 'sophia-pilot-db',
        targetEnv: 'production',
        collectedAt: freshIso,
        entries: ['0001-init'],
      },
      kind: 'ledger',
      expectedDbName: 'sophia-raas-db',
      expectedEnv: 'production',
      nowIso,
    })
    expect(
      wrongDb.violations.some((v: { code: string }) => v.code === 'SNAPSHOT_METADATA_MISMATCH')
    ).toBe(true)

    // Wrong targetEnv in schema snapshot
    const wrongEnv = parseAndValidateSnapshot({
      payload: {
        dbName: 'sophia-raas-db',
        targetEnv: 'pilot',
        collectedAt: freshIso,
        tables: [],
        columns: {},
        indexes: [],
      },
      kind: 'schema',
      expectedDbName: 'sophia-raas-db',
      expectedEnv: 'production',
      nowIso,
    })
    expect(
      wrongEnv.violations.some((v: { code: string }) => v.code === 'SNAPSHOT_METADATA_MISMATCH')
    ).toBe(true)

    // Stale collectedAt (> 30 min old) and invalid timestamp
    const stale = parseAndValidateSnapshot({
      payload: {
        dbName: 'sophia-raas-db',
        targetEnv: 'production',
        collectedAt: staleIso,
        entries: ['0001-init'],
      },
      kind: 'ledger',
      expectedDbName: 'sophia-raas-db',
      expectedEnv: 'production',
      nowIso,
    })
    expect(stale.violations.some((v: { code: string }) => v.code === 'STALE_SNAPSHOT')).toBe(true)

    const invalidTs = parseAndValidateSnapshot({
      payload: {
        dbName: 'sophia-raas-db',
        targetEnv: 'production',
        collectedAt: 'not-a-timestamp',
        entries: ['0001-init'],
      },
      kind: 'ledger',
      expectedDbName: 'sophia-raas-db',
      expectedEnv: 'production',
      nowIso,
    })
    expect(invalidTs.violations.some((v: { code: string }) => v.code === 'STALE_SNAPSHOT')).toBe(
      true
    )

    // End-to-end CLI with valid structured snapshot files passes cleanly
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sophia-guard-test-'))
    try {
      const ledgerFile = path.join(tmpDir, 'ledger.json')
      const schemaFile = path.join(tmpDir, 'schema.json')
      const approvalFile = path.join(tmpDir, 'approvals.json')

      fs.writeFileSync(
        ledgerFile,
        JSON.stringify({
          dbName: 'sophia-raas-db',
          targetEnv: 'production',
          collectedAt: freshIso,
          entries: MANIFEST_FILENAMES.filter(
            (f: string) => f !== '0483_better_auth_two_factor_user_column.sql'
          ).map((f: string) => f.replace(/\.sql$/, '')),
        })
      )
      fs.writeFileSync(
        schemaFile,
        JSON.stringify({
          dbName: 'sophia-raas-db',
          targetEnv: 'production',
          collectedAt: freshIso,
          ...buildCompletePhysicalSchema(REAL_MANIFEST.migrations),
        })
      )
      fs.writeFileSync(approvalFile, JSON.stringify(FOUNDER_0483_APPROVAL))

      const cliPass = runCli(
        [
          '--mode',
          'post-mutation',
          '--target-env',
          'production',
          '--db-name',
          'sophia-raas-db',
          '--manifest',
          MANIFEST_PATH,
          '--migrations-dir',
          MIGRATIONS_DIR,
          '--ledger-file',
          ledgerFile,
          '--schema-file',
          schemaFile,
          '--founder-approved-exceptions',
          approvalFile,
        ],
        { silent: true, setExitCode: false, nowIso }
      )
      expect(cliPass.ok).toBe(true)
      expect(cliPass.status).toBe('PASS')
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  })

  it('28. F1: validates complete 0483 column equivalence (INTEGER, nullable, DEFAULT 0) via columnDetails and tableSql.user fallback, failing closed even with Founder approval', () => {
    const ledger = MANIFEST_FILENAMES.filter(
      (f: string) => f !== '0483_better_auth_two_factor_user_column.sql'
    )
    const baseSchema = buildCompletePhysicalSchema(REAL_MANIFEST.migrations)

    // Wrong type (TEXT) via columnDetails -> PARTIAL_SCHEMA_EQUIVALENCE even with FOUNDER_0483_APPROVAL
    const wrongType = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-0483-wrong-type',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledger,
      physicalSchema: {
        ...baseSchema,
        columnDetails: {
          user: { twoFactorEnabled: { type: 'TEXT', notnull: 0, dflt_value: '0' } },
        },
      },
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })
    expect(wrongType.ok).toBe(false)
    expect(
      wrongType.violations.some(
        (v: { code: string; migration?: string }) =>
          v.code === 'PARTIAL_SCHEMA_EQUIVALENCE' &&
          v.migration === '0483_better_auth_two_factor_user_column.sql'
      )
    ).toBe(true)

    // Wrong nullability (NOT NULL) via columnDetails -> PARTIAL_SCHEMA_EQUIVALENCE
    const notNull = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-0483-not-null',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledger,
      physicalSchema: {
        ...baseSchema,
        columnDetails: {
          user: { twoFactorEnabled: { type: 'INTEGER', notnull: 1, dflt_value: '0' } },
        },
      },
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })
    expect(notNull.ok).toBe(false)
    expect(
      notNull.violations.some((v: { code: string }) => v.code === 'PARTIAL_SCHEMA_EQUIVALENCE')
    ).toBe(true)

    // Missing DEFAULT 0 via tableSql.user fallback (when columnDetails absent) -> PARTIAL_SCHEMA_EQUIVALENCE
    const missingDefaultTableSql = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-0483-no-default',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledger,
      physicalSchema: {
        ...baseSchema,
        columnDetails: undefined,
        tableSql: {
          ...baseSchema.tableSql,
          user: 'CREATE TABLE "user" (id TEXT PRIMARY KEY, "twoFactorEnabled" INTEGER)',
        },
      },
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })
    expect(missingDefaultTableSql.ok).toBe(false)
    expect(
      missingDefaultTableSql.violations.some(
        (v: { code: string }) => v.code === 'PARTIAL_SCHEMA_EQUIVALENCE'
      )
    ).toBe(true)

    // Valid tableSql.user fallback (when columnDetails absent) -> PASS
    const validTableSql = evaluateDeploymentSchemaGuard({
      env: 'production',
      dbName: 'sophia-raas-db',
      commitSha: 'sha-0483-valid-tablesql',
      diskMigrations: TRACKED_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ledger,
      physicalSchema: {
        ...baseSchema,
        columnDetails: undefined,
        tableSql: {
          ...baseSchema.tableSql,
          user: 'CREATE TABLE "user" (id TEXT PRIMARY KEY, "twoFactorEnabled" INTEGER DEFAULT 0)',
        },
      },
      founderApprovedExceptions: FOUNDER_0483_APPROVAL,
    })
    expect(validTableSql.ok).toBe(true)
    expect(validTableSql.status).toBe('PASS')
  })

  it('29. F2: requires --ledger-file and --schema-file in pre-mutation mode and runs ledger + ghost-ledger checks while allowing pending migrations', () => {
    // Omitting snapshot files in pre-mutation mode fails closed with MISSING_SNAPSHOT_INPUT
    const missingPre = runCli(
      [
        '--mode',
        'pre-mutation',
        '--target-env',
        'production',
        '--db-name',
        'sophia-raas-db',
        '--manifest',
        MANIFEST_PATH,
        '--migrations-dir',
        MIGRATIONS_DIR,
      ],
      { silent: true, setExitCode: false }
    )
    expect(missingPre.ok).toBe(false)
    expect(
      missingPre.violations.filter((v: { code: string }) => v.code === 'MISSING_SNAPSHOT_INPUT')
    ).toHaveLength(2)

    // Pre-mutation detects GHOST_LEDGER_MISSING_SCHEMA when a recorded migration is missing its schema
    const preGhost = evaluateDeploymentSchemaGuard({
      mode: 'pre-mutation',
      env: 'production',
      dbName: 'sophia-raas-db',
      diskMigrations: REAL_DISK_MIGRATIONS,
      manifest: REAL_MANIFEST,
      ledgerEntries: ['0525_publishing_jobs_execution_ownership.sql'],
      physicalSchema: { tables: [], columns: {}, indexes: [] },
    })
    expect(preGhost.ok).toBe(false)
    expect(
      preGhost.violations.some(
        (v: { code: string; migration?: string }) =>
          v.code === 'GHOST_LEDGER_MISSING_SCHEMA' &&
          v.migration === '0525_publishing_jobs_execution_ownership.sql'
      )
    ).toBe(true)

    // Pre-mutation CLI passes with valid structured snapshots even when migrations are pending
    const nowIso = '2026-12-02T01:45:00.000Z'
    const freshIso = '2026-12-02T01:40:00.000Z'
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sophia-guard-pre-'))
    try {
      const ledgerFile = path.join(tmpDir, 'ledger.json')
      const schemaFile = path.join(tmpDir, 'schema.json')
      fs.writeFileSync(
        ledgerFile,
        JSON.stringify({
          dbName: 'sophia-raas-db',
          targetEnv: 'production',
          collectedAt: freshIso,
          entries: [],
        })
      )
      fs.writeFileSync(
        schemaFile,
        JSON.stringify({
          dbName: 'sophia-raas-db',
          targetEnv: 'production',
          collectedAt: freshIso,
          tables: [],
          columns: {},
          indexes: [],
        })
      )
      const preCliPass = runCli(
        [
          '--mode',
          'pre-mutation',
          '--target-env',
          'production',
          '--db-name',
          'sophia-raas-db',
          '--manifest',
          MANIFEST_PATH,
          '--migrations-dir',
          MIGRATIONS_DIR,
          '--ledger-file',
          ledgerFile,
          '--schema-file',
          schemaFile,
        ],
        { silent: true, setExitCode: false, nowIso }
      )
      expect(preCliPass.ok).toBe(true)
      expect(preCliPass.status).toBe('PASS')
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    }
  })

  it('30. F3: rejects bare JSON arrays and missing/empty/future snapshot metadata in parseAndValidateSnapshot', () => {
    const nowIso = '2026-12-02T01:45:00.000Z'
    const futureIso = '2026-12-02T02:00:00.000Z'

    // Bare JSON array rejected
    const bareArray = parseAndValidateSnapshot({
      payload: ['0001-init.sql'],
      kind: 'ledger',
      expectedDbName: 'sophia-raas-db',
      expectedEnv: 'production',
      nowIso,
    })
    expect(
      bareArray.violations.some((v: { code: string }) => v.code === 'INVALID_SNAPSHOT_FORMAT')
    ).toBe(true)

    // Missing dbName, targetEnv, collectedAt rejected
    const missingMeta = parseAndValidateSnapshot({
      payload: { entries: ['0001-init.sql'] },
      kind: 'ledger',
      expectedDbName: 'sophia-raas-db',
      expectedEnv: 'production',
      nowIso,
    })
    expect(
      missingMeta.violations.filter((v: { code: string }) => v.code === 'INVALID_SNAPSHOT_FORMAT')
    ).toHaveLength(2)
    expect(
      missingMeta.violations.some((v: { code: string }) => v.code === 'STALE_SNAPSHOT')
    ).toBe(true)

    // Future collectedAt rejected
    const futureSnap = parseAndValidateSnapshot({
      payload: {
        dbName: 'sophia-raas-db',
        targetEnv: 'production',
        collectedAt: futureIso,
        tables: [],
        columns: {},
        indexes: [],
      },
      kind: 'schema',
      expectedDbName: 'sophia-raas-db',
      expectedEnv: 'production',
      nowIso,
    })
    expect(
      futureSnap.violations.some((v: { code: string }) => v.code === 'STALE_SNAPSHOT')
    ).toBe(true)
  })

  it('31. enforces table-rebuild PRAGMA safety for migrations > 0532 and validates 0534_campaigns_paused_auto_status.sql', () => {
    // Legacy <= 0532 migration with PRAGMA foreign_keys = OFF is grandfathered
    const legacyViolations = validateTableRebuildMigrationSafety([
      {
        filename: '0532_publishing_jobs_honest_tiktok_statuses.sql',
        sql: 'PRAGMA foreign_keys = OFF;\nDROP TABLE publishing_jobs;\nPRAGMA foreign_keys = ON;',
      },
    ])
    expect(legacyViolations).toEqual([])

    // > 0532 with DROP TABLE + PRAGMA foreign_keys = OFF fails (case-insensitive, flexible whitespace)
    const unsafeViolations = validateTableRebuildMigrationSafety([
      {
        filename: '0535_bad_rebuild.sql',
        sql: 'pragma   foreign_keys=off;\nCREATE TABLE t_new (id TEXT);\nDROP TABLE t;\nALTER TABLE t_new RENAME TO t;',
      },
    ])
    expect(unsafeViolations.map((v: { code: string }) => v.code)).toEqual(
      expect.arrayContaining([
        'UNSAFE_TABLE_REBUILD_PRAGMA',
        'MISSING_DEFER_FOREIGN_KEYS_PRAGMA',
        'MISSING_FOREIGN_KEY_CHECK_PRAGMA',
      ]),
    )

    // > 0532 with DROP TABLE missing PRAGMA foreign_key_check fails
    const missingFkCheck = validateTableRebuildMigrationSafety([
      {
        filename: '0536_missing_fk_check.sql',
        sql: 'PRAGMA defer_foreign_keys = ON;\nDROP TABLE t;\nALTER TABLE t_new RENAME TO t;',
      },
    ])
    expect(missingFkCheck.map((v: { code: string }) => v.code)).toEqual([
      'MISSING_FOREIGN_KEY_CHECK_PRAGMA',
    ])

    // Real on-disk migrations (including 0534_campaigns_paused_auto_status.sql) pass the guard
    const realDiskMigrations = discoverDiskMigrations(MIGRATIONS_DIR, {
      archivedDir: REAL_MANIFEST.archivedDirectory ?? '_archive',
    })
    expect(
      realDiskMigrations.some((m: { filename: string }) => m.filename === '0534_campaigns_paused_auto_status.sql'),
    ).toBe(true)
    expect(validateTableRebuildMigrationSafety(realDiskMigrations)).toEqual([])
  })

  it('32. executes 0534_campaigns_paused_auto_status.sql inside BEGIN...COMMIT with PRAGMA foreign_keys = ON and active child FK rows without SQLITE_CONSTRAINT_FOREIGNKEY', () => {
    const db = new Database(':memory:')
    try {
      db.exec(`
        PRAGMA foreign_keys = ON;

        CREATE TABLE org_members (
          org_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          role TEXT NOT NULL,
          created_at TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE campaigns (
          id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
          user_id TEXT NOT NULL,
          title TEXT NOT NULL,
          topic TEXT,
          audience TEXT,
          status TEXT DEFAULT 'draft' CHECK (status IN ('draft','queued','processing_script','processing_video','completed','failed','video_timeout')),
          progress INTEGER DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
          template_id TEXT,
          script_content TEXT,
          audio_url TEXT,
          video_url TEXT,
          thumbnail_url TEXT,
          error_message TEXT,
          created_at TEXT DEFAULT (datetime('now')),
          updated_at TEXT DEFAULT (datetime('now')),
          org_id TEXT,
          refund_badge_cents INTEGER NOT NULL DEFAULT 0,
          refund_badge_updated_at TEXT
        );

        CREATE TABLE affiliate_offers_selected (
          id TEXT PRIMARY KEY,
          campaign_id TEXT NOT NULL,
          offer_id TEXT NOT NULL,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id)
        );

        CREATE TABLE affiliate_conversions (
          id TEXT PRIMARY KEY,
          campaign_id TEXT NOT NULL,
          amount_cents INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id)
        );

        INSERT INTO org_members (org_id, user_id, role) VALUES ('org_1', 'user_1', 'owner');
        INSERT INTO campaigns (id, user_id, title, status, org_id) VALUES ('camp_1', 'user_1', 'Test Campaign', 'completed', 'org_1');
        INSERT INTO affiliate_offers_selected (id, campaign_id, offer_id) VALUES ('sel_1', 'camp_1', 'offer_1');
        INSERT INTO affiliate_conversions (id, campaign_id, amount_cents) VALUES ('conv_1', 'camp_1', 2500);
      `)

      // Before migration, 'paused_auto' must be rejected by the legacy CHECK constraint
      expect(() => {
        db.prepare(`UPDATE campaigns SET status = 'paused_auto' WHERE id = 'camp_1'`).run()
      }).toThrow()

      const migrationSql = fs.readFileSync(
        path.join(MIGRATIONS_DIR, '0534_campaigns_paused_auto_status.sql'),
        'utf8',
      )

      // Execute inside an explicit transaction with PRAGMA foreign_keys = ON
      expect(() => {
        db.exec(`BEGIN;\n${migrationSql}\nCOMMIT;`)
      }).not.toThrow()

      // Verify zero foreign-key violations across all tables
      const fkErrors = db.pragma('foreign_key_check')
      expect(fkErrors).toEqual([])

      // Verify existing parent + child rows survived intact
      const campaignRow = db.prepare(`SELECT id, status, org_id FROM campaigns WHERE id = 'camp_1'`).get() as {
        id: string
        status: string
        org_id: string
      }
      expect(campaignRow).toEqual({ id: 'camp_1', status: 'completed', org_id: 'org_1' })
      expect(db.prepare(`SELECT COUNT(*) AS cnt FROM affiliate_offers_selected WHERE campaign_id = 'camp_1'`).get()).toEqual({ cnt: 1 })
      expect(db.prepare(`SELECT COUNT(*) AS cnt FROM affiliate_conversions WHERE campaign_id = 'camp_1'`).get()).toEqual({ cnt: 1 })

      // Verify 'paused_auto' is now accepted
      expect(() => {
        db.prepare(`UPDATE campaigns SET status = 'paused_auto' WHERE id = 'camp_1'`).run()
      }).not.toThrow()
      const updatedRow = db.prepare(`SELECT status FROM campaigns WHERE id = 'camp_1'`).get() as { status: string }
      expect(updatedRow.status).toBe('paused_auto')

      // Verify SEC-03 org_id auto-population trigger works on insert
      db.prepare(`INSERT INTO campaigns (id, user_id, title, status) VALUES ('camp_2', 'user_1', 'Auto Org', 'paused_auto')`).run()
      const insertedRow = db.prepare(`SELECT org_id, status FROM campaigns WHERE id = 'camp_2'`).get() as {
        org_id: string
        status: string
      }
      expect(insertedRow).toEqual({ org_id: 'org_1', status: 'paused_auto' })
    } finally {
      db.close()
    }
  })

  it('33. blocks migrations > 0534 that DROP TABLE on a parent referenced with ON DELETE CASCADE even when PRAGMA defer_foreign_keys = ON', () => {
    expect(CASCADE_PARENT_REBUILD_ENFORCEMENT_THRESHOLD).toBe(534)

    const schemaMigrations = [
      {
        filename: '0100_create_campaigns.sql',
        sql: `CREATE TABLE campaigns (id TEXT PRIMARY KEY, status TEXT);`,
      },
      {
        filename: '0227_create_campaign_videos.sql',
        sql: `
          CREATE TABLE IF NOT EXISTS "campaign_videos" (
            id TEXT PRIMARY KEY,
            campaign_id TEXT NOT NULL REFERENCES "campaigns"(id) ON DELETE CASCADE
          );
        `,
      },
      {
        filename: '0295_create_campaign_notes.sql',
        sql: `
          CREATE TABLE campaign_notes (
            id TEXT PRIMARY KEY,
            campaign_id TEXT NOT NULL,
            FOREIGN KEY (campaign_id) REFERENCES CAMPAIGNS(id) ON UPDATE CASCADE ON DELETE CASCADE
          );
        `,
      },
    ]

    // Migration > 0534 dropping parent `campaigns` without backing up child tables fails
    const unsafeRebuild = validateTableRebuildMigrationSafety([
      ...schemaMigrations,
      {
        filename: '0535_rebuild_campaigns_unsafe.sql',
        sql: `
          PRAGMA defer_foreign_keys = ON;
          CREATE TABLE campaigns_new (id TEXT PRIMARY KEY, status TEXT);
          INSERT INTO campaigns_new SELECT id, status FROM campaigns;
          DROP TABLE campaigns;
          ALTER TABLE campaigns_new RENAME TO campaigns;
          PRAGMA foreign_key_check;
        `,
      },
    ])

    expect(unsafeRebuild).toHaveLength(1)
    expect(unsafeRebuild[0].code).toBe('UNSAFE_CASCADE_PARENT_TABLE_REBUILD')
    expect(unsafeRebuild[0].migration).toBe('0535_rebuild_campaigns_unsafe.sql')
    expect(unsafeRebuild[0].message).toContain('campaigns')
    expect(unsafeRebuild[0].message).toContain('campaign_videos')
    expect(unsafeRebuild[0].message).toContain('campaign_notes')
    expect(unsafeRebuild[0].message).toContain('PRAGMA defer_foreign_keys = ON')

    // Migration <= 0534 is grandfathered
    const grandfathered = validateTableRebuildMigrationSafety([
      ...schemaMigrations,
      {
        filename: '0534_grandfathered_campaigns_rebuild.sql',
        sql: `
          PRAGMA defer_foreign_keys = ON;
          CREATE TABLE campaigns_new (id TEXT PRIMARY KEY, status TEXT);
          INSERT INTO campaigns_new SELECT id, status FROM campaigns;
          DROP TABLE campaigns;
          ALTER TABLE campaigns_new RENAME TO campaigns;
          PRAGMA foreign_key_check;
        `,
      },
    ])
    expect(grandfathered).toEqual([])

    // Dropping a table with no ON DELETE CASCADE children (or a temp/backup table) passes
    const noCascadeChildren = validateTableRebuildMigrationSafety([
      ...schemaMigrations,
      {
        filename: '0536_rebuild_publishing_jobs.sql',
        sql: `
          PRAGMA defer_foreign_keys = ON;
          CREATE TABLE publishing_jobs_new (id TEXT PRIMARY KEY);
          INSERT INTO publishing_jobs_new SELECT id FROM publishing_jobs;
          DROP TABLE publishing_jobs;
          DROP TABLE IF EXISTS campaigns_backup;
          ALTER TABLE publishing_jobs_new RENAME TO publishing_jobs;
          PRAGMA foreign_key_check;
        `,
      },
    ])
    expect(noCascadeChildren).toEqual([])

    // Backing up and restoring every ON DELETE CASCADE child table passes
    const safeWithBackupRestore = validateTableRebuildMigrationSafety([
      ...schemaMigrations,
      {
        filename: '0537_rebuild_campaigns_safe.sql',
        sql: `
          PRAGMA defer_foreign_keys = ON;
          CREATE TABLE campaign_videos_backup AS SELECT * FROM campaign_videos;
          CREATE TABLE campaign_notes_backup AS SELECT * FROM campaign_notes;
          CREATE TABLE campaigns_new (id TEXT PRIMARY KEY, status TEXT);
          INSERT INTO campaigns_new SELECT id, status FROM campaigns;
          DROP TABLE campaigns;
          ALTER TABLE campaigns_new RENAME TO campaigns;
          INSERT INTO campaign_videos SELECT * FROM campaign_videos_backup;
          INSERT INTO campaign_notes SELECT * FROM campaign_notes_backup;
          DROP TABLE campaign_videos_backup;
          DROP TABLE campaign_notes_backup;
          PRAGMA foreign_key_check;
        `,
      },
    ])
    expect(safeWithBackupRestore).toEqual([])

    // Out-of-order backup after DROP TABLE is rejected (cascade already destroyed child rows)
    const backupAfterDrop = validateTableRebuildMigrationSafety([
      ...schemaMigrations,
      {
        filename: '0538_rebuild_campaigns_out_of_order.sql',
        sql: `
          PRAGMA defer_foreign_keys = ON;
          CREATE TABLE campaigns_new (id TEXT PRIMARY KEY, status TEXT);
          INSERT INTO campaigns_new SELECT id, status FROM campaigns;
          DROP TABLE campaigns;
          ALTER TABLE campaigns_new RENAME TO campaigns;
          CREATE TABLE campaign_videos_backup AS SELECT * FROM campaign_videos;
          CREATE TABLE campaign_notes_backup AS SELECT * FROM campaign_notes;
          INSERT INTO campaign_videos SELECT * FROM campaign_videos_backup;
          INSERT INTO campaign_notes SELECT * FROM campaign_notes_backup;
          PRAGMA foreign_key_check;
        `,
      },
    ])
    expect(backupAfterDrop).toHaveLength(1)
    expect(backupAfterDrop[0].code).toBe('UNSAFE_CASCADE_PARENT_TABLE_REBUILD')

    // Transitive multi-hop ON DELETE CASCADE children (parent -> child -> grandchild) are also enforced
    const transitiveCascadeViolations = validateTableRebuildMigrationSafety([
      {
        filename: '0100_orgs.sql',
        sql: `
          CREATE TABLE orgs (id TEXT PRIMARY KEY);
          CREATE TABLE endpoints (id TEXT PRIMARY KEY, org_id TEXT REFERENCES orgs(id) ON DELETE CASCADE);
          CREATE TABLE deliveries (id TEXT PRIMARY KEY, endpoint_id TEXT REFERENCES endpoints(id) ON DELETE CASCADE);
        `,
      },
      {
        filename: '0539_rebuild_orgs_missing_grandchild.sql',
        sql: `
          PRAGMA defer_foreign_keys = ON;
          CREATE TABLE endpoints_backup AS SELECT * FROM endpoints;
          CREATE TABLE orgs_new (id TEXT PRIMARY KEY);
          INSERT INTO orgs_new SELECT id FROM orgs;
          DROP TABLE orgs;
          ALTER TABLE orgs_new RENAME TO orgs;
          INSERT INTO endpoints SELECT * FROM endpoints_backup;
          PRAGMA foreign_key_check;
        `,
      },
    ])
    expect(transitiveCascadeViolations).toHaveLength(1)
    expect(transitiveCascadeViolations[0].code).toBe('UNSAFE_CASCADE_PARENT_TABLE_REBUILD')
    expect(transitiveCascadeViolations[0].details.cascadeChildren).toEqual(['deliveries'])

    // Real repository migrations discover ON DELETE CASCADE relationships while passing the guard
    const realCascadeMap = buildCascadeChildrenMap(REAL_DISK_MIGRATIONS)
    expect(realCascadeMap.get('campaigns')?.has('campaign_videos')).toBe(true)
    expect(validateTableRebuildMigrationSafety(REAL_DISK_MIGRATIONS)).toEqual([])
  })
})
