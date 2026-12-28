// @vitest-environment jsdom
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { buildM09Content } from '@/components/stitch/v2/m09/m09-contract';
import { M09GoldenDeskDark } from '@/components/stitch/v2/m09/m09-golden-desk-dark';
import { M09GoldenMobDark } from '@/components/stitch/v2/m09/m09-golden-mob-dark';
import { GuideOutcomeFirstHub } from '../guide-outcome-first-hub';
import { GuideDeepTechnicalDrawer } from '../guide-deep-technical-drawer';
import { getGuideOutcomeHubCopy } from '../guide-outcome-first-data';
import { AgenticMcpWorkflowsPanel } from '@/components/video-studio/agentic-mcp-gallery';
import {
  buildMasterZaiInstallShellScript,
  buildZeroIpMasterZaiCliScript,
} from '@/tree/mcp-video-agent/zai-master-installer';

vi.mock('@/navigation', () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} data-locale-link="true" {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/seed/security/use-csrf-token', () => ({
  getCsrfHeaders: () => ({ 'x-csrf-token': 'test-csrf-w101' }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Wave 101 — MASTER Automatic Car-Cockpit Guide & Zero-Jargon Driver UX (G1-G6)', () => {
  it('G1: renders interactiveGuideSlot ABOVE #byok-keys in M09 Desk & Mob and removes stale engine jargon', () => {
    for (const locale of ['vi', 'en'] as const) {
      const content = buildM09Content(locale);
      expect(content.tocItems[0]?.id).toBe('interactive-workbench');
      expect(content.tocItems[0]?.step).toBe('01');

      const serialized = JSON.stringify(content);
      for (const stale of [
        'V_BE',
        '~$0.28',
        'Kling Avatar v2 ($0.0562/s)',
        'OmniHuman v2 ($0.105/s)',
        'MiniMax Speech-02 Turbo',
        'Seedance Pro',
        'Hailuo-02',
        'MCU quota',
        'hạn mức MCU',
        '4-Tab',
      ]) {
        expect(serialized).not.toContain(stale);
      }

      for (const Component of [M09GoldenDeskDark, M09GoldenMobDark]) {
        const { container, unmount } = render(
          <Component
            content={content}
            interactiveGuideSlot={<div data-testid="sentinel-cockpit-slot">Quick-Drive</div>}
            aeoSlot={<div data-testid="sentinel-aeo-slot">AEO</div>}
            onSwitchLocale={vi.fn()}
            onToggleTheme={vi.fn()}
          />,
        );
        const workbench = container.querySelector('#interactive-workbench');
        const byok = container.querySelector('#byok-keys');
        expect(workbench).not.toBeNull();
        expect(byok).not.toBeNull();
        // Node.DOCUMENT_POSITION_FOLLOWING (4): byok comes AFTER workbench
        expect(Boolean(workbench!.compareDocumentPosition(byok!) & 4)).toBe(true);
        unmount();
      }
    }
  });

  it('G2: renders 4-Gear Automatic Transmission (P/D/S/R) in GuideOutcomeFirstHub with zero CLI flags in outcomeRows', () => {
    for (const locale of ['vi', 'en'] as const) {
      const copy = getGuideOutcomeHubCopy(locale);
      for (const row of copy.outcomeRows) {
        expect(row.prompt).not.toContain('--slug');
        expect(row.prompt).not.toContain('--template');
        expect(row.prompt).not.toContain('&&');
      }

      const { getByTestId, getAllByRole, unmount } = render(
        <div>
          <GuideOutcomeFirstHub locale={locale} />
          <GuideDeepTechnicalDrawer locale={locale}>
            <div>Deep specs</div>
          </GuideDeepTechnicalDrawer>
        </div>,
      );

      const gearsStrip = getByTestId('guide-car-four-gears');
      expect(gearsStrip.textContent).toContain('/zai-play');
      expect(gearsStrip.textContent).toContain('/zai-atoz');
      expect(gearsStrip.textContent).toContain('/zai-opc');
      expect(gearsStrip.textContent).toContain('/zai-fix');
      expect(getAllByRole('tab')).toHaveLength(3);

      const drawer = getByTestId('guide-deep-technical-reference-drawer') as HTMLDetailsElement;
      expect(drawer.open).toBe(false);
      expect(drawer.querySelector('summary')?.textContent).toContain('🔧');
      unmount();
    }
  });

  it('G3: renders ZaiCarQuickDriveStrip near the top of Tab 2 while preserving 5 zones, 4 client tabs, and 18 tools', () => {
    render(<AgenticMcpWorkflowsPanel locale="vi" userTier="MASTER" />);

    const hud = screen.getByTestId('zai-sovereign-readiness-hud');
    const strip = screen.getByTestId('zai-car-quick-drive-strip');
    const synthesizer = screen.getByTestId('zai-atoz-mission-synthesizer');
    const matrix = screen.getByTestId('zai-sovereign-18-tools-matrix');

    expect(Boolean(hud.compareDocumentPosition(strip) & 4)).toBe(true);
    expect(Boolean(strip.compareDocumentPosition(synthesizer) & 4)).toBe(true);
    expect(Boolean(synthesizer.compareDocumentPosition(matrix) & 4)).toBe(true);
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(screen.getAllByRole('button', { name: 'Chép Prompt Tool' })).toHaveLength(18);
  });

  it('G3 installer: supports --launch and safe idempotent ~/.zshrc PATH wiring', () => {
    const script = buildMasterZaiInstallShellScript({
      originUrl: 'https://aff.mekongmind.com',
      operatorHandle: 'alexnguyen',
      bearerKeyHint: 'raas_live_test_12345',
    });

    expect(script).toContain('--launch)');
    expect(script).toContain('AUTO_LAUNCH="1"');
    expect(script).toContain('if [ ! -L "$ZSHRC_PATH" ]; then');
    expect(script).toContain('grep -Fq ".zai/bin" "$ZSHRC_PATH"');
    expect(script).toContain("printf '\\n# ZAi MASTER CLI PATH\\nexport PATH=\"$HOME/.zai/bin:$PATH\"\\n' >> \"$ZSHRC_PATH\"");
    expect(script).toContain('exec "$ZAI_BIN" cockpit --profile "$HANDLE" </dev/tty');
    expect(script).toContain('Gõ ngay 1 lệnh đề máy: zai cockpit');
  });

  it('G4/G5/G6: Zero-IP CLI prints <=15-line 4-Gear help, --all catalog, Autopilot Chauffeur CLAUDE.md, and 4-Gear Radar', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'zai-w101-cli-'));
    try {
      const cliPath = path.join(tmpRoot, 'zai.mjs');
      const cliCode = buildZeroIpMasterZaiCliScript({
        defaultMcpUrl: 'https://aff.mekongmind.com',
      });
      fs.writeFileSync(cliPath, cliCode, { mode: 0o755 });

      const env = { ...process.env, HOME: tmpRoot };

      const shortHelp = spawnSync(process.execPath, [cliPath, '--help'], {
        env,
        encoding: 'utf8',
      });
      expect(shortHelp.status).toBe(0);
      const helpLines = shortHelp.stdout.trim().split('\n');
      expect(helpLines.length).toBeLessThanOrEqual(15);
      expect(shortHelp.stdout).toContain('[P]');
      expect(shortHelp.stdout).toContain('[D]');
      expect(shortHelp.stdout).toContain('[S]');
      expect(shortHelp.stdout).toContain('[R]');
      expect(shortHelp.stdout).toContain('zai --help --all');

      const fullHelp = spawnSync(process.execPath, [cliPath, '--help', '--all'], {
        env,
        encoding: 'utf8',
      });
      expect(fullHelp.status).toBe(0);
      expect(fullHelp.stdout).toContain('Full Engineering Catalog');
      expect(fullHelp.stdout).toContain('suntzu');
      expect(fullHelp.stdout).toContain('atoz');

      const dryCockpit = spawnSync(
        process.execPath,
        [cliPath, 'cockpit', '--profile', 'alexnguyen', '--dry-run-launcher', '--no-sync-skills'],
        { env, encoding: 'utf8' },
      );
      expect(dryCockpit.status).toBe(0);
      const claudeMdPath = path.join(tmpRoot, '.zai', 'profiles', 'alexnguyen', 'workstation', 'CLAUDE.md');
      const claudeMd = fs.readFileSync(claudeMdPath, 'utf8');
      expect(claudeMd).toContain('Autopilot Chauffeur Law');
      expect(claudeMd).toContain('Auto-Clutch `$0.00` ICP Bridge');
      expect(claudeMd).toContain('NO_ICP_NO_VIDEO_GATE');

      // Execute generated zai-brain banner script (without exec claude) to prove literal $0.00 / $0 survive bash
      const brainScriptPath = path.join(tmpRoot, '.zai', 'profiles', 'alexnguyen', 'run', 'zai-brain-alexnguyen.sh');
      const bannerOnly = fs
        .readFileSync(brainScriptPath, 'utf8')
        .split('\n')
        .filter((line) => !line.startsWith('exec '))
        .join('\n');
      const bannerCheckPath = path.join(tmpRoot, 'check-banner.sh');
      fs.writeFileSync(bannerCheckPath, bannerOnly + '\n', { mode: 0o755 });
      const bannerRes = spawnSync('bash', [bannerCheckPath], { env, encoding: 'utf8' });
      expect(bannerRes.status).toBe(0);
      expect(bannerRes.stdout).toContain('[AN TOÀN $0.00 ĐẾN KHI BẤM Option+A]');
      expect(bannerRes.stdout).toContain('(/zai-play · $0)');
      expect(bannerRes.stdout).not.toContain('check-banner.sh');

      const radar = spawnSync(
        process.execPath,
        [cliPath, 'cockpit', 'radar', '--profile', 'alexnguyen', '--once'],
        { env, encoding: 'utf8' },
      );
      expect(radar.status).toBe(0);
      expect(radar.stdout).toContain('[P] /zai-play');
      expect(radar.stdout).toContain('[D] /zai-atoz');
      expect(radar.stdout).toContain('[S] /zai-opc');
      expect(radar.stdout).toContain('[R] /zai-fix');
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
