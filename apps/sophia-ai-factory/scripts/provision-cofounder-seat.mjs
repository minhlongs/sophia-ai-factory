#!/usr/bin/env node
/**
 * Idempotent Co-Founder / VIP Seat Parity Provisioning CLI.
 *
 * Synchronizes an existing Better Auth user across all required D1 tables:
 *   1. `user` (role, emailVerified = 1)
 *   2. `user_profiles` (role, subscription_tier — required by middleware verifyAdminRole)
 *   3. `organizations` + `org_members` (isolated owner workspace OR shared org admin)
 *   4. `subscriptions` (active plan/tier with NULL current_period_end — required by getUserTier)
 *   5. `user_mcu_balance` (minimum MCU credit floor)
 *
 * Also prints the 1-command VN Geo-Bypass Pass (`sophia_geo_pass`) minting guidance
 * for dynamic Vietnam residential/mobile IPs when `geo_block_vn_enabled = true`.
 *
 * Security: Zero hardcoded emails or secrets. Strict input validation & execFileSync only.
 */

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const VALID_TIERS = ['MASTER', 'ENTERPRISE', 'PREMIUM', 'BASIC'];
export const VALID_ROLES = ['admin', 'user'];
export const VALID_MODES = ['isolated', 'shared'];

const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const SAFE_ID_RE = /^[A-Za-z0-9_-]{3,80}$/;
const SAFE_DB_RE = /^[A-Za-z0-9_-]{3,64}$/;

export function escapeSqlLiteral(value) {
  return String(value).replace(/'/g, "''");
}

export function deterministicSeatHash(email, length = 16) {
  return createHash('sha256').update(email.toLowerCase()).digest('hex').slice(0, length);
}

export function parseProvisionArgs(argv) {
  const opts = {
    email: '',
    mode: 'isolated',
    orgId: '',
    orgName: '',
    tier: 'MASTER',
    role: 'admin',
    mcu: 500,
    db: 'sophia-raas-db',
    remote: false,
    dryRun: false,
    geoPassNote: true,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--remote') {
      opts.remote = true;
    } else if (arg === '--local') {
      opts.remote = false;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--no-geo-pass-note') {
      opts.geoPassNote = false;
    } else if (arg === '--email' && argv[i + 1]) {
      opts.email = argv[++i].trim().toLowerCase();
    } else if (arg === '--mode' && argv[i + 1]) {
      opts.mode = argv[++i].trim().toLowerCase();
    } else if (arg === '--org-id' && argv[i + 1]) {
      opts.orgId = argv[++i].trim();
    } else if (arg === '--org-name' && argv[i + 1]) {
      opts.orgName = argv[++i].trim();
    } else if (arg === '--tier' && argv[i + 1]) {
      opts.tier = argv[++i].trim().toUpperCase();
    } else if (arg === '--role' && argv[i + 1]) {
      opts.role = argv[++i].trim().toLowerCase();
    } else if (arg === '--mcu' && argv[i + 1]) {
      opts.mcu = Number.parseInt(argv[++i], 10);
    } else if (arg === '--db' && argv[i + 1]) {
      opts.db = argv[++i].trim();
    } else {
      throw new Error(`Unknown or incomplete argument: ${arg}`);
    }
  }
  return opts;
}

export function validateProvisionOptions(rawOpts) {
  const opts = { ...rawOpts };
  if (!opts.email || !EMAIL_RE.test(opts.email) || opts.email.length > 254) {
    throw new Error('INVALID_EMAIL: --email must be a valid email address');
  }
  if (!VALID_MODES.includes(opts.mode)) {
    throw new Error(`INVALID_MODE: --mode must be one of ${VALID_MODES.join(', ')}`);
  }
  if (!VALID_TIERS.includes(opts.tier)) {
    throw new Error(`INVALID_TIER: --tier must be one of ${VALID_TIERS.join(', ')}`);
  }
  if (!VALID_ROLES.includes(opts.role)) {
    throw new Error(`INVALID_ROLE: --role must be one of ${VALID_ROLES.join(', ')}`);
  }
  if (!Number.isInteger(opts.mcu) || opts.mcu < 0 || opts.mcu > 1_000_000) {
    throw new Error('INVALID_MCU: --mcu must be an integer between 0 and 1000000');
  }
  if (!SAFE_DB_RE.test(opts.db)) {
    throw new Error('INVALID_DB: --db contains unsupported characters');
  }
  if (opts.mode === 'shared') {
    if (!opts.orgId || !SAFE_ID_RE.test(opts.orgId)) {
      throw new Error('INVALID_ORG_ID: --mode shared requires a valid --org-id');
    }
  } else if (opts.orgId && !SAFE_ID_RE.test(opts.orgId)) {
    throw new Error('INVALID_ORG_ID: --org-id contains unsupported characters');
  }
  if (opts.orgName && opts.orgName.length > 80) {
    throw new Error('INVALID_ORG_NAME: --org-name must be <= 80 characters');
  }
  return opts;
}

