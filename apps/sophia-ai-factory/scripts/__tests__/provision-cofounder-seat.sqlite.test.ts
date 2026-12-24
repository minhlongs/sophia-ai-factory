import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import {
  buildCoFounderParitySql,
  buildOrgPreflightSql,
  parseProvisionArgs,
  resolveProvisionOrg,
} from '../provision-cofounder-seat.mjs';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as {
  DatabaseSync: new (path: string) => {
    exec(sql: string): void;
    prepare(sql: string): { get(...params: unknown[]): unknown; all(...params: unknown[]): unknown[] };
    close(): void;
  };
};

const SCHEMA = `
  CREATE TABLE user (id TEXT PRIMARY KEY, email TEXT, role TEXT, emailVerified INTEGER, updatedAt TEXT);
  CREATE TABLE user_profiles (id TEXT PRIMARY KEY, user_id TEXT UNIQUE, role TEXT, subscription_tier TEXT, updated_at TEXT);
  CREATE TABLE organizations (id TEXT PRIMARY KEY, name TEXT, slug TEXT UNIQUE, plan TEXT, updated_at TEXT);
  CREATE TABLE org_members (id TEXT PRIMARY KEY, org_id TEXT, user_id TEXT, role TEXT, UNIQUE(org_id, user_id));
  CREATE TABLE subscriptions (id TEXT PRIMARY KEY, org_id TEXT, user_id TEXT, plan TEXT, tier TEXT, status TEXT, current_period_start TEXT, current_period_end TEXT, created_at TEXT, updated_at TEXT);
  CREATE TABLE user_mcu_balance (user_id TEXT PRIMARY KEY, credits_remaining INTEGER, credits_total_purchased INTEGER, credits_total_used INTEGER, updated_at TEXT);
`;

function fixture() {
  const db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);
  db.exec("INSERT INTO user(id,email,role,emailVerified,updatedAt) VALUES ('u1','founder@example.com','user',0,'2026-01-01')");
  return db;
}

const opts = (extra: string[] = []) => parseProvisionArgs(['--email', 'founder@example.com', ...extra]);
const rows = <T>(db: InstanceType<typeof DatabaseSync>, sql: string) => db.prepare(sql).all() as T[];

