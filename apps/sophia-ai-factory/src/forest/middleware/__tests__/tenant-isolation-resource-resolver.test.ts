import { describe, it, expect } from 'vitest';
import type { NextRequest } from 'next/server';
import { extractResourceInfo } from '../tenant-isolation-resource-resolver';

const dummyRequest = {} as NextRequest;

describe('extractResourceInfo', () => {
  it('extracts resource type and sanitized ID for all configured API prefixes', () => {
    expect(extractResourceInfo('/api/v1/usage/evt-123', 'GET', dummyRequest)).toEqual({
      resourceType: 'usage_event',
      resourceId: 'evt-123',
    });

    expect(extractResourceInfo('/api/admin/licenses/lic_abc', 'DELETE', dummyRequest)).toEqual({
      resourceType: 'license',
      resourceId: 'lic_abc',
    });

    expect(
      extractResourceInfo('/api/admin/usage/reconciliation/job-42', 'POST', dummyRequest),
    ).toEqual({
      resourceType: 'reconciliation_job',
      resourceId: 'job-42',
    });

    expect(extractResourceInfo('/api/user/audit-logs/log:99', 'GET', dummyRequest)).toEqual({
      resourceType: 'audit_log',
      resourceId: 'log:99',
    });

    expect(extractResourceInfo('/api/usage/sum-77', 'GET', dummyRequest)).toEqual({
      resourceType: 'usage_summary',
      resourceId: 'sum-77',
    });
  });

  it('strips leading /en/ and /vi/ locale prefixes before matching', () => {
    expect(extractResourceInfo('/en/api/v1/usage/evt-en', 'GET', dummyRequest)).toEqual({
      resourceType: 'usage_event',
      resourceId: 'evt-en',
    });

    expect(extractResourceInfo('/vi/api/admin/licenses/lic-vi', 'GET', dummyRequest)).toEqual({
      resourceType: 'license',
      resourceId: 'lic-vi',
    });
  });

  it('sanitizes resource IDs and returns null when ID exceeds 100 chars or is empty', () => {
    expect(extractResourceInfo('/api/v1/usage/evt$123!', 'GET', dummyRequest)).toEqual({
      resourceType: 'usage_event',
      resourceId: 'evt123',
    });

    const tooLongId = 'a'.repeat(101);
    expect(extractResourceInfo(`/api/v1/usage/${tooLongId}`, 'GET', dummyRequest)).toEqual({
      resourceType: 'usage_event',
      resourceId: null,
    });

    expect(extractResourceInfo('/api/v1/usage/', 'GET', dummyRequest)).toEqual({
      resourceType: 'usage_event',
      resourceId: null,
    });
  });

  it('resolves GET collection endpoints without trailing ID and blocks non-GET collection access as unknown', () => {
    expect(extractResourceInfo('/api/v1/usage', 'GET', dummyRequest)).toEqual({
      resourceType: 'usage_event',
      resourceId: null,
    });

    expect(extractResourceInfo('/vi/api/admin/licenses', 'GET', dummyRequest)).toEqual({
      resourceType: 'license',
      resourceId: null,
    });

    expect(extractResourceInfo('/api/v1/usage', 'POST', dummyRequest)).toEqual({
      resourceType: 'unknown',
      resourceId: null,
    });

    expect(extractResourceInfo('/api/admin/licenses', 'DELETE', dummyRequest)).toEqual({
      resourceType: 'unknown',
      resourceId: null,
    });
  });

  it('returns unknown for unmatched paths', () => {
    expect(extractResourceInfo('/api/health', 'GET', dummyRequest)).toEqual({
      resourceType: 'unknown',
      resourceId: null,
    });
  });
});
