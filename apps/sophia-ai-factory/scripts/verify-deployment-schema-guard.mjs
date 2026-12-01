#!/usr/bin/env node
/**
 * Permanent Deployment Schema Guard.
 *
 * Eliminates diff-only migration detection (`git diff "$PREV_SHA" HEAD -- migrations/`),
 * unsafe `skip_migrations=true` bypasses, and silent `continue`-before-ledger drift
 * (such as `0483_better_auth_two_factor_user_column.sql`).
 *
 * Reconciles the canonical top-level `migrations/*.sql` inventory (excluding `_archive/`)
 * against the target D1 `d1_migrations` ledger, `migrations/manifest.json` SHA-256
 * checksums, environment/database bindings, and physical schema invariants.
 */

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ENVIRONMENT_DB_BINDINGS = Object.freeze({
  production: 'sophia-raas-db',
  pilot: 'sophia-pilot-db',
})

export const VALID_ENVIRONMENTS = Object.freeze(Object.keys(ENVIRONMENT_DB_BINDINGS))
export const VALID_OWNERSHIP = Object.freeze(['all', 'production', 'pilot'])
export const VALID_MODES = Object.freeze(['pre-mutation', 'post-mutation'])
export const EQUIVALENT_SCHEMA_RECONCILED = 'EQUIVALENT_SCHEMA_RECONCILED'

const NON_CONTAINABLE_CODES = new Set([
  'WRONG_ENVIRONMENT_DB_BINDING',
  'INVALID_ENVIRONMENT_OWNERSHIP',
  'MIGRATION_HASH_MISMATCH',
  'UNAUTHORIZED_EXCEPTION_RECONCILIATION',
  'GHOST_LEDGER_MISSING_SCHEMA',
  'UNRECORDED_PHYSICAL_DRIFT',
])

export function computeSha256(content) {
  return crypto.createHash('sha256').update(content).digest('hex')
}

export function isArchivedMigrationPath(filePath, archivedDir = '_archive') {
  const normalized = String(filePath).replace(/\\/g, '/').replace(/^\.\//, '')
  const segments = normalized.split('/')
  return segments.includes(archivedDir)
}

/**
 * Discovers top-level `*.sql` migrations on disk, strictly excluding `_archive/`
 * and any nested directories. Preserves distinct filenames without collapsing by prefix.
 */
export function discoverDiskMigrations(migrationsDir, options = {}) {
  const archivedDir = options.archivedDir ?? '_archive'
  if (!fs.existsSync(migrationsDir)) {
    throw new Error(`Migrations directory not found: ${migrationsDir}`)
  }
  const entries = fs.readdirSync(migrationsDir, { withFileTypes: true })
  const migrations = []

  for (const entry of entries) {
    if (entry.name === archivedDir || entry.isDirectory()) {
      continue
    }
    if (!entry.isFile() || !entry.name.endsWith('.sql')) {
      continue
    }
    const fullPath = path.join(migrationsDir, entry.name)
    const content = fs.readFileSync(fullPath)
    migrations.push({
      filename: entry.name,
      sha256: computeSha256(content),
      path: fullPath,
    })
  }

  migrations.sort((a, b) => a.filename.localeCompare(b.filename))
  return migrations
}

export function loadManifest(manifestPath) {
  const raw = fs.readFileSync(manifestPath, 'utf8')
  const parsed = JSON.parse(raw)
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.migrations)) {
    throw new Error(`Invalid manifest structure in ${manifestPath}`)
  }
  return parsed
}

export function validateEnvironmentBinding({ env, dbName, manifest }) {
  if (!VALID_ENVIRONMENTS.includes(env)) {
    return {
      ok: false,
      violation: {
        code: 'WRONG_ENVIRONMENT_DB_BINDING',
        message: `Unknown target environment "${String(env)}". Expected one of: ${VALID_ENVIRONMENTS.join(', ')}.`,
        details: { env, dbName },
      },
    }
  }

  const expectedDb =
    manifest?.environments?.[env]?.databaseName ?? ENVIRONMENT_DB_BINDINGS[env]

  if (!dbName || dbName !== expectedDb) {
    return {
      ok: false,
      violation: {
        code: 'WRONG_ENVIRONMENT_DB_BINDING',
        message: `Target database "${String(dbName)}" does not match canonical binding "${expectedDb}" for environment "${env}".`,
        details: { env, dbName, expectedDb },
      },
    }
  }

  return { ok: true, expectedDb }
}

