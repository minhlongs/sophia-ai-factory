import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  evaluateDeploymentSchemaGuard,
  resolveTargetMigrations,
  TARGET_APPLICABILITY,
  MIGRATION_STATES,
} from '../verify-deployment-schema-guard.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const APP_ROOT = path.resolve(__dirname, '../..')
const MIGRATIONS_DIR = path.join(APP_ROOT, 'migrations')
const MANIFEST_PATH = path.join(MIGRATIONS_DIR, 'manifest.json')
const FULL_MANIFEST = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))

const SUBSET_FILENAMES = [
  '0482_opc_affiliate_execution_truth.sql',
  '0483_better_auth_two_factor_user_column.sql',
  '0516_b2_compliance_publish_gate.sql',
  '0517_customer_pilot_first_value.sql',
  '0518_brand_domain_registry.sql',
  '0519_pilot_support_requests.sql',
  '0520_pilot_affiliate_revenue_studio.sql',
  '0521_pilot_commercial_validation.sql',
  '0522_pilot_affiliate_performance_tenant_isolation.sql',
  '0523_pilot_feedback_status_reply.sql',
  '0524_pilot_feedback_screenshot.sql',
]

const PILOT_ONLY_FILENAMES = [
  '0517_customer_pilot_first_value.sql',
  '0519_pilot_support_requests.sql',
  '0520_pilot_affiliate_revenue_studio.sql',
  '0521_pilot_commercial_validation.sql',
  '0522_pilot_affiliate_performance_tenant_isolation.sql',
  '0523_pilot_feedback_status_reply.sql',
  '0524_pilot_feedback_screenshot.sql',
]

function buildSubsetManifest() {
  return {
    ...FULL_MANIFEST,
    migrations: FULL_MANIFEST.migrations.filter((m: { filename: string }) =>
      SUBSET_FILENAMES.includes(m.filename)
    ),
  }
}

function buildSubsetDiskMigrations() {
  return SUBSET_FILENAMES.map((filename) => {
    const filePath = path.join(MIGRATIONS_DIR, filename)
    const sha256 = crypto
      .createHash('sha256')
      .update(fs.readFileSync(filePath))
      .digest('hex')
    return { filename, path: `migrations/${filename}`, sha256 }
  })
}

function writeWranglerConfig(dir: string, dbName: string, dbId: string): string {
  const cfgPath = path.join(dir, `wrangler.${dbName}.toml`)
  fs.writeFileSync(
    cfgPath,
    [
      `name = "test-${dbName}"`,
      'compatibility_date = "2026-01-01"',
      '[[d1_databases]]',
      'binding = "DB"',
      `database_name = "${dbName}"`,
      `database_id = "${dbId}"`,
      '',
    ].join('\n'),
    'utf8'
  )
  return cfgPath
}

function execLocalFile(dbName: string, configPath: string, persistDir: string, sqlFile: string) {
  execFileSync(
    'npx',
    [
      'wrangler',
      'd1',
      'execute',
      dbName,
      '--config',
      configPath,
      '--local',
      '--persist-to',
      persistDir,
      '--yes',
      '--file',
      sqlFile,
    ],
    { cwd: APP_ROOT, encoding: 'utf8', stdio: 'pipe' }
  )
}

function execLocalSql(dbName: string, configPath: string, persistDir: string, sql: string) {
  const out = execFileSync(
    'npx',
    [
      'wrangler',
      'd1',
      'execute',
      dbName,
      '--config',
      configPath,
      '--local',
      '--persist-to',
      persistDir,
      '--yes',
      '--json',
      '--command',
      sql,
    ],
    { cwd: APP_ROOT, encoding: 'utf8', stdio: 'pipe' }
  )
  const parsed = JSON.parse(out)
  return parsed[0]?.results ?? []
}

function collectLocalSnapshot(
  tmpRoot: string,
  tag: string,
  dbName: string,
  targetEnv: string,
  configPath: string,
  persistDir: string
) {
  const ledgerFile = path.join(tmpRoot, `${tag}-ledger.json`)
  const schemaFile = path.join(tmpRoot, `${tag}-schema.json`)
  execFileSync(
    'node',
    [
      path.join(APP_ROOT, 'scripts/collect-d1-schema-snapshot.mjs'),
      '--db-name',
      dbName,
      '--target-env',
      targetEnv,
      '--config',
      configPath,
      '--local',
      '--persist-to',
      persistDir,
      '--ledger-file',
      ledgerFile,
      '--schema-file',
      schemaFile,
    ],
    { cwd: APP_ROOT, encoding: 'utf8', stdio: 'pipe' }
  )
  return {
    ledgerPayload: JSON.parse(fs.readFileSync(ledgerFile, 'utf8')),
    schemaPayload: JSON.parse(fs.readFileSync(schemaFile, 'utf8')),
  }
}

