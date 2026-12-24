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

export const TARGET_APPLICABILITY = Object.freeze({
  REQUIRED_FOR_TARGET: 'REQUIRED_FOR_TARGET',
  NOT_APPLICABLE_TO_TARGET: 'NOT_APPLICABLE_TO_TARGET',
})

export const MIGRATION_STATES = Object.freeze({
  APPLIED: 'APPLIED',
  PENDING: 'PENDING',
  SCHEMA_MISMATCH: 'SCHEMA_MISMATCH',
})

export function classifyTargetApplicability(ownership, env) {
  if (!VALID_OWNERSHIP.includes(ownership) || !VALID_ENVIRONMENTS.includes(env)) {
    return null
  }
  return ownership === 'all' || ownership === env
    ? TARGET_APPLICABILITY.REQUIRED_FOR_TARGET
    : TARGET_APPLICABILITY.NOT_APPLICABLE_TO_TARGET
}

/**
 * Resolve the exact target-applicable migration set from the canonical manifest
 * (and optional disk inventory). Fails closed on unknown target identity, DB/env
 * mismatch, ambiguous environmentOwnership, or disk/manifest/hash drift.
 */
export function resolveTargetMigrations({ env, dbName, manifest, diskMigrations = null }) {
  const violations = []
  const binding = validateEnvironmentBinding({ env, dbName, manifest })
  if (!binding.ok) {
    violations.push(binding.violation)
  }

  const archivedDir = manifest?.archivedDirectory ?? '_archive'
  const diskMap = new Map()
  if (Array.isArray(diskMigrations)) {
    for (const item of diskMigrations) {
      if (!item || typeof item.filename !== 'string') continue
      if (isArchivedMigrationPath(item.filename, archivedDir)) continue
      if (item.path && isArchivedMigrationPath(item.path, archivedDir)) continue
      diskMap.set(item.filename, item)
    }
  }

  const manifestMap = new Map()
  const requiredMigrations = []
  const notApplicableMigrations = []

  for (const entry of manifest?.migrations ?? []) {
    if (!entry || typeof entry.filename !== 'string') continue
    manifestMap.set(entry.filename, entry)

    const ownership = entry.environmentOwnership ?? entry.env
    const applicability = classifyTargetApplicability(ownership, env)
    if (!applicability) {
      violations.push({
        code: 'INVALID_ENVIRONMENT_OWNERSHIP',
        migration: entry.filename,
        message: `Migration "${entry.filename}" has invalid or ambiguous environmentOwnership "${String(ownership)}" for target "${String(env)}".`,
        details: { environmentOwnership: ownership, env },
      })
      continue
    }

    if (Array.isArray(diskMigrations)) {
      const diskEntry = diskMap.get(entry.filename)
      if (!diskEntry) {
        violations.push({
          code: 'MISSING_DISK_MIGRATION',
          migration: entry.filename,
          message: `Migration "${entry.filename}" is registered in migrations/manifest.json but missing on disk.`,
        })
      } else if (!entry.sha256 || diskEntry.sha256 !== entry.sha256) {
        violations.push({
          code: 'MIGRATION_HASH_MISMATCH',
          migration: entry.filename,
          message: `SHA-256 mismatch for "${entry.filename}": disk=${diskEntry.sha256}, manifest=${entry.sha256}.`,
          details: { diskSha256: diskEntry.sha256, manifestSha256: entry.sha256 },
        })
      }
    }

    if (applicability === TARGET_APPLICABILITY.REQUIRED_FOR_TARGET) {
      requiredMigrations.push(entry.filename)
    } else {
      notApplicableMigrations.push(entry.filename)
    }
  }

  if (Array.isArray(diskMigrations)) {
    for (const filename of [...diskMap.keys()].sort((a, b) => a.localeCompare(b))) {
      if (!manifestMap.has(filename)) {
        violations.push({
          code: 'UNREGISTERED_DISK_MIGRATION',
          migration: filename,
          message: `Migration "${filename}" exists on disk but is not registered in migrations/manifest.json.`,
        })
      }
    }
    violations.push(...validateTableRebuildMigrationSafety([...diskMap.values()]))
  }

  requiredMigrations.sort((a, b) => a.localeCompare(b))
  notApplicableMigrations.sort((a, b) => a.localeCompare(b))

  return {
    ok: violations.length === 0,
    env,
    dbName,
    requiredMigrations,
    notApplicableMigrations,
    violations,
  }
}

export const DEFAULT_SNAPSHOT_MAX_AGE_MS = 30 * 60 * 1000
export const TABLE_REBUILD_PRAGMA_ENFORCEMENT_THRESHOLD = 532
export const CASCADE_PARENT_REBUILD_ENFORCEMENT_THRESHOLD = 534