function toStringSet(value) {
  if (!value) return new Set()
  if (value instanceof Set) return value
  if (Array.isArray(value)) return new Set(value)
  return new Set()
}

function normalizeSql(sql) {
  return String(sql ?? '')
    .replace(/\s+/g, ' ')
    .replace(/\s*\(\s*/g, '(')
    .replace(/\s*\)\s*/g, ')')
    .replace(/\s*,\s*/g, ', ')
    .trim()
    .toLowerCase()
}

export function evaluatePhysicalSchemaInvariants({
  requiredSchema,
  physicalInvariants,
  physicalSchema,
}) {
  const spec = physicalInvariants ?? requiredSchema
  if (!spec) {
    return {
      checked: false,
      satisfied: true,
      missingTables: [],
      missingColumns: [],
      missingIndexes: [],
      mismatchedIndexDefinitions: [],
      mismatchedTableConstraints: [],
    }
  }

  const tables = toStringSet(physicalSchema?.tables)
  const indexes = toStringSet(physicalSchema?.indexes)
  const columnsMap = physicalSchema?.columns ?? {}
  const indexSqlMap = physicalSchema?.indexSql ?? null
  const tableSqlMap = physicalSchema?.tableSql ?? null

  const missingTables = []
  for (const table of spec.tables ?? []) {
    if (!tables.has(table)) {
      missingTables.push(table)
    }
  }

  const missingColumns = []
  for (const colSpec of spec.columns ?? []) {
    const tableCols = toStringSet(columnsMap[colSpec.table])
    if (!tableCols.has(colSpec.column)) {
      missingColumns.push(`${colSpec.table}.${colSpec.column}`)
    }
  }

  const missingIndexes = []
  for (const indexName of spec.indexes ?? []) {
    if (!indexes.has(indexName)) {
      missingIndexes.push(indexName)
    }
  }

  const mismatchedIndexDefinitions = []
  for (const def of spec.indexDefinitions ?? []) {
    if (!indexes.has(def.name)) {
      if (!missingIndexes.includes(def.name)) {
        missingIndexes.push(def.name)
      }
      continue
    }
    if (!indexSqlMap || !Object.prototype.hasOwnProperty.call(indexSqlMap, def.name) || typeof indexSqlMap[def.name] !== "string") {
      mismatchedIndexDefinitions.push({
        name: def.name,
        expected: def.sqlContains,
        actual: null,
      })
      continue
    }
    const actualSql = normalizeSql(indexSqlMap[def.name])
    const expectedFragment = normalizeSql(def.sqlContains)
    if (!actualSql.includes(expectedFragment)) {
      mismatchedIndexDefinitions.push({
        name: def.name,
        expected: def.sqlContains,
        actual: indexSqlMap[def.name],
      })
    }
  }

  const mismatchedTableConstraints = []
  for (const constraint of spec.tableConstraints ?? []) {
    if (!tables.has(constraint.table)) {
      if (!missingTables.includes(constraint.table)) {
        missingTables.push(constraint.table)
      }
      continue
    }
    if (!tableSqlMap || !Object.prototype.hasOwnProperty.call(tableSqlMap, constraint.table) || typeof tableSqlMap[constraint.table] !== "string") {
      mismatchedTableConstraints.push({
        table: constraint.table,
        expected: constraint.sqlContains,
        actual: null,
      })
      continue
    }
    const actualSql = normalizeSql(tableSqlMap[constraint.table])
    const expectedFragment = normalizeSql(constraint.sqlContains)
    if (!actualSql.includes(expectedFragment)) {
      mismatchedTableConstraints.push({
        table: constraint.table,
        expected: constraint.sqlContains,
        actual: tableSqlMap[constraint.table],
      })
    }
  }

  const satisfied =
    missingTables.length === 0 &&
    missingColumns.length === 0 &&
    missingIndexes.length === 0 &&
    mismatchedIndexDefinitions.length === 0 &&
    mismatchedTableConstraints.length === 0

  return {
    checked: true,
    satisfied,
    missingTables,
    missingColumns,
    missingIndexes,
    mismatchedIndexDefinitions,
    mismatchedTableConstraints,
  }
}

