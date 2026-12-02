#!/usr/bin/env node
/**
 * Live D1 Schema & Migration Ledger Evidence Collector (Read-Only).
 *
 * Queries a Cloudflare D1 database via `npx wrangler d1 execute --json` using
 * strictly READ-ONLY SQL statements (never passes `--env`), and writes:
 *   1. `--ledger-file`: { dbName, targetEnv, collectedAt, entries: string[] }
 *   2. `--schema-file`: { dbName, targetEnv, collectedAt, tables, columns, indexes, tableSql, indexSql }
 *
 * Fails closed (exit code 1) on missing arguments, wrangler errors, non-JSON
 * output, or malformed query results.
 */

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const LEDGER_SQL = 'SELECT name FROM d1_migrations ORDER BY id ASC;'

export const MASTER_SQL =
  "SELECT type, name, tbl_name, sql FROM sqlite_master WHERE type IN ('table', 'index') AND SUBSTR(name, 1, 7) != 'sqlite_' AND SUBSTR(name, 1, 4) != '_cf_';"

export const COLUMNS_SQL =
  'SELECT m.name AS tbl, p.name AS col, p.type AS col_type, p."notnull" AS is_notnull, p.dflt_value FROM sqlite_master m JOIN pragma_table_info(m.name) p WHERE m.type = \'table\' AND SUBSTR(m.name, 1, 7) != \'sqlite_\' AND SUBSTR(m.name, 1, 4) != \'_cf_\';'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isInternalSqliteOrD1Name(name) {
  return typeof name === 'string' && (name.startsWith('sqlite_') || name.startsWith('_cf_'))
}

export function resolveDatabaseIdFromConfig(configPath, dbName) {
  if (!configPath || typeof configPath !== 'string') {
    throw new Error('Missing wrangler config path for database_id resolution.')
  }
  if (!fs.existsSync(configPath)) {
    throw new Error(`Wrangler config file not found: ${configPath}`)
  }

  const content = fs.readFileSync(configPath, 'utf8')
  const lines = content.split(/\r?\n/)
  let inD1Block = false
  let currentName = null
  let currentId = null

  const checkBlock = () => {
    if (inD1Block && currentName === dbName) {
      if (!currentId || !UUID_RE.test(currentId)) {
        throw new Error(
          `Database "${dbName}" in ${configPath} has missing or invalid database_id UUID.`
        )
      }
      return currentId
    }
    return null
  }

  for (const rawLine of lines) {
    const line = rawLine.replace(/#.*$/, '').trim()
    if (!line) continue

    if (line.startsWith('[')) {
      const matched = checkBlock()
      if (matched) return matched
      inD1Block = line === '[[d1_databases]]'
      currentName = null
      currentId = null
      continue
    }

    if (!inD1Block) continue

    const nameMatch = line.match(/^database_name\s*=\s*"([^"]+)"/)
    if (nameMatch) {
      currentName = nameMatch[1].trim()
      continue
    }
    const idMatch = line.match(/^database_id\s*=\s*"([^"]+)"/)
    if (idMatch) {
      currentId = idMatch[1].trim()
    }
  }

  const matched = checkBlock()
  if (matched) return matched

  throw new Error(
    `Database "${dbName}" is not declared in [[d1_databases]] in ${configPath}.`
  )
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

export function validateCliArgs(args) {
  const required = ['db-name', 'target-env', 'config', 'ledger-file', 'schema-file']
  const missing = required.filter(
    (key) => typeof args[key] !== 'string' || args[key].trim().length === 0 || args[key] === 'true'
  )
  if (missing.length > 0) {
    throw new Error(
      `Missing required CLI argument(s): ${missing.map((k) => `--${k}`).join(', ')}`
    )
  }

  const isRemote = args.remote === 'true'
  const isLocal = args.local === 'true'
  if (isRemote === isLocal) {
    throw new Error('Specify exactly one execution target flag: --remote or --local.')
  }

  const result = {
    dbName: args['db-name'].trim(),
    targetEnv: args['target-env'].trim(),
    config: args.config.trim(),
    modeFlag: isRemote ? '--remote' : '--local',
    ledgerFile: args['ledger-file'].trim(),
    schemaFile: args['schema-file'].trim(),
  }

  if (typeof args['persist-to'] === 'string' && args['persist-to'].trim().length > 0 && args['persist-to'] !== 'true') {
    result.persistTo = args['persist-to'].trim()
  }

  return result
}

