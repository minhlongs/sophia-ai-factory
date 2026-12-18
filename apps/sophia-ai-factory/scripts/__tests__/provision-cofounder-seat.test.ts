import { describe, expect, it } from 'vitest';
import {
  buildCoFounderParitySql,
  buildGeoPassGuide,
  parseProvisionArgs,
  validateProvisionOptions,
} from '../provision-cofounder-seat.mjs';

describe('provision-cofounder-seat.mjs', () => {
  it('parses CLI defaults and generates idempotent isolated-mode SQL across all 5 D1 tables', () => {
    const parsed = parseProvisionArgs([
      '--email',
      'CoFounder@Example.COM',
      '--remote',
      '--dry-run',
    ]);
    expect(parsed.email).toBe('cofounder@example.com');
    expect(parsed.mode).toBe('isolated');
    expect(parsed.tier).toBe('MASTER');
    expect(parsed.role).toBe('admin');
    expect(parsed.mcu).toBe(500);
    expect(parsed.remote).toBe(true);
    expect(parsed.dryRun).toBe(true);

    const plan = buildCoFounderParitySql(parsed);
    expect(plan.orgMemberRole).toBe('owner');
    expect(plan.orgId).toMatch(/^cofounder-[0-9a-f]{16}$/);
    expect(plan.sql).toContain("UPDATE user SET role = 'admin', emailVerified = 1");
    expect(plan.sql).toContain('INSERT INTO user_profiles');
    expect(plan.sql).toContain('INSERT INTO organizations');
    expect(plan.sql).toContain('INSERT INTO org_members');
    expect(plan.sql).toContain('INSERT INTO subscriptions');
    expect(plan.sql).toContain('INSERT INTO user_mcu_balance');
    expect(plan.sql).toContain('current_period_end = NULL');
  });

  it('supports shared-mode workspace binding without creating a new organization', () => {
    const parsed = parseProvisionArgs([
      '--email',
      'partner@example.com',
      '--mode',
      'shared',
      '--org-id',
      '2f9b6ad2-5ee6-4e2f-86da-f1c4cc44996e',
      '--tier',
      'ENTERPRISE',
      '--mcu',
      '1000',
    ]);
    const plan = buildCoFounderParitySql(parsed);
    expect(plan.orgId).toBe('2f9b6ad2-5ee6-4e2f-86da-f1c4cc44996e');
    expect(plan.orgMemberRole).toBe('admin');
    expect(plan.sql).not.toContain('INSERT INTO organizations');
    expect(plan.sql).toContain("'2f9b6ad2-5ee6-4e2f-86da-f1c4cc44996e'");
    expect(plan.sql).toContain("'ENTERPRISE'");
    expect(plan.sql).toContain('1000');
  });

  it('rejects invalid email, tier, role, or shared mode missing --org-id', () => {
    expect(() =>
      validateProvisionOptions(parseProvisionArgs(['--email', 'not-an-email'])),
    ).toThrow(/INVALID_EMAIL/);

    expect(() =>
      validateProvisionOptions(
        parseProvisionArgs(['--email', 'valid@example.com', '--tier', 'PLATINUM']),
      ),
    ).toThrow(/INVALID_TIER/);

    expect(() =>
      validateProvisionOptions(
        parseProvisionArgs(['--email', 'valid@example.com', '--mode', 'shared']),
      ),
    ).toThrow(/INVALID_ORG_ID/);
  });

  it('prints VN geo-bypass pass issuance and redeem instructions', () => {
    const guide = buildGeoPassGuide('Co-Founder VN');
    expect(guide).toContain('/api/admin/geo-block/passes');
    expect(guide).toContain('/api/geo-bypass/redeem?token=...');
    expect(guide).toContain('sophia_geo_pass');
  });
});