const NON_CONTAINABLE_CODES = new Set([
  'WRONG_ENVIRONMENT_DB_BINDING',
  'INVALID_ENVIRONMENT_OWNERSHIP',
  'MIGRATION_HASH_MISMATCH',
  'UNSAFE_TABLE_REBUILD_PRAGMA',
  'MISSING_DEFER_FOREIGN_KEYS_PRAGMA',
  'MISSING_FOREIGN_KEY_CHECK_PRAGMA',
  'UNSAFE_CASCADE_PARENT_TABLE_REBUILD',
  'UNAUTHORIZED_EXCEPTION_RECONCILIATION',
  'PARTIAL_SCHEMA_EQUIVALENCE',
  'GHOST_LEDGER_MISSING_SCHEMA',
  'UNRECORDED_PHYSICAL_DRIFT',
  'DUPLICATE_LEDGER_ENTRY',
  'AMBIGUOUS_LEDGER_ENTRY',
  'INVALID_LEDGER_ENTRY',
  'UNEXPECTED_LEDGER_ENTRY',
  'MISSING_SNAPSHOT_INPUT',
  'SNAPSHOT_METADATA_MISMATCH',
  'STALE_SNAPSHOT',
  'INVALID_SNAPSHOT_FORMAT',
])

function stripSqlComments(sql) {
  return String(sql ?? '')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\r\n]*/g, ' ')
}

function extractMigrationSequenceNumber(filename) {
  const match = /^(\d+)/.exec(String(filename ?? ''))
  return match ? Number.parseInt(match[1], 10) : null
}

function readMigrationSql(item) {
  if (!item) return null
  if (typeof item.sql === 'string') return item.sql
  if (typeof item.path === 'string' && fs.existsSync(item.path)) {
    return fs.readFileSync(item.path, 'utf8')
  }
  return null
}

/**
 * Extract the balanced-parenthesis body starting at `openParenIndex` (where sql[openParenIndex] === '('),
 * ignoring parentheses inside single-quoted SQL string literals.
 */
function extractBalancedParenBody(sql, openParenIndex) {
  let depth = 0
  let inSingleQuote = false

  for (let i = openParenIndex; i < sql.length; i += 1) {
    const ch = sql[i]
    if (inSingleQuote) {
      if (ch === "'") {
        if (sql[i + 1] === "'") {
          i += 1
        } else {
          inSingleQuote = false
        }
      }
      continue
    }
    if (ch === "'") {
      inSingleQuote = true
      continue
    }
    if (ch === '(') {
      depth += 1
    } else if (ch === ')') {
      depth -= 1
      if (depth === 0) {
        return {
          body: sql.slice(openParenIndex + 1, i),
          endIndex: i,
        }
      }
    }
  }
  return null
}

/**
 * Split a CREATE TABLE body into top-level comma-separated clauses (column defs & table constraints).
 */
function splitTopLevelSqlClauses(tableBody) {
  const clauses = []
  let depth = 0
  let inSingleQuote = false
  let start = 0

  for (let i = 0; i < tableBody.length; i += 1) {
    const ch = tableBody[i]
    if (inSingleQuote) {
      if (ch === "'") {
        if (tableBody[i + 1] === "'") {
          i += 1
        } else {
          inSingleQuote = false
        }
      }
      continue
    }
    if (ch === "'") {
      inSingleQuote = true
      continue
    }
    if (ch === '(') {
      depth += 1
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1)
    } else if (ch === ',' && depth === 0) {
      clauses.push(tableBody.slice(start, i))
      start = i + 1
    }
  }
  clauses.push(tableBody.slice(start))
  return clauses
}

function addCascadeChild(cascadeMap, parentName, childName) {
  const parent = parentName.toLowerCase()
  const child = childName.toLowerCase()
  if (!parent || !child || parent === child) return
  let children = cascadeMap.get(parent)
  if (!children) {
    children = new Set()
    cascadeMap.set(parent, children)
  }
  children.add(child)
}

/**
 * Build a map of `parentTable (lowercase) -> Set<childTable (lowercase)>` for all
 * `ON DELETE CASCADE` foreign-key relationships declared across all disk migrations.
 */
export function buildCascadeChildrenMap(diskMigrations = []) {
  const cascadeMap = new Map()
  if (!Array.isArray(diskMigrations)) return cascadeMap

  const createTableRe =
    /\bCREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:["'`\[]?[a-zA-Z_][a-zA-Z0-9_]*["'`\]]?\s*\.\s*)?["'`\[]?([a-zA-Z_][a-zA-Z0-9_]*)["'`\]]?\s*\(/gi
  const alterTableAddColRe =
    /\bALTER\s+TABLE\s+(?:["'`\[]?[a-zA-Z_][a-zA-Z0-9_]*["'`\]]?\s*\.\s*)?["'`\[]?([a-zA-Z_][a-zA-Z0-9_]*)["'`\]]?\s+ADD\s+(?:COLUMN\s+)?([^;]+)/gi
  const referencesRe =
    /\bREFERENCES\s+(?:["'`\[]?[a-zA-Z_][a-zA-Z0-9_]*["'`\]]?\s*\.\s*)?["'`\[]?([a-zA-Z_][a-zA-Z0-9_]*)["'`\]]?/i

  for (const item of diskMigrations) {
    const rawSql = readMigrationSql(item)
    if (rawSql === null) continue
    const strippedSql = stripSqlComments(rawSql)

    createTableRe.lastIndex = 0
    let match
    while ((match = createTableRe.exec(strippedSql)) !== null) {
      const childTable = match[1]
      const openParenIndex = match.index + match[0].length - 1
      const extracted = extractBalancedParenBody(strippedSql, openParenIndex)
      if (!extracted) continue

      const clauses = splitTopLevelSqlClauses(extracted.body)
      for (const clause of clauses) {
        if (!/\bON\s+DELETE\s+CASCADE\b/i.test(clause)) continue
        const refMatch = referencesRe.exec(clause)
        if (refMatch && refMatch[1]) {
          addCascadeChild(cascadeMap, refMatch[1], childTable)
        }
      }
      createTableRe.lastIndex = extracted.endIndex + 1
    }

    alterTableAddColRe.lastIndex = 0
    while ((match = alterTableAddColRe.exec(strippedSql)) !== null) {
      const childTable = match[1]
      const clause = match[2]
      if (!/\bON\s+DELETE\s+CASCADE\b/i.test(clause)) continue
      const refMatch = referencesRe.exec(clause)
      if (refMatch && refMatch[1]) {
        addCascadeChild(cascadeMap, refMatch[1], childTable)
      }
    }
  }

  return cascadeMap
}

