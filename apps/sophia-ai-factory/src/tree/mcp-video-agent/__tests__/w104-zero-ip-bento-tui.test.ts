import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildZeroIpMasterZaiCliScript } from '../zai-master-installer';
import { buildCliBentoTuiPrimitivesBlock } from '../zai-zero-ip-bento-tui-template';

describe('Wave 104 — Zero-IP Sovereign Bento TUI & Diff Painter in cli.mjs', () => {
  it('emits valid ESM JS syntax and locked DS-MKT-01 palette tokens with zero pink accent', () => {
    const primitivesBlock = buildCliBentoTuiPrimitivesBlock();
    expect(primitivesBlock).toContain('base: [9, 10, 16]');
    expect(primitivesBlock).toContain('raised: [17, 19, 31]');
    expect(primitivesBlock).toContain('surfaceHigh: [26, 28, 40]');
    expect(primitivesBlock).toContain('line: [40, 46, 66]');
    expect(primitivesBlock).toContain('flowStart: [34, 211, 238]');
    expect(primitivesBlock).toContain('accent: [129, 140, 248]');
    expect(primitivesBlock).toContain('good: [52, 211, 153]');
    expect(primitivesBlock).toContain('warn: [245, 158, 11]');
    expect(primitivesBlock).toContain('bad: [251, 113, 133]');
    expect(primitivesBlock).not.toContain('240, 120, 190');

    const cliScript = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com',
      version: '2.0.0-w104',
    });

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'w104-zero-ip-cli-'));
    try {
      const cliPath = path.join(tmpDir, 'zai.mjs');
      fs.writeFileSync(cliPath, cliScript, { mode: 0o755 });
      execFileSync(process.execPath, ['--check', cliPath]);

      const zaiHome = path.join(tmpDir, 'home');
      const res = spawnSync(process.execPath, [cliPath, 'cockpit', 'radar', '--once'], {
        encoding: 'utf8',
        env: {
          ...process.env,
          ZAI_HOME: zaiHome,
          COLORTERM: 'truecolor',
          NO_COLOR: '',
        },
      });
      expect(res.status).toBe(0);
      const output = res.stdout;
      expect(output).toContain('╭─');
      expect(output).toContain('╰─');
      expect(output).toContain('ZAi SOVEREIGN COCKPIT');
      expect(output).toContain('SPEND & RESOURCE');
      expect(output).toContain('BRAIN FUEL');
      expect(output).toContain('ZONE A — 8-GATE EXECUTION RADAR');
      expect(output).toContain('ZONE B — 4K UHD PACK MATRIX & FAL.AI STEMS');
      expect(output).toContain('ZONE C — LIVE EXECUTION TAPE');
      expect(output).toContain('[P] /zai-play');
      expect(output).toContain('[D] /zai-atoz');
      expect(output).toContain('[S] /zai-opc');
      expect(output).toContain('[R] /zai-fix');
      // 24-bit DS-MKT-01 base canvas (#090A10)
      expect(output).toContain('\x1b[48;2;9;10;16m');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
