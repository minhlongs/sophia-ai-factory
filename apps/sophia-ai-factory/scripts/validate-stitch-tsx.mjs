#!/usr/bin/env node
/**
 * Project-Scoped Stitch TSX AST & Loopback Capture Validator
 *
 * Pinned upstream reference: google-labs-code/stitch-skills @ 73941662988b4a04752ad0fe9f44d6a29a42bd3f
 * License attribution: Apache-2.0 (adapted for Sophia AI Factory Zen Design OS V2).
 *
 * Enforces Kongming Conditions C1–C3:
 * - C1: Emits AST_STRUCTURAL_EVIDENCE_ONLY_NOT_BEHAVIORAL_OR_VISUAL_PARITY (never claims behavioral/visual parity).
 * - C2: Validates loopback-only capture URLs, redirect chains, subresources, and output path containment.
 * - C3: Uses only pinned repository dependencies (`typescript` compiler API).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

export const UPSTREAM_PINNED_COMMIT = '73941662988b4a04752ad0fe9f44d6a29a42bd3f';
export const VERIFICATION_SCOPE =
  'AST_STRUCTURAL_EVIDENCE_ONLY_NOT_BEHAVIORAL_OR_VISUAL_PARITY';

const BANNED_IMPORTS = new Set([
  '@/lib/auth',
  '@/lib/subscription',
  '@/lib/unified-tier-config',
  '@/lib/tier-gate',
]);

const BANNED_FONTS = [
  'Plus Jakarta Sans',
  'Space Grotesk',
  'Satoshi',
  'Instrument Serif',
];

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

// Derived with path.dirname, not `new URL('../', import.meta.url)`: Vite rewrites
// the latter as an asset URL, handing fileURLToPath a non-file scheme.
function resolveAppRoot() {
  const metaUrl = import.meta.url;
  if (typeof metaUrl === 'string' && metaUrl.startsWith('file:')) {
    return path.resolve(path.dirname(fileURLToPath(metaUrl)), '..');
  }
  return process.cwd();
}

export const CAPTURE_EVIDENCE_ROOT = path.resolve(resolveAppRoot(), 'plans/reports');

/**
 * Checks whether a URL string targets a loopback host over http/https.
 */
export function isLoopbackUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) {
    return false;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    return !parsed.username && !parsed.password && LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Checks whether a subresource URL is allowed during deterministic loopback capture
 * (loopback http/https, data:, or blob:).
 */
export function isAllowedSubresourceUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) {
    return false;
  }
  if (rawUrl.startsWith('data:')) return true;
  if (rawUrl.startsWith('blob:')) return isLoopbackUrl(rawUrl.slice(5));
  return isLoopbackUrl(rawUrl);
}

/**
 * Validates that an output path resolves strictly inside `allowedOutputRoot`
 * with no traversal or null-byte escape.
 */