export function buildWranglerArgs({ dbName, config, modeFlag, persistTo, sql }) {
  if (!/^\s*SELECT\b/i.test(sql)) {
    throw new Error(`Refusing to execute non-SELECT SQL statement: ${sql}`)
  }
  const args = [
    'wrangler',
    'd1',
    'execute',
    dbName,
    '--config',
    config,
    modeFlag,
  ]
  if (persistTo) {
    args.push('--persist-to', persistTo)
  }
  args.push('--json', '--command', sql)
  return args
}

export function parseWranglerJsonOutput(rawStdout, label) {
  const trimmed = String(rawStdout ?? '').trim()
  if (!trimmed) {
    throw new Error(`Wrangler returned empty output for ${label}.`)
  }

  let parsed
  try {
    parsed = JSON.parse(trimmed)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`Wrangler returned non-JSON output for ${label}: ${message}`)
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error(`Wrangler JSON output for ${label} must be a non-empty array.`)
  }

  const first = parsed[0]
  if (!first || typeof first !== 'object') {
    throw new Error(`Wrangler JSON result[0] for ${label} is malformed.`)
  }
  if (first.success === false || first.error) {
    throw new Error(`Wrangler query failed for ${label}.`)
  }
  if (!Array.isArray(first.results)) {
    throw new Error(`Wrangler JSON output for ${label} is missing results array.`)
  }

  return first.results
}

export function defaultExecWrangler(wranglerArgs) {
  return execFileSync('npx', wranglerArgs, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 20 * 1024 * 1024,
  })
}

export function buildLedgerSnapshot({ dbName, databaseId, targetEnv, collectedAt, rows }) {
  if (typeof databaseId !== 'string' || !UUID_RE.test(databaseId)) {
    throw new Error('Malformed ledger snapshot metadata: expected valid UUID "databaseId".')
  }
  const entries = []
  for (const row of rows) {
    if (!row || typeof row !== 'object' || typeof row.name !== 'string' || row.name.length === 0) {
      throw new Error('Malformed d1_migrations row: expected non-empty string "name".')
    }
    entries.push(row.name)
  }

  return {
    dbName,
    databaseId,
    targetEnv,
    collectedAt,
    entries,
  }
}

export function buildSchemaSnapshot({
  dbName,
  databaseId,
  targetEnv,
  collectedAt,
  masterRows,
  columnRows,
}) {
  if (typeof databaseId !== 'string' || !UUID_RE.test(databaseId)) {
    throw new Error('Malformed schema snapshot metadata: expected valid UUID "databaseId".')
  }
  const tableSet = new Set()
  const indexSet = new Set()
  const tableSql = {}
  const indexSql = {}

  for (const row of masterRows) {
    if (!row || typeof row !== 'object' || typeof row.type !== 'string' || typeof row.name !== 'string') {
      throw new Error('Malformed sqlite_master row: expected string "type" and "name".')
    }
    if (isInternalSqliteOrD1Name(row.name)) {
      throw new Error(`Unauthorized internal sqlite/D1 object leaked into sqlite_master result: ${row.name}`)
    }
    if (row.type === 'table') {
      tableSet.add(row.name)
      if (typeof row.sql === 'string') {
        tableSql[row.name] = row.sql
      }
    } else if (row.type === 'index') {
      indexSet.add(row.name)
      if (typeof row.sql === 'string') {
        indexSql[row.name] = row.sql
      }
    }
  }

  const columnsMap = new Map()
  const columnDetailsMap = new Map()
  for (const row of columnRows) {
    if (!row || typeof row !== 'object' || typeof row.tbl !== 'string' || typeof row.col !== 'string') {
      throw new Error('Malformed pragma_table_info row: expected string "tbl" and "col".')
    }
    if (isInternalSqliteOrD1Name(row.tbl)) {
      throw new Error(`Unauthorized internal sqlite/D1 table leaked into pragma_table_info result: ${row.tbl}`)
    }
    if (typeof row.col_type !== 'string') {
      throw new Error(`Malformed pragma_table_info row for ${row.tbl}.${row.col}: expected string "col_type".`)
    }
    const rawNotNull = row.is_notnull ?? row.notnull
    if (rawNotNull !== 0 && rawNotNull !== 1) {
      throw new Error(
        `Malformed pragma_table_info row for ${row.tbl}.${row.col}: expected 0 or 1 for "is_notnull".`
      )
    }
    if (row.dflt_value !== null && row.dflt_value !== undefined && typeof row.dflt_value !== 'string') {
      throw new Error(
        `Malformed pragma_table_info row for ${row.tbl}.${row.col}: expected string or null for "dflt_value".`
      )
    }

    if (!columnsMap.has(row.tbl)) {
      columnsMap.set(row.tbl, new Set())
      columnDetailsMap.set(row.tbl, new Map())
    }
    columnsMap.get(row.tbl).add(row.col)
    columnDetailsMap.get(row.tbl).set(row.col, {
      type: row.col_type,
      notnull: rawNotNull,
      dflt_value: row.dflt_value ?? null,
    })
  }

  const tables = [...tableSet].sort((a, b) => a.localeCompare(b))
  if (tables.length === 0) {
    throw new Error('Incomplete D1 schema introspection: sqlite_master returned zero tables.')
  }
  for (const tbl of tables) {
    if (!columnsMap.has(tbl) || columnsMap.get(tbl).size === 0) {
      throw new Error(`Incomplete D1 schema introspection: missing column metadata for table "${tbl}".`)
    }
  }

  const indexes = [...indexSet].sort((a, b) => a.localeCompare(b))
  const columns = {}
  const columnDetails = {}
  for (const tbl of [...columnsMap.keys()].sort((a, b) => a.localeCompare(b))) {
    const sortedCols = [...columnsMap.get(tbl)].sort((a, b) => a.localeCompare(b))
    columns[tbl] = sortedCols
    columnDetails[tbl] = {}
    const detailsForTable = columnDetailsMap.get(tbl)
    for (const col of sortedCols) {
      columnDetails[tbl][col] = detailsForTable.get(col)
    }
  }

  return {
    dbName,
    databaseId,
    targetEnv,
    collectedAt,
    tables,
    columns,
    columnDetails,
    indexes,
    tableSql,
    indexSql,
  }
}

