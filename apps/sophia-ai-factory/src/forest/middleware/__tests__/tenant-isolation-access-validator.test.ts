import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockCreateServerClient, mockLoggerWarn, mockLoggerError } = vi.hoisted(() => ({
  mockCreateServerClient: vi.fn(),
  mockLoggerWarn: vi.fn(),
  mockLoggerError: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: mockCreateServerClient,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    warn: mockLoggerWarn,
    error: mockLoggerError,
    info: vi.fn(),
    debug: vi.fn(),
  },
}));

import { validateResourceAccess } from '../tenant-isolation-access-validator';

type QueryResult = { data: Record<string, unknown> | null; error: unknown };

function createMockDb(tableResponses: Record<string, QueryResult>) {
  const from = vi.fn((table: string) => {
    const single = vi.fn().mockResolvedValue(tableResponses[table] ?? { data: null, error: null });
    const eq = vi.fn(() => ({ single }));
    const select = vi.fn(() => ({ eq }));
    return { select };
  });
  return { from };
}

describe('validateResourceAccess', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ['usage_event', 'usage_events', 'user_id', 'id'],
    ['license', 'raas_licenses', 'created_by', 'nonce'],
    ['reconciliation_job', 'raas_licenses', 'created_by', 'id'],
    ['audit_log', 'raas_audit_logs', 'user_id', 'id'],
  ])(
    'validates single-table ownership for %s (allow match, deny mismatch, deny not found, allow null id)',
    async (resourceType, table, ownerColumn, _idColumn) => {
      const dbNull = createMockDb({});
      mockCreateServerClient.mockReturnValueOnce(dbNull);
      await expect(validateResourceAccess('agency-1', resourceType, null)).resolves.toBe(true);
      expect(dbNull.from).not.toHaveBeenCalled();

      const dbMatch = createMockDb({
        [table]: { data: { [ownerColumn]: 'agency-1' }, error: null },
      });
      mockCreateServerClient.mockReturnValueOnce(dbMatch);
      await expect(validateResourceAccess('agency-1', resourceType, 'res-1')).resolves.toBe(true);

      const dbMismatch = createMockDb({
        [table]: { data: { [ownerColumn]: 'agency-other' }, error: null },
      });
      mockCreateServerClient.mockReturnValueOnce(dbMismatch);
      await expect(validateResourceAccess('agency-1', resourceType, 'res-1')).resolves.toBe(false);

      const dbMissing = createMockDb({
        [table]: { data: null, error: { message: 'not found' } },
      });
      mockCreateServerClient.mockReturnValueOnce(dbMissing);
      await expect(validateResourceAccess('agency-1', resourceType, 'res-404')).resolves.toBe(
        false,
      );
      expect(mockLoggerWarn).toHaveBeenCalled();
    },
  );

  it('validates usage_summary across daily and hourly tables and allows null resourceId', async () => {
    const dbNull = createMockDb({});
    mockCreateServerClient.mockReturnValueOnce(dbNull);
    await expect(validateResourceAccess('agency-1', 'usage_summary', null)).resolves.toBe(true);
    expect(dbNull.from).not.toHaveBeenCalled();

    // Found in daily summaries (match)
    mockCreateServerClient.mockReturnValueOnce(
      createMockDb({
        usage_daily_summaries: { data: { tenant_id: 'agency-1' }, error: null },
      }),
    );
    await expect(validateResourceAccess('agency-1', 'usage_summary', 'sum-1')).resolves.toBe(true);

    // Found in daily summaries (mismatch)
    mockCreateServerClient.mockReturnValueOnce(
      createMockDb({
        usage_daily_summaries: { data: { tenant_id: 'agency-2' }, error: null },
      }),
    );
    await expect(validateResourceAccess('agency-1', 'usage_summary', 'sum-1')).resolves.toBe(false);

    // Falls back to hourly summaries (match)
    mockCreateServerClient.mockReturnValueOnce(
      createMockDb({
        usage_daily_summaries: { data: null, error: { message: 'missing' } },
        usage_hourly_summaries: { data: { tenant_id: 'agency-1' }, error: null },
      }),
    );
    await expect(validateResourceAccess('agency-1', 'usage_summary', 'sum-2')).resolves.toBe(true);

    // Not found in either table
    mockCreateServerClient.mockReturnValueOnce(
      createMockDb({
        usage_daily_summaries: { data: null, error: null },
        usage_hourly_summaries: { data: null, error: { message: 'missing' } },
      }),
    );
    await expect(validateResourceAccess('agency-1', 'usage_summary', 'sum-404')).resolves.toBe(
      false,
    );
    expect(mockLoggerWarn).toHaveBeenCalledWith('[Tenant Isolation] Usage summary not found', {
      resourceId: 'sum-404',
      agencyId: 'agency-1',
    });
  });

  it('denies unknown resource types and Object.prototype keys even when resourceId is null', async () => {
    for (const key of ['unknown_type', 'toString', 'constructor', 'valueOf', '__proto__']) {
      mockCreateServerClient.mockReturnValueOnce(createMockDb({}));
      await expect(validateResourceAccess('agency-1', key, null)).resolves.toBe(false);

      mockCreateServerClient.mockReturnValueOnce(createMockDb({}));
      await expect(validateResourceAccess('agency-1', key, 'res-1')).resolves.toBe(false);
    }

    expect(mockLoggerWarn).toHaveBeenCalledWith(
      '[Tenant Isolation] Unknown resource type access blocked',
      { resourceType: 'toString', agencyId: 'agency-1' },
    );
  });

  it('returns false and logs error when an exception is thrown', async () => {
    mockCreateServerClient.mockImplementationOnce(() => {
      throw new Error('DB connection failed');
    });
    await expect(validateResourceAccess('agency-1', 'usage_event', 'evt-1')).resolves.toBe(false);
    expect(mockLoggerError).toHaveBeenCalledWith(
      '[Tenant Isolation] Error validating resource access',
      expect.any(Error),
    );

    mockCreateServerClient.mockImplementationOnce(() => {
      throw 'string-failure';
    });
    await expect(validateResourceAccess('agency-1', 'usage_event', 'evt-1')).resolves.toBe(false);
    expect(mockLoggerError).toHaveBeenLastCalledWith(
      '[Tenant Isolation] Error validating resource access',
      expect.objectContaining({ message: 'string-failure' }),
    );
  });
});