function resolveTransitiveCascadeChildren(cascadeMap, parentTable) {
  const visited = new Set()
  const queue = [parentTable]
  while (queue.length > 0) {
    const current = queue.shift()
    const directChildren = cascadeMap.get(current)
    if (!directChildren) continue
    for (const child of directChildren) {
      if (child === parentTable || visited.has(child)) continue
      visited.add(child)
      queue.push(child)
    }
  }
  return visited
}

function hasChildBackupAndRestore(beforeDropSql, afterDropSql, childTable) {
  const qualifiedChild = `(?:["'\`\\[]?[a-zA-Z_][a-zA-Z0-9_]*["'\`\\]]?\\s*\\.\\s*)?["'\`\\[]?${childTable}["'\`\\]]?(?![a-zA-Z0-9_])`
  const backupCreateAsSelectRe = new RegExp(
    `\\bCREATE\\s+(?:TEMP(?:ORARY)?\\s+)?TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?[^;]+?\\bAS\\s+SELECT\\b[^;]+?\\bFROM\\s+${qualifiedChild}`,
    'i'
  )
  const backupInsertSelectRe = new RegExp(
    `\\bINSERT\\s+(?:OR\\s+\\w+\\s+)?INTO\\s+(?!${qualifiedChild})[^;]+?\\bSELECT\\b[^;]+?\\bFROM\\s+${qualifiedChild}`,
    'i'
  )
  const restoreInsertRe = new RegExp(
    `\\bINSERT\\s+(?:OR\\s+\\w+\\s+)?INTO\\s+${qualifiedChild}`,
    'i'
  )

  return (
    (backupCreateAsSelectRe.test(beforeDropSql) || backupInsertSelectRe.test(beforeDropSql)) &&
    restoreInsertRe.test(afterDropSql)
  )
}

/**
 * Static safety guard for table-rebuild migrations numbered > 0532 (PRAGMA rules)
 * and > 0534 (ON DELETE CASCADE parent DROP TABLE protection).
 * Any migration > 0532 containing DROP TABLE MUST:
 * - NOT use `PRAGMA foreign_keys = OFF`
 * - Include `PRAGMA defer_foreign_keys = ON`
 * - Include `PRAGMA foreign_key_check`
 * Any migration > 0534 dropping a parent table with `ON DELETE CASCADE` child table(s)
 * MUST back up and restore each affected child table.
 */
