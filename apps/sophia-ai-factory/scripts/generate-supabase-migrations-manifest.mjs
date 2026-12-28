#!/usr/bin/env node
/**
 * generate-supabase-migrations-manifest.mjs
 *
 * Reads supabase/migrations/*.sql → writes
 * src/tree/admin/supabase-migrations-manifest.ts
 * with base64 content + SHA-256 hash.
 *
 * Run at deploy time (called by deploy-with-sha.sh).
 * Enables the admin Migration Console to list + copy pending migrations
 * without needing filesystem access at runtime (Cloudflare Workers edge).
 */

import fs from 'fs'
import path from 'path'
import { createHash } from 'crypto'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')

const migrationsDir = path.join(root, 'supabase', 'migrations')
const outFile = path.join(root, 'src', 'tree', 'admin', 'supabase-migrations-manifest.ts')
const raasFile = path.join(root, 'src', 'tree', 'admin', 'supabase-migrations-manifest-raas.ts')

function sha256(content) {
  return createHash('sha256').update(content, 'utf8').digest('hex')
}

function readRaasFilenames() {
  if (!fs.existsSync(raasFile)) return new Set()
  const raasContent = fs.readFileSync(raasFile, 'utf8')
  const matches = [...raasContent.matchAll(/"filename":\s*"([^"]+)"/g)]
  return new Set(matches.map((m) => m[1]))
}

const raasFilenames = readRaasFilenames()

const files = fs.readdirSync(migrationsDir)
  .filter((f) => f.endsWith('.sql'))
  .sort()

const entries = files
  .filter((filename) => !raasFilenames.has(filename))
  .map((filename) => {
    const fullPath = path.join(migrationsDir, filename)
    const content = fs.readFileSync(fullPath, 'utf8')
    return {
      filename,
      content_b64: Buffer.from(content, 'utf8').toString('base64'),
      sha256: sha256(content),
    }
  })

const serializedEntries = entries
  .map((entry) =>
    JSON.stringify(entry, null, 2)
      .split('\n')
      .map((line) => `  ${line}`)
      .join('\n')
  )
  .join(',\n')

const arrayBody = serializedEntries
  ? `${serializedEntries},\n  ...SUPABASE_MIGRATIONS_MANIFEST_RAAS,\n`
  : `  ...SUPABASE_MIGRATIONS_MANIFEST_RAAS,\n`

const ts = `/**
 * Supabase migrations manifest — AUTO-GENERATED at build time.
 * DO NOT edit manually. Run scripts/generate-supabase-migrations-manifest.mjs to regenerate.
 *
 * @module lib/admin/supabase-migrations-manifest
 */

import {
  SUPABASE_MIGRATIONS_MANIFEST_RAAS,
  type SupabaseMigrationEntry,
} from './supabase-migrations-manifest-raas'

export type { SupabaseMigrationEntry }

export const SUPABASE_MIGRATIONS_MANIFEST: SupabaseMigrationEntry[] = [
${arrayBody}]
`

// Ensure output dir exists
fs.mkdirSync(path.dirname(outFile), { recursive: true })
fs.writeFileSync(outFile, ts, 'utf8')

console.log(`[manifest] Generated ${entries.length} entries → ${path.relative(root, outFile)}`)
