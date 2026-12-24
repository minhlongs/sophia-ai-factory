import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { computeContentHash } from '@/seed/security/crypto-utils';
import { runHashChainVerification } from '../verify-hash-chain-runner';

const mockRecordCronRun = vi.hoisted(() => vi.fn());
const mockFinishCheckIn = vi.hoisted(() => vi.fn());
const mockFailCheckIn = vi.hoisted(() => vi.fn());

vi.mock('@/land/cron/run-tracker', () => ({
  recordCronRun: mockRecordCronRun,
}));

vi.mock('@/seed/observability/cron-check-in', () => ({
  finishCronCheckIn: mockFinishCheckIn,
  failCronCheckIn: mockFailCheckIn,
}));

function makeMockD1(
  rows: Record<string, unknown>[],
  anchorContentHash: string | null = null,
): D1Database {
  const all = vi.fn().mockResolvedValue({ results: rows });
  const first = vi
    .fn()
    .mockResolvedValue(anchorContentHash ? { content_hash: anchorContentHash } : null);
  const bind = vi.fn().mockReturnValue({ all, first });
  const prepare = vi.fn().mockReturnValue({ bind });
  return { prepare } as unknown as D1Database;
}

describe('runHashChainVerification (pure edge D1)', () => {
  const originalWebhook = process.env.SLACK_OPS_WEBHOOK_URL;
  const cronCtx = { checkInId: 'ci-1' } as unknown as Parameters<typeof runHashChainVerification>[1];

  beforeEach(() => {
    vi.clearAllMocks();
    mockRecordCronRun.mockResolvedValue(undefined);
    delete process.env.SLACK_OPS_WEBHOOK_URL;
  });

  afterEach(() => {
    if (originalWebhook === undefined) {
      delete process.env.SLACK_OPS_WEBHOOK_URL;
    } else {
      process.env.SLACK_OPS_WEBHOOK_URL = originalWebhook;
    }
  });

  it('fails closed with 500 when D1 binding is unavailable', async () => {
    const res = await runHashChainVerification(undefined, cronCtx, Date.now());
    expect(res.status).toBe(500);
    const body = (await res.json()) as { status: string; valid: boolean };
    expect(body.status).toBe('error');
    expect(body.valid).toBe(false);
    expect(mockFailCheckIn).toHaveBeenCalledTimes(1);
  });

  it('returns 200 success when D1 audit log hash chain is valid', async () => {
    const createdAt = Math.floor(Date.now() / 1000) - 60;
    const entry1 = {
      action: 'login',
      license_nonce: 'n1',
      user_id: 'u1',
      ip_address: '1.2.3.4',
      created_at: createdAt,
    };
    const hash1 = computeContentHash(entry1, null);
    const entry2 = {
      action: 'export',
      license_nonce: 'n2',
      user_id: 'u1',
      ip_address: '1.2.3.4',
      created_at: createdAt + 10,
    };
    const hash2 = computeContentHash(entry2, hash1);

    const db = makeMockD1([
      { id: '1', ...entry1, previous_log_hash: null, content_hash: hash1, hash_chain_valid: 1 },
      { id: '2', ...entry2, previous_log_hash: hash1, content_hash: hash2, hash_chain_valid: 1 },
    ]);

    const res = await runHashChainVerification(db, cronCtx, Date.now());
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; valid: boolean; totalLogs: number };
    expect(body.status).toBe('success');
    expect(body.valid).toBe(true);
    expect(body.totalLogs).toBe(2);
    expect(mockRecordCronRun).toHaveBeenCalledWith(db, 'hash-chain-verification', 'success', undefined);
    expect(mockFinishCheckIn).toHaveBeenCalledTimes(1);
  });

  it('returns 500 failure and alerts Slack when hash chain is tampered', async () => {
    process.env.SLACK_OPS_WEBHOOK_URL = 'https://hooks.slack.test/services/T/B/X';
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);

    const db = makeMockD1([
      {
        id: '1',
        action: 'login',
        license_nonce: 'n1',
        user_id: 'u1',
        ip_address: '1.2.3.4',
        created_at: Math.floor(Date.now() / 1000) - 60,
        previous_log_hash: null,
        content_hash: 'tampered-hash',
        hash_chain_valid: 1,
      },
    ]);

    const res = await runHashChainVerification(db, cronCtx, Date.now());
    expect(res.status).toBe(500);
    const body = (await res.json()) as { status: string; valid: boolean; firstInvalidIndex: number };
    expect(body.status).toBe('failure');
    expect(body.valid).toBe(false);
    expect(body.firstInvalidIndex).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mockFailCheckIn).toHaveBeenCalledTimes(1);
    expect(mockRecordCronRun).toHaveBeenCalledWith(
      db,
      'hash-chain-verification',
      'failure',
      expect.stringContaining('content_hash mismatch'),
    );
  });

  it('returns 500 failure when a row is already flagged hash_chain_valid=0', async () => {
    const db = makeMockD1([
      {
        id: '1',
        action: 'login',
        license_nonce: 'n1',
        user_id: 'u1',
        ip_address: '1.2.3.4',
        created_at: Math.floor(Date.now() / 1000) - 60,
        previous_log_hash: null,
        content_hash: 'abc',
        hash_chain_valid: 0,
      },
    ]);

    const res = await runHashChainVerification(db, cronCtx, Date.now());
    expect(res.status).toBe(500);
    const body = (await res.json()) as { reason: string };
    expect(body.reason).toContain('hash_chain_valid=0');
  });

  it('anchors the 30-day window to the immediately preceding log content_hash', async () => {
    const createdAt = Math.floor(Date.now() / 1000) - 60;
    const priorAnchorHash = 'a'.repeat(64);
    const entry1 = {
      action: 'login',
      license_nonce: 'n-window-1',
      user_id: 'u1',
      ip_address: '1.2.3.4',
      created_at: createdAt,
    };
    const hash1 = computeContentHash(entry1, priorAnchorHash);

    const db = makeMockD1(
      [{ id: '10', ...entry1, previous_log_hash: priorAnchorHash, content_hash: hash1, hash_chain_valid: 1 }],
      priorAnchorHash,
    );

    const res = await runHashChainVerification(db, cronCtx, Date.now());
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; valid: boolean };
    expect(body.status).toBe('success');
    expect(body.valid).toBe(true);
  });
});