export function validateContainmentException({
  containmentException,
  env,
  commitSha,
  gapMigrations,
  nowIso,
}) {
  const reasons = []

  if (!containmentException || typeof containmentException !== 'object') {
    return { ok: false, reasons: ['Missing containment exception payload.'] }
  }
  if (containmentException.approved !== true) {
    reasons.push('Containment exception must have approved=true.')
  }
  if (!containmentException.approvedBy || typeof containmentException.approvedBy !== 'string') {
    reasons.push('Containment exception must specify approvedBy.')
  }
  if (!containmentException.reason || typeof containmentException.reason !== 'string') {
    reasons.push('Containment exception must specify a reason.')
  }
  if (!commitSha || containmentException.commitSha !== commitSha) {
    reasons.push(
      `Containment exception commitSha "${String(containmentException.commitSha)}" does not match target commit "${String(commitSha)}".`
    )
  }
  if (containmentException.env !== env) {
    reasons.push(
      `Containment exception env "${String(containmentException.env)}" does not match target env "${String(env)}".`
    )
  }
  if (containmentException.expiresAtIso) {
    const nowMs = Date.parse(nowIso ?? new Date().toISOString())
    const expMs = Date.parse(containmentException.expiresAtIso)
    if (Number.isNaN(expMs) || nowMs > expMs) {
      reasons.push(
        `Containment exception expired at "${String(containmentException.expiresAtIso)}".`
      )
    }
  }

  const allowedSet = new Set(
    Array.isArray(containmentException.allowedGaps) ? containmentException.allowedGaps : []
  )
  const unlistedGaps = gapMigrations.filter((name) => !allowedSet.has(name))
  if (unlistedGaps.length > 0) {
    reasons.push(
      `Containment exception does not cover unlisted migration gaps: ${unlistedGaps.join(', ')}.`
    )
  }

  return { ok: reasons.length === 0, reasons }
}

function normalizeLedgerSet(ledgerEntries) {
  const set = new Set()
  for (const entry of ledgerEntries ?? []) {
    if (typeof entry === 'string') {
      set.add(entry)
    } else if (entry && typeof entry === 'object' && typeof entry.name === 'string') {
      set.add(entry.name)
    }
  }
  return set
}

function findFounderApproval(founderApprovedExceptions, filename, expectedStatus) {
  if (!Array.isArray(founderApprovedExceptions)) return null
  return (
    founderApprovedExceptions.find(
      (item) =>
        item &&
        item.filename === filename &&
        item.status === expectedStatus &&
        typeof item.approvedBy === 'string' &&
        item.approvedBy.trim().length > 0 &&
        typeof item.reason === 'string' &&
        item.reason.trim().length > 0
    ) ?? null
  )
}

/**
 * Core deterministic schema guard evaluation.
 * Never filters migrations by git diff (`prevSha` is ignored for inventory scope).
 */