export function validateTableRebuildMigrationSafety(diskMigrations = []) {
  const violations = []
  if (!Array.isArray(diskMigrations)) return violations

  const cascadeMap = buildCascadeChildrenMap(diskMigrations)
  const dropTableRe =
    /\bDROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:["'`\[]?[a-zA-Z_][a-zA-Z0-9_]*["'`\]]?\s*\.\s*)?["'`\[]?([a-zA-Z_][a-zA-Z0-9_]*)["'`\]]?/gi

  for (const item of diskMigrations) {
    if (!item || typeof item.filename !== 'string') continue
    const seq = extractMigrationSequenceNumber(item.filename)
    if (seq === null || seq <= TABLE_REBUILD_PRAGMA_ENFORCEMENT_THRESHOLD) continue

    const rawSql = readMigrationSql(item)
    if (rawSql === null) continue

    const strippedSql = stripSqlComments(rawSql)
    if (!/\bDROP\s+TABLE\b/i.test(strippedSql)) continue

    if (/\bPRAGMA\s+foreign_keys\s*=\s*(?:OFF|0)\b/i.test(strippedSql)) {
      violations.push({
        code: 'UNSAFE_TABLE_REBUILD_PRAGMA',
        migration: item.filename,
        message: `Migration "${item.filename}" (> ${TABLE_REBUILD_PRAGMA_ENFORCEMENT_THRESHOLD}) rebuilds a table with DROP TABLE and uses forbidden "PRAGMA foreign_keys = OFF". Use "PRAGMA defer_foreign_keys = ON;" instead.`,
      })
    }

    if (!/\bPRAGMA\s+defer_foreign_keys\s*=\s*(?:ON|1)\b/i.test(strippedSql)) {
      violations.push({
        code: 'MISSING_DEFER_FOREIGN_KEYS_PRAGMA',
        migration: item.filename,
        message: `Migration "${item.filename}" (> ${TABLE_REBUILD_PRAGMA_ENFORCEMENT_THRESHOLD}) contains DROP TABLE and must enable "PRAGMA defer_foreign_keys = ON;".`,
      })
    }

    if (!/\bPRAGMA\s+foreign_key_check\b/i.test(strippedSql)) {
      violations.push({
        code: 'MISSING_FOREIGN_KEY_CHECK_PRAGMA',
        migration: item.filename,
        message: `Migration "${item.filename}" (> ${TABLE_REBUILD_PRAGMA_ENFORCEMENT_THRESHOLD}) contains DROP TABLE and must verify integrity with "PRAGMA foreign_key_check;".`,
      })
    }

    if (seq > CASCADE_PARENT_REBUILD_ENFORCEMENT_THRESHOLD) {
      const droppedTablePositions = new Map()
      dropTableRe.lastIndex = 0
      let dropMatch
      while ((dropMatch = dropTableRe.exec(strippedSql)) !== null) {
        if (dropMatch[1]) {
          const tableName = dropMatch[1].toLowerCase()
          if (!droppedTablePositions.has(tableName)) {
            droppedTablePositions.set(tableName, dropMatch.index)
          }
        }
      }

      for (const [parentTable, dropIndex] of droppedTablePositions.entries()) {
        const cascadeChildren = resolveTransitiveCascadeChildren(cascadeMap, parentTable)
        if (cascadeChildren.size === 0) continue

        const beforeDropSql = strippedSql.slice(0, dropIndex)
        const afterDropSql = strippedSql.slice(dropIndex)

        const unprotectedChildren = [...cascadeChildren]
          .sort((a, b) => a.localeCompare(b))
          .filter((childTable) => !hasChildBackupAndRestore(beforeDropSql, afterDropSql, childTable))

        if (unprotectedChildren.length > 0) {
          violations.push({
            code: 'UNSAFE_CASCADE_PARENT_TABLE_REBUILD',
            migration: item.filename,
            message: `Migration "${item.filename}" (> ${CASCADE_PARENT_REBUILD_ENFORCEMENT_THRESHOLD}) executes DROP TABLE on "${parentTable}", which has ON DELETE CASCADE child table(s): ${unprotectedChildren.join(', ')}. "PRAGMA defer_foreign_keys = ON" does NOT prevent SQLite ON DELETE CASCADE on DROP TABLE. Back up each child table before DROP TABLE and restore it after DROP TABLE.`,
            details: {
              parentTable,
              cascadeChildren: unprotectedChildren,
            },
          })
        }
      }
    }
  }

  return violations
}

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
      sql: content.toString('utf8'),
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

export function normalizeLedgerSet(ledgerEntries, options = {}) {
  const { manifestFilenames = null, strictUnexpected = false } = options
  const ledgerSet = new Set()
  const rawByCanonical = new Map()
  const violations = []
  const duplicates = []
  const dualFormatEntries = []

  if (ledgerEntries !== null && ledgerEntries !== undefined && !Array.isArray(ledgerEntries)) {
    violations.push({
      code: 'INVALID_LEDGER_ENTRY',
      message: 'Ledger entries must be an array.',
      details: { receivedType: typeof ledgerEntries },
    })
    return {
      ledgerSet,
      rawByCanonical,
      duplicates,
      dualFormatEntries,
      unexpectedEntries: [],
      unexpectedViolations: [],
      violations,
    }
  }

  for (let index = 0; index < (ledgerEntries ?? []).length; index += 1) {
    const entry = ledgerEntries[index]
    let rawName = null

    if (typeof entry === 'string') {
      rawName = entry
    } else if (entry && typeof entry === 'object' && typeof entry.name === 'string') {
      rawName = entry.name
    } else {
      violations.push({
        code: 'INVALID_LEDGER_ENTRY',
        message: `Ledger entry at index ${index} is malformed (expected string or { name: string }).`,
        details: { index, entry },
      })
      continue
    }

    if (rawName.trim().length === 0) {
      violations.push({
        code: 'INVALID_LEDGER_ENTRY',
        message: `Ledger entry at index ${index} has an empty migration name.`,
        details: { index, rawName },
      })
      continue
    }

    if (rawName.trim() !== rawName) {
      violations.push({
        code: 'AMBIGUOUS_LEDGER_ENTRY',
        message: `Ledger entry "${rawName}" contains leading or trailing whitespace.`,
        details: { index, rawName },
      })
      continue
    }

    if (rawName.includes('/') || rawName.includes('\\')) {
      violations.push({
        code: 'AMBIGUOUS_LEDGER_ENTRY',
        message: `Ledger entry "${rawName}" contains path separators and cannot be unambiguously mapped.`,
        details: { index, rawName },
      })
      continue
    }

    if (/\.sql\.sql$/i.test(rawName)) {
      violations.push({
        code: 'AMBIGUOUS_LEDGER_ENTRY',
        message: `Ledger entry "${rawName}" has a duplicated .sql extension.`,
        details: { index, rawName },
      })
      continue
    }

    if (/\.sql$/i.test(rawName) && !rawName.endsWith('.sql')) {
      violations.push({
        code: 'AMBIGUOUS_LEDGER_ENTRY',
        message: `Ledger entry "${rawName}" uses non-canonical extension casing (expected lowercase .sql).`,
        details: { index, rawName },
      })
      continue
    }

    const canonical = rawName.endsWith('.sql') ? rawName : `${rawName}.sql`
    const existing = rawByCanonical.get(canonical)
    if (existing) {
      existing.push(rawName)
    } else {
      rawByCanonical.set(canonical, [rawName])
    }
    ledgerSet.add(canonical)
  }

  for (const [canonical, rawEntries] of rawByCanonical.entries()) {
    if (rawEntries.length > 1) {
      const stem = canonical.endsWith('.sql') ? canonical.slice(0, -4) : canonical
      const isExactDualFormatPair =
        rawEntries.length === 2 &&
        new Set(rawEntries).size === 2 &&
        rawEntries.includes(stem) &&
        rawEntries.includes(canonical)

      if (isExactDualFormatPair) {
        dualFormatEntries.push(canonical)
      } else {
        duplicates.push({ canonical, rawEntries })
        violations.push({
          code: 'DUPLICATE_LEDGER_ENTRY',
          migration: canonical,
          message: `Duplicate canonical ledger entry "${canonical}" detected from raw records: ${rawEntries.join(', ')}.`,
          details: { canonical, rawEntries },
        })
      }
    }
  }
  dualFormatEntries.sort((a, b) => a.localeCompare(b))

  const unexpectedEntries = []
  const unexpectedViolations = []
  if (manifestFilenames) {
    const manifestSet =
      manifestFilenames instanceof Map
        ? manifestFilenames
        : manifestFilenames instanceof Set
          ? manifestFilenames
          : new Set(manifestFilenames)

    for (const canonical of [...ledgerSet].sort((a, b) => a.localeCompare(b))) {
      if (!manifestSet.has(canonical)) {
        unexpectedEntries.push(canonical)
        const violation = {
          code: 'UNEXPECTED_LEDGER_ENTRY',
          migration: canonical,
          message: `Ledger entry "${canonical}" is not registered in migrations/manifest.json.`,
          details: { canonical, rawEntries: rawByCanonical.get(canonical) ?? [canonical] },
        }
        unexpectedViolations.push(violation)
        if (strictUnexpected) {
          violations.push(violation)
        }
      }
    }
  }

  return {
    ledgerSet,
    rawByCanonical,
    duplicates,
    dualFormatEntries,
    unexpectedEntries,
    unexpectedViolations,
    violations,
  }
}