export function collectD1SchemaSnapshot(options, deps = {}) {
  const { dbName, targetEnv, config, modeFlag, persistTo, ledgerFile, schemaFile } = options
  const execWrangler = deps.execWrangler ?? defaultExecWrangler
  const collectedAt = deps.collectedAt ?? new Date().toISOString()
  const databaseId = deps.databaseId ?? resolveDatabaseIdFromConfig(config, dbName)

  const ledgerStdout = execWrangler(
    buildWranglerArgs({ dbName, config, modeFlag, persistTo, sql: LEDGER_SQL })
  )
  const ledgerRows = parseWranglerJsonOutput(ledgerStdout, 'd1_migrations ledger')

  const masterStdout = execWrangler(
    buildWranglerArgs({ dbName, config, modeFlag, persistTo, sql: MASTER_SQL })
  )
  const masterRows = parseWranglerJsonOutput(masterStdout, 'sqlite_master objects')

  const columnsStdout = execWrangler(
    buildWranglerArgs({ dbName, config, modeFlag, persistTo, sql: COLUMNS_SQL })
  )
  const columnRows = parseWranglerJsonOutput(columnsStdout, 'pragma_table_info columns')

  const ledgerSnapshot = buildLedgerSnapshot({
    dbName,
    databaseId,
    targetEnv,
    collectedAt,
    rows: ledgerRows,
  })
  const schemaSnapshot = buildSchemaSnapshot({
    dbName,
    databaseId,
    targetEnv,
    collectedAt,
    masterRows,
    columnRows,
  })

  fs.mkdirSync(path.dirname(path.resolve(ledgerFile)), { recursive: true })
  fs.writeFileSync(ledgerFile, `${JSON.stringify(ledgerSnapshot, null, 2)}\n`, 'utf8')

  fs.mkdirSync(path.dirname(path.resolve(schemaFile)), { recursive: true })
  fs.writeFileSync(schemaFile, `${JSON.stringify(schemaSnapshot, null, 2)}\n`, 'utf8')

  return { ledgerSnapshot, schemaSnapshot }
}

function runCli(argv) {
  const parsed = parseCliArgs(argv)
  const validated = validateCliArgs(parsed)
  const { ledgerSnapshot, schemaSnapshot } = collectD1SchemaSnapshot(validated)
  process.stdout.write(
    `${JSON.stringify(
      {
        ok: true,
        dbName: validated.dbName,
        databaseId: ledgerSnapshot.databaseId,
        targetEnv: validated.targetEnv,
        collectedAt: ledgerSnapshot.collectedAt,
        ledgerCount: ledgerSnapshot.entries.length,
        tableCount: schemaSnapshot.tables.length,
        indexCount: schemaSnapshot.indexes.length,
        ledgerFile: validated.ledgerFile,
        schemaFile: validated.schemaFile,
      },
      null,
      2
    )}\n`
  )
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
    process.stderr.write(`D1 schema snapshot collector error: ${message}\n`)
    process.exitCode = 1
  }
}
