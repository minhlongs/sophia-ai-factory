import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'
import {
  EQUIVALENT_SCHEMA_RECONCILED,
  discoverDiskMigrations,
  evaluateDeploymentSchemaGuard,
  evaluatePhysicalSchemaInvariants,
  loadManifest,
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
    expect(result.pendingMigrations).toEqual([...skipped0516To0524].sort())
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
    expect(partialResult.pendingMigrations).toEqual([...remaining].sort())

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
    expect(prodResult.deferredMigrations).toContain('0527_pilot_only_experiment.sql')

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
    expect(guardSection).toContain('--env production')
    expect(guardSection).toContain('--db-name sophia-raas-db')
    expect(guardSection).toContain('--manifest migrations/manifest.json')
    expect(guardSection).toContain('--skip-migrations "${{ inputs.skip_migrations }}"')
    expect(guardSection).toContain('if: ${{ inputs.dry_run != true }}')
    expect(guardSection).not.toContain('skip_migrations != true')
  })

  it('16. verifies scripts/apply-migrations.sh uses canonical top-level inventory discovery instead of git diff for primary migration selection', () => {
    const script = fs.readFileSync(APPLY_MIGRATIONS_SCRIPT_PATH, 'utf8')
    expect(script).toContain("find migrations -maxdepth 1 -name '*.sql' | sort")
    expect(script).not.toMatch(/MIGRATIONS=\$\(git diff[^\n]*migrations\//)
  })

  it('17. verifies migrations/manifest.json covers all 478/478 top-level canonical SQL files on disk with 0 unregistered files and exact SHA-256 parity', () => {
    expect(REAL_DISK_MIGRATIONS.length).toBe(478)
    expect(REAL_MANIFEST.migrations.length).toBe(478)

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
})
