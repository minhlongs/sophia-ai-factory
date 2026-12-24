import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  COLUMNS_SQL,
  LEDGER_SQL,
  MASTER_SQL,
  buildSchemaSnapshot,
  buildWranglerArgs,
  collectD1SchemaSnapshot,
  parseCliArgs,
  parseWranglerJsonOutput,
  resolveDatabaseIdFromConfig,
  validateCliArgs,
} from '../collect-d1-schema-snapshot.mjs'

const tempDirs: string[] = []

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'd1-snapshot-test-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  }
})

function findRepoRoot(): string {
  let dir = path.resolve(process.cwd())
  for (let i = 0; i < 6; i += 1) {
    if (fs.existsSync(path.resolve(dir, '.github/workflows/deploy.yml'))) return dir
    dir = path.resolve(dir, '..')
  }
  throw new Error('Could not locate repo root containing .github/workflows/deploy.yml')
}

describe('collect-d1-schema-snapshot', () => {
  describe('CLI argument parsing & validation', () => {
    it('accepts valid --remote arguments', () => {
      const parsed = parseCliArgs([
        '--db-name',
        'sophia-raas-db',
        '--target-env',
        'production',
        '--config',
        'wrangler.toml',
        '--remote',
        '--ledger-file',
        '/tmp/d1-pre-ledger.json',
        '--schema-file',
        '/tmp/d1-pre-schema.json',
      ])
      expect(validateCliArgs(parsed)).toEqual({
        dbName: 'sophia-raas-db',
        targetEnv: 'production',
        config: 'wrangler.toml',
        modeFlag: '--remote',
        ledgerFile: '/tmp/d1-pre-ledger.json',
        schemaFile: '/tmp/d1-pre-schema.json',
      })
    })

    it('accepts valid --local arguments', () => {
      const parsed = parseCliArgs([
        '--db-name=sophia-raas-db',
        '--target-env=production',
        '--config=wrangler.toml',
        '--local',
        '--ledger-file=/tmp/ledger.json',
        '--schema-file=/tmp/schema.json',
      ])
      expect(validateCliArgs(parsed).modeFlag).toBe('--local')
    })

    it('fails closed when required arguments are missing', () => {
      expect(() => validateCliArgs(parseCliArgs(['--remote']))).toThrow(
        /Missing required CLI argument/
      )
    })

    it('fails closed when neither --remote nor --local is provided', () => {
      const parsed = parseCliArgs([
        '--db-name',
        'sophia-raas-db',
        '--target-env',
        'production',
        '--config',
        'wrangler.toml',
        '--ledger-file',
        '/tmp/l.json',
        '--schema-file',
        '/tmp/s.json',
      ])
      expect(() => validateCliArgs(parsed)).toThrow(/exactly one execution target flag/)
    })

    it('fails closed when both --remote and --local are provided', () => {
      const parsed = parseCliArgs([
        '--db-name',
        'sophia-raas-db',
        '--target-env',
        'production',
        '--config',
        'wrangler.toml',
        '--remote',
        '--local',
        '--ledger-file',
        '/tmp/l.json',
        '--schema-file',
        '/tmp/s.json',
      ])
      expect(() => validateCliArgs(parsed)).toThrow(/exactly one execution target flag/)
    })
  })

  describe('buildWranglerArgs', () => {
    it('constructs read-only wrangler d1 execute args without --env', () => {
      const args = buildWranglerArgs({
        dbName: 'sophia-raas-db',
        config: 'wrangler.toml',
        modeFlag: '--remote',
        sql: LEDGER_SQL,
      })
      expect(args).toEqual([
        'wrangler',
        'd1',
        'execute',
        'sophia-raas-db',
        '--config',
        'wrangler.toml',
        '--remote',
        '--json',
        '--command',
        LEDGER_SQL,
      ])
      expect(args).not.toContain('--env')
    })

    it('refuses non-SELECT SQL statements', () => {
      expect(() =>
        buildWranglerArgs({
          dbName: 'sophia-raas-db',
          config: 'wrangler.toml',
          modeFlag: '--remote',
          sql: 'DELETE FROM d1_migrations;',
        })
      ).toThrow(/non-SELECT/)
    })
  })

  describe('parseWranglerJsonOutput', () => {
    it('extracts results array from valid wrangler JSON output', () => {
      const rows = parseWranglerJsonOutput(
        JSON.stringify([{ results: [{ name: '0001_init.sql' }], success: true }]),
        'ledger'
      )
      expect(rows).toEqual([{ name: '0001_init.sql' }])
    })

    it('fails closed on empty, non-JSON, or malformed output', () => {
      expect(() => parseWranglerJsonOutput('', 'ledger')).toThrow(/empty output/)
      expect(() => parseWranglerJsonOutput('not-json', 'ledger')).toThrow(/non-JSON/)
      expect(() => parseWranglerJsonOutput('{}', 'ledger')).toThrow(/non-empty array/)
      expect(() =>
        parseWranglerJsonOutput(JSON.stringify([{ success: false, results: [] }]), 'ledger')
      ).toThrow(/query failed/)
      expect(() =>
        parseWranglerJsonOutput(JSON.stringify([{ success: true }]), 'ledger')
      ).toThrow(/missing results array/)
    })
  })

  describe('collectD1SchemaSnapshot', () => {
    it('writes ledger and schema JSON files with exact expected shape', () => {
      const dir = makeTempDir()
      const ledgerFile = path.join(dir, 'nested', 'ledger.json')
      const schemaFile = path.join(dir, 'nested', 'schema.json')
      const executedCommands: string[][] = []

      const execWrangler = (wranglerArgs: string[]): string => {
        executedCommands.push(wranglerArgs)
        const sql = wranglerArgs[wranglerArgs.length - 1]
        if (sql === LEDGER_SQL) {
          return JSON.stringify([
            {
              success: true,
              results: [{ name: '0001_init.sql' }, { name: '0483_two_factor.sql' }],
            },
          ])
        }
        if (sql === MASTER_SQL) {
          return JSON.stringify([
            {
              success: true,
              results: [
                {
                  type: 'table',
                  name: 'users',
                  tbl_name: 'users',
                  sql: 'CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT)',
                },
                {
                  type: 'index',
                  name: 'idx_users_email',
                  tbl_name: 'users',
                  sql: 'CREATE UNIQUE INDEX idx_users_email ON users(email)',
                },
              ],
            },
          ])
        }
        if (sql === COLUMNS_SQL) {
          return JSON.stringify([
            {
              success: true,
              results: [
                { tbl: 'users', col: 'email', col_type: 'TEXT', is_notnull: 1, dflt_value: null },
                { tbl: 'users', col: 'id', col_type: 'TEXT', is_notnull: 1, dflt_value: null },
              ],
            },
          ])
        }
        throw new Error(`Unexpected SQL: ${sql}`)
      }

      const collectedAt = '2026-12-02T01:44:00.000Z'
      const expectedDatabaseId = 'eb213806-eb8d-4d5b-8a49-6d0a9b8e56fa'
      collectD1SchemaSnapshot(
        {
          dbName: 'sophia-raas-db',
          targetEnv: 'production',
          config: 'wrangler.toml',
          modeFlag: '--remote',
          ledgerFile,
          schemaFile,
        },
        { execWrangler, collectedAt }
      )

      expect(executedCommands).toHaveLength(3)
      for (const cmd of executedCommands) {
        expect(cmd).not.toContain('--env')
      }

      const ledgerJson = JSON.parse(fs.readFileSync(ledgerFile, 'utf8'))
      expect(ledgerJson).toEqual({
        dbName: 'sophia-raas-db',
        databaseId: expectedDatabaseId,
        targetEnv: 'production',
        collectedAt,
        entries: ['0001_init.sql', '0483_two_factor.sql'],
      })

      const schemaJson = JSON.parse(fs.readFileSync(schemaFile, 'utf8'))
      expect(schemaJson).toEqual({
        dbName: 'sophia-raas-db',
        databaseId: expectedDatabaseId,
        targetEnv: 'production',
        collectedAt,
        tables: ['users'],
        columns: { users: ['email', 'id'] },
        columnDetails: {
          users: {
            email: { type: 'TEXT', notnull: 1, dflt_value: null },
            id: { type: 'TEXT', notnull: 1, dflt_value: null },
          },
        },
        indexes: ['idx_users_email'],
        tableSql: {
          users: 'CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT)',
        },
        indexSql: {
          idx_users_email: 'CREATE UNIQUE INDEX idx_users_email ON users(email)',
        },
      })
    })

    it('uses quoted p."notnull" AS is_notnull and exact SUBSTR prefix exclusions in SQL', () => {
      expect(MASTER_SQL).toContain("SUBSTR(name, 1, 7) != 'sqlite_'")
      expect(MASTER_SQL).toContain("SUBSTR(name, 1, 4) != '_cf_'")
      expect(MASTER_SQL).not.toMatch(/\bLIKE\b/i)

      expect(COLUMNS_SQL).toContain('p."notnull" AS is_notnull')
      expect(COLUMNS_SQL).toContain("SUBSTR(m.name, 1, 7) != 'sqlite_'")
      expect(COLUMNS_SQL).toContain("SUBSTR(m.name, 1, 4) != '_cf_'")
      expect(COLUMNS_SQL).not.toMatch(/\bLIKE\b/i)
    })

    it('resolves database_id from wrangler.toml and fails closed for undeclared db names', () => {
      const repoRoot = findRepoRoot()
      const wranglerToml = path.resolve(repoRoot, 'apps/sophia-ai-factory/wrangler.toml')
      expect(resolveDatabaseIdFromConfig(wranglerToml, 'sophia-raas-db')).toBe(
        'eb213806-eb8d-4d5b-8a49-6d0a9b8e56fa'
      )
      expect(() => resolveDatabaseIdFromConfig(wranglerToml, 'nonexistent-db')).toThrow(
        /not declared in \[\[d1_databases\]\]/
      )
    })

    it('rejects incomplete or unauthorized introspection results', () => {
      const databaseId = 'eb213806-eb8d-4d5b-8a49-6d0a9b8e56fa'
      const collectedAt = '2026-12-02T01:44:00.000Z'

      expect(() =>
        buildSchemaSnapshot({
          dbName: 'sophia-raas-db',
          databaseId,
          targetEnv: 'production',
          collectedAt,
          masterRows: [],
          columnRows: [],
        })
      ).toThrow(/zero tables/)

      expect(() =>
        buildSchemaSnapshot({
          dbName: 'sophia-raas-db',
          databaseId,
          targetEnv: 'production',
          collectedAt,
          masterRows: [{ type: 'table', name: '_cf_METADATA', tbl_name: '_cf_METADATA', sql: '' }],
          columnRows: [],
        })
      ).toThrow(/Unauthorized internal sqlite\/D1 object/)

      expect(() =>
        buildSchemaSnapshot({
          dbName: 'sophia-raas-db',
          databaseId,
          targetEnv: 'production',
          collectedAt,
          masterRows: [{ type: 'table', name: 'users', tbl_name: 'users', sql: 'CREATE TABLE users (id TEXT)' }],
          columnRows: [],
        })
      ).toThrow(/missing column metadata/)
    })

    it('fails closed with exit code 1 when invoked directly without required flags', () => {
      const repoRoot = findRepoRoot()
      const scriptPath = path.resolve(
        repoRoot,
        'apps/sophia-ai-factory/scripts/collect-d1-schema-snapshot.mjs'
      )
      expect(() =>
        execFileSync(process.execPath, [scriptPath], {
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
        })
      ).toThrow()
    })
  })

  describe('unmocked real local Wrangler D1 integration', () => {
    it('collects real D1 schema snapshot with --local against a seeded D1 database', () => {
      const repoRoot = findRepoRoot()
      const appDir = path.resolve(repoRoot, 'apps/sophia-ai-factory')
      const scriptPath = path.resolve(appDir, 'scripts/collect-d1-schema-snapshot.mjs')
      const wranglerToml = path.resolve(appDir, 'wrangler.toml')
      const tempDir = makeTempDir()
      const persistDir = path.join(tempDir, 'wrangler-state')
      const ledgerFile = path.join(tempDir, 'local-ledger.json')
      const schemaFile = path.join(tempDir, 'local-schema.json')

      const seedSql = [
        'CREATE TABLE IF NOT EXISTS d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);',
        "INSERT INTO d1_migrations (name) VALUES ('0001_init.sql'), ('0483_better_auth_two_factor_schema.sql');",
        'CREATE TABLE IF NOT EXISTS user (id TEXT PRIMARY KEY, email TEXT NOT NULL, twoFactorEnabled INTEGER DEFAULT 0);',
      ].join(' ')

      execFileSync(
        'npx',
        [
          'wrangler',
          'd1',
          'execute',
          'sophia-raas-db',
          '--config',
          wranglerToml,
          '--local',
          '--persist-to',
          persistDir,
          '--command',
          seedSql,
        ],
        {
          cwd: appDir,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
          maxBuffer: 20 * 1024 * 1024,
        }
      )

      const stdout = execFileSync(
        process.execPath,
        [
          scriptPath,
          '--db-name',
          'sophia-raas-db',
          '--target-env',
          'local-test',
          '--config',
          wranglerToml,
          '--local',
          '--persist-to',
          persistDir,
          '--ledger-file',
          ledgerFile,
          '--schema-file',
          schemaFile,
        ],
        {
          cwd: appDir,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
          maxBuffer: 20 * 1024 * 1024,
        }
      )

      const summary = JSON.parse(stdout)
      expect(summary.ok).toBe(true)
      expect(summary.databaseId).toBe('eb213806-eb8d-4d5b-8a49-6d0a9b8e56fa')

      const ledgerJson = JSON.parse(fs.readFileSync(ledgerFile, 'utf8'))
      expect(ledgerJson.databaseId).toBe('eb213806-eb8d-4d5b-8a49-6d0a9b8e56fa')
      expect(ledgerJson.dbName).toBe('sophia-raas-db')
      expect(ledgerJson.targetEnv).toBe('local-test')
      expect(typeof ledgerJson.collectedAt).toBe('string')
      expect(ledgerJson.entries).toEqual([
        '0001_init.sql',
        '0483_better_auth_two_factor_schema.sql',
      ])

      const schemaJson = JSON.parse(fs.readFileSync(schemaFile, 'utf8'))
      expect(schemaJson.databaseId).toBe('eb213806-eb8d-4d5b-8a49-6d0a9b8e56fa')
      expect(schemaJson.dbName).toBe('sophia-raas-db')
      expect(schemaJson.targetEnv).toBe('local-test')
      expect(typeof schemaJson.collectedAt).toBe('string')

      expect(schemaJson.tables).toContain('user')
      expect(schemaJson.tables).toContain('d1_migrations')
      for (const tbl of schemaJson.tables) {
        expect(tbl.startsWith('_cf_')).toBe(false)
        expect(tbl.startsWith('sqlite_')).toBe(false)
      }
      for (const tbl of Object.keys(schemaJson.columns)) {
        expect(tbl.startsWith('_cf_')).toBe(false)
        expect(tbl.startsWith('sqlite_')).toBe(false)
      }

      expect(schemaJson.columnDetails.user.twoFactorEnabled).toEqual({
        type: 'INTEGER',
        notnull: 0,
        dflt_value: '0',
      })
    }, 30_000)
  })

  describe('deploy.yml live D1 evidence collector wiring', () => {
    it('collects fresh pre-mutation and post-mutation snapshots without --env production', () => {
      const repoRoot = findRepoRoot()
      const deployYml = fs.readFileSync(
        path.resolve(repoRoot, '.github/workflows/deploy.yml'),
        'utf8'
      )

      expect(deployYml).not.toMatch(/--env[ =]+"?production"?/)
      expect(deployYml).toContain(
        'node scripts/collect-d1-schema-snapshot.mjs --db-name sophia-raas-db --target-env production --config wrangler.toml --remote --ledger-file /tmp/d1-pre-ledger.json --schema-file /tmp/d1-pre-schema.json'
      )
      expect(deployYml).toContain(
        '--ledger-file /tmp/d1-pre-ledger.json --schema-file /tmp/d1-pre-schema.json'
      )
      expect(deployYml).toContain(
        'node scripts/collect-d1-schema-snapshot.mjs --db-name sophia-raas-db --target-env production --config wrangler.toml --remote --ledger-file /tmp/d1-post-ledger.json --schema-file /tmp/d1-post-schema.json'
      )
      expect(deployYml).toContain(
        '--ledger-file /tmp/d1-post-ledger.json --schema-file /tmp/d1-post-schema.json'
      )
    })
  })
})