export function evaluateDeploymentSchemaGuard({
  mode = 'post-mutation',
  env,
  dbName,
  commitSha = '',
  skipMigrations = false,
  diskMigrations = [],
  manifest = { archivedDirectory: '_archive', migrations: [] },
  ledgerEntries = [],
  physicalSchema = { tables: [], columns: {}, indexes: [] },
  founderApprovedExceptions = [],
  containmentException = null,
  nowIso,
}) {
  const violations = []
  const pendingMigrations = []
  const deferredMigrations = []
  const reconciledExceptions = []
  const archivedDir = manifest?.archivedDirectory ?? '_archive'

  if (!VALID_MODES.includes(mode)) {
    violations.push({
      code: 'INVALID_GUARD_MODE',
      message: `Unknown guard mode "${String(mode)}". Expected one of: ${VALID_MODES.join(', ')}.`,
      details: { mode },
    })
  }

  // 1. Environment & target DB binding validation
  const binding = validateEnvironmentBinding({ env, dbName, manifest })
  if (!binding.ok) {
    violations.push(binding.violation)
  }

  // 2. Build canonical disk map (excluding _archive/, preserving distinct filenames)
  const diskMap = new Map()
  for (const item of diskMigrations) {
    if (!item || typeof item.filename !== 'string') continue
    if (isArchivedMigrationPath(item.filename, archivedDir)) continue
    if (item.path && isArchivedMigrationPath(item.path, archivedDir)) continue
    diskMap.set(item.filename, item)
  }

  // 3. Build manifest map and validate ownership + SHA-256 checksums
  const manifestMap = new Map()
  for (const entry of manifest?.migrations ?? []) {
    if (!entry || typeof entry.filename !== 'string') continue
    manifestMap.set(entry.filename, entry)

    const entryOwnership = entry.environmentOwnership ?? entry.env
    if (!VALID_OWNERSHIP.includes(entryOwnership)) {
      violations.push({
        code: 'INVALID_ENVIRONMENT_OWNERSHIP',
        migration: entry.filename,
        message: `Migration "${entry.filename}" has invalid environmentOwnership "${String(entryOwnership)}".`,
        details: { environmentOwnership: entryOwnership },
      })
    }

    const diskEntry = diskMap.get(entry.filename)
    if (diskEntry && entry.sha256 && diskEntry.sha256 !== entry.sha256) {
      violations.push({
        code: 'MIGRATION_HASH_MISMATCH',
        migration: entry.filename,
        message: `SHA-256 mismatch for "${entry.filename}": disk=${diskEntry.sha256}, manifest=${entry.sha256}.`,
        details: { diskSha256: diskEntry.sha256, manifestSha256: entry.sha256 },
      })
    }
  }

  // Pre-mutation mode: validate exact DB binding, environment ownership, full canonical
  // manifest <-> disk parity, and SHA-256 checksums BEFORE any SQL mutation runs,
  // without failing on legitimate pending migrations that Stage 2a is about to apply.
  if (mode === 'pre-mutation') {
    for (const filename of [...diskMap.keys()].sort((a, b) => a.localeCompare(b))) {
      if (!manifestMap.has(filename)) {
        violations.push({
          code: 'UNREGISTERED_DISK_MIGRATION',
          migration: filename,
          message: `Migration "${filename}" exists on disk but is not registered in migrations/manifest.json.`,
        })
      }
    }

    for (const filename of [...manifestMap.keys()].sort((a, b) => a.localeCompare(b))) {
      const entry = manifestMap.get(filename)
      if (!diskMap.has(filename)) {
        violations.push({
          code: 'MISSING_DISK_MIGRATION',
          migration: filename,
          message: `Migration "${filename}" is registered in migrations/manifest.json but missing on disk.`,
        })
      } else if (!entry.sha256 || typeof entry.sha256 !== 'string') {
        violations.push({
          code: 'MIGRATION_HASH_MISMATCH',
          migration: filename,
          message: `Migration "${filename}" is missing a SHA-256 checksum in migrations/manifest.json.`,
        })
      }
    }

    const ok = violations.length === 0
    return {
      ok,
      status: ok ? 'PASS' : 'BLOCKED',
      mode,
      env,
      dbName,
      commitSha,
      skipMigrations: Boolean(skipMigrations),
      diskMigrationCount: diskMap.size,
      manifestMigrationCount: manifestMap.size,
      pendingMigrations: [],
      deferredMigrations: [],
      reconciledExceptions: [],
      preservedHistoricalLedgerCount: 0,
      violations,
      containmentApplied: false,
    }
  }

  // 4. Ledger set & preserved historical ledger records
  const ledgerSet = normalizeLedgerSet(ledgerEntries)
  const canonicalFilenames = new Set([...diskMap.keys(), ...manifestMap.keys()])
  let preservedHistoricalLedgerCount = 0
  for (const ledgerName of ledgerSet) {
    if (!manifestMap.has(ledgerName)) {
      preservedHistoricalLedgerCount += 1
    }
  }

  // 5. Canonical reconciliation across all distinct filenames (sorted deterministically)
  const sortedFilenames = [...canonicalFilenames].sort((a, b) => a.localeCompare(b))
  const gapMigrations = new Set()

  for (const filename of sortedFilenames) {
    const manifestEntry = manifestMap.get(filename)
    const ownership = manifestEntry?.environmentOwnership ?? manifestEntry?.env ?? 'all'

    // Skip migrations owned exclusively by another valid environment
    if (VALID_OWNERSHIP.includes(ownership) && ownership !== 'all' && ownership !== env) {
      deferredMigrations.push(filename)
      continue
    }

    const inLedger = ledgerSet.has(filename)
    const schemaCheck = evaluatePhysicalSchemaInvariants({
      requiredSchema: manifestEntry?.requiredSchema,
      physicalInvariants: manifestEntry?.physicalInvariants,
      physicalSchema,
    })

    // Case A: Ghost ledger (recorded in d1_migrations, but physical schema is missing)
    if (inLedger) {
      if (schemaCheck.checked && !schemaCheck.satisfied) {
        violations.push({
          code: 'GHOST_LEDGER_MISSING_SCHEMA',
          migration: filename,
          message: `Migration "${filename}" is in d1_migrations ledger but required physical schema is missing.`,
          details: schemaCheck,
        })
      }
      continue
    }

    // Case B: Explicit exception provenance (e.g. 0483 EQUIVALENT_SCHEMA_RECONCILED)
    const provenance = manifestEntry?.exceptionProvenance
    if (provenance?.status === EQUIVALENT_SCHEMA_RECONCILED) {
      if (schemaCheck.checked && schemaCheck.satisfied) {
        const approval = findFounderApproval(
          founderApprovedExceptions,
          filename,
          EQUIVALENT_SCHEMA_RECONCILED
        )
        if (approval) {
          reconciledExceptions.push({
            filename,
            status: EQUIVALENT_SCHEMA_RECONCILED,
            approvedBy: approval.approvedBy,
            neverExecuteRawSql: Boolean(provenance.neverExecuteRawSql),
          })
          continue
        }

        violations.push({
          code: 'UNAUTHORIZED_EXCEPTION_RECONCILIATION',
          migration: filename,
          message: `Migration "${filename}" requires explicit Founder approval for ${EQUIVALENT_SCHEMA_RECONCILED} reconciliation.`,
          details: { provenance },
        })
        violations.push({
          code: 'UNRECORDED_PHYSICAL_DRIFT',
          migration: filename,
          message: `Physical schema for "${filename}" already exists without a d1_migrations ledger entry.`,
          details: schemaCheck,
        })
        continue
      }
    }

    // Case C: Unrecorded physical drift (schema exists without ledger entry)
    if (schemaCheck.checked && schemaCheck.satisfied) {
      violations.push({
        code: 'UNRECORDED_PHYSICAL_DRIFT',
        migration: filename,
        message: `Physical schema for "${filename}" exists without a d1_migrations ledger entry.`,
        details: schemaCheck,
      })
      continue
    }

    // Case D: Explicit environment-owned deferral policy
    const deferral = manifestEntry?.deferralPolicy
    if (
      deferral?.allowed === true &&
      Array.isArray(deferral.allowedEnvironments) &&
      deferral.allowedEnvironments.includes(env)
    ) {
      deferredMigrations.push(filename)
      continue
    }

    // Case E: Pending migration (and missing required schema if declared)
    pendingMigrations.push(filename)
    gapMigrations.add(filename)
    violations.push({
      code: 'PENDING_MIGRATION',
      migration: filename,
      message: `Migration "${filename}" is pending and has not been recorded in d1_migrations for "${env}".`,
    })

    if (schemaCheck.checked && !schemaCheck.satisfied) {
      violations.push({
        code: 'MISSING_REQUIRED_SCHEMA',
        migration: filename,
        message: `Required physical schema for pending migration "${filename}" is missing.`,
        details: schemaCheck,
      })
    }
  }

  // 6. Fail-closed skip_migrations=true enforcement
  if (skipMigrations === true && violations.length > 0) {
    violations.push({
      code: 'UNSAFE_SKIP_MIGRATIONS',
      message: `skip_migrations=true cannot bypass ${violations.length} schema/ledger violation(s).`,
      details: { pendingCount: pendingMigrations.length },
    })
  }

  // 7. Bounded one-time containment exception evaluation
  let containmentApplied = false
  if (containmentException) {
    const hasNonContainable = violations.some((v) => NON_CONTAINABLE_CODES.has(v.code))
    const containmentCheck = validateContainmentException({
      containmentException,
      env,
      commitSha,
      gapMigrations: [...gapMigrations],
      nowIso,
    })

    if (!hasNonContainable && containmentCheck.ok && violations.length > 0) {
      containmentApplied = true
    } else if (violations.length > 0) {
      const reasons = [...containmentCheck.reasons]
      if (hasNonContainable) {
        reasons.push('Containment exception cannot override integrity/binding/drift violations.')
      }
      violations.push({
        code: 'CONTAINMENT_EXCEPTION_REJECTED',
        message: `Containment exception rejected: ${reasons.join(' ')}`,
        details: { reasons },
      })
    }
  }

  const ok = violations.length === 0 || containmentApplied
  const status =
    violations.length === 0
      ? 'PASS'
      : containmentApplied
        ? 'ALLOWED_WITH_CONTAINMENT_EXCEPTION'
        : 'BLOCKED'

  return {
    ok,
    status,
    mode,
    env,
    dbName,
    commitSha,
    skipMigrations: Boolean(skipMigrations),
    pendingMigrations,
    deferredMigrations,
    reconciledExceptions,
    preservedHistoricalLedgerCount,
    violations,
    containmentApplied,
  }
}