export function resolveProvisionOrg({ mode, explicitOrgId, ownerOrgIds, existingOrgIds, generatedOrgId }) {
  if (explicitOrgId) {
    if (!existingOrgIds.includes(explicitOrgId)) {
      throw new Error(`ORG_NOT_FOUND: --org-id ${explicitOrgId} does not exist`);
    }
    return explicitOrgId;
  }
  if (mode !== 'isolated') return explicitOrgId;
  if (ownerOrgIds.length > 1) {
    throw new Error('AMBIGUOUS_OWNER_ORG: isolated mode found multiple owner organizations; provide --org-id');
  }
  return ownerOrgIds[0] ?? generatedOrgId;
}

export function buildOrgPreflightSql(email, orgId = '') {
  const emailSql = escapeSqlLiteral(email);
  const orgSql = orgId ? ` AND o.id = '${escapeSqlLiteral(orgId)}'` : '';
  return `SELECT o.id, CASE WHEN om.role = 'owner' THEN 1 ELSE 0 END AS is_owner\nFROM organizations o LEFT JOIN org_members om ON om.org_id = o.id LEFT JOIN user u ON u.id = om.user_id\nWHERE lower(u.email) = '${emailSql}'${orgSql};`;
}

export function buildCoFounderParitySql(rawOpts, resolvedOrgId = undefined) {
  const opts = validateProvisionOptions(rawOpts);
  const hash16 = deterministicSeatHash(opts.email, 16);
  const hash12 = hash16.slice(0, 12);
  const localPart = opts.email.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 32) || 'member';
  const explicitOrgId = Boolean(opts.orgId);
  const targetOrgId = resolvedOrgId ?? (explicitOrgId ? opts.orgId : `cofounder-${hash16}`);
  const targetOrgSlug = `cofounder-${hash12}`;
  const targetOrgName = opts.orgName || `Co-Founder Studio (${localPart})`;
  const targetOrgMemberRole = opts.mode === 'shared' ? 'admin' : 'owner';
  const targetSubId = `sub-cofounder-${hash16}`;
  const tierLower = opts.tier.toLowerCase();

  const emailSql = escapeSqlLiteral(opts.email);
  const roleSql = escapeSqlLiteral(opts.role);
  const tierSql = escapeSqlLiteral(opts.tier);
  const tierLowerSql = escapeSqlLiteral(tierLower);
  const orgIdSql = escapeSqlLiteral(targetOrgId);
  const orgSlugSql = escapeSqlLiteral(targetOrgSlug);
  const orgNameSql = escapeSqlLiteral(targetOrgName);
  const orgMemberRoleSql = escapeSqlLiteral(targetOrgMemberRole);
  const subIdSql = escapeSqlLiteral(targetSubId);
  const resolvedOrgExpr = `'${orgIdSql}'`;

  const statements = [
    `-- 1. Elevate Better Auth user record`,
    `UPDATE user SET role = '${roleSql}', emailVerified = 1, updatedAt = datetime('now') WHERE lower(email) = '${emailSql}';`,
    ``,
    `-- 2. Sync user_profiles (required by middleware verifyAdminRole)`,
    `INSERT INTO user_profiles (id, user_id, role, subscription_tier, updated_at)`,
    `SELECT lower(hex(randomblob(16))), u.id, '${roleSql}', '${tierSql}', datetime('now')`,
    `FROM user u WHERE lower(u.email) = '${emailSql}'`,
    `ON CONFLICT(user_id) DO UPDATE SET role = excluded.role, subscription_tier = excluded.subscription_tier, updated_at = datetime('now');`,
  ];

  if (opts.mode === 'isolated') {
    if (explicitOrgId) {
      statements.push(
        ``,
        `-- 3a. Upgrade explicitly targeted existing organization`,
        `UPDATE organizations SET plan = '${tierLowerSql}', updated_at = datetime('now') WHERE id = '${orgIdSql}';`,
      );
    } else {
      statements.push(
        ``,
        `-- 3a. Upgrade existing owner organization if present; otherwise provision isolated workspace`,
        `UPDATE organizations SET plan = '${tierLowerSql}', updated_at = datetime('now')`,
        `WHERE id IN (SELECT om.org_id FROM org_members om JOIN user u ON u.id = om.user_id WHERE lower(u.email) = '${emailSql}' AND om.role = 'owner');`,
        `INSERT INTO organizations (id, name, slug, plan, updated_at)`,
        `SELECT '${orgIdSql}', '${orgNameSql}', '${orgSlugSql}', '${tierLowerSql}', datetime('now')`,
        `WHERE EXISTS (SELECT 1 FROM user WHERE lower(email) = '${emailSql}')`,
        `  AND NOT EXISTS (SELECT 1 FROM org_members om JOIN user u ON u.id = om.user_id WHERE lower(u.email) = '${emailSql}' AND om.role = 'owner')`,
        `ON CONFLICT(id) DO UPDATE SET plan = excluded.plan, updated_at = datetime('now');`,
      );
    }
  }

  statements.push(
    ``,
    `-- 3b. Bind workspace membership (${targetOrgMemberRole})`,
    `INSERT INTO org_members (id, org_id, user_id, role)`,
    `SELECT lower(hex(randomblob(16))), ${resolvedOrgExpr}, u.id, '${orgMemberRoleSql}'`,
    `FROM user u WHERE lower(u.email) = '${emailSql}'`,
    `ON CONFLICT(org_id, user_id) DO UPDATE SET role = excluded.role;`,
    ``,
    `-- 4. Upsert active subscription with non-expiring parity (required by getUserTier)`,
    `INSERT INTO subscriptions (id, org_id, user_id, plan, tier, status, current_period_start, current_period_end, created_at, updated_at)`,
    `SELECT '${subIdSql}', ${resolvedOrgExpr}, u.id, '${tierLowerSql}', '${tierSql}', 'active', datetime('now'), NULL, datetime('now'), datetime('now')`,
    `FROM user u WHERE lower(u.email) = '${emailSql}'`,
    `ON CONFLICT(id) DO UPDATE SET org_id = excluded.org_id, plan = excluded.plan, tier = excluded.tier, status = 'active', current_period_end = NULL, created_at = datetime('now'), updated_at = datetime('now');`,
    ``,
    `-- 5. Ensure minimum MCU balance floor`,
    `INSERT INTO user_mcu_balance (user_id, credits_remaining, credits_total_purchased, credits_total_used, updated_at)`,
    `SELECT u.id, ${opts.mcu}, ${opts.mcu}, 0, strftime('%s','now')`,
    `FROM user u WHERE lower(u.email) = '${emailSql}'`,
    `ON CONFLICT(user_id) DO UPDATE SET credits_remaining = MAX(user_mcu_balance.credits_remaining, excluded.credits_remaining), credits_total_purchased = MAX(user_mcu_balance.credits_total_purchased, excluded.credits_total_purchased), updated_at = strftime('%s','now');`,
  );

  return {
    orgId: targetOrgId,
    orgMemberRole: targetOrgMemberRole,
    subscriptionId: targetSubId,
    sql: `${statements.join('\n')}\n`,
  };
}