export function parseAndValidateSnapshot({
  payload,
  kind,
  expectedDbName,
  expectedEnv,
  nowIso,
  maxAgeMs = DEFAULT_SNAPSHOT_MAX_AGE_MS,
}) {
  const violations = []
  const nowMs = Date.parse(nowIso ?? new Date().toISOString())

  const validateMetadata = (meta) => {
    if (typeof meta.dbName !== 'string' || meta.dbName.trim().length === 0) {
      violations.push({
        code: 'INVALID_SNAPSHOT_FORMAT',
        message: `${kind} snapshot is missing required non-empty "dbName" metadata.`,
        details: { kind, snapshotDbName: meta.dbName },
      })
    } else if (meta.dbName !== expectedDbName) {
      violations.push({
        code: 'SNAPSHOT_METADATA_MISMATCH',
        message: `${kind} snapshot dbName "${String(meta.dbName)}" does not match expected --db-name "${String(expectedDbName)}".`,
        details: { kind, snapshotDbName: meta.dbName, expectedDbName },
      })
    }

    if (typeof meta.targetEnv !== 'string' || meta.targetEnv.trim().length === 0) {
      violations.push({
        code: 'INVALID_SNAPSHOT_FORMAT',
        message: `${kind} snapshot is missing required non-empty "targetEnv" metadata.`,
        details: { kind, snapshotTargetEnv: meta.targetEnv },
      })
    } else if (meta.targetEnv !== expectedEnv) {
      violations.push({
        code: 'SNAPSHOT_METADATA_MISMATCH',
        message: `${kind} snapshot targetEnv "${String(meta.targetEnv)}" does not match expected --target-env "${String(expectedEnv)}".`,
        details: { kind, snapshotTargetEnv: meta.targetEnv, expectedEnv },
      })
    }

    if (typeof meta.collectedAt !== 'string' || meta.collectedAt.trim().length === 0) {
      violations.push({
        code: 'STALE_SNAPSHOT',
        message: `${kind} snapshot is missing required "collectedAt" timestamp.`,
        details: { kind, collectedAt: meta.collectedAt },
      })
    } else {
      const collectedMs = Date.parse(meta.collectedAt)
      if (Number.isNaN(collectedMs)) {
        violations.push({
          code: 'STALE_SNAPSHOT',
          message: `${kind} snapshot has invalid collectedAt timestamp "${String(meta.collectedAt)}".`,
          details: { kind, collectedAt: meta.collectedAt },
        })
      } else if (nowMs - collectedMs > maxAgeMs) {
        violations.push({
          code: 'STALE_SNAPSHOT',
          message: `${kind} snapshot collectedAt "${meta.collectedAt}" is stale (age ${Math.round((nowMs - collectedMs) / 60000)}m exceeds ${Math.round(maxAgeMs / 60000)}m limit).`,
          details: { kind, collectedAt: meta.collectedAt, ageMs: nowMs - collectedMs, maxAgeMs },
        })
      } else if (collectedMs - nowMs > 5 * 60 * 1000) {
        violations.push({
          code: 'STALE_SNAPSHOT',
          message: `${kind} snapshot collectedAt "${meta.collectedAt}" is in the future.`,
          details: { kind, collectedAt: meta.collectedAt, skewMs: collectedMs - nowMs },
        })
      }
    }
  }

  if (kind === 'ledger') {
    if (Array.isArray(payload)) {
      violations.push({
        code: 'INVALID_SNAPSHOT_FORMAT',
        message: 'Ledger snapshot must be a structured JSON object with dbName, targetEnv, collectedAt, and an "entries" array (bare arrays are rejected).',
        details: { kind },
      })
      return { data: [], violations }
    }
    if (payload && typeof payload === 'object' && Array.isArray(payload.entries)) {
      validateMetadata(payload)
      return { data: payload.entries, violations }
    }
    violations.push({
      code: 'INVALID_SNAPSHOT_FORMAT',
      message: 'Ledger snapshot must be a structured JSON object with an "entries" array.',
      details: { kind },
    })
    return { data: [], violations }
  }

  if (kind === 'schema') {
    if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
      validateMetadata(payload)
      return { data: payload, violations }
    }
    violations.push({
      code: 'INVALID_SNAPSHOT_FORMAT',
      message: 'Schema snapshot must be a JSON object with tables/columns/indexes.',
      details: { kind },
    })
    return { data: { tables: [], columns: {}, indexes: [] }, violations }
  }

  violations.push({
    code: 'INVALID_SNAPSHOT_FORMAT',
    message: `Unknown snapshot kind "${String(kind)}".`,
    details: { kind },
  })
  return { data: null, violations }
}

