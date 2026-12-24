import { DatabaseSync } from 'node:sqlite';
import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * Apply the canonical migration set so the local shim mirrors the production
 * schema. Without this, every D1-backed check (auth rate limiting, quota
 * enforcement, circuit breaker) fails with "no such table" and fail-closed,
 * denying all requests with 429.
 *
 * Failures are non-fatal: migrations with ALTER/DROP on partially-migrated
 * state are skipped, and CREATE TABLE IF NOT EXISTS is idempotent.
 */
const BASE_MIGRATION_MAX_PREFIX = 149;

let cachedBaseSql: string[] | null = null;

function loadBaseMigrationSql(): string[] {
  if (cachedBaseSql !== null) return cachedBaseSql;
  const cwd = (process as unknown as { cwd?: () => string }).cwd?.() ?? '';
  const candidates = [
    path.resolve(cwd, 'migrations'),
    path.resolve(cwd, 'apps/sophia-ai-factory/migrations'),
  ];
  const migDir = candidates.find((dir) => fs.existsSync(dir));
  if (!migDir) {
    cachedBaseSql = [];
    return cachedBaseSql;
  }
  const files = fs
    .readdirSync(migDir)
    .filter((f: string) => {
      if (!f.endsWith('.sql')) return false;
      const match = /^(\d+)/.exec(f);
      return match !== null && Number(match[1]) <= BASE_MIGRATION_MAX_PREFIX;
    })
    .sort();
  cachedBaseSql = files.map((f: string) => fs.readFileSync(path.join(migDir, f), 'utf-8'));
  return cachedBaseSql;
}

export function applyMigrations(db: InstanceType<typeof DatabaseSync>): void {
  try {
    for (const sql of loadBaseMigrationSql()) {
      try {
        db.exec(sql);
      } catch {
        // Non-fatal: skip migrations that depend on partial state
      }
    }
  } catch {
    // Non-fatal: migrations are best-effort for the local shim
  }
}
