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
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const VALID_TIERS = ['MASTER', 'ENTERPRISE', 'PREMIUM', 'BASIC'];
export const VALID_ROLES = ['admin', 'user'];
export const VALID_MODES = ['isolated', 'shared'];
export const CANONICAL_CLOUDFLARE_ACCOUNT_ID = '7e2ca7477002f8a69e8535cf46817721';

const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const SAFE_ID_RE = /^[A-Za-z0-9_-]{3,80}$/;
const SAFE_DB_RE = /^[A-Za-z0-9_-]{3,64}$/;
const SAFE_ACCOUNT_ID_RE = /^[a-f0-9]{32}$/i;
const PROXY_ENV_KEYS = [
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'ALL_PROXY',
  'http_proxy',
  'https_proxy',
  'all_proxy',
];

export function buildCleanWranglerEnv(
  opts = {},
  baseEnv = process.env,
  hasWranglerOauthConfig = existsSync(join(homedir(), '.wrangler', 'config', 'default.toml')),
) {
  const env = { ...baseEnv };
  for (const key of PROXY_ENV_KEYS) {
    delete env[key];
  }
  const explicitAccountId = typeof opts.accountId === 'string' ? opts.accountId.trim() : '';
  if (explicitAccountId) {
    env.CLOUDFLARE_ACCOUNT_ID = explicitAccountId;
    return env;
  }
  if (opts.remote) {
    const existingAccountId = typeof env.CLOUDFLARE_ACCOUNT_ID === 'string' ? env.CLOUDFLARE_ACCOUNT_ID.trim() : '';
    if (existingAccountId && existingAccountId !== CANONICAL_CLOUDFLARE_ACCOUNT_ID) {
      delete env.CLOUDFLARE_ACCOUNT_ID;
      delete env.CLOUDFLARE_API_TOKEN;
    }
    if (!env.CLOUDFLARE_ACCOUNT_ID && !env.CLOUDFLARE_API_TOKEN && hasWranglerOauthConfig) {
      env.CLOUDFLARE_ACCOUNT_ID = CANONICAL_CLOUDFLARE_ACCOUNT_ID;
    }
  }
  return env;
}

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
    accountId: '',
    remote: false,
    dryRun: false,
    forceClaimOrg: false,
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
    } else if (arg === '--force-claim-org') {
      opts.forceClaimOrg = true;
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
    } else if (arg === '--account-id' && argv[i + 1]) {
      opts.accountId = argv[++i].trim();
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
  if (opts.accountId && !SAFE_ACCOUNT_ID_RE.test(opts.accountId)) {
    throw new Error('INVALID_ACCOUNT_ID: --account-id must be a 32-char hex Cloudflare account ID');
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

export function resolveProvisionOrg({
  mode,
  explicitOrgId,
  ownerOrgIds,
  existingOrgIds,
  generatedOrgId,
  explicitOrgMembership = false,
  forceClaimOrg = false,
}) {
  if (explicitOrgId) {
    if (!existingOrgIds.includes(explicitOrgId)) {
      throw new Error(`ORG_NOT_FOUND: --org-id ${explicitOrgId} does not exist`);
    }
    const isOwner = ownerOrgIds.includes(explicitOrgId);
    const authorized = forceClaimOrg || isOwner || (mode === 'shared' && explicitOrgMembership);
    if (!authorized) {
      throw new Error(
        `ORG_NOT_AUTHORIZED: ${explicitOrgId} is not owned by the target user; pass --force-claim-org only after explicit operator verification`,
      );
    }
    if (ownerOrgIds.length > 1 && !forceClaimOrg) {
      throw new Error(
        `AMBIGUOUS_OWNER_ORG: user owns multiple organizations (${ownerOrgIds.join(', ')}); pass --force-claim-org after explicit operator verification to claim ${explicitOrgId}`,
      );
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
  return `SELECT o.id, CASE WHEN EXISTS (SELECT 1 FROM org_members om JOIN user u ON u.id = om.user_id WHERE om.org_id = o.id AND om.role = 'owner' AND lower(u.email) = '${emailSql}') THEN 1 ELSE 0 END AS is_owner, CASE WHEN EXISTS (SELECT 1 FROM org_members om JOIN user u ON u.id = om.user_id WHERE om.org_id = o.id AND lower(u.email) = '${emailSql}') THEN 1 ELSE 0 END AS is_member, (SELECT COUNT(*) FROM org_members om WHERE om.org_id = o.id AND om.role = 'owner') AS owner_count FROM organizations o WHERE 1 = 1${orgSql};`;
}

export function buildCoFounderParitySql(rawOpts, resolvedOrgId = undefined, meta = {}) {
  const opts = validateProvisionOptions(rawOpts);
  const hash16 = deterministicSeatHash(opts.email, 16);
  const hash12 = hash16.slice(0, 12);
  const localPart = opts.email.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 32) || 'member';
  const explicitOrgId = Boolean(opts.orgId);
  const generatedOrgId = `cofounder-${hash16}`;
  const targetOrgId = resolvedOrgId ?? (explicitOrgId ? opts.orgId : generatedOrgId);
  const targetOrgExists =
    explicitOrgId ||
    meta.orgExists === true ||
    (Boolean(resolvedOrgId) && resolvedOrgId !== generatedOrgId);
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
    if (targetOrgExists) {
      statements.push(
        ``,
        `-- 3a. Upgrade the single resolved existing organization`,
        `UPDATE organizations SET plan = '${tierLowerSql}', updated_at = datetime('now') WHERE id = '${orgIdSql}';`,
      );
    } else {
      statements.push(
        ``,
        `-- 3a. Provision the single resolved isolated workspace`,
        `INSERT INTO organizations (id, name, slug, plan, updated_at)`,
        `SELECT '${orgIdSql}', '${orgNameSql}', '${orgSlugSql}', '${tierLowerSql}', datetime('now')`,
        `WHERE EXISTS (SELECT 1 FROM user WHERE lower(email) = '${emailSql}')`,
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
    '  1. UI: Open https://aff.mekongmind.com/vi/admin/geo-block -> Issue Geo-Bypass Pass.',
    '  2. API (from an authenticated admin session cookie + CSRF header + admin_challenge_token):',
    `     curl -s -X POST https://aff.mekongmind.com/api/admin/geo-block/passes \\`,
    `       -H "Content-Type: application/json" -H "x-csrf-token: <CSRF_TOKEN>" \\`,
    `       -H "Cookie: <ADMIN_SESSION_COOKIE>; admin_challenge_token=<ADMIN_CHALLENGE_TOKEN>" \\`,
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
  --dry-run                Print resolved SQL & geo-pass guide without executing
  --force-claim-org        Allow explicit --org-id without existing membership (operator-verified only)
  --no-geo-pass-note       Omit VN geo-bypass pass issuance instructions`);
}

function queryD1Rows(dbName, targetFlag, sql, wranglerEnv) {
  const raw = execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', dbName, targetFlag, '--json', '--command', sql],
    { encoding: 'utf8', env: wranglerEnv },
  );
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed[0]?.results ?? [] : [];
}

export function preflightProvision(opts, targetFlag, { requireUser = false } = {}) {
  const wranglerEnv = buildCleanWranglerEnv(opts);
  const userRows = queryD1Rows(
    opts.db,
    targetFlag,
    `SELECT id, email, role FROM user WHERE lower(email) = '${escapeSqlLiteral(opts.email)}' LIMIT 1;`,
    wranglerEnv,
  );
  const user = userRows[0] ?? null;
  if (!user && requireUser) {
    const error = new Error('PRE_SIGNUP_USER_NOT_FOUND');
    error.code = 'PRE_SIGNUP_USER_NOT_FOUND';
    throw error;
  }

  const ownerRows = user
    ? queryD1Rows(
        opts.db,
        targetFlag,
        `SELECT o.id FROM organizations o JOIN org_members om ON om.org_id = o.id WHERE om.user_id = '${escapeSqlLiteral(user.id)}' AND om.role = 'owner' ORDER BY o.id ASC;`,
        wranglerEnv,
      )
    : [];
  const ownerOrgIds = ownerRows.map((row) => String(row.id));

  let orgRows = [];
  if (opts.orgId) {
    orgRows = queryD1Rows(opts.db, targetFlag, buildOrgPreflightSql(opts.email, opts.orgId), wranglerEnv);
  } else if (user) {
    orgRows = ownerRows;
  }

  const explicitRow = opts.orgId ? orgRows.find((row) => row.id === opts.orgId) : undefined;
  const existingOrgIds = opts.orgId ? (explicitRow ? [opts.orgId] : []) : [];
  const resolved = resolveProvisionOrg({
    mode: opts.mode,
    explicitOrgId: opts.orgId,
    ownerOrgIds,
    existingOrgIds,
    generatedOrgId: `cofounder-${deterministicSeatHash(opts.email, 16)}`,
    explicitOrgMembership: explicitRow?.is_member === 1,
    forceClaimOrg: opts.forceClaimOrg,
  });
  const orgExists = opts.orgId
    ? true
    : resolved !== `cofounder-${deterministicSeatHash(opts.email, 16)}`;
  return { user, resolvedOrgId: resolved, orgExists };
}

function runCli(argv) {
  const parsed = parseProvisionArgs(argv);
  if (parsed.help) {
    printUsage();
    return;
  }
  const opts = validateProvisionOptions(parsed);
  let plan;

  const targetFlag = opts.remote ? '--remote' : '--local';

  if (opts.dryRun) {
    try {
      const preflight = preflightProvision(opts, targetFlag, { requireUser: false });
      plan = buildCoFounderParitySql(opts, preflight.resolvedOrgId, { orgExists: preflight.orgExists });
      console.log(`# DRY RUN (${opts.remote ? 'remote' : 'local'} D1: ${opts.db})`);
      console.log('# Preflight read-only organization resolution was applied to this SQL.');
      if (!preflight.user) console.log('# WARNING: No Better Auth user found; organization insert will affect 0 rows until signup.');
      console.log(`# Target: ${opts.email} | role=${opts.role} | tier=${opts.tier} | mode=${opts.mode} | org=${plan.orgId} | mcu>=${opts.mcu}\n`);
      console.log(plan.sql);
      if (opts.geoPassNote) {
        console.log(buildGeoPassGuide(`Co-Founder (${opts.email.split('@')[0]})`));
      }
    } catch (error) {
      if (error?.code === 'PRE_SIGNUP_USER_NOT_FOUND') {
        console.error(`[PRE-SIGNUP] No Better Auth user found for ${opts.email} in ${opts.db} (${opts.remote ? 'remote' : 'local'}).`);
      } else {
        console.error(`[PRE-FLIGHT] ${error instanceof Error ? error.message : String(error)}`);
      }
      process.exitCode = 2;
    }
    return;
  }

  try {
    const preflight = preflightProvision(opts, targetFlag, { requireUser: true });
    plan = buildCoFounderParitySql(opts, preflight.resolvedOrgId, { orgExists: preflight.orgExists });
  } catch (error) {
    if (error?.code === 'PRE_SIGNUP_USER_NOT_FOUND') {
      console.error(`[PRE-SIGNUP] No Better Auth user found for ${opts.email} in ${opts.db} (${opts.remote ? 'remote' : 'local'}).`);
      console.error('Ask the co-founder to register at https://aff.mekongmind.com/vi/signup first, then re-run this exact command.');
    } else {
      console.error(`[PRE-FLIGHT] ${error instanceof Error ? error.message : String(error)}`);
    }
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
      { stdio: 'inherit', env: buildCleanWranglerEnv(opts) },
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