export function validate0483ColumnEquivalence(physicalSchema) {
  const colDetail = physicalSchema?.columnDetails?.user?.twoFactorEnabled
  if (colDetail && typeof colDetail === 'object') {
    const reasons = []
    const actualType = String(colDetail.type ?? '').trim().toUpperCase()
    if (actualType !== 'INTEGER') {
      reasons.push(`Expected user.twoFactorEnabled type INTEGER, got "${String(colDetail.type ?? '')}".`)
    }
    if (colDetail.notnull === undefined || colDetail.notnull === null || Number(colDetail.notnull) !== 0) {
      reasons.push(`Expected user.twoFactorEnabled notnull=0 (nullable), got "${String(colDetail.notnull)}".`)
    }
    const actualDefault = colDetail.dflt_value === undefined || colDetail.dflt_value === null
      ? null
      : String(colDetail.dflt_value).trim()
    if (actualDefault !== '0') {
      reasons.push(`Expected user.twoFactorEnabled dflt_value="0", got "${String(colDetail.dflt_value)}".`)
    }
    return { checked: true, valid: reasons.length === 0, source: 'columnDetails', reasons, actual: colDetail }
  }

  const userTableSql = physicalSchema?.tableSql?.user
  if (typeof userTableSql === 'string' && userTableSql.trim().length > 0) {
    const match = userTableSql.match(/["'`]?twoFactorEnabled["'`]?\s+([^,)]+)/i)
    if (!match) {
      return {
        checked: true,
        valid: false,
        source: 'tableSql',
        reasons: ['Column "twoFactorEnabled" definition not found in tableSql.user.'],
        actual: userTableSql,
      }
    }
    const colDef = match[1].trim()
    const reasons = []
    if (!/^integer\b/i.test(colDef)) {
      reasons.push(`Expected user.twoFactorEnabled type INTEGER in tableSql.user, got "${colDef}".`)
    }
    if (/\bnot\s+null\b/i.test(colDef)) {
      reasons.push(`Expected user.twoFactorEnabled to be nullable (not NOT NULL) in tableSql.user, got "${colDef}".`)
    }
    if (!/\bdefault\s+(?:0|\(0\))\b/i.test(colDef)) {
      reasons.push(`Expected user.twoFactorEnabled DEFAULT 0 in tableSql.user, got "${colDef}".`)
    }
    return { checked: true, valid: reasons.length === 0, source: 'tableSql', reasons, actual: colDef }
  }

  return { checked: false, valid: true, source: null, reasons: [], actual: null }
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
  strictLedgerEntries = false,
  snapshotViolations = [],
  nowIso,
}) {
  const violations = [...(Array.isArray(snapshotViolations) ? snapshotViolations : [])]
  const pendingMigrations = []
  const deferredMigrations = []
  const notApplicableMigrations = []
  const reconciledExceptions = []
  const migrationStates = {}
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

  // 2b. Static table-rebuild PRAGMA safety guard for migrations > 0532
  violations.push(...validateTableRebuildMigrationSafety([...diskMap.values()]))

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
  // manifest <-> disk parity, SHA-256 checksums, ledger normalization, and ghost ledger
  // invariants BEFORE any SQL mutation runs, without failing on legitimate pending
  // migrations that Stage 2a is about to apply.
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

    const preNormalizedLedger = normalizeLedgerSet(ledgerEntries, {
      manifestFilenames: manifestMap,
      strictUnexpected: strictLedgerEntries,
    })
    for (const ledgerViolation of preNormalizedLedger.violations) {
      violations.push(ledgerViolation)
    }

    const preCanonicalFilenames = [...new Set([...diskMap.keys(), ...manifestMap.keys()])].sort(
      (a, b) => a.localeCompare(b)
    )
    for (const filename of preCanonicalFilenames) {
      const manifestEntry = manifestMap.get(filename)
      const ownership = manifestEntry?.environmentOwnership ?? manifestEntry?.env ?? 'all'
      const applicability = classifyTargetApplicability(ownership, env)
      if (applicability === TARGET_APPLICABILITY.NOT_APPLICABLE_TO_TARGET) {
        notApplicableMigrations.push(filename)
        migrationStates[filename] = {
          applicability: TARGET_APPLICABILITY.NOT_APPLICABLE_TO_TARGET,
          state: TARGET_APPLICABILITY.NOT_APPLICABLE_TO_TARGET,
        }
        continue
      }
      if (!preNormalizedLedger.ledgerSet.has(filename)) {
        pendingMigrations.push(filename)
        migrationStates[filename] = {
          applicability: TARGET_APPLICABILITY.REQUIRED_FOR_TARGET,
          state: MIGRATION_STATES.PENDING,
        }
        continue
      }
      const schemaCheck = evaluatePhysicalSchemaInvariants({
        requiredSchema: manifestEntry?.requiredSchema,
        physicalInvariants: manifestEntry?.physicalInvariants,
        physicalSchema,
      })
      if (schemaCheck.checked && !schemaCheck.satisfied) {
        migrationStates[filename] = {
          applicability: TARGET_APPLICABILITY.REQUIRED_FOR_TARGET,
          state: MIGRATION_STATES.SCHEMA_MISMATCH,
        }
        violations.push({
          code: 'GHOST_LEDGER_MISSING_SCHEMA',
          migration: filename,
          message: `Migration "${filename}" is in d1_migrations ledger but required physical schema is missing.`,
          details: schemaCheck,
        })
      } else {
        migrationStates[filename] = {
          applicability: TARGET_APPLICABILITY.REQUIRED_FOR_TARGET,
          state: MIGRATION_STATES.APPLIED,
        }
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
      pendingMigrations,
      deferredMigrations,
      notApplicableMigrations,
      reconciledExceptions,
      migrationStates,
      dualFormatEntries: preNormalizedLedger.dualFormatEntries,
      preservedHistoricalLedgerCount: preNormalizedLedger.unexpectedEntries.length,
      unexpectedLedgerEntries: preNormalizedLedger.unexpectedEntries,
      violations,
      containmentApplied: false,
    }
  }

  // 4. Ledger set & preserved historical ledger records
  const normalizedLedger = normalizeLedgerSet(ledgerEntries, {
    manifestFilenames: manifestMap,
    strictUnexpected: strictLedgerEntries,
  })
  const ledgerSet = normalizedLedger.ledgerSet
  for (const ledgerViolation of normalizedLedger.violations) {
    violations.push(ledgerViolation)
  }
  const canonicalFilenames = new Set([...diskMap.keys(), ...manifestMap.keys()])
  const unexpectedLedgerEntries = normalizedLedger.unexpectedEntries
  const preservedHistoricalLedgerCount = unexpectedLedgerEntries.length

  // 5. Canonical reconciliation across all distinct filenames (sorted deterministically)
  const sortedFilenames = [...canonicalFilenames].sort((a, b) => a.localeCompare(b))
  const gapMigrations = new Set()

  for (const filename of sortedFilenames) {
    const manifestEntry = manifestMap.get(filename)
    const ownership = manifestEntry?.environmentOwnership ?? manifestEntry?.env ?? 'all'
    const applicability = classifyTargetApplicability(ownership, env)

    // Skip migrations owned exclusively by another valid environment.
    // NOT_APPLICABLE_TO_TARGET is distinct from APPLIED and never creates a fake ledger entry.
    if (applicability === TARGET_APPLICABILITY.NOT_APPLICABLE_TO_TARGET) {
      notApplicableMigrations.push(filename)
      migrationStates[filename] = {
        applicability: TARGET_APPLICABILITY.NOT_APPLICABLE_TO_TARGET,
        state: TARGET_APPLICABILITY.NOT_APPLICABLE_TO_TARGET,
      }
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
        migrationStates[filename] = {
          applicability: TARGET_APPLICABILITY.REQUIRED_FOR_TARGET,
          state: MIGRATION_STATES.SCHEMA_MISMATCH,
        }
        violations.push({
          code: 'GHOST_LEDGER_MISSING_SCHEMA',
          migration: filename,
          message: `Migration "${filename}" is in d1_migrations ledger but required physical schema is missing.`,
          details: schemaCheck,
        })
      } else {
        migrationStates[filename] = {
          applicability: TARGET_APPLICABILITY.REQUIRED_FOR_TARGET,
          state: MIGRATION_STATES.APPLIED,
        }
      }
      continue
    }

    // Case B: Explicit exception provenance (e.g. 0483 EQUIVALENT_SCHEMA_RECONCILED)
    const provenance = manifestEntry?.exceptionProvenance
    if (provenance?.status === EQUIVALENT_SCHEMA_RECONCILED) {
      if (schemaCheck.checked && schemaCheck.satisfied) {
        if (filename === '0483_better_auth_two_factor_user_column.sql') {
          const eqCheck = validate0483ColumnEquivalence(physicalSchema)
          if (eqCheck.checked && !eqCheck.valid) {
            violations.push({
              code: 'PARTIAL_SCHEMA_EQUIVALENCE',
              migration: filename,
              message: `Migration "${filename}" failed complete column equivalence validation: ${eqCheck.reasons.join(' ')}`,
              details: eqCheck,
            })
            continue
          }
        }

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
      migrationStates[filename] = {
        applicability: TARGET_APPLICABILITY.REQUIRED_FOR_TARGET,
        state: MIGRATION_STATES.SCHEMA_MISMATCH,
      }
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
      migrationStates[filename] = {
        applicability: TARGET_APPLICABILITY.REQUIRED_FOR_TARGET,
        state: MIGRATION_STATES.PENDING,
      }
      continue
    }

    // Case E: Pending migration (and missing required schema if declared)
    pendingMigrations.push(filename)
    gapMigrations.add(filename)
    migrationStates[filename] = {
      applicability: TARGET_APPLICABILITY.REQUIRED_FOR_TARGET,
      state:
        schemaCheck.checked && !schemaCheck.satisfied
          ? MIGRATION_STATES.SCHEMA_MISMATCH
          : MIGRATION_STATES.PENDING,
    }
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
    notApplicableMigrations,
    reconciledExceptions,
    migrationStates,
    dualFormatEntries: normalizedLedger.dualFormatEntries,
    preservedHistoricalLedgerCount,
    unexpectedLedgerEntries,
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

export function runCli(argv, options = {}) {
  const args = parseCliArgs(argv)
  const scriptDir = path.dirname(fileURLToPath(import.meta.url))
  const appRoot = path.resolve(scriptDir, '..')

  const mode = args.mode ?? 'post-mutation'
  const env = args['target-env'] ?? args.env
  const dbName = args['db-name']
  const manifestPath = args.manifest ?? path.join(appRoot, 'migrations', 'manifest.json')
  const migrationsDir = args['migrations-dir'] ?? path.join(appRoot, 'migrations')
  const skipMigrations = args['skip-migrations'] === 'true'
  const strictLedgerEntries = args['strict-ledger'] === 'true'
  const commitSha = args['commit-sha'] ?? process.env.GITHUB_SHA ?? ''
  const nowIso = options.nowIso

  const manifest = loadManifest(manifestPath)
  const diskMigrations = discoverDiskMigrations(migrationsDir, {
    archivedDir: manifest.archivedDirectory ?? '_archive',
  })

  if (args['resolve-target-migrations'] === 'true') {
    const resolved = resolveTargetMigrations({
      env,
      dbName,
      manifest,
      diskMigrations,
    })
    if (!resolved.ok) {
      if (!options.silent) {
        process.stderr.write(`${JSON.stringify(resolved, null, 2)}\n`)
      }
      if (options.setExitCode !== false) {
        process.exitCode = 1
      }
      return { ...resolved, exitCode: 1 }
    }
    const prefix = args['path-prefix'] ?? 'migrations/'
    if (!options.silent) {
      for (const filename of resolved.requiredMigrations) {
        process.stdout.write(`${prefix}${filename}\n`)
      }
    }
    if (options.setExitCode !== false) {
      process.exitCode = 0
    }
    return { ...resolved, exitCode: 0 }
  }

  const snapshotViolations = []
  let ledgerEntries = []
  let physicalSchema = {
    tables: [],
    columns: {},
    indexes: [],
  }

  if (mode === 'pre-mutation' || mode === 'post-mutation') {
    if (!args['ledger-file']) {
      snapshotViolations.push({
        code: 'MISSING_SNAPSHOT_INPUT',
        message: `Missing required --ledger-file in ${mode} mode.`,
        details: { flag: '--ledger-file', mode },
      })
    }
    if (!args['schema-file']) {
      snapshotViolations.push({
        code: 'MISSING_SNAPSHOT_INPUT',
        message: `Missing required --schema-file in ${mode} mode.`,
        details: { flag: '--schema-file', mode },
      })
    }
  }

  if (args['ledger-file']) {
    const rawLedgerPayload = readJsonFileIfProvided(args['ledger-file'], null)
    const parsedLedger = parseAndValidateSnapshot({
      payload: rawLedgerPayload,
      kind: 'ledger',
      expectedDbName: dbName,
      expectedEnv: env,
      nowIso,
    })
    ledgerEntries = parsedLedger.data
    snapshotViolations.push(...parsedLedger.violations)
  }

  if (args['schema-file']) {
    const rawSchemaPayload = readJsonFileIfProvided(args['schema-file'], null)
    const parsedSchema = parseAndValidateSnapshot({
      payload: rawSchemaPayload,
      kind: 'schema',
      expectedDbName: dbName,
      expectedEnv: env,
      nowIso,
    })
    physicalSchema = parsedSchema.data
    snapshotViolations.push(...parsedSchema.violations)
  }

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
    strictLedgerEntries,
    snapshotViolations,
    nowIso,
  })

  if (!options.silent) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
  }
  if (options.setExitCode !== false) {
    process.exitCode = result.ok ? 0 : 1
  }
  return result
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