export function buildGeoPassGuide(label) {
  const safeLabel = String(label || 'Co-Founder VN Dynamic IP').replace(/["\\]/g, '');
  return [
    'VN Geo-Bypass Pass (365-day revocable sophia_geo_pass cookie for dynamic VN IPs):',
    '  1. UI: Open https://aff.mekongmind.com/dashboard/admin/geo-block -> Issue Geo-Bypass Pass.',
    '  2. API (from an authenticated admin session cookie):',
    `     curl -s -X POST https://aff.mekongmind.com/api/admin/geo-block/passes \\`,
    `       -H "Content-Type: application/json" -H "Cookie: <ADMIN_SESSION_COOKIE>" \\`,
    `       -d '{"label":"${safeLabel}","expiryDays":365}'`,
    '  3. Send the returned redeemUrl (/api/geo-bypass/redeem?token=...) to the user.',
    '     Opening it once sets the HttpOnly sophia_geo_pass cookie on that browser/device.',
  ].join('\n');
}

function printUsage() {
  console.log(`Usage: node scripts/provision-cofounder-seat.mjs --email <email> [options]

Options:
  --email <email>          Required Better Auth user email
  --mode isolated|shared   Workspace mode (default: isolated; ambiguous owner orgs require --org-id)
  --org-id <id>            Existing org ID (required when --mode shared; live-validated when executing)
  --org-name <name>        Custom workspace name (isolated mode)
  --tier MASTER|ENTERPRISE|PREMIUM|BASIC (default: MASTER)
  --role admin|user        Platform role (default: admin)
  --mcu <int>              Minimum MCU balance floor (default: 500)
  --db <name>              D1 database name (default: sophia-raas-db)
  --remote                 Execute against remote Cloudflare D1
  --local                  Execute against local D1 (default)
  --dry-run                Print SQL & geo-pass guide without executing
  --no-geo-pass-note       Omit VN geo-bypass pass issuance instructions`);
}

function runCli(argv) {
  const parsed = parseProvisionArgs(argv);
  if (parsed.help) {
    printUsage();
    return;
  }
  const opts = validateProvisionOptions(parsed);
  let plan;

  if (opts.dryRun) {
    plan = buildCoFounderParitySql(opts);
    console.log(`# DRY RUN (${opts.remote ? 'remote' : 'local'} D1: ${opts.db})`);
    console.log('# Runtime organization existence/cardinality was not checked in dry-run mode.');
    console.log(`# Target: ${opts.email} | role=${opts.role} | tier=${opts.tier} | mode=${opts.mode} | org=${plan.orgId} | mcu>=${opts.mcu}\n`);
    console.log(plan.sql);
    if (opts.geoPassNote) {
      console.log(buildGeoPassGuide(`Co-Founder (${opts.email.split('@')[0]})`));
    }
    return;
  }

  const targetFlag = opts.remote ? '--remote' : '--local';
  const checkCmd = `SELECT id, email, role FROM user WHERE lower(email) = '${escapeSqlLiteral(opts.email)}' LIMIT 1;`;
  const checkRaw = execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', opts.db, targetFlag, '--json', '--command', checkCmd],
    { encoding: 'utf8' },
  );
  const checkJson = JSON.parse(checkRaw);
  const rows = Array.isArray(checkJson) ? checkJson[0]?.results ?? [] : [];
  if (rows.length === 0) {
    console.error(`[PRE-SIGNUP] No Better Auth user found for ${opts.email} in ${opts.db} (${opts.remote ? 'remote' : 'local'}).`);
    console.error('Ask the co-founder to register at https://aff.mekongmind.com/vi/signup first, then re-run this exact command.');
    process.exitCode = 2;
    return;
  }

  const existingOrgQuery = opts.orgId
    ? `SELECT id FROM organizations WHERE id = '${escapeSqlLiteral(opts.orgId)}' LIMIT 1;`
    : `SELECT o.id FROM organizations o JOIN org_members om ON om.org_id = o.id WHERE om.user_id = '${escapeSqlLiteral(rows[0].id)}' AND om.role = 'owner' ORDER BY o.id ASC;`;
  const orgRaw = execFileSync('npx', ['wrangler', 'd1', 'execute', opts.db, targetFlag, '--json', '--command', existingOrgQuery], { encoding: 'utf8' });
  const orgJson = JSON.parse(orgRaw);
  const orgRows = Array.isArray(orgJson) ? orgJson[0]?.results ?? [] : [];
  const orgIds = orgRows.map((row) => String(row.id));
  try {
    plan = buildCoFounderParitySql(opts, resolveProvisionOrg({
      mode: opts.mode,
      explicitOrgId: opts.orgId,
      ownerOrgIds: opts.orgId ? [] : orgIds,
      existingOrgIds: opts.orgId ? orgIds : [],
      generatedOrgId: `cofounder-${deterministicSeatHash(opts.email, 16)}`,
    }));
  } catch (error) {
    console.error(`[PRE-FLIGHT] ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
    return;
  }

  const workDir = mkdtempSync(join(tmpdir(), 'sophia-cofounder-'));
  const sqlFile = join(workDir, 'parity.sql');
  try {
    writeFileSync(sqlFile, plan.sql, 'utf8');
    execFileSync(
      'npx',
      ['wrangler', 'd1', 'execute', opts.db, targetFlag, '--file', sqlFile],
      { stdio: 'inherit' },
    );
    console.log(`\n[OK] Provisioned ${opts.email} (${opts.role} / ${opts.tier} / org=${plan.orgId} / mcu>=${opts.mcu}).`);
    if (opts.geoPassNote) {
      console.log(`\n${buildGeoPassGuide(`Co-Founder (${opts.email.split('@')[0]})`)}`);
    }
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  try {
    runCli(process.argv.slice(2));
  } catch (err) {
    console.error(`[ERROR] ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  }
}