describe('provision-cofounder-seat SQLite integration', () => {
  it('S1 provisions a generated isolated workspace and is idempotent with MCU floor', () => {
    const db = fixture();
    const plan = buildCoFounderParitySql(opts());
    db.exec(plan.sql);
    expect(rows<{ id: string; plan: string }>(db, 'SELECT id, plan FROM organizations')).toEqual([{ id: plan.orgId, plan: 'master' }]);
    expect(rows(db, "SELECT org_id, role FROM org_members WHERE user_id='u1'")).toEqual([{ org_id: plan.orgId, role: 'owner' }]);
    expect(rows(db, 'SELECT org_id, plan, tier, status, current_period_end FROM subscriptions')).toEqual([{ org_id: plan.orgId, plan: 'master', tier: 'MASTER', status: 'active', current_period_end: null }]);
    expect(rows(db, "SELECT role, subscription_tier FROM user_profiles WHERE user_id='u1'")).toEqual([{ role: 'admin', subscription_tier: 'MASTER' }]);
    expect(rows(db, 'SELECT credits_remaining, credits_total_purchased FROM user_mcu_balance')).toEqual([{ credits_remaining: 500, credits_total_purchased: 500 }]);
    db.exec("UPDATE user_mcu_balance SET credits_remaining=900, credits_total_purchased=900");
    db.exec(plan.sql);
    expect(rows(db, 'SELECT credits_remaining, credits_total_purchased FROM user_mcu_balance')).toEqual([{ credits_remaining: 900, credits_total_purchased: 900 }]);
    expect(rows<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM organizations')[0].n).toBe(1);
    expect(rows<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM subscriptions')[0].n).toBe(1);
    db.close();
  });

  it('S2 upgrades an existing single owner organization without creating a duplicate', () => {
    const db = fixture();
    db.exec("INSERT INTO organizations(id,name,slug,plan) VALUES ('org-a','Own','own','free')");
    db.exec("INSERT INTO org_members(id,org_id,user_id,role) VALUES ('m1','org-a','u1','owner')");
    const resolved = resolveProvisionOrg({ mode: 'isolated', explicitOrgId: '', ownerOrgIds: ['org-a'], existingOrgIds: [], generatedOrgId: 'cofounder-gen' });
    expect(resolved).toBe('org-a');
    db.exec(buildCoFounderParitySql(opts(), resolved, { orgExists: true }).sql);
    expect(rows(db, 'SELECT id, plan FROM organizations')).toEqual([{ id: 'org-a', plan: 'master' }]);
    expect(rows(db, "SELECT org_id, role FROM org_members WHERE user_id='u1'")).toEqual([{ org_id: 'org-a', role: 'owner' }]);
    db.close();
  });

  it('S3 updates only the resolved organization and fails closed on ambiguous owners', () => {
    const db = fixture();
    db.exec("INSERT INTO organizations(id,name,slug,plan) VALUES ('org-a','A','a','free'),('org-b','B','b','free')");
    db.exec("INSERT INTO org_members(id,org_id,user_id,role) VALUES ('m1','org-a','u1','owner'),('m2','org-b','u1','owner')");
    expect(() => resolveProvisionOrg({ mode: 'isolated', explicitOrgId: '', ownerOrgIds: ['org-a', 'org-b'], existingOrgIds: [], generatedOrgId: 'cofounder-gen' })).toThrow(/AMBIGUOUS_OWNER_ORG/);
    db.exec(buildCoFounderParitySql(opts(), 'org-a', { orgExists: true }).sql);
    expect(rows(db, 'SELECT id, plan FROM organizations ORDER BY id')).toEqual([{ id: 'org-a', plan: 'master' }, { id: 'org-b', plan: 'free' }]);
    db.close();
  });

  it('S4 authorizes explicit isolated org by ownership and rejects another owner org', () => {
    const db = fixture();
    db.exec("INSERT INTO organizations(id,name,slug,plan) VALUES ('org-a','A','a','free'),('org-b','B','b','free')");
    db.exec("INSERT INTO org_members(id,org_id,user_id,role) VALUES ('m1','org-a','u1','owner'),('m2','org-b','u2','owner')");
    const preflight = db.prepare(buildOrgPreflightSql('founder@example.com', 'org-a')).get() as { id: string; is_owner: number; is_member: number };
    expect(preflight).toMatchObject({ id: 'org-a', is_owner: 1, is_member: 1 });
    expect(resolveProvisionOrg({ mode: 'isolated', explicitOrgId: 'org-a', ownerOrgIds: ['org-a'], existingOrgIds: ['org-a'], generatedOrgId: 'g' })).toBe('org-a');
    expect(() => resolveProvisionOrg({ mode: 'isolated', explicitOrgId: 'org-b', ownerOrgIds: [], existingOrgIds: ['org-a', 'org-b'], generatedOrgId: 'g' })).toThrow(/ORG_NOT_AUTHORIZED/);
    db.close();
  });

  it('S5 binds shared membership as admin only after authorization', () => {
    const db = fixture();
    db.exec("INSERT INTO organizations(id,name,slug,plan) VALUES ('org-shared','Shared','shared','enterprise')");
    db.exec("INSERT INTO org_members(id,org_id,user_id,role) VALUES ('m1','org-shared','u2','owner')");
    expect(() => resolveProvisionOrg({ mode: 'shared', explicitOrgId: 'org-shared', ownerOrgIds: [], existingOrgIds: ['org-shared'], generatedOrgId: 'g', explicitOrgMembership: false })).toThrow(/ORG_NOT_AUTHORIZED/);
    const resolved = resolveProvisionOrg({ mode: 'shared', explicitOrgId: 'org-shared', ownerOrgIds: [], existingOrgIds: ['org-shared'], generatedOrgId: 'g', explicitOrgMembership: false, forceClaimOrg: true });
    db.exec(buildCoFounderParitySql(opts(['--mode', 'shared', '--org-id', 'org-shared', '--force-claim-org']), resolved, { orgExists: true }).sql);
    expect(rows(db, "SELECT org_id, role FROM org_members WHERE user_id='u1'")).toEqual([{ org_id: 'org-shared', role: 'admin' }]);
    expect(rows<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM organizations')[0].n).toBe(1);
    db.close();
  });
});
