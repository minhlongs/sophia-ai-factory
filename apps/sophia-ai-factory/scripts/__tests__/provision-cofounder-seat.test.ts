import { describe, expect, it } from 'vitest';
import {
  buildCoFounderParitySql,
  buildGeoPassGuide,
  parseProvisionArgs,
  resolveProvisionOrg,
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
    expect(plan.sql).not.toContain('WHERE id IN (SELECT om.org_id');
    expect(plan.sql).not.toContain('COALESCE((SELECT om.org_id FROM org_members om');
    expect(plan.sql).toContain("SELECT lower(hex(randomblob(16))), 'cofounder-");
    expect(plan.sql).toContain('INSERT INTO org_members');
    expect(plan.sql).toContain('INSERT INTO subscriptions');
    expect(plan.sql).toContain('INSERT INTO user_mcu_balance');
    expect(plan.sql).toContain('current_period_end = NULL');
  });

  it('upgrades an explicitly supplied existing org in isolated mode without creating a duplicate org', () => {
    const parsed = parseProvisionArgs([
      '--email',
      'existing-owner@example.com',
      '--mode',
      'isolated',
      '--org-id',
      'existing-org-123',
      '--tier',
      'MASTER',
    ]);
    const plan = buildCoFounderParitySql(parsed);
    expect(plan.orgId).toBe('existing-org-123');
    expect(plan.orgMemberRole).toBe('owner');
    expect(plan.sql).not.toContain('INSERT INTO organizations');
    expect(plan.sql).toContain("UPDATE organizations SET plan = 'master'");
    expect(plan.sql).toContain("WHERE id = 'existing-org-123'");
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

  it('fails closed for ambiguous owners and missing explicit organizations', () => {
    expect(() => resolveProvisionOrg({
      mode: 'isolated',
      explicitOrgId: '',
      ownerOrgIds: ['org-a', 'org-b'],
      existingOrgIds: ['org-a', 'org-b'],
      generatedOrgId: 'cofounder-generated',
    })).toThrow(/AMBIGUOUS_OWNER_ORG/);

    expect(() => resolveProvisionOrg({
      mode: 'shared',
      explicitOrgId: 'missing-org',
      ownerOrgIds: [],
      existingOrgIds: [],
      generatedOrgId: 'cofounder-generated',
    })).toThrow(/ORG_NOT_FOUND/);
  });

  it('resolves one owner or a verified explicit organization only', () => {
    expect(resolveProvisionOrg({
      mode: 'isolated',
      explicitOrgId: '',
      ownerOrgIds: ['org-a'],
      existingOrgIds: ['org-a'],
      generatedOrgId: 'cofounder-generated',
    })).toBe('org-a');
    expect(() => resolveProvisionOrg({
      mode: 'isolated',
      explicitOrgId: 'org-b',
      ownerOrgIds: ['org-a', 'org-b'],
      existingOrgIds: ['org-a', 'org-b'],
      generatedOrgId: 'cofounder-generated',
    })).toThrow(/AMBIGUOUS_OWNER_ORG/);
    expect(resolveProvisionOrg({
      mode: 'isolated',
      explicitOrgId: 'org-b',
      ownerOrgIds: ['org-a', 'org-b'],
      existingOrgIds: ['org-a', 'org-b'],
      generatedOrgId: 'cofounder-generated',
      forceClaimOrg: true,
    })).toBe('org-b');
    expect(() => resolveProvisionOrg({
      mode: 'isolated',
      explicitOrgId: 'org-b',
      ownerOrgIds: ['org-a'],
      existingOrgIds: ['org-a', 'org-b'],
      generatedOrgId: 'cofounder-generated',
    })).toThrow(/ORG_NOT_AUTHORIZED/);
    expect(resolveProvisionOrg({
      mode: 'shared',
      explicitOrgId: 'org-b',
      ownerOrgIds: [],
      existingOrgIds: ['org-b'],
      generatedOrgId: 'cofounder-generated',
      explicitOrgMembership: true,
    })).toBe('org-b');
    expect(() => resolveProvisionOrg({
      mode: 'shared',
      explicitOrgId: 'org-b',
      ownerOrgIds: [],
      existingOrgIds: ['org-b'],
      generatedOrgId: 'cofounder-generated',
      explicitOrgMembership: false,
    })).toThrow(/ORG_NOT_AUTHORIZED/);
    expect(resolveProvisionOrg({
      mode: 'shared',
      explicitOrgId: 'org-b',
      ownerOrgIds: [],
      existingOrgIds: ['org-b'],
      generatedOrgId: 'cofounder-generated',
      explicitOrgMembership: false,
      forceClaimOrg: true,
    })).toBe('org-b');
  });
  it('prints VN geo-bypass pass issuance and redeem instructions', () => {
    const guide = buildGeoPassGuide('Co-Founder VN');
    expect(guide).toContain('/api/admin/geo-block/passes');
    expect(guide).toContain('"expiryDays":365');
    expect(guide).not.toContain('expiresInDays');
    expect(guide).toContain('/api/geo-bypass/redeem?token=...');
    expect(guide).toContain('sophia_geo_pass');
  });
});