export function parseCliArgs(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (!token.startsWith('--')) continue
    const eqIndex = token.indexOf('=')
    if (eqIndex !== -1) {
      const key = token.slice(2, eqIndex)
      args[key] = token.slice(eqIndex + 1)
    } else {
      const key = token.slice(2)
      const next = argv[i + 1]
      if (next && !next.startsWith('--')) {
        args[key] = next
        i += 1
      } else {
        args[key] = 'true'
      }
    }
  }
  return args
}

function readJsonFileIfProvided(filePath, fallback) {
  if (!filePath) return fallback
  return JSON.parse(fs.readFileSync(filePath, 'utf8'))
}

function runCli(argv) {
  const args = parseCliArgs(argv)
  const scriptDir = path.dirname(fileURLToPath(import.meta.url))
  const appRoot = path.resolve(scriptDir, '..')

  const mode = args.mode ?? 'post-mutation'
  const env = args['target-env'] ?? args.env
  const dbName = args['db-name']
  const manifestPath = args.manifest ?? path.join(appRoot, 'migrations', 'manifest.json')
  const migrationsDir = args['migrations-dir'] ?? path.join(appRoot, 'migrations')
  const skipMigrations = args['skip-migrations'] === 'true'
  const commitSha = args['commit-sha'] ?? process.env.GITHUB_SHA ?? ''

  const manifest = loadManifest(manifestPath)
  const diskMigrations = discoverDiskMigrations(migrationsDir, {
    archivedDir: manifest.archivedDirectory ?? '_archive',
  })
  const ledgerEntries = readJsonFileIfProvided(args['ledger-file'], [])
  const physicalSchema = readJsonFileIfProvided(args['schema-file'], {
    tables: [],
    columns: {},
    indexes: [],
  })
  const founderApprovedExceptions = readJsonFileIfProvided(
    args['founder-approved-exceptions'],
    []
  )
  const containmentException = readJsonFileIfProvided(
    args['containment-exception-file'],
    null
  )

  const result = evaluateDeploymentSchemaGuard({
    mode,
    env,
    dbName,
    commitSha,
    skipMigrations,
    diskMigrations,
    manifest,
    ledgerEntries,
    physicalSchema,
    founderApprovedExceptions,
    containmentException,
  })

  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
  process.exitCode = result.ok ? 0 : 1
}

function isDirectExecution() {
  if (!process.argv[1]) return false
  try {
    return (
      fs.realpathSync(fileURLToPath(import.meta.url)) ===
      fs.realpathSync(path.resolve(process.argv[1]))
    )
  } catch {
    return fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
  }
}

if (isDirectExecution()) {
  try {
    runCli(process.argv.slice(2))
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    process.stderr.write(`Deployment schema guard error: ${message}\n`)
    process.exitCode = 1
  }
}
