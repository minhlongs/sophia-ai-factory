import { describe, expect, it, vi } from 'vitest';
import {
  purgeOrganizationData,
  type PurgeD1BindingLike,
  type PurgeR2BucketLike,
} from '../org-data-purge';

describe('purgeOrganizationData fail-closed schema safety', () => {
  it('rejects invalid organization IDs before touching D1 or R2', async () => {
    const prepare = vi.fn();
    const list = vi.fn();
    const del = vi.fn();

    const d1: PurgeD1BindingLike = { prepare };
    const r2Bucket: PurgeR2BucketLike = { list, delete: del };

    const result = await purgeOrganizationData({
      orgId: '../escape',
      requestedByUserId: 'usr_admin',
      d1,
      r2Bucket,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('INVALID_ORG_ID');
    }
    expect(prepare).not.toHaveBeenCalled();
    expect(list).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });

  it('fails closed without executing broken D1 SQL or partial R2 deletes', async () => {
    const prepare = vi.fn();
    const list = vi.fn();
    const del = vi.fn();

    const d1: PurgeD1BindingLike = { prepare };
    const r2Bucket: PurgeR2BucketLike = { list, delete: del };

    const result = await purgeOrganizationData({
      orgId: 'org_prod_123',
      requestedByUserId: 'usr_admin',
      d1,
      r2Bucket,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('ORG_PURGE_SCHEMA_UNSUPPORTED');
      expect(result.error.message).toContain('Failing closed');
    }
    expect(prepare).not.toHaveBeenCalled();
    expect(list).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });
});
