import { describe, expect, it, vi } from 'vitest';

const { execFileSyncMock } = vi.hoisted(() => ({ execFileSyncMock: vi.fn() }));
vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:child_process')>();
  return { ...actual, default: { ...actual, execFileSync: execFileSyncMock }, execFileSync: execFileSyncMock };
});

import { parseProvisionArgs, preflightProvision } from '../provision-cofounder-seat.mjs';

function mockRows(rowsBySql: Array<{ match: RegExp; rows: unknown[] }>) {
  execFileSyncMock.mockImplementation((_cmd: string, args: string[]) => {
    const sql = args[args.length - 1] ?? '';
    const found = rowsBySql.find((entry) => entry.match.test(sql));
    return JSON.stringify([{ results: found?.rows ?? [] }]);
  });
}

describe('preflightProvision owner org resolution', () => {
  it('fails closed when --org-id targets one of multiple owner organizations', () => {
    const opts = parseProvisionArgs(['--email', 'founder@example.com', '--org-id', 'org-b']);
    mockRows([
      { match: /FROM user WHERE/, rows: [{ id: 'u1', email: 'founder@example.com', role: 'user' }] },
      { match: /om\.role = 'owner'/, rows: [{ id: 'org-a' }, { id: 'org-b' }] },
      { match: /FROM organizations o WHERE 1 = 1/, rows: [{ id: 'org-b', is_owner: 1, is_member: 1 }] },
    ]);

    expect(() => preflightProvision(opts, '--local')).toThrow(/AMBIGUOUS_OWNER_ORG/);
  });

  it('allows --org-id when the user owns exactly that organization', () => {
    const opts = parseProvisionArgs(['--email', 'founder@example.com', '--org-id', 'org-b']);
    mockRows([
      { match: /FROM user WHERE/, rows: [{ id: 'u1', email: 'founder@example.com', role: 'user' }] },
      { match: /om\.role = 'owner'/, rows: [{ id: 'org-b' }] },
      { match: /FROM organizations o WHERE 1 = 1/, rows: [{ id: 'org-b', is_owner: 1, is_member: 1 }] },
    ]);

    expect(preflightProvision(opts, '--local').resolvedOrgId).toBe('org-b');
  });
});