describe('Real-D1 Dual-Target Migration Governance (Production vs Pilot)', () => {
  let tmpRoot: string
  let prodPersistDir: string
  let pilotPersistDir: string
  let prodConfig: string
  let pilotConfig: string
  const subsetManifest = buildSubsetManifest()
  const subsetDisk = buildSubsetDiskMigrations()

  beforeAll(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sophia-dual-d1-'))
    prodPersistDir = path.join(tmpRoot, 'prod-d1')
    pilotPersistDir = path.join(tmpRoot, 'pilot-d1')
    fs.mkdirSync(prodPersistDir, { recursive: true })
    fs.mkdirSync(pilotPersistDir, { recursive: true })

    prodConfig = writeWranglerConfig(
      tmpRoot,
      'sophia-raas-db',
      '78bd1961-b62d-43bb-b551-0c5d7d389506'
    )
    pilotConfig = writeWranglerConfig(
      tmpRoot,
      'sophia-pilot-db',
      '00000000-0000-4000-8000-000000000002'
    )

    // Seed baseline d1_migrations + user table (with 0483 already reconciled) + 0482 on BOTH D1s
    for (const [dbName, cfg, persist] of [
      ['sophia-raas-db', prodConfig, prodPersistDir],
      ['sophia-pilot-db', pilotConfig, pilotPersistDir],
    ] as const) {
      execLocalSql(
        dbName,
        cfg,
        persist,
        'CREATE TABLE IF NOT EXISTS d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);'
      )
      execLocalSql(
        dbName,
        cfg,
        persist,
        'CREATE TABLE IF NOT EXISTS user (id TEXT PRIMARY KEY, email TEXT, twoFactorEnabled INTEGER DEFAULT 0);'
      )
      execLocalFile(
        dbName,
        cfg,
        persist,
        path.join(MIGRATIONS_DIR, '0482_opc_affiliate_execution_truth.sql')
      )
      execLocalSql(
        dbName,
        cfg,
        persist,
        "INSERT INTO d1_migrations (name) VALUES ('0482_opc_affiliate_execution_truth.sql'), ('0483_better_auth_two_factor_user_column.sql');"
      )
    }
  }, 120_000)

  afterAll(() => {
    if (tmpRoot && fs.existsSync(tmpRoot)) {
      fs.rmSync(tmpRoot, { recursive: true, force: true })
    }
  })

  it('1. Production applies ONLY 0516 & 0518, excludes Pilot-only 0517/0519-0524 without fake ledger entries, and does not replay 0483', () => {
    const resolved = resolveTargetMigrations({
      env: 'production',
      dbName: 'sophia-raas-db',
      manifest: subsetManifest,
      diskMigrations: subsetDisk,
    })
    expect(resolved.ok).toBe(true)
    expect(resolved.requiredMigrations).toEqual([
      '0482_opc_affiliate_execution_truth.sql',
      '0483_better_auth_two_factor_user_column.sql',
      '0516_b2_compliance_publish_gate.sql',
      '0518_brand_domain_registry.sql',
    ])
    expect(resolved.notApplicableMigrations).toEqual(PILOT_ONLY_FILENAMES)

    // Pre-mutation guard PASSES with 0516 & 0518 pending and 7 pilot-only NOT_APPLICABLE_TO_TARGET
    const preSnap = collectLocalSnapshot(
      tmpRoot,
      'prod-pre',
      'sophia-raas-db',
      'production',
      prodConfig,
      prodPersistDir
    )
    const preGuard = evaluateDeploymentSchemaGuard({
      mode: 'pre-mutation',
      env: 'production',
      dbName: 'sophia-raas-db',
      diskMigrations: subsetDisk,
      manifest: subsetManifest,
      ledgerEntries: preSnap.ledgerPayload.entries ?? preSnap.ledgerPayload.data,
      physicalSchema: preSnap.schemaPayload.data ?? preSnap.schemaPayload,
    })
    expect(preGuard.ok).toBe(true)
    expect(preGuard.pendingMigrations).toEqual([
      '0516_b2_compliance_publish_gate.sql',
      '0518_brand_domain_registry.sql',
    ])
    expect(preGuard.notApplicableMigrations).toEqual(PILOT_ONLY_FILENAMES)
    expect(preGuard.migrationStates['0483_better_auth_two_factor_user_column.sql']).toEqual({
      applicability: TARGET_APPLICABILITY.REQUIRED_FOR_TARGET,
      state: MIGRATION_STATES.APPLIED,
    })

    // Execute ONLY the pending Production-applicable migrations (0516, 0518) — never 0483 or Pilot-only
    for (const filename of preGuard.pendingMigrations) {
      execLocalFile('sophia-raas-db', prodConfig, prodPersistDir, path.join(MIGRATIONS_DIR, filename))
      execLocalSql(
        'sophia-raas-db',
        prodConfig,
        prodPersistDir,
        `INSERT INTO d1_migrations (name) VALUES ('${filename}');`
      )
    }

    // Post-mutation guard PASSES with zero fake ledger entries and zero pilot_% tables
    const postSnap = collectLocalSnapshot(
      tmpRoot,
      'prod-post',
      'sophia-raas-db',
      'production',
      prodConfig,
      prodPersistDir
    )
    const postGuard = evaluateDeploymentSchemaGuard({
      mode: 'post-mutation',
      env: 'production',
      dbName: 'sophia-raas-db',
      diskMigrations: subsetDisk,
      manifest: subsetManifest,
      ledgerEntries: postSnap.ledgerPayload.entries ?? postSnap.ledgerPayload.data,
      physicalSchema: postSnap.schemaPayload.data ?? postSnap.schemaPayload,
    })
    expect(postGuard.ok).toBe(true)
    expect(postGuard.pendingMigrations).toEqual([])
    expect(postGuard.notApplicableMigrations).toEqual(PILOT_ONLY_FILENAMES)
    const postLedger = postSnap.ledgerPayload.entries ?? postSnap.ledgerPayload.data
    const postSchema = postSnap.schemaPayload.data ?? postSnap.schemaPayload
    for (const pilotFile of PILOT_ONLY_FILENAMES) {
      expect(postLedger).not.toContain(pilotFile)
      expect(postGuard.migrationStates[pilotFile]).toEqual({
        applicability: TARGET_APPLICABILITY.NOT_APPLICABLE_TO_TARGET,
        state: TARGET_APPLICABILITY.NOT_APPLICABLE_TO_TARGET,
      })
    }
    const pilotTables = postSchema.tables.filter((t: string) =>
      t.startsWith('pilot_')
    )
    expect(pilotTables).toEqual([])
  }, 60_000)

  it('2. Pilot receives all required migrations (0516-0524) and 0522 preserves rows, tenant isolation, and commission totals', () => {
    const resolved = resolveTargetMigrations({
      env: 'pilot',
      dbName: 'sophia-pilot-db',
      manifest: subsetManifest,
      diskMigrations: subsetDisk,
    })
    expect(resolved.ok).toBe(true)
    expect(resolved.requiredMigrations).toEqual(
      SUBSET_FILENAMES.filter((f) => f !== '0482_opc_affiliate_execution_truth.sql')
    )
    expect(resolved.notApplicableMigrations).toEqual(['0482_opc_affiliate_execution_truth.sql'])

    // Apply 0516..0521 first
    for (const filename of [
      '0516_b2_compliance_publish_gate.sql',
      '0517_customer_pilot_first_value.sql',
      '0518_brand_domain_registry.sql',
      '0519_pilot_support_requests.sql',
      '0520_pilot_affiliate_revenue_studio.sql',
      '0521_pilot_commercial_validation.sql',
    ]) {
      execLocalFile('sophia-pilot-db', pilotConfig, pilotPersistDir, path.join(MIGRATIONS_DIR, filename))
      execLocalSql(
        'sophia-pilot-db',
        pilotConfig,
        pilotPersistDir,
        `INSERT INTO d1_migrations (name) VALUES ('${filename}');`
      )
    }

    // Seed pre-0522 pilot performance entry + workspace_external_commissions row to verify 0522 preservation
    execLocalSql(
      'sophia-pilot-db',
      pilotConfig,
      pilotPersistDir,
      `INSERT INTO pilot_affiliate_performance_entries (
        id, org_id, user_id, campaign_id, offer_id, report_source, report_period, external_ref_id,
        clicks_count, signups_count, qualified_conversions, pending_commission_cents,
        confirmed_commission_cents, currency, notes, created_at_iso, updated_at_iso
      ) VALUES (
        'perf-1', 'org-1', 'user-a', 'camp-1', 'offer-1', 'PartnerX', '2026-12', 'ext-ref-1',
        10, 3, 2, 1500, 3500, 'USD', 'proof', '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z'
      );`
    )
    execLocalSql(
      'sophia-pilot-db',
      pilotConfig,
      pilotPersistDir,
      `INSERT INTO workspace_external_commissions (
        id, tenant_id, campaign_id, network, external_tx_id, event_type, status,
        gross_amount_cents, commission_cents, platform_fee_cents,
        currency, occurred_at
      ) VALUES (
        'comm-1', 'org-1', 'camp-1', 'customer_partner_report', 'ext-ref-1:confirmed', 'conversion', 'approved',
        3500, 3500, 0, 'USD', 1764547200
      );`
    )

    // Apply 0522, 0523, 0524
    for (const filename of [
      '0522_pilot_affiliate_performance_tenant_isolation.sql',
      '0523_pilot_feedback_status_reply.sql',
      '0524_pilot_feedback_screenshot.sql',
    ]) {
      execLocalFile('sophia-pilot-db', pilotConfig, pilotPersistDir, path.join(MIGRATIONS_DIR, filename))
      execLocalSql(
        'sophia-pilot-db',
        pilotConfig,
        pilotPersistDir,
        `INSERT INTO d1_migrations (name) VALUES ('${filename}');`
      )
    }

    // Verify 0522 preserved row count, commission totals, tenant isolation, and backfilled external_tx_id
    const perfRows = execLocalSql(
      'sophia-pilot-db',
      pilotConfig,
      pilotPersistDir,
      'SELECT COUNT(*) AS cnt, SUM(pending_commission_cents) AS pending_sum, SUM(confirmed_commission_cents) AS confirmed_sum FROM pilot_affiliate_performance_entries;'
    )
    expect(perfRows[0]).toEqual({ cnt: 1, pending_sum: 1500, confirmed_sum: 3500 })

    // Second user in same org with same external_ref_id must now succeed (tenant isolation relaxed UNIQUE)
    execLocalSql(
      'sophia-pilot-db',
      pilotConfig,
      pilotPersistDir,
      `INSERT INTO pilot_affiliate_performance_entries (
        id, org_id, user_id, campaign_id, offer_id, report_source, report_period, external_ref_id,
        clicks_count, signups_count, qualified_conversions, pending_commission_cents,
        confirmed_commission_cents, currency, notes, created_at_iso, updated_at_iso
      ) VALUES (
        'perf-2', 'org-1', 'user-b', 'camp-1', 'offer-1', 'PartnerX', '2026-12', 'ext-ref-1',
        5, 1, 1, 500, 1000, 'USD', 'proof', '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z'
      );`
    )

    const commRows = execLocalSql(
      'sophia-pilot-db',
      pilotConfig,
      pilotPersistDir,
      "SELECT external_tx_id, commission_cents FROM workspace_external_commissions WHERE id = 'comm-1';"
    )
    expect(commRows[0]).toEqual({
      external_tx_id: 'user-a:ext-ref-1:confirmed',
      commission_cents: 3500,
    })

    // Post-mutation Pilot guard PASSES
    const pilotPostSnap = collectLocalSnapshot(
      tmpRoot,
      'pilot-post',
      'sophia-pilot-db',
      'pilot',
      pilotConfig,
      pilotPersistDir
    )
    const pilotPostGuard = evaluateDeploymentSchemaGuard({
      mode: 'post-mutation',
      env: 'pilot',
      dbName: 'sophia-pilot-db',
      diskMigrations: subsetDisk,
      manifest: subsetManifest,
      ledgerEntries: pilotPostSnap.ledgerPayload.entries ?? pilotPostSnap.ledgerPayload.data,
      physicalSchema: pilotPostSnap.schemaPayload.data ?? pilotPostSnap.schemaPayload,
    })
    expect(pilotPostGuard.ok).toBe(true)
    expect(pilotPostGuard.pendingMigrations).toEqual([])
  }, 120_000)

  it('3. Fails closed on unknown database identity and rejects unauthorized unregistered migration candidates before mutation', () => {
    const unknownDb = resolveTargetMigrations({
      env: 'production',
      dbName: 'sophia-unknown-db',
      manifest: subsetManifest,
      diskMigrations: subsetDisk,
    })
    expect(unknownDb.ok).toBe(false)
    expect(unknownDb.violations.some((v: { code: string }) => v.code === 'WRONG_ENVIRONMENT_DB_BINDING')).toBe(true)

    const unauthorizedDisk = [
      ...subsetDisk,
      {
        filename: '9999_unauthorized_migration.sql',
        path: 'migrations/9999_unauthorized_migration.sql',
        sha256: 'deadbeef',
      },
    ]
    const unauthorizedRes = resolveTargetMigrations({
      env: 'production',
      dbName: 'sophia-raas-db',
      manifest: subsetManifest,
      diskMigrations: unauthorizedDisk,
    })
    expect(unauthorizedRes.ok).toBe(false)
    expect(
      unauthorizedRes.violations.some((v: { code: string }) => v.code === 'UNREGISTERED_DISK_MIGRATION')
    ).toBe(true)
  })
})
