import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, it, expect } from 'vitest';

function findRepoRoot(): string {
  let dir = resolve(process.cwd());
  for (let i = 0; i < 6; i += 1) {
    if (existsSync(resolve(dir, '.github/workflows/deploy.yml'))) return dir;
    dir = resolve(dir, '..');
  }
  throw new Error('Could not locate repo root containing .github/workflows/deploy.yml');
}

const REPO_ROOT = findRepoRoot();
const APP_ROOT = resolve(REPO_ROOT, 'apps/sophia-ai-factory');
const STRIP_SCRIPT = resolve(APP_ROOT, 'scripts/strip-ssr-bloat.sh');
const DEPLOY_SH = resolve(APP_ROOT, 'scripts/deploy-with-sha.sh');
const DEPLOY_YML = resolve(REPO_ROOT, '.github/workflows/deploy.yml');

const PROTECTED_CHUNK_NAMES = [
  'src_tree_branding_0ed3-3tnw_1uq._.js',
  '_17-4d3-07cgis._.js',
  'src_forest_inngest_functions_video-generate-helpers_ts_0eklhrtah-1ql._.js',
  'src_forest_inngest_native-runner_index_ts_09cofo92y_ow5._.js',
  '_next-internal_server_app_api_inngest_route_actions_1f2r4vvvwp37_.js',
  '_next-internal_server_app_api_graphql_analytics_route_actions_0uan8bmp7kuhb.js',
  '1oeh_server_app_api_webhooks_stripe-connect_route_actions_0tagyw-vaf2wb.js',
] as const;

describe('strip-ssr-bloat.sh chunk preservation and sourcemap stripping', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('preserves all Turbopack .js chunks byte-for-byte while deleting .map files', () => {
    const root = mkdtempSync(join(tmpdir(), 'sophia-strip-ssr-bloat-'));
    tempDirs.push(root);

    const chunkDirs = [
      join(root, '.next/server/chunks/ssr'),
      join(root, '.next/server/chunks'),
      join(root, '.next/standalone/.next/server/chunks/ssr'),
      join(root, '.open-next/server-functions/default/.next/server/chunks/ssr'),
    ];

    const expectedContents = new Map<string, string>();
    const mapFiles: string[] = [];

    for (const dir of chunkDirs) {
      mkdirSync(dir, { recursive: true });
      for (const filename of PROTECTED_CHUNK_NAMES) {
        const jsPath = join(dir, filename);
        const content = `/* Turbopack module ${filename} */\nmodule.exports = { id: "${filename}", ok: true };\n`;
        writeFileSync(jsPath, content, 'utf8');
        expectedContents.set(jsPath, content);

        const mapPath = `${jsPath}.map`;
        writeFileSync(mapPath, JSON.stringify({ version: 3, file: filename }), 'utf8');
        mapFiles.push(mapPath);
      }
    }

    execFileSync('bash', [STRIP_SCRIPT, '--post-opennext'], {
      env: { ...process.env, BUILD_ROOT: root },
      stdio: 'pipe',
    });

    for (const [jsPath, originalContent] of expectedContents.entries()) {
      expect(existsSync(jsPath), `expected JS chunk to remain: ${jsPath}`).toBe(true);
      expect(readFileSync(jsPath, 'utf8')).toBe(originalContent);
    }

    for (const mapPath of mapFiles) {
      expect(existsSync(mapPath), `expected sourcemap to be deleted: ${mapPath}`).toBe(false);
    }
  });

  it('does not contain destructive JS chunk stubbing logic', () => {
    const script = readFileSync(STRIP_SCRIPT, 'utf8');
    expect(script).not.toMatch(/\bstrip_pattern\b/);
    expect(script).not.toMatch(/\bstrip_by_content\b/);
    expect(script).not.toMatch(/\bstrip_sentry\b/);
    expect(script).not.toContain('module.exports=[];');
  });
});

describe('deploy-with-sha.sh and deploy.yml chunk guard, SSR probes, and auto-rollback', () => {
  it('enforces .next chunk integrity guard (<= 32 bytes) in deploy-with-sha.sh and deploy.yml', () => {
    const deploySh = readFileSync(DEPLOY_SH, 'utf8');
    const deployYml = readFileSync(DEPLOY_YML, 'utf8');

    expect(deploySh).toContain('assert_intact_next_chunks');
    expect(deploySh).toMatch(/-le 32/);
    expect(deploySh).toContain('.next/server/chunks');

    expect(deployYml).toContain('.next/server/chunks');
    expect(deployYml).toMatch(/-size -33c/);
  });

  it('verifies /vi/login, /en/login, and /vi/guide SSR endpoints in deploy-with-sha.sh and deploy.yml', () => {
    const deploySh = readFileSync(DEPLOY_SH, 'utf8');
    const deployYml = readFileSync(DEPLOY_YML, 'utf8');

    for (const route of ['/vi/login', '/en/login', '/vi/guide']) {
      expect(deploySh, `deploy-with-sha.sh missing ${route}`).toContain(route);
      expect(deployYml, `deploy.yml missing ${route}`).toContain(route);
    }

    expect(deploySh).toContain('Internal Server Error');
    expect(deploySh).toContain('__next_error__');
    expect(deployYml).toContain('Internal Server Error');
    expect(deployYml).toContain('__next_error__');
  });

  it('triggers automatic wrangler rollback without --env on post-deploy SSR failure', () => {
    const deploySh = readFileSync(DEPLOY_SH, 'utf8');
    const deployYml = readFileSync(DEPLOY_YML, 'utf8');

    expect(deploySh).toContain('npx wrangler rollback --config wrangler.toml --yes');
    expect(deployYml).toContain('npx wrangler rollback --config wrangler.toml --yes');
    expect(deployYml).toMatch(/if:\s*failure\(\)\s*&&\s*inputs\.dry_run\s*!=\s*true/);
  });
});