function isWithin(root, target, allowRoot = false) {
  const relative = path.relative(root, target);
  return (allowRoot || relative !== '') && relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

// Resolve existing ancestors too: realpath(target) alone cannot check a new file.
function resolvePhysicalPath(target) {
  let current = target;
  const missing = [];
  while (true) {
    try {
      fs.lstatSync(current); // A dangling symlink must fail, not count as missing.
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const parent = path.dirname(current);
      if (parent === current) throw error;
      missing.unshift(path.basename(current));
      current = parent;
      continue;
    }
    return path.resolve(fs.realpathSync(current), ...missing);
  }
}

export function validateOutputPathContainment(outputPath, allowedOutputRoot) {
  if (
    typeof outputPath !== 'string' || !outputPath.trim() ||
    typeof allowedOutputRoot !== 'string' || !allowedOutputRoot.trim() ||
    outputPath.includes('\0') || allowedOutputRoot.includes('\0')
  ) return { ok: false, reason: 'INVALID_PATH_INPUT' };

  const resolvedRoot = path.resolve(allowedOutputRoot);
  const resolvedTarget = path.resolve(resolvedRoot, outputPath);
  if (!isWithin(resolvedRoot, resolvedTarget) ||
      outputPath.split(/[\\/]/).includes('..')) {
    return { ok: false, reason: 'OUTPUT_PATH_ESCAPES_ALLOWED_ROOT' };
  }
  try {
    const physicalRoot = resolvePhysicalPath(resolvedRoot);
    const physicalTarget = resolvePhysicalPath(resolvedTarget);
    if (!isWithin(physicalRoot, physicalTarget)) {
      return { ok: false, reason: 'OUTPUT_SYMLINK_ESCAPES_ALLOWED_ROOT' };
    }
    if (fs.existsSync(resolvedTarget) && !fs.statSync(resolvedTarget).isFile()) {
      return { ok: false, reason: 'OUTPUT_TARGET_NOT_FILE' };
    }
    return { ok: true, resolvedRoot, resolvedTarget };
  } catch {
    return { ok: false, reason: 'OUTPUT_PATH_UNRESOLVABLE' };
  }
}

// Capture entrypoints cannot choose a new evidence root via an environment value.
export function resolveCaptureOutputPath(outputPath) {
  const appRoot = resolveAppRoot();
  const physicalAppRoot = fs.realpathSync(appRoot);
  const physicalEvidenceRoot = resolvePhysicalPath(CAPTURE_EVIDENCE_ROOT);
  if (!isWithin(physicalAppRoot, physicalEvidenceRoot)) {
    throw new Error('CAPTURE_EVIDENCE_ROOT_ESCAPES_PROJECT');
  }
  const checked = validateOutputPathContainment(outputPath, CAPTURE_EVIDENCE_ROOT);
  if (!checked.ok) throw new Error(checked.reason);
  return checked.resolvedTarget;
}

/**
 * Enforces Kongming Condition C2 for any capture request:
 * primary URL, redirect chain, subresources, and output path containment.
 */
export function validateLoopbackCapture({
  url,
  redirects = [],
  subresources = [],
  outputPath,
  allowedOutputRoot,
}) {
  const errors = [];

  if (!isLoopbackUrl(url)) {
    errors.push({ code: 'NON_LOOPBACK_TARGET_URL', value: url });
  }

  if (!Array.isArray(redirects) || !Array.isArray(subresources)) {
    errors.push({ code: 'INVALID_CAPTURE_REQUEST_LIST' });
  } else {
    for (const redirectUrl of redirects) {
      if (!isLoopbackUrl(redirectUrl)) {
        errors.push({ code: 'NON_LOOPBACK_REDIRECT_URL', value: redirectUrl });
      }
    }
    for (const subUrl of subresources) {
      if (!isAllowedSubresourceUrl(subUrl)) {
        errors.push({ code: 'NON_LOOPBACK_SUBRESOURCE_URL', value: subUrl });
      }
    }
  }

  const containment = validateOutputPathContainment(
    outputPath,
    allowedOutputRoot,
  );
  if (!containment.ok) {
    errors.push({
      code: containment.reason,
      value: outputPath,
    });
  }

  return {
    status: errors.length === 0 ? 'LOOPBACK_CAPTURE_PASS' : 'LOOPBACK_CAPTURE_FAIL',
    verification_scope: VERIFICATION_SCOPE,
    errors,
  };
}

/**
 * Read-only browser capture boundary. Redirects are fetched one hop at a time:
 * Playwright's request routing alone does not intercept every redirect hop.
 * No browser navigation is started until routes and websocket blocking exist.
 */
export async function createLoopbackCaptureContext(browser, options = {}) {
  const context = await browser.newContext({
    ...options, serviceWorkers: 'block', acceptDownloads: false,
  });
  const blocked = [];
  const reject = (code) => blocked.push({ code }); // Never log URL credentials/query strings.
  try {
    await context.routeWebSocket('**/*', (socket) => {
      reject('CAPTURE_WEBSOCKET_BLOCKED');
      socket.close();
    });
    await context.route('**/*', async (route) => {
      const request = route.request();
      let url = request.url();
      if (!isLoopbackUrl(url) || !['GET', 'HEAD'].includes(request.method())) {
        reject('CAPTURE_REQUEST_BLOCKED');
        await route.abort('blockedbyclient');
        return;
      }
      let response;
      try {
        for (let hop = 0; hop < 10; hop++) {
          response = await route.fetch({ url, maxRedirects: 0, timeout: 15000 });
          const location = response.headers().location;
          if ([301, 302, 303, 307, 308].includes(response.status()) && location) {
            const next = new URL(location, url).href;
            await response.dispose();
            response = undefined;
            if (!isLoopbackUrl(next)) {
              reject('CAPTURE_REDIRECT_BLOCKED');
              await route.abort('blockedbyclient');
              return;
            }
            url = next;
            continue;
          }
          await route.fulfill({ response });
          return;
        }
        reject('CAPTURE_REDIRECT_LIMIT');
        await route.abort('blockedbyclient');
      } catch {
        reject('CAPTURE_REQUEST_FAILED');
        await route.abort('blockedbyclient').catch(() => {});
      } finally {
        await response?.dispose();
      }
    });
    context.on('page', (page) => {
      page.on('download', (download) => {
        reject('CAPTURE_DOWNLOAD_BLOCKED');
        void download.cancel();
      });
      page.on('framenavigated', (frame) => {
        if (frame.url() !== 'about:blank' && !isLoopbackUrl(frame.url())) {
          reject('CAPTURE_FRAME_NAVIGATION_BLOCKED');
          void page.close();
        }
      });
    });
    return {
      context,
      evidence: () => ({ verification_scope: VERIFICATION_SCOPE, blocked: [...blocked] }),
      assertSafe: () => {
        if (blocked.length) throw new Error(`LOOPBACK_CAPTURE_FAIL: ${blocked.length} blocked requests`);
      },
    };
  } catch (error) {
    await context.close();
    throw error;
  }
}

/**
 * Validates a single TSX/TS source string using the pinned TypeScript compiler AST.
 */
export function validateStitchTsxSource(sourceText, filePath = 'inline.tsx') {
  const errors = [];
  const scriptKind = filePath.endsWith('.tsx')
    ? ts.ScriptKind.TSX
    : ts.ScriptKind.TS;

  const sourceFile = ts.createSourceFile(
    filePath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    scriptKind,
  );

  // Check syntax diagnostics via parser diagnostics attached to SourceFile
  const parseDiagnostics = sourceFile.parseDiagnostics ?? [];
  for (const diag of parseDiagnostics) {
    const message = ts.flattenDiagnosticMessageText(diag.messageText, ' ');
    errors.push({
      code: 'TSX_SYNTAX_ERROR',
      file: filePath,
      message,
    });
  }

  // Check banned legacy font literals
  for (const font of BANNED_FONTS) {
    if (sourceText.includes(font)) {
      errors.push({
        code: 'BANNED_LEGACY_FONT',
        file: filePath,
        message: `Banned legacy font "${font}" detected; use Google Sans Flex or JetBrains Mono.`,
      });
    }
  }

  function visit(node) {
    // 1. Banned imports
    if (
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const mod = node.moduleSpecifier.text;
      if (BANNED_IMPORTS.has(mod)) {
        errors.push({
          code: 'BANNED_IMPORT',
          file: filePath,
          message: `Banned import "${mod}" is forbidden under canonical import rules.`,
        });
      }
    }

    // 2. Explicit `any` type keyword
    if (node.kind === ts.SyntaxKind.AnyKeyword) {
      errors.push({
        code: 'FORBIDDEN_ANY_TYPE',
        file: filePath,
        message: 'Explicit `: any` type annotation is forbidden.',
      });
    }

    // 3. Raw dangerouslySetInnerHTML
    if (
      ts.isJsxAttribute(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'dangerouslySetInnerHTML'
    ) {
      errors.push({
        code: 'FORBIDDEN_DANGEROUS_HTML',
        file: filePath,
        message: 'dangerouslySetInnerHTML is forbidden in Stitch TSX components.',
      });
    }

    // 4. Production console.log / console.warn / console.error
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === 'console' &&
      ['log', 'warn', 'error'].includes(node.expression.name.text)
    ) {
      errors.push({
        code: 'FORBIDDEN_CONSOLE_CALL',
        file: filePath,
        message: `console.${node.expression.name.text} is forbidden; use @/seed/utils/logger-utility.`,
      });
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);

  return {
    status: errors.length === 0 ? 'STITCH_TSX_PASS' : 'STITCH_TSX_FAIL',
    verification_scope: VERIFICATION_SCOPE,
    upstream_pinned_commit: UPSTREAM_PINNED_COMMIT,
    file: filePath,
    errors,
  };
}

function collectTsxFiles(targetPath) {
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) {
    return [targetPath];
  }
  const results = [];
  for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
    const full = path.join(targetPath, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'generated' || entry.name === '__tests__') continue;
      results.push(...collectTsxFiles(full));
    } else if (entry.isFile() && (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts'))) {
      results.push(full);
    }
  }
  return results;
}

export function validateStitchDirectory(targetPath) {
  const files = collectTsxFiles(targetPath);
  const allErrors = [];
  for (const file of files) {
    const sourceText = fs.readFileSync(file, 'utf8');
    const result = validateStitchTsxSource(sourceText, file);
    allErrors.push(...result.errors);
  }
  return {
    status: allErrors.length === 0 ? 'STITCH_TSX_PASS' : 'STITCH_TSX_FAIL',
    verification_scope: VERIFICATION_SCOPE,
    upstream_pinned_commit: UPSTREAM_PINNED_COMMIT,
    scanned_files: files.length,
    errors: allErrors,
  };
}

const isMain =
  Boolean(process.argv[1]) &&
  typeof import.meta.url === 'string' &&
  import.meta.url.startsWith('file:') &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const target = process.argv[2] || path.resolve(process.cwd(), 'src/components/stitch/v2');
  const report = validateStitchDirectory(target);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (report.status !== 'STITCH_TSX_PASS') {
    process.exit(1);
  }
}
