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
  "SELECT type, name, tbl_name, sql FROM sqlite_master WHERE type IN ('table', 'index') AND name NOT LIKE 'sqlite_%';"

export const COLUMNS_SQL =
  "SELECT m.name AS tbl, p.name AS col, p.type AS col_type, p.notnull, p.dflt_value FROM sqlite_master m JOIN pragma_table_info(m.name) p WHERE m.type = 'table' AND m.name NOT LIKE 'sqlite_%';"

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

  return {
    dbName: args['db-name'].trim(),
    targetEnv: args['target-env'].trim(),
    config: args.config.trim(),
    modeFlag: isRemote ? '--remote' : '--local',
    ledgerFile: args['ledger-file'].trim(),
    schemaFile: args['schema-file'].trim(),
  }
}

export function buildWranglerArgs({ dbName, config, modeFlag, sql }) {
  if (!/^\s*SELECT\b/i.test(sql)) {
    throw new Error(`Refusing to execute non-SELECT SQL statement: ${sql}`)
  }
  return [
    'wrangler',
    'd1',
    'execute',
    dbName,
    '--config',
    config,
    modeFlag,
    '--json',
    '--command',
    sql,
  ]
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
  if (first.success === false) {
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

export function buildLedgerSnapshot({ dbName, targetEnv, collectedAt, rows }) {
  const entries = []
  for (const row of rows) {
    if (!row || typeof row !== 'object' || typeof row.name !== 'string' || row.name.length === 0) {
      throw new Error('Malformed d1_migrations row: expected non-empty string "name".')
    }
    entries.push(row.name)
  }

  return {
    dbName,
    targetEnv,
    collectedAt,
    entries,
  }
}

export function buildSchemaSnapshot({ dbName, targetEnv, collectedAt, masterRows, columnRows }) {
  const tableSet = new Set()
  const indexSet = new Set()
  const tableSql = {}
  const indexSql = {}

  for (const row of masterRows) {
    if (!row || typeof row !== 'object' || typeof row.type !== 'string' || typeof row.name !== 'string') {
      throw new Error('Malformed sqlite_master row: expected string "type" and "name".')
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
  for (const row of columnRows) {
    if (!row || typeof row !== 'object' || typeof row.tbl !== 'string' || typeof row.col !== 'string') {
      throw new Error('Malformed pragma_table_info row: expected string "tbl" and "col".')
    }
    if (!columnsMap.has(row.tbl)) {
      columnsMap.set(row.tbl, new Set())
    }
    columnsMap.get(row.tbl).add(row.col)
  }

  const tables = [...tableSet].sort((a, b) => a.localeCompare(b))
  const indexes = [...indexSet].sort((a, b) => a.localeCompare(b))
  const columns = {}
  for (const tbl of [...columnsMap.keys()].sort((a, b) => a.localeCompare(b))) {
    columns[tbl] = [...columnsMap.get(tbl)].sort((a, b) => a.localeCompare(b))
  }

  return {
    dbName,
    targetEnv,
    collectedAt,
    tables,
    columns,
    indexes,
    tableSql,
    indexSql,
  }
}

export function collectD1SchemaSnapshot(options, deps = {}) {
  const { dbName, targetEnv, config, modeFlag, ledgerFile, schemaFile } = options
  const execWrangler = deps.execWrangler ?? defaultExecWrangler
  const collectedAt = deps.collectedAt ?? new Date().toISOString()

  const ledgerStdout = execWrangler(
    buildWranglerArgs({ dbName, config, modeFlag, sql: LEDGER_SQL })
  )
  const ledgerRows = parseWranglerJsonOutput(ledgerStdout, 'd1_migrations ledger')

  const masterStdout = execWrangler(
    buildWranglerArgs({ dbName, config, modeFlag, sql: MASTER_SQL })
  )
  const masterRows = parseWranglerJsonOutput(masterStdout, 'sqlite_master objects')

  const columnsStdout = execWrangler(
    buildWranglerArgs({ dbName, config, modeFlag, sql: COLUMNS_SQL })
  )
  const columnRows = parseWranglerJsonOutput(columnsStdout, 'pragma_table_info columns')

  const ledgerSnapshot = buildLedgerSnapshot({
    dbName,
    targetEnv,
    collectedAt,
    rows: ledgerRows,
  })
  const schemaSnapshot = buildSchemaSnapshot({
    dbName,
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
