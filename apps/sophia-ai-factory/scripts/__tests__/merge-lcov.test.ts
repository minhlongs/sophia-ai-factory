// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mergeLcovContents, mergeLcovFiles } from '../merge-lcov.mjs';

const mergeScript = join(__dirname, '..', 'merge-lcov.mjs');
const diffCoverageScript = join(__dirname, '..', 'check-diff-coverage.mjs');

describe('mergeLcovContents', () => {
  it('sums DA and BRDA hit counts across shards deterministically', () => {
    const shard1 = [
      'SF:src/b.ts',
      'DA:1,2',
      'DA:2,0',
      'BRDA:2,0,0,1',
      'BRDA:2,0,1,-',
      'end_of_record',
      'SF:src/a.ts',
      'DA:10,3',
      'end_of_record',
    ].join('\n');

    const shard2 = [
      'SF:src/b.ts',
      'DA:1,5',
      'DA:2,1',
      'BRDA:2,0,0,2',
      'BRDA:2,0,1,4',
      'end_of_record',
    ].join('\n');

    const merged = mergeLcovContents([shard1, shard2]);

    // Deterministic lexicographical file ordering: src/a.ts before src/b.ts
    expect(merged.indexOf('SF:src/a.ts')).toBeLessThan(merged.indexOf('SF:src/b.ts'));
    expect(merged).toContain('SF:src/a.ts\nDA:10,3\nLF:1\nLH:1\nBRF:0\nBRH:0\nend_of_record');
    expect(merged).toContain(
      [
        'SF:src/b.ts',
        'DA:1,7',
        'DA:2,1',
        'LF:2',
        'LH:2',
        'BRDA:2,0,0,3',
        'BRDA:2,0,1,4',
        'BRF:2',
        'BRH:2',
        'end_of_record',
      ].join('\n'),
    );
  });

  it('preserves "-" for branches never executed in any shard', () => {
    const shard1 = 'SF:src/x.ts\nDA:1,1\nBRDA:1,0,0,-\nend_of_record\n';
    const shard2 = 'SF:src/x.ts\nDA:1,0\nBRDA:1,0,0,-\nend_of_record\n';

    const merged = mergeLcovContents([shard1, shard2]);
    expect(merged).toContain('BRDA:1,0,0,-\nBRF:1\nBRH:0');
  });

  it('handles CRLF line endings and non-overlapping files across shards', () => {
    const shard1 = 'SF:src/one.ts\r\nDA:1,1\r\nend_of_record\r\n';
    const shard2 = 'SF:src/two.ts\r\nDA:2,2\r\nend_of_record\r\n';

    const merged = mergeLcovContents([shard1, shard2]);
    expect(merged).toContain('SF:src/one.ts\nDA:1,1\nLF:1\nLH:1');
    expect(merged).toContain('SF:src/two.ts\nDA:2,2\nLF:1\nLH:1');
  });

  it('rejects empty payload list, empty shard content, or missing SF records', () => {
    expect(() => mergeLcovContents([])).toThrow(/At least one LCOV payload/);
    expect(() => mergeLcovContents(['   \n'])).toThrow(/empty/i);
    expect(() => mergeLcovContents(['TN:\nend_of_record\n'])).toThrow(/No SF:/);
  });
});

describe('mergeLcovFiles & CLI integration with check-diff-coverage.mjs', () => {
  it('merges 4 shard files on disk and satisfies check-diff-coverage >= 70%', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'merge-lcov-integration-'));
    try {
      const git = (...args: string[]) =>
        execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

      git('init', '-q');
      git(
        '-c', 'user.name=Test',
        '-c', 'user.email=test@example.invalid',
        '-c', 'commit.gpgsign=false',
        '-c', 'core.hooksPath=/dev/null',
        'commit', '-qm', 'init', '--allow-empty',
      );
      const baseSha = git('rev-parse', 'HEAD');

      mkdirSync(join(cwd, 'src'), { recursive: true });
      writeFileSync(
        join(cwd, 'src/demo.ts'),
        Array.from({ length: 10 }, (_, idx) => `export const line${idx} = ${idx};`).join('\n'),
      );
      git('add', 'src/demo.ts');
      git(
        '-c', 'user.name=Test',
        '-c', 'user.email=test@example.invalid',
        '-c', 'commit.gpgsign=false',
        '-c', 'core.hooksPath=/dev/null',
        'commit', '-qm', 'add demo',
      );

      // 4 shards each covering different subsets of lines 1..10 (union = 8/10 = 80% >= 70%)
      const shardDir = join(cwd, 'coverage-shards');
      mkdirSync(shardDir, { recursive: true });
      const shards = [
        [1, 1, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 1, 1, 1, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 1, 1, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 1, 1, 0, 0],
      ];
      const shardPaths = shards.map((hits, idx) => {
        const p = join(shardDir, `shard-${idx + 1}.info`);
        const body = [
          'SF:src/demo.ts',
          ...hits.map((h, i) => `DA:${i + 1},${h}`),
          ...hits.map((h, i) => `BRDA:${i + 1},0,0,${h > 0 ? h : '-'}`),
          'end_of_record',
        ].join('\n');
        writeFileSync(p, `${body}\n`);
        return p;
      });

      const mergeRun = spawnSync(
        process.execPath,
        [mergeScript, '--out', 'coverage/lcov.info', ...shardPaths],
        { cwd, encoding: 'utf8' },
      );
      expect(mergeRun.status).toBe(0);
      expect(mergeRun.stdout).toContain('Merged 4 LCOV shards (1 source files)');

      const mergedText = readFileSync(join(cwd, 'coverage/lcov.info'), 'utf8');
      expect(mergedText).toContain('DA:2,2');
      expect(mergedText).toContain('LF:10\nLH:8');

      const diffRun = spawnSync(process.execPath, [diffCoverageScript], {
        cwd,
        env: { ...process.env, BASE_SHA: baseSha },
        encoding: 'utf8',
      });
      expect(diffRun.status).toBe(0);
      expect(diffRun.stdout).toContain('Changed executable lines: 8/10 (80.00%)');
      expect(diffRun.stdout).toContain('Changed branches: 8/10 (80.00%)');
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it('fails closed when a shard file is missing', async () => {
    await expect(
      mergeLcovFiles(['/nonexistent/shard-1/lcov.info'], '/tmp/should-not-write.info'),
    ).rejects.toThrow();
  });
});
