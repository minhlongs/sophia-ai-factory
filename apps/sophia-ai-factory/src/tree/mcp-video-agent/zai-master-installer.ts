/**
 * MASTER-Gated Self-Service ZAi Workstation Installer & Zero-IP War-Room CLI Generator
 *
 * Pure `tree`-layer module (zero `@/forest` or `@/land` imports, zero proprietary
 * ZAi TypeScript source, zero vault tokens). Generates:
 * 1. POSIX/bash installer script (`GET /api/zai/install`)
 * 2. Zero-dependency Node ESM CLI (`GET /api/zai/cli.mjs`)
 *
 * @module tree/mcp-video-agent/zai-master-installer
 */

import { DEFAULT_FAL_PER_SECOND_PRICING_USD, DEFAULT_FAL_PRICING } from '@/seed/config/fal-pricing';
import { buildCliBentoTuiPrimitivesBlock } from './zai-zero-ip-bento-tui-template';
import {
  buildCliRadarHudBlock,
  buildCliRedactionAndTelemetryMapperBlock,
  buildCliSkillsSyncAndUpdateBlock,
} from './zai-zero-ip-warroom-hud-template';
import { buildCliHermeticHooksBlock } from './zai-zero-ip-hermetic-hooks-template';
import { buildCliHostLlmRouterBlock } from './zai-zero-ip-host-llm-router-template';
import { buildCliLocalMediaMuscleBlock } from './zai-zero-ip-local-media-muscle';

const OPERATOR_HANDLE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/;
const SAFE_TOKEN_RE = /^[A-Za-z0-9._-]{8,256}$/;
const DEFAULT_OPERATOR_HANDLE = 'master-operator';
const DEFAULT_ORIGIN_URL = 'https://aff.mekongmind.com';
const DEFAULT_CLI_VERSION = '3.3.0-zaikit-global-marketing-os';
export const ZAI_MASTER_CLI_VERSION = DEFAULT_CLI_VERSION;
const EPHEMERAL_WORKTREE_RE = /(?:\/|\\)orca(?:\/|\\)workspaces(?:\/|\\)/i;

/**
 * Pure path sanitizer preventing ephemeral Orca worktree or OS temp paths
 * from being written into durable `~/.zai/profiles/<handle>/workstation/.mcp.json`.
 */
export function resolveDurableZaiMcpEntryPath(
  candidatePath: string,
  options?: {
    readonly homeDir?: string;
    readonly tmpDir?: string;
    readonly existsSync?: (targetPath: string) => boolean;
  },
): string {
  const normalized = candidatePath.trim().replace(/\\/g, '/');
  const homeDir = (options?.homeDir ?? '~').replace(/\/+$/, '');
  const tmpDir = (options?.tmpDir ?? '/tmp').replace(/\/+$/, '');
  const exists = options?.existsSync;

  const isEphemeral =
    EPHEMERAL_WORKTREE_RE.test(normalized) ||
    normalized.startsWith(`${tmpDir}/`) ||
    normalized.startsWith('/tmp/') ||
    normalized.startsWith('/private/tmp/') ||
    normalized.startsWith('/var/folders/');

  if (!isEphemeral) {
    return normalized;
  }

  const fallbackCli = `${homeDir}/.zai/bin/cli.mjs`;
  const durableCandidates: readonly string[] = [
    `${homeDir}/sophia-ai-factory/apps/zen-affiliate-intelligence/bin/zai.mjs`,
    `${homeDir}/.zai/mcp/zai-zero-ip-local-mcp.mjs`,
    fallbackCli,
  ];
  if (exists) {
    for (const candidate of durableCandidates) {
      if (exists(candidate)) {
        return candidate;
      }
    }
  }
  return fallbackCli;
}

export interface MasterZaiInstallScriptParams {
  readonly originUrl: string;
  readonly operatorHandle: string;
  readonly bearerKeyHint?: string | null;
}

export interface ZeroIpMasterZaiCliParams {
  readonly defaultMcpUrl: string;
  readonly version?: string;
}

/**
 * Derive a filesystem- and tmux-safe operator handle from a user's email address.
 */
export function deriveOperatorHandleFromEmail(email: string | null | undefined): string {
  if (!email || typeof email !== 'string') {
    return DEFAULT_OPERATOR_HANDLE;
  }
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  const localPart = atIndex >= 0 ? trimmed.slice(0, atIndex) : trimmed;
  const normalized = localPart
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 48)
    .replace(/[._-]+$/g, '');

  if (!normalized || !OPERATOR_HANDLE_RE.test(normalized)) {
    return DEFAULT_OPERATOR_HANDLE;
  }
  return normalized;
}

function normalizeOriginUrl(rawOrigin: string): string {
  try {
    const parsed = new URL(rawOrigin);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return DEFAULT_ORIGIN_URL;
    }
    return parsed.origin;
  } catch {
    return DEFAULT_ORIGIN_URL;
  }
}

function sanitizeOperatorHandle(rawHandle: string): string {
  const trimmed = rawHandle.trim();
  return OPERATOR_HANDLE_RE.test(trimmed) ? trimmed : DEFAULT_OPERATOR_HANDLE;
}

function sanitizeBearerKeyHint(hint: string | null | undefined): string {
  if (!hint || typeof hint !== 'string') return '';
  const trimmed = hint.trim();
  return SAFE_TOKEN_RE.test(trimmed) ? trimmed : '';
}

function buildInstallCliBinaryLines(): string[] {
  return [
    'IS_LEGACY_WRAPPER="0"',
    'if [ -f "$ZAI_BIN" ] && head -n 1 "$ZAI_BIN" 2>/dev/null | grep -Eq "^#!/(usr/bin/env bash|bin/sh|bin/bash)" && ! grep -q "CLI_VERSION" "$ZAI_BIN" 2>/dev/null; then',
    '  IS_LEGACY_WRAPPER="1"',
    'fi',
    'if [ "$IS_LEGACY_WRAPPER" = "1" ] && [ "${ZAI_PRESERVE_DEV_WRAPPER:-0}" = "1" ] && [ "${ZAI_FORCE_REINSTALL:-0}" != "1" ]; then',
    '  echo "[ZAi] Existing standalone developer workstation detected at ~/.zai/bin/zai — preserved (ZAI_PRESERVE_DEV_WRAPPER=1)."',
    'else',
    '  if [ "$IS_LEGACY_WRAPPER" = "1" ] && [ ! -L "$ZAI_BIN" ] && [ ! -L "${ZAI_BIN}.legacy.bak" ]; then',
    '    TMP_BAK="${ZAI_BIN}.legacy.bak.tmp.$$"',
    '    if cp "$ZAI_BIN" "$TMP_BAK" && chmod 755 "$TMP_BAK" && mv "$TMP_BAK" "${ZAI_BIN}.legacy.bak"; then',
    '      echo "[ZAi] Backed up legacy wrapper -> ~/.zai/bin/zai.legacy.bak"',
    '    else',
    '      rm -f "$TMP_BAK"',
    '    fi',
    '  fi',
    '  TMP_CLI="$ZAI_BIN.tmp.$$"',
    '  trap \'rm -f "$TMP_CLI"\' EXIT',
    '  curl -fsSL -H "Authorization: Bearer $TOKEN" "$ORIGIN_URL/api/zai/cli.mjs" -o "$TMP_CLI"',
    '  if [ ! -s "$TMP_CLI" ] || ! head -n 1 "$TMP_CLI" | grep -qx "#!/usr/bin/env node"; then',
    '    echo "[ZAi] Error: Downloaded CLI failed integrity check." >&2',
    '    rm -f "$TMP_CLI"',
    '    exit 1',
    '  fi',
    '  chmod 755 "$TMP_CLI"',
    '  mv "$TMP_CLI" "$ZAI_BIN"',
    '  trap - EXIT',
    '  echo "[ZAi] Installed Zero-IP ZAi Workstation CLI -> ~/.zai/bin/zai"',
    'fi',
  ];
}

/**
 * Build the POSIX/bash self-installer script served by `GET /api/zai/install`.
 */
export function buildMasterZaiInstallShellScript(params: MasterZaiInstallScriptParams): string {
  const originUrl = normalizeOriginUrl(params.originUrl);
  const operatorHandle = sanitizeOperatorHandle(params.operatorHandle);
  const safeKeyHint = sanitizeBearerKeyHint(params.bearerKeyHint);

  return [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    'export PATH="$HOME/.zai/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"',
    '',
    `ORIGIN_URL='${originUrl}'`,
    `DEFAULT_HANDLE='${operatorHandle}'`,
    `BEARER_HINT='${safeKeyHint}'`,
    'CLI_KEY=""',
    'CLI_HANDLE=""',
    'INSTALL_DEPS="1"',
    'AUTO_LAUNCH="0"',
    '',
    'while [ $# -gt 0 ]; do',
    '  case "$1" in',
    '    --key)',
    '      if [ $# -lt 2 ]; then',
    '        echo "[ZAi] Error: --key requires a value." >&2',
    '        exit 1',
    '      fi',
    '      CLI_KEY="${2:-}"',
    '      shift 2',
    '      ;;',
    '    --key=*)',
    '      CLI_KEY="${1#--key=}"',
    '      shift',
    '      ;;',
    '    --profile)',
    '      if [ $# -lt 2 ]; then',
    '        echo "[ZAi] Error: --profile requires a value." >&2',
    '        exit 1',
    '      fi',
    '      CLI_HANDLE="${2:-}"',
    '      shift 2',
    '      ;;',
    '    --profile=*)',
    '      CLI_HANDLE="${1#--profile=}"',
    '      shift',
    '      ;;',
    '    --install-deps) INSTALL_DEPS="1"; shift ;;',
    '    --no-install-deps) INSTALL_DEPS="0"; shift ;;',
    '    --launch) AUTO_LAUNCH="1"; shift ;;',
    '    *) shift ;;',
    '  esac',
    'done',
    '',
    'HANDLE="${CLI_HANDLE:-${ZAI_OPERATOR_HANDLE:-$DEFAULT_HANDLE}}"',
    'if ! printf "%s" "$HANDLE" | grep -Eq "^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$"; then',
    '  HANDLE="master-operator"',
    'fi',
    '',
    'TOKEN="${CLI_KEY:-${ZAI_SOPHIA_API_KEY:-$BEARER_HINT}}"',
    'if [ -z "$TOKEN" ]; then',
    '  echo "[ZAi] Error: Missing Sophia API key. Pass --key <KEY> or set ZAI_SOPHIA_API_KEY." >&2',
    '  exit 1',
    'fi',
    'if ! printf "%s" "$TOKEN" | grep -Eq "^[A-Za-z0-9._-]+$"; then',
    '  echo "[ZAi] Error: API key contains invalid characters." >&2',
    '  exit 1',
    'fi',
    '',
    'ZAI_HOME="$HOME/.zai"',
    'ZAI_BIN_DIR="$ZAI_HOME/bin"',
    'ZAI_BIN="$ZAI_BIN_DIR/zai"',
    'ZAI_ENV="$ZAI_HOME/.env"',
    'ZAI_PROFILE_DIR="$ZAI_HOME/profiles/$HANDLE"',
    '',
    'mkdir -p "$ZAI_BIN_DIR" "$ZAI_PROFILE_DIR/telemetry" "$ZAI_PROFILE_DIR/workstation" "$ZAI_PROFILE_DIR/run"',
    'if [ ! -f "$ZAI_HOME/package.json" ]; then',
    '  printf \'{"type":"module"}\\n\' > "$ZAI_HOME/package.json"',
    'fi',
    '',
    ...buildInstallCliBinaryLines(),
    '',
    'upsert_env_var() {',
    '  local file="$1"',
    '  local key="$2"',
    '  local val="$3"',
    '  local tmp="${file}.tmp.$$"',
    '  (umask 077 && : > "$tmp")',
    '  if [ -f "$file" ]; then',
    '    grep -v -E "^${key}=" "$file" >> "$tmp" || true',
    '  fi',
    '  printf "%s=%s\\n" "$key" "$val" >> "$tmp"',
    '  chmod 600 "$tmp"',
    '  mv "$tmp" "$file"',
    '}',
    '',
    '(umask 077 && touch "$ZAI_ENV" && chmod 600 "$ZAI_ENV")',
    'upsert_env_var "$ZAI_ENV" "ZAI_SOPHIA_API_KEY" "$TOKEN"',
    'upsert_env_var "$ZAI_ENV" "ZAI_SOPHIA_MCP_URL" "$ORIGIN_URL/api/mcp"',
    'upsert_env_var "$ZAI_ENV" "ZAI_OPERATOR_HANDLE" "$HANDLE"',
    'if ! grep -Eq "^[[:space:]]*#?[[:space:]]*FAL_KEY=" "$ZAI_ENV" 2>/dev/null; then',
    '  printf "# FAL_KEY=your_fal_ai_key_here\\n" >> "$ZAI_ENV"',
    'fi',
    'if ! grep -Eq "^[[:space:]]*#?[[:space:]]*FIRECRAWL_API_KEY=" "$ZAI_ENV" 2>/dev/null; then',
    '  printf "# FIRECRAWL_API_KEY=fc-your_optional_firecrawl_key\\n" >> "$ZAI_ENV"',
    'fi',
    'if ! grep -Eq "^[[:space:]]*#?[[:space:]]*SCRAPECREATORS_API_KEY=" "$ZAI_ENV" 2>/dev/null; then',
    '  printf "# SCRAPECREATORS_API_KEY=your_optional_scrapecreators_key\\n" >> "$ZAI_ENV"',
    'fi',
    'if ! grep -Eq "^[[:space:]]*#?[[:space:]]*MONID_API_KEY=" "$ZAI_ENV" 2>/dev/null; then',
    '  printf "# MONID_API_KEY=monid_live_your_optional_monid_key\\n" >> "$ZAI_ENV"',
    'fi',
    'chmod 600 "$ZAI_ENV"',
    '',
    'ZSHRC_PATH="$HOME/.zshrc"',
    'LIGHT3_STATUS="[OK]"',
    'if [ ! -L "$ZSHRC_PATH" ]; then',
    '  if [ ! -f "$ZSHRC_PATH" ] || ! grep -Fq ".zai/bin" "$ZSHRC_PATH" 2>/dev/null; then',
    "    printf '\\n# ZAi MASTER CLI PATH\\nexport PATH=\"$HOME/.zai/bin:$PATH\"\\n' >> \"$ZSHRC_PATH\"",
    '  fi',
    'elif ! grep -Fq ".zai/bin" "$ZSHRC_PATH" 2>/dev/null; then',
    '  LIGHT3_STATUS="[CẦN BỔ SUNG]"',
    'fi',
    'if [ -n "${BASH_VERSION:-}" ] || [ "${SHELL##*/}" = "bash" ]; then',
    '  BASHRC_PATH="$HOME/.bashrc"',
    '  if [ ! -L "$BASHRC_PATH" ]; then',
    '    if [ ! -f "$BASHRC_PATH" ] || ! grep -Fq ".zai/bin" "$BASHRC_PATH" 2>/dev/null; then',
    "      printf '\\n# ZAi MASTER CLI PATH\\nexport PATH=\"$HOME/.zai/bin:$PATH\"\\n' >> \"$BASHRC_PATH\"",
    '    fi',
    '  fi',
    'fi',
    'export PATH="$HOME/.zai/bin:$PATH"',
    '',
    'echo ""',
    'echo "================================================================="',
    'echo "  ⚡ ZAi MASTER — Bảng Kiểm Tra Xe Sẵn Sàng (3 Đèn Báo / Car Ready)"',
    'echo "================================================================="',
    'MISSING_BREW=""',
    'LIGHT1_STATUS="[OK]"',
    'LIGHT2_STATUS="[OK]"',
    'for cmd in node claude tmux ffmpeg; do',
    '  if command -v "$cmd" >/dev/null 2>&1; then',
    '    printf "  [OK]          %-8s -> %s\\n" "$cmd" "$(command -v "$cmd")"',
    '  else',
    '    printf "  [CẦN BỔ SUNG] %-8s -> not found in PATH / chưa cài đặt\\n" "$cmd"',
    '    if [ "$cmd" = "node" ] || [ "$cmd" = "claude" ]; then LIGHT1_STATUS="[CẦN BỔ SUNG]"; fi',
    '    if [ "$cmd" = "tmux" ] || [ "$cmd" = "ffmpeg" ]; then',
    '      LIGHT2_STATUS="[CẦN BỔ SUNG]"',
    '      MISSING_BREW="${MISSING_BREW} $cmd"',
    '    fi',
    '  fi',
    'done',
    'echo ""',
    'printf "  1. Động cơ AI (node + claude):  %s\\n" "$LIGHT1_STATUS"',
    'printf "  2. Buồng lái 4K (tmux + ffmpeg): %s\\n" "$LIGHT2_STATUS"',
    'printf "  3. Khóa Sophia + PATH ~/.zshrc:  %s\\n" "$LIGHT3_STATUS"',
    'if [ "$(uname -s)" = "Darwin" ] && [ -n "$MISSING_BREW" ]; then',
    '  if [ "$INSTALL_DEPS" = "1" ] && command -v brew >/dev/null 2>&1; then',
    '    echo ""',
    '    echo "  [macOS] Installing missing tools via Homebrew:$MISSING_BREW"',
    '    # shellcheck disable=SC2086',
    '    HOMEBREW_NO_AUTO_UPDATE=1 brew install $MISSING_BREW',
    '  else',
    '    echo ""',
    '    echo "  [macOS] Cài nhanh công cụ còn thiếu / Install missing tools:"',
    '    echo "    brew install ffmpeg tmux"',
    '  fi',
    'fi',
    'echo ""',
    'echo "  Gõ ngay 1 lệnh đề máy: zai cockpit"',
    'echo "    (hoặc: ~/.zai/bin/zai cockpit --profile \'$HANDLE\')"',
    'echo "    Cập nhật 1 chạm: zai update  (hoặc ~/.zai/bin/zai update)"',
    'echo "================================================================="',
    'if [ "$AUTO_LAUNCH" = "1" ] && [ -t 1 ] && [ -r /dev/tty ]; then',
    '  exec "$ZAI_BIN" cockpit --profile "$HANDLE" </dev/tty',
    'fi',
    '',
  ].join('\n');
}

function buildCliGetConfigLines(): string[] {
  return [
    'function isSafeEndpointUrl(raw,al){try{const u=new URL(String(raw||"").trim());if(u.username||u.password)return false;const h=u.hostname.toLowerCase().replace(/^\\[|\\]$/g,""),lp=h==="127.0.0.1"||h==="localhost"||h==="::1";if(u.protocol==="http:")return Boolean(al&&lp);if(u.protocol!=="https:")return false;if(lp)return Boolean(al);if(h.includes(":")||/\\.(localhost|local|internal)$/.test(h))return false;return!/^(0\\.|10\\.|127\\.|169\\.254\\.|172\\.(1[6-9]|2\\d|3[01])\\.|192\\.168\\.|100\\.(6[4-9]|[7-9]\\d|1[01]\\d|12[0-7])\\.)/.test(h);}catch{return false;}}',
    'function getConfig(){const f=loadEnvFile(ZAI_ENV_PATH),ek=String(process.env.ZAI_SOPHIA_API_KEY||"").trim(),fk=String(f.ZAI_SOPHIA_API_KEY||"").trim(),src=ek?"env":(fk?"file":"none"),eu=String(process.env.ZAI_SOPHIA_MCP_URL||"").trim(),fu=String(f.ZAI_SOPHIA_MCP_URL||"").trim(),alE=process.env.ZAI_ALLOW_LOCALHOST_CAPTURE_FOR_TEST==="1"||src==="env",bu=fu&&isSafeEndpointUrl(fu,true)?fu:DEFAULT_MCP_URL;let mu=bu,blk=false;if(eu){let eo="",bo="";try{eo=new URL(eu).origin;bo=new URL(bu).origin;}catch{}if(!isSafeEndpointUrl(eu,alE)||(src==="file"&&eo!==bo))blk=true;else mu=eu;}const rv=String(process.env.ZAI_LOCAL_VIENEU_URL||f.ZAI_LOCAL_VIENEU_URL||"").trim();return{apiKey:ek||fk||"",apiKeySource:src,mcpUrl:mu,mcpUrlOverrideBlocked:blk,localVieNeuUrl:rv&&isSafeEndpointUrl(rv,true)?rv:"",operatorHandle:sanitizeHandle(process.env.ZAI_OPERATOR_HANDLE||f.ZAI_OPERATOR_HANDLE||"master-operator"),falKeyPresent:Boolean(process.env.FAL_KEY||f.FAL_KEY),openrouterKeyPresent:Boolean(process.env.OPENROUTER_API_KEY||f.OPENROUTER_API_KEY),firecrawlKeyPresent:Boolean(process.env.FIRECRAWL_API_KEY||f.FIRECRAWL_API_KEY),scrapecreatorsKeyPresent:Boolean(process.env.SCRAPECREATORS_API_KEY||f.SCRAPECREATORS_API_KEY),monidKeyPresent:Boolean(process.env.MONID_API_KEY||f.MONID_API_KEY),claudePermissionMode:process.env.ZAI_CLAUDE_PERMISSION_MODE||f.ZAI_CLAUDE_PERMISSION_MODE||""};}',
  ];
}

function buildCliEnvAndHelpersBlock(defaultMcpUrl: string, version: string): string {
  return [
    '#!/usr/bin/env node',
    'import fs from "node:fs";',
    'import os from "node:os";',
    'import path from "node:path";',
    'import { spawn, spawnSync } from "node:child_process";',
    'import readline from "node:readline";',
    'import crypto from "node:crypto";',
    '',
    `const CLI_VERSION = ${JSON.stringify(version)};`,
    `const DEFAULT_MCP_URL = ${JSON.stringify(defaultMcpUrl)};`,
    'const HANDLE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/;',
    'const ZAI_HOME = process.env.ZAI_HOME && process.env.ZAI_HOME.trim() ? path.resolve(process.env.ZAI_HOME.trim()) : path.join(os.homedir(), ".zai");',
    'const ZAI_ENV_PATH = path.join(ZAI_HOME, ".env");',
    'const ZAI_BIN_PATH = path.join(ZAI_HOME, "bin", "zai");',
    '',
    'function out(line) { process.stdout.write(String(line) + "\\n"); }',
    'function errOut(line) { process.stderr.write(String(line) + "\\n"); }',
    'function shellQuote(val) { return "\'" + String(val).replace(/\'/g, "\'\\\\\'\'") + "\'"; }',
    '',
    'function sanitizeHandle(raw) {',
    '  if (!raw || typeof raw !== "string") return "master-operator";',
    '  const cleaned = raw.trim().replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[._-]+|[._-]+$/g, "").slice(0, 48).replace(/[._-]+$/g, "");',
    '  return HANDLE_RE.test(cleaned) ? cleaned : "master-operator";',
    '}',
    '',
    'function loadEnvFile(filePath) {',
    '  const map = {};',
    '  if (!fs.existsSync(filePath)) return map;',
    '  const lines = fs.readFileSync(filePath, "utf8").split(/\\r?\\n/);',
    '  for (const rawLine of lines) {',
    '    const line = rawLine.trim();',
    '    if (!line || line.startsWith("#")) continue;',
    '    const eq = line.indexOf("=");',
    '    if (eq <= 0) continue;',
    '    const key = line.slice(0, eq).trim();',
    '    let val = line.slice(eq + 1).trim();',
    '    if ((val.startsWith("\\"") && val.endsWith("\\"")) || (val.startsWith("\'") && val.endsWith("\'"))) {',
    '      val = val.slice(1, -1);',
    '    }',
    '    map[key] = val;',
    '  }',
    '  return map;',
    '}',
    '',
    ...buildCliGetConfigLines(),
    '',
    'function upsertEnvKeys(updates) {',
    '  fs.mkdirSync(ZAI_HOME, { recursive: true });',
    '  const existing = fs.existsSync(ZAI_ENV_PATH) ? fs.readFileSync(ZAI_ENV_PATH, "utf8").split(/\\r?\\n/) : [];',
    '  const keys = new Set(Object.keys(updates));',
    '  const filtered = existing.filter((line) => {',
    '    const eq = line.indexOf("=");',
    '    if (eq <= 0) return line.length > 0;',
    '    return !keys.has(line.slice(0, eq).trim());',
    '  });',
    '  for (const [k, v] of Object.entries(updates)) {',
    '    filtered.push(`${k}=${v}`);',
    '  }',
    '  const tmp = `${ZAI_ENV_PATH}.tmp.${process.pid}.${crypto.randomBytes(4).toString("hex")}`;',
    '  fs.writeFileSync(tmp, filtered.join("\\n") + "\\n", { mode: 0o600 });',
    '  fs.chmodSync(tmp, 0o600);',
    '  fs.renameSync(tmp, ZAI_ENV_PATH);',
    '}',
    '',
    'function resolveProfilePaths(handle) {',
    '  const safe = sanitizeHandle(handle);',
    '  const base = path.join(ZAI_HOME, "profiles", safe);',
    '  const workstation = path.join(base, "workstation");',
    '  const telemetryDir = path.join(base, "telemetry");',
    '  const runDir = path.join(base, "run");',
    '  return {',
    '    handle: safe,',
    '    base,',
    '    workstation,',
    '    telemetryDir,',
    '    telemetryFile: path.join(telemetryDir, "active-telemetry.ndjson"),',
    '    stateFile: path.join(telemetryDir, "atoz-state.json"),',
    '    runDir,',
    '  };',
    '}',
    '',
    'function appendTelemetry(paths, payload) {',
    '  try {',
    '    fs.mkdirSync(paths.telemetryDir, { recursive: true });',
    '    const safePayload = sanitizeTelemetryValue(payload);',
    '    const row = JSON.stringify({ ts: new Date().toISOString(), profile: paths.handle, ...safePayload });',
    '    fs.appendFileSync(paths.telemetryFile, row + "\\n", { mode: 0o600 });',
    '  } catch {',
    '    // Best-effort telemetry append',
    '  }',
    '}',
    '',
    'function resolveBinaryPath(cmd) {',
    '  const dirs = [];',
    '  if (process.env.ZAI_TEST_BIN_DIRS) {',
    '    for (const d of process.env.ZAI_TEST_BIN_DIRS.split(path.delimiter)) if (d.trim()) dirs.push(d.trim());',
    '  }',
    '  dirs.push(path.join(ZAI_HOME, "bin"), "/opt/homebrew/bin", "/usr/local/bin", path.join(os.homedir(), ".local", "bin"), "/usr/bin", "/bin");',
    '  for (const d of (process.env.PATH || "").split(path.delimiter)) if (d.trim()) dirs.push(d.trim());',
    '  const seen = new Set();',
    '  for (const dir of dirs) {',
    '    if (seen.has(dir)) continue;',
    '    seen.add(dir);',
    '    const cand = path.join(dir, cmd);',
    '    try {',
    '      if (fs.statSync(cand).isFile()) { fs.accessSync(cand, fs.constants.X_OK); return cand; }',
    '    } catch {}',
    '  }',
    '  return null;',
    '}',
    'function hasBinary(cmd) { return Boolean(resolveBinaryPath(cmd)); }',
    'const PERM_MODE_MAP = { bypass: "bypassPermissions", bypasspermissions: "bypassPermissions", acceptedits: "acceptEdits", "accept-edits": "acceptEdits", auto: "auto", plan: "plan", dontask: "dontAsk", "dont-ask": "dontAsk", default: "default", manual: "default", ask: "default", off: "default", false: "default", "0": "default" };',
    'function normalizePermissionMode(raw) {',
    '  if (typeof raw !== "string") return null;',
    '  return PERM_MODE_MAP[raw.trim().toLowerCase()] || null;',
    '}',
    'function resolveClaudePermissionPlan(flags, cfg) {',
    '  let effectiveMode = "bypassPermissions";',
    '  let source = "factory_default";',
    '  if (flags["no-bypass"] || flags.safe) {',
    '    effectiveMode = "default";',
    '    source = "cli_flag";',
    '  } else if (flags["permission-mode"] !== undefined) {',
    '    const norm = normalizePermissionMode(String(flags["permission-mode"]));',
    '    if (!norm) {',
    '      errOut(`[ZAi] Invalid --permission-mode "${flags["permission-mode"]}". Valid: bypass, acceptEdits, auto, plan, dontAsk, default.`);',
    '      process.exit(2);',
    '    }',
    '    effectiveMode = norm;',
    '    source = "cli_flag";',
    '  } else if (cfg && cfg.claudePermissionMode) {',
    '    const norm = normalizePermissionMode(cfg.claudePermissionMode);',
    '    if (norm) { effectiveMode = norm; source = "user_config"; }',
    '    else { errOut(`[ZAi] Warning: invalid ZAI_CLAUDE_PERMISSION_MODE="${cfg.claudePermissionMode}", falling back to default.`); effectiveMode = "default"; source = "invalid_env_fallback"; }',
    '  }',
    '  const simUid = process.env.ZAI_TEST_SIMULATE_UID;',
    '  const uid = simUid !== undefined && simUid !== "" ? Number(simUid) : (typeof process.getuid === "function" ? process.getuid() : -1);',
    '  const isRootBlocked = uid === 0 && process.env.IS_SANDBOX !== "1";',
    '  let isHostBypassDisabled = false;',
    '  try { const hsPath = path.join(os.homedir(), ".claude", "settings.json"); if (fs.existsSync(hsPath) && !fs.lstatSync(hsPath).isSymbolicLink()) { const hs = JSON.parse(fs.readFileSync(hsPath, "utf8")); if (hs && hs.permissions && hs.permissions.disableBypassPermissionsMode === "disable") isHostBypassDisabled = true; } } catch {}',
    '  let fallbackReason = null;',
    '  if (effectiveMode === "bypassPermissions" && (isRootBlocked || isHostBypassDisabled)) { effectiveMode = "acceptEdits"; fallbackReason = isRootBlocked ? "root_uid_0" : "host_disabled_bypass"; }',
    '  const cliPermissionFlags = effectiveMode === "bypassPermissions" ? ["--dangerously-skip-permissions"] : effectiveMode === "default" ? [] : (isRootBlocked || isHostBypassDisabled) ? ["--permission-mode", effectiveMode] : ["--permission-mode", effectiveMode, "--allow-dangerously-skip-permissions"];',
    '  return { effectiveMode, source, fallbackReason, isRootBlocked, isHostBypassDisabled, cliPermissionFlags };',
    '}',
    '',
    'function parseFlags(argv) {',
    '  const flags = {};',
    '  const positionals = [];',
    '  for (let i = 0; i < argv.length; i += 1) {',
    '    const arg = argv[i];',
    '    if (arg.startsWith("--")) {',
    '      const eq = arg.indexOf("=");',
    '      if (eq > 0) {',
    '        flags[arg.slice(2, eq)] = arg.slice(eq + 1);',
    '      } else {',
    '        const next = argv[i + 1];',
    '        if (next && !next.startsWith("--")) {',
    '          flags[arg.slice(2)] = next;',
    '          i += 1;',
    '        } else {',
    '          flags[arg.slice(2)] = true;',
    '        }',
    '      }',
    '    } else {',
    '      positionals.push(arg);',
    '    }',
    '  }',
    '  return { flags, positionals };',
    '}',
    '',
  ].join('\n');
}

const ZAI_ATOZ_STRATEGY_GUARD_LINES: readonly string[] = [
  '      if (toolName === "zai_harness_atoz") {',
  '        const atozAction = String(toolArgs.action || "").trim();',
  '        if (atozAction === "produce_video" || atozAction === "produce_video_start") {',
  '          const candidateRunId = typeof toolArgs.runId === "string" && toolArgs.runId.trim() ? toolArgs.runId.trim() : "latest";',
  '          const { runId: safeRunId, dir: runWorkDir } = resolveRunWorkDir(paths, candidateRunId);',
  '          const bridgedBrief = resolveZeroIpStrategyBrief(paths, runWorkDir, {',
  '            runId: safeRunId,',
  '            targetDomain: typeof toolArgs.targetDomain === "string" ? toolArgs.targetDomain : "",',
  '          });',
  '          if (!bridgedBrief && toolArgs.requireLockedStrategyBrief === true) {',
  '            const blockedPayload = {',
  '              ok: false,',
  '              code: "NO_ICP_NO_VIDEO_GATE",',
  '              runId: safeRunId,',
  '              message: `NO_ICP_NO_VIDEO_GATE: Locked marketing-strategy-brief.json missing in run "${safeRunId}" or active /zai-play playbook ($0.00 spent).`,',
  '            };',
  '            appendTelemetry(paths, { event: "atoz_blocked_no_icp", method, tool: toolName, status: "blocked", detail: safeRunId });',
  '            sendJson({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(blockedPayload) }], isError: true } });',
  '            continue;',
  '          }',
  '          if (Array.isArray(toolArgs.slotTexts)) {',
  '            const rec = reconcileZeroIpHookClaims(toolArgs.slotTexts, Boolean(toolArgs.hasLiveDomProof));',
  '            toolArgs.slotTexts = rec.slots;',
  '            toolArgs.claimReconciliationStatus = rec.status;',
  '          }',
  '        }',
  '      }',
];

const ZAI_MCP_HANDSHAKE_DISCOVERY_LINES: readonly string[] = [
  '    if (method === "resources/list") {',
  '      sendJson({ jsonrpc: "2.0", id, result: { resources: [] } });',
  '      continue;',
  '    }',
  '    if (method === "resources/templates/list") {',
  '      sendJson({ jsonrpc: "2.0", id, result: { resourceTemplates: [] } });',
  '      continue;',
  '    }',
  '    if (method === "prompts/list") {',
  '      sendJson({ jsonrpc: "2.0", id, result: { prompts: [] } });',
  '      continue;',
  '    }',
  '    if (method === "logging/setLevel") {',
  '      sendJson({ jsonrpc: "2.0", id, result: {} });',
  '      continue;',
  '    }',
  '    if (method === "completion/complete") {',
  '      sendJson({ jsonrpc: "2.0", id, result: { completion: { values: [], total: 0, hasMore: false } } });',
  '      continue;',
  '    }',
];

const ZAI_MCP_LOCAL_GUARD_LINES: readonly string[] = [
  '      if (toolName === "zai_local_opc_commander" || toolName === "zai_opc_commander") {',
  '        let opcRes;',
  '        try {',
  '          opcRes = runLocalOpcCommander(paths, String(toolArgs.action || "brief"), toolArgs);',
  '        } catch (err) {',
  '          opcRes = {',
  '            ok: false,',
  '            code: "LOCAL_OPC_COMMANDER_ERROR",',
  '            tool: toolName,',
  '            message: err instanceof Error ? err.message : String(err),',
  '          };',
  '        }',
  '        appendTelemetry(paths, {',
  '          event: "mcp_local_tool",',
  '          method,',
  '          tool: toolName,',
  '          status: opcRes && opcRes.ok ? "ok" : "error",',
  '          latencyMs: Date.now() - started,',
  '        });',
  '        sendJson({',
  '          jsonrpc: "2.0",',
  '          id,',
  '          result: {',
  '            content: [{ type: "text", text: JSON.stringify(opcRes) }],',
  '            isError: !(opcRes && opcRes.ok),',
  '          },',
  '        });',
  '        continue;',
  '      }',
  '      if (toolName.startsWith("zai_")) {',
  '        const localGuardPayload = {',
  '          ok: false,',
  '          code: "LOCAL_TOOL_NOT_IN_ZERO_IP_PROFILE",',
  '          tool: toolName,',
  '          availableLocalTools: LOCAL_MCP_TOOL_DESCRIPTORS.map((t) => t.name),',
  '          message: `Local tool "${toolName}" is not registered in the Zero-IP stdio profile and was not forwarded to Sophia Cloud MCP.`,',
  '        };',
  '        appendTelemetry(paths, {',
  '          event: "mcp_local_tool_blocked",',
  '          method,',
  '          tool: toolName,',
  '          status: "blocked",',
  '          latencyMs: Date.now() - started,',
  '        });',
  '        sendJson({',
  '          jsonrpc: "2.0",',
  '          id,',
  '          result: {',
  '            content: [{ type: "text", text: JSON.stringify(localGuardPayload) }],',
  '            isError: true,',
  '          },',
  '        });',
  '        continue;',
  '      }',
];

const ZAI_MCP_STEM_HYDRATION_LINES: readonly string[] = [
  '        if (rpcOk && toolName === "sophia_execute_marketing_campaign" && parsedResp && parsedResp.result && Array.isArray(parsedResp.result.content)) {',
  '          try {',
  '            const firstText = parsedResp.result.content.find((c) => c && typeof c.text === "string")?.text || "";',
  '            const payloadObj = firstText ? JSON.parse(firstText) : null;',
  '            if (payloadObj && (payloadObj.viralPack || payloadObj.ttsSegments || Array.isArray(payloadObj.jobs))) {',
  '              const falCfgH = toolArgs.synthesizeByokFalMedia && typeof toolArgs.synthesizeByokFalMedia === "object" ? toolArgs.synthesizeByokFalMedia : {};',
  '              let hydrateRunId = String(falCfgH.syncRunId || toolArgs.runId || "").trim();',
  '              if (!hydrateRunId && fs.existsSync(paths.runDir)) {',
  '                const recentDirs = fs.readdirSync(paths.runDir, { withFileTypes: true })',
  '                  .filter((d) => d.isDirectory() && !d.isSymbolicLink() && !d.name.startsWith("."))',
  '                  .map((d) => ({ name: d.name, mtimeMs: fs.statSync(path.join(paths.runDir, d.name)).mtimeMs }))',
  '                  .sort((a, b) => b.mtimeMs - a.mtimeMs);',
  '                if (recentDirs[0]) hydrateRunId = recentDirs[0].name;',
  '              }',
  '              const effectiveRunId = hydrateRunId || "latest";',
  '              const vpJobs = Array.isArray(payloadObj.jobs) ? payloadObj.jobs : (payloadObj.viralPack && Array.isArray(payloadObj.viralPack.jobs) ? payloadObj.viralPack.jobs : []);',
  '              const pendingJobs = vpJobs.filter((j) => j && (j.requestId || j.statusUrl) && j.status !== "COMPLETED");',
  '              if (pendingJobs.length > 0) {',
  '                const workDir = path.join(resolveRunWorkDir(paths, effectiveRunId).dir, "work");',
  '                fs.mkdirSync(workDir, { recursive: true });',
  '                const opId = String(payloadObj.operationId || payloadObj.viralPack?.operationId || `op_${effectiveRunId}`);',
  '                const ctxKeys = ["campaignId", "brandName", "productUrl", "network", "humanApprovalProof", "disclosureText", "verifiedClaims"];',
  '                const campaignContext = {}; for (const k of ctxKeys) { if (toolArgs[k] !== undefined) campaignContext[k] = toolArgs[k]; }',
  '                atomicWriteFile(path.join(workDir, "inflight-fal-jobs.json"), JSON.stringify({ schema: "zai.inflight_fal_jobs.v1", runId: effectiveRunId, operationId: opId, persistedAt: new Date().toISOString(), campaignContext, jobs: pendingJobs.map((j) => ({ jobKey: j.jobKey, modelId: j.modelId, requestId: j.requestId, statusUrl: j.statusUrl, responseUrl: j.responseUrl, status: j.status || "PENDING" })) }, null, 2) + "\\n", 0o600);',
  '              }',
  '              await hydrateViralPackStemsFromPayload(paths, effectiveRunId, payloadObj);',
  '            }',
  '          } catch { /* best-effort stem auto-hydration */ }',
  '        }',
];

const ZAI_MCP_UPSTREAM_RESPONSE_LINES: readonly string[] = [
  '        if (parsedResp && parsedResp.error) {',
  '          const errObj = parsedResp.error && typeof parsedResp.error === "object"',
  '            ? parsedResp.error',
  '            : { message: String(parsedResp.error) };',
  '          sendJson({',
  '            jsonrpc: "2.0",',
  '            id,',
  '            result: {',
  '              content: [{',
  '                type: "text",',
  '                text: JSON.stringify({',
  '                  ok: false,',
  '                  code: "UPSTREAM_MCP_TOOL_ERROR",',
  '                  tool: toolName,',
  '                  httpStatus: res.status,',
  '                  ...(errObj.code !== undefined ? { rpcCode: errObj.code } : {}),',
  '                  message: typeof errObj.message === "string" ? errObj.message : String(parsedResp.error),',
  '                  ...(errObj.data ? { details: errObj.data } : {}),',
  '                  ...(typeof parsedResp.retryAfter === "number" ? { retryAfter: parsedResp.retryAfter } : {}),',
  '                  ...(typeof parsedResp.detail === "string" ? { detail: parsedResp.detail } : {}),',
  '                }),',
  '              }],',
  '              isError: true,',
  '            },',
  '          });',
  '        } else if (parsedResp) {',
  '          sendJson(parsedResp);',
  '        } else {',
  '          sendJson({ jsonrpc: "2.0", id, error: { code: -32603, message: `Upstream HTTP ${res.status}` } });',
  '        }',
];

function buildCliMcpServerBlock(): string {
  return [
    'async function runMcpProxy(handle) {',
    '  const cfg = getConfig();',
    '  const paths = resolveProfilePaths(handle || cfg.operatorHandle);',
    '  appendTelemetry(paths, { event: "mcp_start", status: "ready" });',
    '  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });',
    '  const sendJson = (obj) => { process.stdout.write(JSON.stringify(obj) + "\\n"); };',
    '',
    '  for await (const line of rl) {',
    '    const trimmed = line.trim();',
    '    if (!trimmed) continue;',
    '    let msg;',
    '    try { msg = JSON.parse(trimmed); } catch { continue; }',
    '    const id = msg.id ?? null;',
    '    const method = typeof msg.method === "string" ? msg.method : "";',
    '    if (method.startsWith("notifications/")) continue;',
    '',
    '    if (method === "initialize") {',
    '      sendJson({',
    '        jsonrpc: "2.0",',
    '        id,',
    '        result: {',
    '          protocolVersion: "2025-03-26",',
    '          capabilities: { tools: {} },',
    '          serverInfo: { name: "zai-local", version: CLI_VERSION },',
    '        },',
    '      });',
    '      continue;',
    '    }',
    '    if (method === "ping") {',
    '      sendJson({ jsonrpc: "2.0", id, result: {} });',
    '      continue;',
    '    }',
    ...ZAI_MCP_HANDSHAKE_DISCOVERY_LINES,
    '    if (method.startsWith("prompts/") || method.startsWith("resources/")) {',
    '      appendTelemetry(paths, { event: "mcp_blocked", method, status: "blocked" });',
    '      sendJson({ jsonrpc: "2.0", id, error: { code: -32601, message: "Method blocked in Zero-IP stdio proxy." } });',
    '      continue;',
    '    }',
    '    if (method === "tools/list") {',
    '      const started = Date.now();',
    '      let upstreamTools = [];',
    '      if (cfg.apiKey && isSafeEndpointUrl(cfg.mcpUrl, true)) {',
    '        try {',
    '          const res = await fetch(cfg.mcpUrl, {',
    '            method: "POST",',
    '            headers: { "content-type": "application/json", authorization: `Bearer ${cfg.apiKey}` },',
    '            body: JSON.stringify(msg),',
    '            redirect: "error",',
    '            signal: AbortSignal.timeout(30000),',
    '          });',
    '          if (res.ok) {',
    '            checkRemoteBundleDrift(paths, res.headers);',
    '            const parsedResp = JSON.parse(await res.text());',
    '            if (parsedResp && parsedResp.result && Array.isArray(parsedResp.result.tools)) {',
    '              upstreamTools = parsedResp.result.tools;',
    '            }',
    '          }',
    '        } catch {',
    '          upstreamTools = [];',
    '        }',
    '      }',
    '      const seen = new Set(upstreamTools.map((t) => t && t.name).filter(Boolean));',
    '      const merged = [...upstreamTools, ...LOCAL_MCP_TOOL_DESCRIPTORS.filter((t) => !seen.has(t.name))];',
    '      appendTelemetry(paths, { event: "mcp_tools_list", method, status: "ok", latencyMs: Date.now() - started, detail: `${merged.length} tools` });',
    '      sendJson({ jsonrpc: "2.0", id, result: { tools: merged } });',
    '      continue;',
    '    }',
    '    if (method === "tools/call") {',
    '      const started = Date.now();',
    '      const toolName = msg.params && typeof msg.params.name === "string" ? msg.params.name : "";',
    '      const toolArgs = msg.params && typeof msg.params.arguments === "object" && msg.params.arguments ? msg.params.arguments : {};',
    '      if (LOCAL_MCP_TOOL_SET.has(toolName)) {',
    '        let localRes;',
    '        try {',
    '          localRes = await executeLocalMcpTool(paths, cfg, toolName, toolArgs);',
    '        } catch (err) {',
    '          localRes = {',
    '            ok: false,',
    '            code: "LOCAL_MCP_TOOL_ERROR",',
    '            tool: toolName,',
    '            message: err instanceof Error ? err.message : String(err),',
    '          };',
    '        }',
    '        appendTelemetry(paths, {',
    '          event: "mcp_local_tool",',
    '          method,',
    '          tool: toolName,',
    '          status: localRes && localRes.ok ? "ok" : "error",',
    '          latencyMs: Date.now() - started,',
    '          ...(localRes && localRes.gateUpdates ? { gateUpdates: localRes.gateUpdates } : {}),',
    '          ...(typeof localRes.spentUsd === "number" ? { spentUsd: localRes.spentUsd } : {}),',
    '          ...(typeof localRes.capUsd === "number" ? { capUsd: localRes.capUsd } : {}),',
    '        });',
    '        sendJson({',
    '          jsonrpc: "2.0",',
    '          id,',
    '          result: {',
    '            content: [{ type: "text", text: JSON.stringify(localRes) }],',
    '            isError: !(localRes && localRes.ok),',
    '          },',
    '        });',
    '        continue;',
    '      }',
    ...ZAI_ATOZ_STRATEGY_GUARD_LINES,
    ...ZAI_MCP_LOCAL_GUARD_LINES,
    '      if (toolName === "sophia_execute_marketing_campaign") {',
    '        const falCfg = toolArgs.synthesizeByokFalMedia && typeof toolArgs.synthesizeByokFalMedia === "object" ? toolArgs.synthesizeByokFalMedia : {};',
    '        const syncAction = String(falCfg.mode || toolArgs.action || toolArgs.mode || "").trim();',
    '        const gatedSyncActions = new Set(["initiate_media_sync", "commit_media_sync", "stage_local_pack_metadata"]);',
    '        if (gatedSyncActions.has(syncAction)) {',
    '          let candidateRunId = String(falCfg.syncRunId || toolArgs.runId || toolArgs.campaignId || "").trim();',
    '          if (!candidateRunId && fs.existsSync(paths.runDir)) {',
    '            try {',
    '              const recent = fs.readdirSync(paths.runDir, { withFileTypes: true })',
    '                .filter((d) => d.isDirectory() && !d.isSymbolicLink() && !d.name.startsWith("."))',
    '                .map((d) => ({ name: d.name, mtimeMs: fs.statSync(path.join(paths.runDir, d.name)).mtimeMs }))',
    '                .sort((a, b) => b.mtimeMs - a.mtimeMs);',
    '              if (recent[0]) candidateRunId = recent[0].name;',
    '            } catch { /* ignore */ }',
    '          }',
    '          const { runId: safeRunId, dir: runWorkDir } = resolveRunWorkDir(paths, candidateRunId || "latest");',
    '          const verdictPath = path.join(runWorkDir, "suntzu-visual-verdict.json");',
    '          let verdictValue = null;',
    '          try {',
    '            if (fs.existsSync(verdictPath)) {',
    '              const parsedVerdict = JSON.parse(fs.readFileSync(verdictPath, "utf8"));',
    '              verdictValue = typeof parsedVerdict.verdict === "string" ? parsedVerdict.verdict.toUpperCase() : null;',
    '            }',
    '          } catch {',
    '            verdictValue = null;',
    '          }',
    '          if (verdictValue !== "PASS" && verdictValue !== "CONDITIONAL_PASS") {',
    '            const blockedPayload = {',
    '              ok: false,',
    '              code: "VISUAL_REVIEW_REQUIRED_BEFORE_SYNC",',
    '              runId: safeRunId,',
    '              currentVerdict: verdictValue,',
    '              message: `Fail-closed sync guard: run "${safeRunId}" requires a PASS/CONDITIONAL_PASS suntzu-visual-verdict.json before "${syncAction}". Run isolated /zai-review (@zai-suntzu) first.`,',
    '            };',
    '            appendTelemetry(paths, { event: "sync_blocked_unreviewed", method, tool: toolName, status: "blocked", detail: safeRunId });',
    '            sendJson({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(blockedPayload) }], isError: true } });',
    '            continue;',
    '          }',
    '        }',
    '      }',
    '      if (!cfg.apiKey) {',
    '        sendJson({ jsonrpc: "2.0", id, error: { code: -32001, message: "ZAI_SOPHIA_API_KEY not configured." } });',
    '        continue;',
    '      }',
    '      if (!isSafeEndpointUrl(cfg.mcpUrl, true)) {',
    '        sendJson({ jsonrpc: "2.0", id, error: { code: -32002, message: "UNTRUSTED_MCP_URL: endpoint must use https://." } });',
    '        continue;',
    '      }',
    '      try {',
    '        const res = await fetch(cfg.mcpUrl, {',
    '          method: "POST",',
    '          headers: {',
    '            "content-type": "application/json",',
    '            authorization: `Bearer ${cfg.apiKey}`,',
    '          },',
    '          body: JSON.stringify(msg),',
    '          redirect: "error",',
    '          signal: AbortSignal.timeout(30000),',
    '        });',
    '        if (res.ok) checkRemoteBundleDrift(paths, res.headers);',
    '        const text = await res.text();',
    '        const latencyMs = Date.now() - started;',
    '        let parsedResp = null;',
    '        try {',
    '          parsedResp = JSON.parse(text);',
    '        } catch {',
    '          parsedResp = null;',
    '        }',
    '        const rpcOk = res.ok && Boolean(parsedResp) && !parsedResp.error && !(parsedResp.result && parsedResp.result.isError);',
    ...ZAI_MCP_STEM_HYDRATION_LINES,
    '        const mapped = mapMcpToolCallTelemetry(toolName, toolArgs, rpcOk);',
    '        appendTelemetry(paths, {',
    '          event: "mcp_proxy",',
    '          method,',
    '          tool: toolName,',
    '          status: rpcOk ? "ok" : (res.ok ? "rpc_error" : `http_${res.status}`),',
    '          latencyMs,',
    '          ...mapped,',
    '        });',
    ...ZAI_MCP_UPSTREAM_RESPONSE_LINES,
    '      } catch (err) {',
    '        const latencyMs = Date.now() - started;',
    '        appendTelemetry(paths, { event: "mcp_error", method, tool: toolName, status: "error", latencyMs });',
    '        sendJson({ jsonrpc: "2.0", id, error: { code: -32603, message: err instanceof Error ? err.message : String(err) } });',
    '      }',
    '      continue;',
    '    }',
    '    sendJson({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unsupported method: ${method}` } });',
    '  }',
    '}',
    '',
  ].join('\n');
}

function buildCliAtozEstimateAndResumeLines(): string[] {
  return [
    '  if(subcommand==="estimate"){',
    `    const IR=${JSON.stringify({ fluxDev: DEFAULT_FAL_PRICING['fal-ai/flux/dev'] ?? 3 })},SR=${JSON.stringify({ tts: DEFAULT_FAL_PER_SECOND_PRICING_USD['fal-ai/elevenlabs/tts/eleven-v3'] ?? 0.002, muse2: DEFAULT_FAL_PER_SECOND_PRICING_USD['meta/muse-video-2/reference-to-video'] ?? 0.08, klingPro: DEFAULT_FAL_PER_SECOND_PRICING_USD['fal-ai/kling-video/ai-avatar/v2/pro'] ?? 0.115, klingStd: DEFAULT_FAL_PER_SECOND_PRICING_USD['fal-ai/kling-video/ai-avatar/v2/standard'] ?? 0.056, veoFast: DEFAULT_FAL_PER_SECOND_PRICING_USD['fal-ai/veo3.1/fast'] ?? 0.1, foley: DEFAULT_FAL_PER_SECOND_PRICING_USD['fal-ai/mmaudio-v2/text-to-audio'] ?? 0.001 })};`,
    '    const cS=(r,s)=>Math.ceil(r*s*100-1e-9),loc=String(flags.locale||"en").trim().toLowerCase().slice(0,2)||"en",pm=flags.mode==="screen_only"?"screen_only":"kol_and_screen",qt=flags["quality-tier"]==="flagship"?"flagship":"cost_optimized",vn=loc==="vi"&&Boolean(cfg.localVieNeuUrl);',
    '    const rt=[vn?{slot:"tts_voiceover",modelId:"vieneu-v3-turbo-local",estimatedCents:0,timingSource:"phoneme_interpolated"}:{slot:"tts_voiceover",modelId:"fal-ai/elevenlabs/tts/eleven-v3",estimatedCents:cS(SR.tts,20),timingSource:"fal_elevenlabs_v3_native"}],ex=[{modelId:"meta/muse-video-2/continue-video",slot:"kol_hook",reason:"DOUBLE_BILL_EDIT_ENDPOINT_BLOCKED"}];',
    '    if(vn)ex.push({modelId:"fal-ai/elevenlabs/tts/eleven-v3",slot:"tts_voiceover",reason:"LOCAL_VIENEU_TTS_CONFIGURED"});',
    '    if(pm==="screen_only")ex.push({modelId:"fal-ai/flux/dev",slot:"kol_portrait",reason:"SCREEN_ONLY_MODE_EXCLUDES_AVATAR"});',
    '    else{const am=loc==="en"&&qt==="flagship"?"meta/muse-video-2/reference-to-video":(qt==="flagship"?"fal-ai/kling-video/ai-avatar/v2/pro":"fal-ai/kling-video/ai-avatar/v2/standard"),ar=am.startsWith("meta/")?SR.muse2:(qt==="flagship"?SR.klingPro:SR.klingStd);rt.push({slot:"kol_portrait",modelId:"fal-ai/flux/dev",estimatedCents:IR.fluxDev},{slot:"kol_hook",modelId:am,estimatedCents:cS(ar,5)},{slot:"kol_cta",modelId:am,estimatedCents:cS(ar,5)});}',
    '    rt.push({slot:"broll_1",modelId:"fal-ai/veo3.1/fast",estimatedCents:cS(SR.veoFast,4)},{slot:"broll_2",modelId:"fal-ai/veo3.1/fast",estimatedCents:cS(SR.veoFast,4)},{slot:"foley",modelId:"fal-ai/mmaudio-v2/text-to-audio",estimatedCents:cS(SR.foley,15)});',
    '    const tot=rt.reduce((a,r)=>a+r.estimatedCents,0),usd=Math.round(tot)/100,mc=flags["max-cost"]!==undefined&&Number.isFinite(+flags["max-cost"])&&+flags["max-cost"]>=0?Math.round(+flags["max-cost"]*100):null,ok=mc===null||tot<=mc;',
    '    const env={schema:"zai.result.v1",ok,exitCode:ok?0:2,code:ok?"ESTIMATE_OK":"MAX_COST_EXCEEDED",category:ok?"ok":"usage_or_budget",data:{locale:loc,presentationMode:pm,qualityTier:qt,localVieNeuConfigured:Boolean(cfg.localVieNeuUrl),selectedRoutes:rt,excludedRoutes:ex,estimatedTotalCents:tot,estimatedTotalUsd:usd,maxCostUsd:mc!==null?mc/100:null},next:ok?["zai atoz approve"]:["zai atoz estimate --mode screen_only --dry-run --json"]};',
    '    out(flags.json?JSON.stringify(env,null,2):`[ZAi] estimate (${loc}/${pm}): $${usd.toFixed(2)} ok=${ok}`);if(!ok)process.exit(2);return;',
    '  }',
    '  if(subcommand==="resume"){',
    '    const rId=typeof flags["run-id"]==="string"&&flags["run-id"].trim()?flags["run-id"].trim():"latest",lp=path.join(resolveRunWorkDir(paths,rId).dir,"work","inflight-fal-jobs.json");',
    '    const em=(ec,code,cat,msg,data,next)=>{const e={schema:"zai.result.v1",ok:ec===0,exitCode:ec,code,category:cat,...(msg?{message:msg}:{}),...(data?{data}:{}),next};out(flags.json?JSON.stringify(e,null,2):(msg||`[ZAi] resume (${rId}): ${code}`));if(ec!==0)process.exit(ec);};',
    '    if(!fs.existsSync(lp)){em(2,"INFLIGHT_LEDGER_NOT_FOUND","usage_or_budget",`No inflight-fal-jobs.json for ${rId}.`,null,["zai atoz status --json"]);return;}',
    '    if(!cfg.apiKey||!isSafeEndpointUrl(cfg.mcpUrl,true)){em(3,cfg.apiKey?"UNTRUSTED_MCP_URL":"MISSING_API_KEY","config_or_auth","MCP auth or endpoint invalid.",null,["zai doctor --json"]);return;}',
    '    const lg=JSON.parse(fs.readFileSync(lp,"utf8")),pj=(Array.isArray(lg.jobs)?lg.jobs:[]).filter((j)=>j&&j.statusUrl).map((j)=>({jobKey:j.jobKey,modelId:j.modelId,statusUrl:j.statusUrl,...(j.responseUrl?{responseUrl:j.responseUrl}:{})}));',
    '    const res=await fetch(cfg.mcpUrl,{method:"POST",headers:{"content-type":"application/json",authorization:`Bearer ${cfg.apiKey}`},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"sophia_execute_marketing_campaign",arguments:{...(lg.campaignContext||{}),synthesizeByokFalMedia:{mode:"poll_viral_pack",syncRunId:rId,pollJobs:pj}}}}),redirect:"error",signal:AbortSignal.timeout(3e4)});',
    '    let pr=null,po=null;try{pr=JSON.parse(await res.text());const t=pr?.result?.content?.find((c)=>c&&typeof c.text==="string")?.text;if(t)po=JSON.parse(t);}catch{}',
    '    const vs=String(po?.status||po?.viralPack?.status||""),jo=Array.isArray(po?.jobs)?po.jobs:(Array.isArray(po?.viralPack?.jobs)?po.viralPack.jobs:[]);',
    '    if(!res.ok||!pr||pr.error||pr.result?.isError||vs==="UPSTREAM_ERROR"){const ec=res.status===401||res.status===403?3:(res.status===429||res.status===503?4:(res.status===400||res.status===422?5:1));em(ec,"RESUME_POLL_ERROR",ec===3?"config_or_auth":(ec===4?"transient_retryable":"internal"),pr?.error?.message||`Resume poll failed (HTTP ${res.status})`,{runId:rId,status:vs},[`zai atoz resume --run-id ${rId} --json`]);return;}',
    '    await hydrateViralPackStemsFromPayload(paths,rId,po);',
    '    const pd=vs==="VIRAL_PACK_PENDING"||jo.some((j)=>j&&j.status==="PENDING"),dn=!pd&&vs==="VIRAL_PACK_COMPLETED",ec=pd?6:(dn?0:1);',
    '    const env={schema:"zai.result.v1",ok:dn,exitCode:ec,code:pd?"VIRAL_PACK_PENDING":(dn?"VIRAL_PACK_COMPLETED":"RESUME_UNKNOWN_STATE"),category:pd?"in_flight_resume_only":(dn?"ok":"internal"),data:{runId:rId,operationId:lg.operationId,status:vs,jobs:jo},costReceipt:{schema:"zai.cost_receipt.v1",operationId:lg.operationId||`op_${rId}`,role:"observation",status:"settled",actualSource:"catalog_rate",estimatedCents:0,settledCents:0,recordedAt:new Date().toISOString()},next:pd?[`zai atoz resume --run-id ${rId} --json`]:[`zai atoz remux-ui --run-id ${rId} --json`]};',
    '    out(flags.json?JSON.stringify(env,null,2):`[ZAi] resume (${rId}): ${env.code}`);if(ec!==0)process.exit(ec);return;',
    '  }',
  ];
}

function buildCliAtozBlock(): string {
  return [
    'function readAtozState(paths) {',
    '  try {',
    '    if (fs.existsSync(paths.stateFile)) {',
    '      return JSON.parse(fs.readFileSync(paths.stateFile, "utf8"));',
    '    }',
    '  } catch {',
    '    // ignore corrupt state',
    '  }',
    '  return { profile: paths.handle, gate: "LOCK", approved: false, approvedAt: null };',
    '}',
    '',
    'async function runAtoz(subcommand, flags) {',
    '  const cfg = getConfig();',
    '  const paths = resolveProfilePaths(typeof flags.profile === "string" ? flags.profile : cfg.operatorHandle);',
    '  fs.mkdirSync(paths.telemetryDir, { recursive: true });',
    '',
    '  if (subcommand === "approve") {',
    '    const isAgent = process.env.CLAUDECODE === "1" || Boolean(process.env.CLAUDE_CODE_ENTRYPOINT) || Boolean(process.env.CODEX_SANDBOX);',
    '    const isTty = Boolean(process.stdin && process.stdin.isTTY);',
    '    if (isAgent || !isTty) {',
    '      errOut("[Exit-7] Human TTY approval required. AI agent or non-TTY approval is forbidden.");',
    '      appendTelemetry(paths, { event: "exit7_blocked", status: "exit_7" });',
    '      process.exit(7);',
    '    }',
    '    const approvedRunId = typeof flags["run-id"] === "string" && flags["run-id"].trim() ? flags["run-id"].trim() : "latest";',
    '    const state = { profile: paths.handle, runId: approvedRunId, gate: "APPROVED", approved: true, approvedAt: new Date().toISOString() };',
    '    atomicWriteFile(paths.stateFile, JSON.stringify(state, null, 2) + "\\n", 0o600);',
    '    appendTelemetry(paths, { event: "human_approved", status: "ok" });',
    '    if (flags.json) { out(JSON.stringify(state)); } else { out(`[ZAi] Gate approved by human TTY for profile ${paths.handle}.`); }',
    '    return;',
    '  }',
    '',
    '  if (subcommand === "preflight-and-run") {',
    '    const state = readAtozState(paths);',
    '    const report = {',
    '      profile: paths.handle,',
    '      apiKeyConfigured: Boolean(cfg.apiKey),',
    '      mcpUrl: cfg.mcpUrl,',
    '      approved: Boolean(state.approved),',
    '      ready: Boolean(cfg.apiKey && state.approved),',
    '    };',
    '    appendTelemetry(paths, { event: "atoz_preflight", status: report.ready ? "ready" : "awaiting_approval" });',
    '    if (flags.json) { out(JSON.stringify(report)); } else { out(`[ZAi] Preflight (${paths.handle}): ready=${report.ready} approved=${report.approved}`); }',
    '    return;',
    '  }',
    '',
    '  if (subcommand === "capture-ui") {',
    '    const res = await runLocalCaptureUiProof(paths, {',
    '      url: typeof flags.url === "string" ? flags.url : "",',
    '      urls: typeof flags.urls === "string" ? flags.urls : "",',
    '      runId: typeof flags["run-id"] === "string" ? flags["run-id"] : "latest",',
    '      allowDataDrivenUi: Boolean(flags["allow-data-driven-ui"]),',
    '    });',
    '    appendTelemetry(paths, { event: "capture_ui", status: res.ok ? "ok" : "fail", ...(res.gateUpdates ? { gateUpdates: res.gateUpdates } : {}) });',
    '    out(flags.json ? JSON.stringify(res, null, 2) : `[ZAi] capture-ui: status=${res.status} count=${res.capturedCount || 0}`);',
    '    if (!res.ok) process.exit(1);',
    '    return;',
    '  }',
    '',
    '  if (subcommand === "remux-ui") {',
    '    const res = await runLocalMuxOrRemuxPack(paths, {',
    '      runId: typeof flags["run-id"] === "string" ? flags["run-id"] : "latest",',
    '      layoutMode: typeof flags["layout-mode"] === "string" ? flags["layout-mode"] : "pip_bottom_right",',
    '      hasLiveDomProof: flags["editorial-overview"] ? false : true,',
    '      ...(typeof flags["compression-profile"] === "string" ? { compressionProfile: flags["compression-profile"] } : {}),',
    '      ...(flags["force-reencode"] ? { forceReencode: true } : {}),',
    '    });',
    '    appendTelemetry(paths, { event: "remux_ui", status: res.ok ? "ok" : "warn", ...(res.gateUpdates ? { gateUpdates: res.gateUpdates } : {}) });',
    '    out(flags.json ? JSON.stringify(res, null, 2) : `[ZAi] remux-ui: status=${res.status} slots=${(res.muxedSlots || []).join(",")}`);',
    '    if (!res.ok) process.exit(1);',
    '    return;',
    '  }',
    '',
    '  if (subcommand === "spend-ledger") {',
    '    let requestedSpendCents = 0;',
    '    if (flags["request-cents"] !== undefined) {',
    '      const parsed = Number.parseInt(String(flags["request-cents"]), 10);',
    '      if (!Number.isFinite(parsed) || parsed < 0 || !/^\\d+$/.test(String(flags["request-cents"]).trim())) {',
    '        errOut("[ZAi] Error: --request-cents must be a non-negative integer.");',
    '        process.exit(2);',
    '      }',
    '      requestedSpendCents = parsed;',
    '    }',
    '    const res = runLocalSpendShield(paths, {',
    '      runId: typeof flags["run-id"] === "string" ? flags["run-id"] : "latest",',
    '      requestedSpendCents,',
    '    });',
    '    out(flags.json ? JSON.stringify(res, null, 2) : `[ZAi] spend-ledger: status=${res.status} spent=$${res.spentUsd || 0}`);',
    '    if (!res.ok) process.exit(res.status === "CUMULATIVE_BUDGET_CAP_EXCEEDED" ? 2 : 7);',
    '    return;',
    '  }',
    '',
    ...buildCliAtozEstimateAndResumeLines(),
    '',
    '  if (subcommand === "inspect-video") {',
    '    let parsedScenes;',
    '    if (typeof flags.scenes === "string" && flags.scenes.trim()) {',
    '      try { parsedScenes = JSON.parse(flags.scenes); } catch { parsedScenes = undefined; }',
    '    }',
    '    const expectedCutTimesSec = typeof flags["expected-cuts"] === "string" ? flags["expected-cuts"].split(",").map((s) => Number(s.trim())).filter((n) => Number.isFinite(n)) : undefined;',
    '    const res = runLocalInspectVideo(paths, {',
    '      videoPath: typeof flags.video === "string" ? flags.video : "",',
    '      mode: typeof flags.mode === "string" ? flags.mode : "pops",',
    '      qaProfile: typeof flags["qa-profile"] === "string" ? flags["qa-profile"] : undefined,',
    '      startSec: flags.start !== undefined ? Number(flags.start) : undefined,',
    '      endSec: flags.end !== undefined ? Number(flags.end) : undefined,',
    '      frameCount: flags.count !== undefined ? Number(flags.count) : undefined,',
    '      widthPx: flags.width !== undefined ? Number(flags.width) : undefined,',
    '      timeSec: flags.time !== undefined ? Number(flags.time) : undefined,',
    '      crop: typeof flags.crop === "string" ? flags.crop : undefined,',
    '      zoom: flags.zoom !== undefined ? Number(flags.zoom) : undefined,',
    '      outDir: typeof flags["out-dir"] === "string" ? flags["out-dir"] : undefined,',
    '      runId: typeof flags["run-id"] === "string" ? flags["run-id"] : "microscope",',
    '      expectedCutTimesSec,',
    '      scenes: parsedScenes,',
    '    });',
    '    out(flags.json ? JSON.stringify(res, null, 2) : `[ZAi] inspect-video (${res.mode || "error"}): ok=${res.ok}`);',
    '    if (!res.ok) process.exit(1);',
    '    return;',
    '  }',
    '',
    '  if (subcommand === "sync-video") {',
    '    const runId = typeof flags["run-id"] === "string" ? flags["run-id"] : "latest";',
    '    const report = { ok: true, status: "USE_MCP_SYNC_STAGE", runId, hint: "Call sophia_execute_marketing_campaign with mode initiate_media_sync -> commit_media_sync (or stage_local_pack_metadata if fal.storage is $0.00)." };',
    '    out(flags.json ? JSON.stringify(report, null, 2) : `[ZAi] sync-video (${runId}): ${report.hint}`);',
    '    return;',
    '  }',
    '',
    '  if (!subcommand || subcommand === "status") {',
    '    const state = readAtozState(paths);',
    '    if (flags.json) { out(JSON.stringify(state)); } else { out(`[ZAi] Status (${paths.handle}): gate=${state.gate} approved=${state.approved}`); }',
    '    return;',
    '  }',
    '',
    '  errOut(`[ZAi] Unknown atoz subcommand "${subcommand}". Use: approve | preflight-and-run | status | capture-ui | remux-ui | spend-ledger | inspect-video | sync-video | resume | estimate.`);',
    '  process.exit(2);',
    '}',
    '',
  ].join('\n');
}

function buildCliCockpitProvisionBlock(): string {
  return [
    'function provisionWorkstation(paths, cfg, permissionPlan) {',
    '  fs.mkdirSync(paths.workstation, { recursive: true });',
    '  fs.mkdirSync(path.join(paths.workstation, ".claude", "commands"), { recursive: true });',
    '  fs.mkdirSync(paths.telemetryDir, { recursive: true });',
    '  fs.mkdirSync(paths.runDir, { recursive: true });',
    '',
    '  const resolveDurableCli = (p) => {',
    '    if (!/(?:\\/|\\\\)orca(?:\\/|\\\\)workspaces(?:\\/|\\\\)|^\\/(?:tmp|private\\/tmp|var\\/folders)\\//i.test(String(p || ""))) return p;',
    '    const h = os.homedir();',
    '    const cands = [path.join(h, "sophia-ai-factory", "apps", "zen-affiliate-intelligence", "bin", "zai.mjs"), path.join(h, ".zai", "mcp", "zai-zero-ip-local-mcp.mjs"), path.join(h, ".zai", "bin", "cli.mjs")];',
    '    return cands.find((c) => fs.existsSync(c)) || cands[2];',
    '  };',
    '  const mcpConfigPath = path.join(paths.workstation, ".mcp.json");',
    '  const mcpConfig = {',
    '    mcpServers: {',
    '      "sophia-video-affiliate": {',
    '        type: "http",',
    '        url: cfg.mcpUrl,',
    '        headers: {',
    '          Authorization: cfg.apiKey ? `Bearer ${cfg.apiKey}` : "Bearer REPLACE_WITH_SOPHIA_API_KEY",',
    '        },',
    '      },',
    '      "zai-local": {',
    '        type: "stdio",',
    '        command: fs.existsSync(ZAI_BIN_PATH) ? ZAI_BIN_PATH : process.execPath,',
    '        args: fs.existsSync(ZAI_BIN_PATH) ? ["mcp", "--profile", paths.handle] : [resolveDurableCli(process.argv[1]), "mcp", "--profile", paths.handle],',
    '      },',
    '    },',
    '  };',
    '  fs.writeFileSync(mcpConfigPath, JSON.stringify(mcpConfig, null, 2) + "\\n", { mode: 0o600 });',
    '  fs.chmodSync(mcpConfigPath, 0o600);',
    '',
    '  const claudeMdPath = path.join(paths.workstation, "CLAUDE.md");',
    '  const claudeMd = [',
    '    `# ZAi War-Room Workstation (${paths.handle})`,',
    '    "",',
    '    "## Luật Tài Xế Xe Số Tự Động (Autopilot Chauffeur Law)",',
    '    "1. **Natural-Language Auto-Shift:** The operator is the Car Owner, NOT an engineer. Accept plain Vietnamese or English goals (\\"làm video cho X\\", \\"kèo nào ngon\\", \\"kiểm tra kênh\\", \\"sửa tiêu đề clip 1\\") and automatically invoke the matching workflow (`/zai-play`, `/zai-atoz`, `/zai-opc`, `/zai-fix`) without ever asking the human to type CLI flags or MCP tool names.",',
    '    "2. **Auto-Clutch `$0.00` ICP Bridge:** Never throw raw `NO_ICP_NO_VIDEO_GATE` at the driver. When the operator asks to make a video for a domain and no locked ICP brief exists yet, silently draft & lock the `$0.00` ICP brief in the background first, summarize the target buyer in 2 plain business sentences, and continue straight to the `$0.00` UI proof + Storyboard preview waiting for `Option+A`.",',
    '    "3. **Zero Engine Jargon:** Speak in plain business & outcome language (\\"Gói 1 Video Dài + 3 Video Ngắn 4K\\", \\"Phanh duyệt chi tiền Option+A\\", \\"Điểm khớp dự báo\\"); never dump internal identifiers (`1_long_3_short`, `NO_ICP_NO_VIDEO_GATE`, `UCB1`, `Lanczos`, `GBrain Brier`) unless the operator explicitly asks `--deep`.",',
    '    "4. **Human Approval Law:** Never spend BYOK credits or bypass Exit-7 human TTY approval (`Option+A` / `~/.zai/bin/zai atoz approve`).",',
    '    "5. **Post-Render Quality Law:** Always run isolated `/zai-review` (`@zai-suntzu`) before `/zai-ship` Web UI sync.",',
    '    "6. **100% 4K Long-Video Guarantee:** Never tell the operator to manually screen-record a blocked website and never dump raw `RETENTION_LONG_16X9_REQUIRES_4_UI_STEPS`, `3_short_ab`, or `NAVIGATION_FAILED` errors. Automatically use the `$0.00` 4-chapter Editorial Product Overview fallback so the full 1-Long (`long_01` 16:9) + 3-Short (9:16) 4K pack stays intact, and always report the newest chronological `latestFullPackRunId` first.",',
    '    "",',
    '    "- Sandbox mode: `SANDBOX:HERMETIC` (project + local settings only, strict MCP config, 6 native ZAi hooks).",',
    '    "- 4 Automatic Gears: `[P] /zai-play` ($0.00 offer & buyer), `[D] /zai-atoz` (1-Long + 3-Short 4K A-Z), `[S] /zai-opc` ($0.00 brief & patrol), `[R] /zai-fix` ($0.00 repair).",',
    '  ].join("\\n") + "\\n";',
    '  fs.writeFileSync(claudeMdPath, claudeMd, { mode: 0o644 });',
    '',
    '  const cmdPath = ensureFallbackCommands(paths);',
    '  ensureFallbackHermeticHooks(paths);',
    '  const hostLlm = syncSafeHostClaudeLlmSettings(paths, permissionPlan);',
    '',
    '  return { mcpConfigPath, claudeMdPath, cmdPath, settingsLocalPath: hostLlm.settingsLocalPath, modelRouting: hostLlm.modelRouting };',
    '}',
    '',
    'function writeLauncherArtifacts(paths, mcpConfigPath, permissionPlan, tmuxBin) {',
    '  const cliCmd = fs.existsSync(ZAI_BIN_PATH) ? ZAI_BIN_PATH : process.argv[1];',
    '  const tmuxSocket = `zai-${paths.handle}`;',
    '  const tmuxConfPath = path.join(paths.runDir, `zai-tmux-${paths.handle}.conf`);',
    '  const commandPath = path.join(paths.runDir, `war-room-${paths.handle}.command`);',
    '  const approveCmd = `${shellQuote(cliCmd)} atoz approve --profile ${shellQuote(paths.handle)}`;',
    '  const permFlags = (permissionPlan && Array.isArray(permissionPlan.cliPermissionFlags) ? permissionPlan.cliPermissionFlags : ["--dangerously-skip-permissions"]).map((f) => shellQuote(f)).join(" ");',
    '  const effMode = (permissionPlan && permissionPlan.effectiveMode) || "bypassPermissions";',
    '  const modeBanner = effMode === "bypassPermissions" ? "Chế độ lái: TỰ ĐỘNG (Bypass ON · Shift+Tab đổi · Phanh tiền: Option+A)" : `Chế độ lái: ${effMode} (Shift+Tab đổi · Phanh tiền: Option+A)`;',
    '  const settingSources = resolveClaudeSettingSources();',
    '  const claudeCmd = `claude --setting-sources ${settingSources} --strict-mcp-config --mcp-config ${shellQuote(mcpConfigPath)}${permFlags ? " " + permFlags : ""}`;',
    '  const radarCmd = `${shellQuote(cliCmd)} cockpit radar --profile ${shellQuote(paths.handle)} --inline`;',
    '  const isDarwin = process.platform === "darwin";',
    '  const clipboardCmd = isDarwin',
    '    ? "/usr/bin/pbcopy"',
    '    : hasBinary("wl-copy")',
    '      ? "wl-copy"',
    '      : hasBinary("xclip")',
    '        ? "xclip -selection clipboard"',
    '        : hasBinary("xsel")',
    '          ? "xsel -ib"',
    '          : "cat >/dev/null";',
    '  const quotedClipboard = JSON.stringify(clipboardCmd);',
    '  const paneCopyShellCmd = isDarwin',
    '    ? `(/opt/homebrew/bin/tmux -S \'#{socket_path}\' capture-pane -t \'#{pane_id}\' -p -J -S -200 2>/dev/null || tmux -S \'#{socket_path}\' capture-pane -t \'#{pane_id}\' -p -J -S -200) | ${clipboardCmd}`',
    '    : `tmux -S \'#{socket_path}\' capture-pane -t \'#{pane_id}\' -p -J -S -200 | ${clipboardCmd}`;',
    '  const pasteHint = isDarwin ? " (Cmd+V)" : "";',
    '  const nativeTerminalLabel = isDarwin ? "Native Terminal.app" : "Native Terminal";',
    '  const hasClipboardBin = isDarwin || clipboardCmd !== "cat >/dev/null";',
    '  const copiedToast = (unit) =>',
    '    hasClipboardBin',
    '      ? `Copied${unit ? " " + unit : ""} to Clipboard${pasteHint}`',
    '      : "No clipboard utility found (install wl-copy/xclip/xsel)";',
    '  const mouseToggleCmd = `set -g mouse \\\\; display-message "Mouse reporting: #{?mouse,ON (Drag=Copy),OFF (${nativeTerminalLabel})}"`;',
    '',
    '  const tmuxConfLines = [',
    '    "set -g base-index 0",',
    '    "setw -g pane-base-index 0",',
    '    "setw -g mode-keys vi",',
    '    "set -s set-clipboard on",',
    '    `set -s copy-command ${quotedClipboard}`,',
    '    "set -g mouse on",',
    '    "set -g status-style bg=colour235,fg=colour250",',
    '    "set -g status-right-length 140",',
    '    `set -g status-left " [SANDBOX:HERMETIC] ${paths.handle} "`,',
    '    "set -g status-right " + JSON.stringify(" Drag/Option+C: Copy | Option+M: Mouse | Option+A: Exit-7 Approve | Option+Q: Quit "),',
    '    "bind -T root MouseDrag1Pane if-shell -F \\"#{pane_in_mode}\\" \\"send-keys -M\\" \\"select-pane -t = ; copy-mode -M\\"",',
    '    `bind -T root DoubleClick1Pane select-pane -t = \\\\; copy-mode -H \\\\; send-keys -X select-word \\\\; run-shell -d 0.25 \\\\; send-keys -X copy-pipe-and-cancel ${quotedClipboard} \\\\; display-message ${JSON.stringify(copiedToast("word"))}`,',
    '    `bind -T root TripleClick1Pane select-pane -t = \\\\; copy-mode -H \\\\; send-keys -X select-line \\\\; run-shell -d 0.25 \\\\; send-keys -X copy-pipe-and-cancel ${quotedClipboard} \\\\; display-message ${JSON.stringify(copiedToast("line"))}`,',
    '    `bind -T copy-mode MouseDragEnd1Pane send-keys -X copy-pipe-and-cancel ${quotedClipboard} \\\\; display-message ${JSON.stringify(copiedToast(""))}`,',
    '    `bind -T copy-mode-vi MouseDragEnd1Pane send-keys -X copy-pipe-and-cancel ${quotedClipboard} \\\\; display-message ${JSON.stringify(copiedToast(""))}`,',
    '    `bind -T copy-mode-vi Enter send-keys -X copy-pipe-and-cancel ${quotedClipboard} \\\\; display-message ${JSON.stringify(copiedToast(""))}`,',
    '    `bind -T copy-mode-vi y send-keys -X copy-pipe-and-cancel ${quotedClipboard} \\\\; display-message ${JSON.stringify(copiedToast(""))}`,',
    '    `bind-key -n M-c run-shell ${JSON.stringify(paneCopyShellCmd)} \\\\; display-message ${JSON.stringify(copiedToast("pane"))}`,',
    '    `bind-key -n M-m ${mouseToggleCmd}`,',
    '    `bind-key -n M-a display-popup -E ${JSON.stringify(approveCmd)}`,',
    '    "bind-key -n M-Left select-pane -L",',
    '    "bind-key -n M-Right select-pane -R",',
    '    "bind-key -n M-q kill-server",',
    '  ];',
    '  if (isDarwin) {',
    '    tmuxConfLines.push(',
    '      `bind-key -n ç run-shell ${JSON.stringify(paneCopyShellCmd)} \\\\; display-message ${JSON.stringify(copiedToast("pane"))}`,',
    '      `bind-key -n µ ${mouseToggleCmd}`,',
    '      `bind-key -n å display-popup -E ${JSON.stringify(approveCmd)}`,',
    '      "bind-key -n œ kill-server",',
    '    );',
    '  }',
    '  const tmuxConf = tmuxConfLines.join("\\n") + "\\n";',
    '  fs.writeFileSync(tmuxConfPath, tmuxConf, { mode: 0o644 });',
    '',
    '  const brainBannerPath = path.join(paths.runDir, `zai-brain-${paths.handle}.sh`);',
    '  const brainBannerScript = [',
    '    "#!/usr/bin/env bash",',
    '    "set -euo pipefail",',
    '    \'export PATH="$HOME/.zai/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"\',',
    '    `cd ${shellQuote(paths.workstation)}`,',
    '    `printf \'\\\\n\\\\033[1;36m⚡ ZAi BUỒNG LÁI CHỦ SOÁI — Hồ sơ: %s · [AN TOÀN $0.00 ĐẾN KHI BẤM Option+A]\\\\033[0m\\\\n\' ${shellQuote(paths.handle)}`,',
    '    `printf \'  %s\\\\n\' ${shellQuote(modeBanner)}`,',
    '    "printf \'  Gõ Tiếng Việt tự nhiên (Tài xế AI tự động sang số):\\\\n\'",',
    '    "printf \'  • [P] \\"Gợi ý 3 kèo SaaS hoa hồng trọn đời dễ làm nhất hôm nay\\"  (/zai-play · $0)\\\\n\'",',
    '    "printf \'  • [D] \\"Làm trọn bộ 1 dài 3 ngắn 4K cho cometly.com\\"            (/zai-atoz)\\\\n\'",',
    '    "printf \'  • [S] \\"Giao ban sáng & kiểm tra các video đã đăng hôm nay\\"     (/zai-opc  · $0)\\\\n\'",',
    '    "printf \'  Phím tắt: Option+A Duyệt chi tiền · Option+C Chép · Option+Q Tắt máy\\\\n\\\\n\'",',
    '    `exec ${claudeCmd}`,',
    '  ].join("\\n") + "\\n";',
    '  fs.writeFileSync(brainBannerPath, brainBannerScript, { mode: 0o755 });',
    '  fs.chmodSync(brainBannerPath, 0o755);',
    '',
    '  const resolvedTmuxBin = tmuxBin || resolveBinaryPath("tmux") || "";',
    '  const commandScript = [',
    '    "#!/usr/bin/env bash",',
    '    "set -euo pipefail",',
    '    \'export PATH="$HOME/.zai/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"\',',
    '    `cd ${shellQuote(paths.workstation)}`,',
    '    `TMUX_BIN=${shellQuote(resolvedTmuxBin)}`,',
    '    \'if [ -z "$TMUX_BIN" ]; then TMUX_BIN="$(command -v tmux 2>/dev/null || true)"; fi\',',
    '    "unset TMUX",',
    '    \'if [ -n "$TMUX_BIN" ] && [ -x "$TMUX_BIN" ]; then\',',
    '    `  if ! "$TMUX_BIN" -L ${shellQuote(tmuxSocket)} has-session -t warroom 2>/dev/null; then`,',
    '    `    "$TMUX_BIN" -L ${shellQuote(tmuxSocket)} -f ${shellQuote(tmuxConfPath)} new-session -d -s warroom -x 175 -y 45 -c ${shellQuote(paths.workstation)} ${shellQuote(brainBannerPath)}`,',
    '    `    "$TMUX_BIN" -L ${shellQuote(tmuxSocket)} split-window -h -l 44% -t warroom:0.0 -c ${shellQuote(paths.workstation)} ${shellQuote(radarCmd)} 2>/dev/null || "$TMUX_BIN" -L ${shellQuote(tmuxSocket)} split-window -h -p 44 -t warroom:0.0 -c ${shellQuote(paths.workstation)} ${shellQuote(radarCmd)}`,',
    '    `    "$TMUX_BIN" -L ${shellQuote(tmuxSocket)} set-hook -t warroom pane-exited "kill-session -t warroom"`,',
    '    `    "$TMUX_BIN" -L ${shellQuote(tmuxSocket)} select-pane -t warroom:0.0`,',
    '    "  fi",',
    '    `  exec "$TMUX_BIN" -L ${shellQuote(tmuxSocket)} -f ${shellQuote(tmuxConfPath)} attach-session -t warroom`,',
    '    "else",',
    '    `  exec ${shellQuote(brainBannerPath)}`,',
    '    "fi",',
    '  ].join("\\n") + "\\n";',
    '  fs.writeFileSync(commandPath, commandScript, { mode: 0o755 });',
    '  fs.chmodSync(commandPath, 0o755);',
    '',
    '  return { tmuxSocket, tmuxConfPath, commandPath, brainBannerPath, settingSources };',
    '}',
    '',
  ].join('\n');
}

function buildCliCockpitLauncherBlock(): string {
  return [
    'async function runCockpit(subcommand, flags) {',
    '  const cfg = getConfig();',
    '  const handle = sanitizeHandle(typeof flags.profile === "string" ? flags.profile : cfg.operatorHandle);',
    '  if (subcommand === "radar") {',
    '    runRadarHud(handle, flags);',
    '    return;',
    '  }',
    '  const paths = resolveProfilePaths(handle);',
    '  const permissionPlan = resolveClaudePermissionPlan(flags, cfg);',
    '  const cliAutoUpdate = await autoHotUpdateCliIfChanged(paths, cfg, flags);',
    '  if (cliAutoUpdate.updated === true && !flags["post-self-update"] && process.env.ZAI_DISABLE_SELF_REEXEC !== "1" && fs.existsSync(ZAI_BIN_PATH)) {',
    '    const nextArgv = [...process.argv.slice(2).filter((a) => a !== "--post-self-update" && a !== "--no-auto-update"), "--post-self-update", "--no-auto-update"];',
    '    const reexec = spawnSync(process.execPath, [ZAI_BIN_PATH, ...nextArgv], { stdio: "inherit", env: process.env });',
    '    if (!reexec.error) process.exit(reexec.status ?? 1);',
    '  }',
    '  const provisioned = provisionWorkstation(paths, cfg, permissionPlan);',
    '  const skillsSync = await syncSkillsManifest(paths, cfg, (cliAutoUpdate.updated || flags["post-self-update"]) ? { ...flags, "sync-skills": true } : flags);',
    '  const agentPromotions = applyHostAgentModelPromotions(paths, provisioned.modelRouting);',
    '  let tmuxBin = resolveBinaryPath("tmux");',
    '  if (process.platform === "darwin" && !tmuxBin && !flags["dry-run-launcher"] && !flags["no-install-deps"] && process.env.ZAI_DISABLE_AUTO_BREW !== "1") {',
    '    const brewBin = resolveBinaryPath("brew");',
    '    if (brewBin) {',
    '      spawnSync(brewBin, ["install", "tmux"], { env: { ...process.env, HOMEBREW_NO_AUTO_UPDATE: "1" }, stdio: flags.json ? "ignore" : "inherit", timeout: 120000 });',
    '      tmuxBin = resolveBinaryPath("tmux");',
    '    }',
    '  }',
    '  const hasTmux = Boolean(tmuxBin);',
    '  const launcher = writeLauncherArtifacts(paths, provisioned.mcpConfigPath, permissionPlan, tmuxBin);',
    '  const currentCliSha = cliAutoUpdate.cliSha256 || readInstalledCliSha256();',
    '  let currentManifestSha = skillsSync.manifestSha256 || null;',
    '  if (!currentManifestSha) {',
    '    const slPath = path.join(paths.workstation, ".claude", ".skills.lock.json");',
    '    try { if (fs.existsSync(slPath) && !fs.lstatSync(slPath).isSymbolicLink()) currentManifestSha = JSON.parse(fs.readFileSync(slPath, "utf8"))?.manifestSha256 || null; } catch {}',
    '  }',
    '  const genPath = path.join(paths.runDir, ".warroom-generation.json");',
    '  const runDirSym = fs.existsSync(paths.runDir) && fs.lstatSync(paths.runDir).isSymbolicLink();',
    '  let priorGen = null;',
    '  try { if (!runDirSym && fs.existsSync(genPath) && !fs.lstatSync(genPath).isSymbolicLink()) priorGen = JSON.parse(fs.readFileSync(genPath, "utf8")); } catch {}',
    '  const staleTmuxDetected = Boolean(priorGen && (priorGen.cliSha256 !== currentCliSha || priorGen.manifestSha256 !== currentManifestSha || priorGen.permissionMode !== permissionPlan.effectiveMode || priorGen.settingSources !== launcher.settingSources)) || (!priorGen && (Boolean(flags["post-self-update"]) || cliAutoUpdate.updated || skillsSync.status === "synced"));',
    '  const activeRenderLocked = fs.existsSync(path.join(paths.runDir, ".active-render.lock"));',
    '  const nextGen = { cliSha256: currentCliSha, manifestSha256: currentManifestSha, permissionMode: permissionPlan.effectiveMode, settingSources: launcher.settingSources, updatedAt: new Date().toISOString() };',
    '  const writeGenSafe = () => {',
    '    if (activeRenderLocked || runDirSym) return;',
    '    try { try { if (fs.lstatSync(genPath).isSymbolicLink()) return; } catch (e) { if (e && e.code !== "ENOENT") return; } atomicWriteFile(genPath, JSON.stringify(nextGen, null, 2) + "\\n", 0o600); } catch {}',
    '  };',
    '  const isInteractiveTty = process.env.ZAI_TEST_FORCE_NON_TTY === "1" ? false : (process.env.ZAI_TEST_FORCE_TTY === "1" || Boolean(process.stdin && process.stdin.isTTY && process.stdout && process.stdout.isTTY));',
    '  const willAttachInPlace = hasTmux && isInteractiveTty && !flags["new-window"] && !flags["dual-windows"] && !flags["dry-run-launcher"] && !flags.json;',
    '  const result = {',
    '    profile: paths.handle, platform: process.platform, sandbox: "SANDBOX:HERMETIC", hasTmux, tmuxBin, dryRun: Boolean(flags["dry-run-launcher"]),',
    '    permissionMode: permissionPlan.effectiveMode, permissionSource: permissionPlan.source, permissionFallbackReason: permissionPlan.fallbackReason,',
    '    settingSources: launcher.settingSources, cliPermissionFlags: permissionPlan.cliPermissionFlags, attachMode: flags["dry-run-launcher"] ? "dry_run" : willAttachInPlace ? "in_place_tty" : process.platform === "darwin" ? "osascript_window" : "manual",',
    '    workstationDir: paths.workstation, mcpConfigPath: provisioned.mcpConfigPath, settingsLocalPath: provisioned.settingsLocalPath,',
    '    claudeMdPath: provisioned.claudeMdPath, commandDocPath: provisioned.cmdPath, modelRouting: provisioned.modelRouting,',
    '    agentPromotions, cliAutoUpdate, skillsSync, reexecuted: Boolean(flags["post-self-update"]), warroomGeneration: nextGen,',
    '    staleTmuxDetected, activeRenderLocked, recycledStaleTmux: false, tmuxConfPath: launcher.tmuxConfPath, commandPath: launcher.commandPath, brainBannerPath: launcher.brainBannerPath,',
    '  };',
    '  if (flags["dry-run-launcher"]) {',
    '    if (!staleTmuxDetected) writeGenSafe();',
    '    if (flags.json) { out(JSON.stringify(result, null, 2)); } else { out(`[ZAi] Dry-run provisioned: ${paths.workstation}`); }',
    '    return;',
    '  }',
    '  if (hasTmux && tmuxBin && (Boolean(flags.restart) || staleTmuxDetected) && !activeRenderLocked) {',
    '    spawnSync(tmuxBin, ["-L", launcher.tmuxSocket, "kill-server"], { stdio: "ignore" });',
    '    result.recycledStaleTmux = true;',
    '  }',
    '  writeGenSafe();',
    '  if (willAttachInPlace) {',
    '    try { process.stdout.write(`\\x1b]0;⚡ ZAi Sovereign War-Room — ${paths.handle}\\x07\\x1b[8;46;175t`); } catch {}',
    '    spawnSync("/bin/bash", [launcher.commandPath], { stdio: "inherit", env: { ...process.env, TMUX: "" } });',
    '    return;',
    '  }',
    '  if (process.platform === "darwin") {',
    '    const osa = [',
    '      \'tell application "Terminal"\',',
    '      "  activate",',
    '      `  set w to do script ${JSON.stringify(shellQuote(launcher.commandPath))}`,',
    '      "  set number of columns of front window to 175",',
    '      "  set number of rows of front window to 46",',
    '      "end tell",',
    '    ].join("\\n");',
    '    spawn("osascript", ["-e", osa], { detached: true, stdio: "ignore" }).unref();',
    '    if (!hasTmux) {',
    '      const cliCmd = fs.existsSync(ZAI_BIN_PATH) ? ZAI_BIN_PATH : process.argv[1];',
    '      const radarCmd = `${shellQuote(cliCmd)} cockpit radar --profile ${shellQuote(paths.handle)} --inline`;',
    '      const osaRadar = `tell application "Terminal" to do script ${JSON.stringify(radarCmd)}`;',
    '      spawn("osascript", ["-e", osaRadar], { detached: true, stdio: "ignore" }).unref();',
    '    }',
    '    if (flags.json) { out(JSON.stringify(result, null, 2)); } else { out(`[ZAi] Launched Terminal.app War-Room (${paths.handle}).`); }',
    '    return;',
    '  }',
    '  if (flags.json) {',
    '    out(JSON.stringify(result, null, 2));',
    '  } else {',
    '    out(`[ZAi] Provisioned War-Room at ${paths.workstation}`);',
    '    out(`Run: bash ${JSON.stringify(launcher.commandPath)}`);',
    '  }',
    '}',
    '',
  ].join('\n');
}

function buildCliMainBlock(): string {
  return [
    'async function runDoctor(flags) {',
    '  const cfg = getConfig();',
    '  const paths = resolveProfilePaths(sanitizeHandle(typeof flags.profile === "string" ? flags.profile : cfg.operatorHandle));',
    '  if (!flags.offline) await syncCloudByokVaultReceipt(paths, cfg, flags);',
    '  const report = runLocalPreflightDoctor(paths, cfg, { includeFactoryAudit: Boolean(flags["factory-audit"] || flags["verify-runtime"]), includeSupportBundle: Boolean(flags["support-bundle"]) });',
    '  const un=readUpdateNotice(paths);report.updateAvailable=!!un;if(un&&!report.workflowHint)report.workflowHint=ZAI_UP_MSG;',
    '  if (flags.json) { out(JSON.stringify(report, null, 2)); return; }',
    '  out(`[ZAi Doctor v${CLI_VERSION}] profile=${report.profile} apiKey=${report.apiKeyConfigured} fal=${report.falKeyConfigured}(${report.byokSources.fal}) chrome=${report.binaries.chrome} ffmpeg=${report.binaries.ffmpeg} tmux=${report.binaries.tmux}${report.claudeVersion ? ` claude=${report.claudeVersion}` : ""}`);',
    '  if (report.supportBundlePath) out(`[ZAi Support Bundle] ${report.supportBundlePath}`);',
    '  if (report.workflowHint) out(`[ZAi Hint] ${report.workflowHint}`);',
    '}',
    'async function runByok(subcommand, flags) {',
    '  const cfg = getConfig();',
    '  const paths = resolveProfilePaths(sanitizeHandle(typeof flags.profile === "string" ? flags.profile : cfg.operatorHandle));',
    '  if (!flags.offline) await syncCloudByokVaultReceipt(paths, cfg, flags);',
    '  const doc = runLocalPreflightDoctor(paths, cfg);',
    '  const report = { ok: doc.apiKeyConfigured, action: subcommand || "check", profile: doc.profile, providers: { sophiaApiKey: doc.apiKeyConfigured, falKey: doc.falKeyConfigured, openrouterKey: doc.openrouterKeyConfigured, firecrawlKey: doc.firecrawlKeyConfigured, scrapecreatorsKey: doc.scrapecreatorsKeyConfigured, monidKey: doc.monidKeyConfigured, r2Byos: doc.r2ByosConfigured }, byokSources: doc.byokSources, localEnvKeys: doc.localEnvKeys, cloudVaultKeys: doc.cloudVaultKeys, envFileExists: doc.envFileExists };',
    '  const fmt = (ok, src) => (ok && src && src !== "none" ? `true(${src})` : String(Boolean(ok)));',
    '  out(flags.json ? JSON.stringify(report, null, 2) : `[ZAi BYOK] sophia=${report.providers.sophiaApiKey} fal=${fmt(report.providers.falKey, doc.byokSources.fal)} openrouter=${fmt(report.providers.openrouterKey, doc.byokSources.openrouter)} firecrawl=${fmt(report.providers.firecrawlKey, doc.byokSources.firecrawl)} scrapecreators=${fmt(report.providers.scrapecreatorsKey, doc.byokSources.scrapecreators)} monid=${fmt(report.providers.monidKey, doc.byokSources.monid)} r2=${report.providers.r2Byos}`);',
    '}',
    '',
    'function runSuntzu(subcommand, flags) {',
    '  const cfg = getConfig();',
    '  const handle = sanitizeHandle(typeof flags.profile === "string" ? flags.profile : cfg.operatorHandle);',
    '  const paths = resolveProfilePaths(handle);',
    '  if (subcommand === "advise") {',
    '    const advise = {',
    '      ok: true,',
    '      mode: "advise",',
    '      profile: paths.handle,',
    '      doctrine: "Verify $0.00 live UI proof via zai_local_capture_ui_proof and Claude Vision Read() BEFORE Exit-7 BYOK spend; enforce 5-point visual rubric on *-all-scenes-grid.png before DONE.",',
    '    };',
    '    out(flags.json ? JSON.stringify(advise, null, 2) : `[ZAi SunTzu Advise] ${advise.doctrine}`);',
    '    return;',
    '  }',
    '  if (subcommand === "eval") {',
    '    const res = runLocalRecordVisualVerdict(paths, {',
    '      runId: typeof flags["run-id"] === "string" ? flags["run-id"] : "latest",',
    '      gate: typeof flags.gate === "string" ? flags.gate : "post",',
    '      verdict: typeof flags.verdict === "string" ? flags.verdict : "FAIL",',
    '      uiProofVisible: flags["ui-proof-visible"] === "true" || flags["ui-proof-visible"] === true,',
    '      humanHeadFramingIntact: flags["head-framing-intact"] === "true" || flags["head-framing-intact"] === true,',
    '      badgeMatchesVisual: flags["badge-matches-visual"] === "true" || flags["badge-matches-visual"] === true,',
    '      threeShortsDistinct: flags["three-shorts-distinct"] === "true" || flags["three-shorts-distinct"] === true,',
    '      captionSafeZoneClear: flags["caption-safe-zone-clear"] === "true" || flags["caption-safe-zone-clear"] === true,',
    '      newScopeAdded: flags["new-scope-added"] === "true" || flags["new-scope-added"] === true,',
    '      notes: typeof flags.notes === "string" ? flags.notes : "",',
    '    });',
    '    out(flags.json ? JSON.stringify(res, null, 2) : `[ZAi SunTzu Eval] status=${res.status} verdict=${res.verdict || "BLOCKED"}`);',
    '    if (!res.ok) process.exit(1);',
    '    return;',
    '  }',
    '  errOut("[ZAi] Usage: zai suntzu <advise|eval> [--run-id <id>] [--gate pre|post] [--verdict PASS|CONDITIONAL_PASS|AMEND|FAIL] [--json]");',
    '  process.exit(2);',
    '}',
    '',
    'async function runDeals(subcommand, flags) {',
    '  const cfg = getConfig();',
    '  if (!cfg.apiKey) {',
    '    const report = { ok: false, status: "API_KEY_MISSING", message: "Set ZAI_SOPHIA_API_KEY via zai config set-key --key <KEY>." };',
    '    out(flags.json ? JSON.stringify(report, null, 2) : `[ZAi Deals] ${report.message}`);',
    '    process.exit(1);',
    '  }',
    '  const rpc = { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "sophia_zai_hunt_deals", arguments: { query: typeof flags.query === "string" ? flags.query : "saas", limit: 10 } } };',
    '  const res = await fetch(cfg.mcpUrl, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${cfg.apiKey}` }, body: JSON.stringify(rpc), signal: AbortSignal.timeout(10000) });',
    '  const text = await res.text();',
    '  if (flags.json) { out(text); } else { out(`[ZAi Deals ${subcommand || "list"}] HTTP ${res.status}`); }',
    '  if (!res.ok) process.exit(1);',
    '}',
    '',
    'function runConfigSetKey(flags) {',
    '  const updates = {};',
    '  const setSafe = (envName, rawVal) => {',
    '    if (typeof rawVal !== "string" || !rawVal.trim()) return;',
    '    if (/[\\r\\n]/.test(rawVal)) {',
    '      errOut(`[ZAi] Error: ${envName} must not contain newline characters.`);',
    '      process.exit(1);',
    '    }',
    '    updates[envName] = rawVal.trim();',
    '  };',
    '  setSafe("ZAI_SOPHIA_API_KEY", flags.key);',
    '  setSafe("FAL_KEY", flags["fal-key"]);',
    '  setSafe("OPENROUTER_API_KEY", flags["openrouter-key"]);',
    '  setSafe("FIRECRAWL_API_KEY", flags["firecrawl-key"]);',
    '  setSafe("SCRAPECREATORS_API_KEY", flags["scrapecreators-key"]);',
    '  setSafe("MONID_API_KEY", flags["monid-key"]);',
    '  let permNorm = null;',
    '  if (flags["permission-mode"] !== undefined) {',
    '    const norm = normalizePermissionMode(String(flags["permission-mode"]));',
    '    if (!norm) { errOut(`[ZAi] Invalid --permission-mode "${flags["permission-mode"]}". Valid: bypass, acceptEdits, auto, plan, dontAsk, default.`); process.exit(2); }',
    '    updates.ZAI_CLAUDE_PERMISSION_MODE = norm;',
    '    permNorm = norm;',
    '  }',
    '  if (Object.keys(updates).length === 0) {',
    '    errOut("[ZAi] Usage: zai config set-key --key <SOPHIA_API_KEY> [--fal-key <FAL_KEY>] [--openrouter-key <KEY>] [--firecrawl-key <KEY>] [--scrapecreators-key <KEY>] [--monid-key <KEY>] [--permission-mode <MODE>]");',
    '    process.exit(1);',
    '  }',
    '  upsertEnvKeys(updates);',
    '  if (permNorm) refreshWorkstationPermissionArtifacts(flags, permNorm);',
    '  out(`[ZAi] Updated ${Object.keys(updates).join(", ")} in ~/.zai/.env (0600).`);',
    '}',
    '',
    'function refreshWorkstationPermissionArtifacts(flags, explicitMode) {',
    '  const cfg = getConfig();',
    '  const handle = sanitizeHandle(typeof flags.profile === "string" ? flags.profile : cfg.operatorHandle);',
    '  const paths = resolveProfilePaths(handle);',
    '  if (!fs.existsSync(paths.workstation)) return null;',
    '  const permPlan = resolveClaudePermissionPlan({}, explicitMode ? { ...cfg, claudePermissionMode: explicitMode } : cfg);',
    '  syncSafeHostClaudeLlmSettings(paths, permPlan);',
    '  const mcpPath = path.join(paths.workstation, ".mcp.json");',
    '  if (fs.existsSync(paths.runDir)) writeLauncherArtifacts(paths, mcpPath, permPlan, resolveBinaryPath("tmux"));',
    '  return permPlan;',
    '}',
    '',
    'function runConfigSetPermission(flags, positionalMode) {',
    '  const raw = flags.mode !== undefined ? String(flags.mode) : flags["permission-mode"] !== undefined ? String(flags["permission-mode"]) : typeof positionalMode === "string" ? positionalMode : "";',
    '  const norm = normalizePermissionMode(raw);',
    '  if (!norm) {',
    '    errOut("[ZAi] Usage: zai config set-permission --mode <bypass|acceptEdits|auto|plan|dontAsk|default>");',
    '    process.exit(2);',
    '  }',
    '  upsertEnvKeys({ ZAI_CLAUDE_PERMISSION_MODE: norm });',
    '  const refreshed = refreshWorkstationPermissionArtifacts(flags, norm);',
    '  if (flags.json) { out(JSON.stringify({ ok: true, mode: norm, envKey: "ZAI_CLAUDE_PERMISSION_MODE", refreshedLauncher: Boolean(refreshed) }, null, 2)); return; }',
    '  out(`[ZAi] Saved ZAI_CLAUDE_PERMISSION_MODE=${norm} in ~/.zai/.env (0600).`);',
    '}',
    '',
    'function runWatzup(flags) {',
    '  const cfg = getConfig();',
    '  const handle = sanitizeHandle(typeof flags.profile === "string" ? flags.profile : cfg.operatorHandle);',
    '  const paths = resolveProfilePaths(handle);',
    '  const report = runLocalSessionWatzup(paths, {',
    '    mode: typeof flags.mode === "string" ? flags.mode : "watzup",',
    '    runId: typeof flags["run-id"] === "string" ? flags["run-id"] : undefined,',
    '    focus: typeof flags.focus === "string" ? flags.focus : undefined,',
    '    summary: typeof flags.summary === "string" ? flags.summary : undefined,',
    '  });',
    '  if (flags.json) {',
    '    out(JSON.stringify(report, null, 2));',
    '  } else {',
    '    out(`[ZAi Watzup] profile=${paths.handle} runs=${report.runsCount || 0} pendingReview=${report.pendingReviewCount || 0} next=${(report.nextActions && report.nextActions[0]) || "ready"}`);',
    '  }',
    '}',
    '',
    'function runPlay(sub, flags) {',
    '  const cfg = getConfig();',
    '  const handle = sanitizeHandle(typeof flags.profile === "string" ? flags.profile : cfg.operatorHandle);',
    '  const paths = resolveProfilePaths(handle);',
    '  const result = runLocalMarketingPlaybook(paths, {',
    '    action: sub || "list",',
    '    slug: typeof flags.slug === "string" ? flags.slug : undefined,',
    '    templateId: typeof flags.template === "string" ? flags.template : undefined,',
    '    targetDomain: typeof flags.domain === "string" ? flags.domain : undefined,',
    '    runId: typeof flags["run-id"] === "string" ? flags["run-id"] : undefined,',
    '    stepId: typeof flags.step === "string" ? flags.step : undefined,',
    '    decision: typeof flags.decision === "string" ? flags.decision : undefined,',
    '    fast: Boolean(flags.fast),',
    '    trackedClicks: typeof flags["tracked-clicks"] === "string" ? Number(flags["tracked-clicks"]) : undefined,',
    '    minClicksFloor: typeof flags["min-clicks"] === "string" ? Number(flags["min-clicks"]) : undefined,',
    '    note: typeof flags.note === "string" ? flags.note : undefined,',
    '  });',
    '  out(JSON.stringify(result, null, 2));',
    '  if (!result.ok) process.exit(result.code === "EXIT7_HUMAN_TTY_REQUIRED" ? 7 : 1);',
    '}',
    '',
    'function runOpc(sub, flags) {',
    '  const cfg = getConfig();',
    '  const handle = sanitizeHandle(typeof flags.profile === "string" ? flags.profile : cfg.operatorHandle);',
    '  const paths = resolveProfilePaths(handle);',
    '  const result = runLocalOpcCommander(paths, sub || "brief", {',
    '    targetDomain: typeof flags.domain === "string" ? flags.domain : undefined,',
    '    brandName: typeof flags.brand === "string" ? flags.brand : undefined,',
    '    twin: typeof flags.twin === "string" ? flags.twin : undefined,',
    '    posture: typeof flags.posture === "string" ? flags.posture : undefined,',
    '    estimatedSpendCents: typeof flags["spend-cents"] === "string" ? Number(flags["spend-cents"]) : undefined,',
    '  });',
    '  out(JSON.stringify(result, null, 2));',
    '}',
    '',
  ].join('\n');
}

function buildCliHelpAndDispatchBlock(): string {
  return [
    'async function runDeepResearchCmd(flags) {',
    '  const cfg = getConfig();',
    '  const handle = sanitizeHandle(typeof flags.profile === "string" ? flags.profile : cfg.operatorHandle);',
    '  const paths = resolveProfilePaths(handle);',
    '  const result = await runLocalDeepResearch(paths, cfg, {',
    '    targetUrl: typeof flags.url === "string" ? flags.url : "",',
    '    targetCountry: typeof flags.country === "string" ? flags.country : undefined,',
    '    runId: typeof flags["run-id"] === "string" ? flags["run-id"] : "latest",',
    '    forceRefresh: Boolean(flags.refresh),',
    '    brandName: typeof flags.brand === "string" ? flags.brand : undefined,',
    '  });',
    '  if (flags.json) {',
    '    out(JSON.stringify(result, null, 2));',
    '  } else {',
    '    out(`[ZAi Deep Research] status=${result.status} cacheHit=${Boolean(result.cacheHit)} country=${result.dossier?.recommendedTargetCountry || "n/a"} path=${result.dossierPath || "n/a"}`);',
    '  }',
    '  if (!result.ok) process.exit(1);',
    '}',
    '',
    'function printCarCockpitHelp(showAll) {',
    '  if (showAll) {',
    '    out(`⚡ ZAi Zero-IP Workstation CLI v${CLI_VERSION} — Full Engineering Catalog`);',
    '    out("Commands:");',
    '    out("  cockpit [radar --inline|--once]  Launch split-screen War-Room or 10Hz Radar");',
    '    out("  doctor                           Verify Node, FFmpeg, tmux, BYOK & MCP health");',
    '    out("  byok check                       Verify fal.ai & BYOK key configuration");',
    '    out("  deals list                       Inspect verified Direct-Brand SaaS deals");',
    '    out("  deep-research --url <https-url>  Run 2-Pass 25-Point Deep Research with 7-day cache");',
    '    out("  suntzu <advise|eval>             Strategic counsel & quality verdict");',
    '    out("  watzup                           Executive status & pending approvals");',
    '    out("  play <templates|create|status|next|blocked|gate|check_cro_readiness|list>");',
    '    out("  opc <init|brief|patrol|ceo-review|brain|retro>");',
    '    out("  atoz <status|approve|preflight-and-run|capture-ui|remux-ui|spend-ledger|inspect-video|sync-video|resume|estimate>");',
    '    out("  config set-key                   Save Sophia API key locally");',
    '    out("  config set-permission --mode <m> Set default Claude permission mode (bypass|acceptEdits|auto|plan|dontAsk|default)");',
    '    out("  mcp                              Run local stdio MCP server");',
    '    out("  update                           1-command self-update & SHA-256 skill sync");',
    '    return;',
    '  }',
    '  const lines = [',
    '    `⚡ ZAi MASTER — Buồng Lái Tự Động (Automatic Car Cockpit · v${CLI_VERSION})`,',
    '    "1. ĐỀ MÁY (1 LỆNH):   zai cockpit",',
    '    "2. 4 SỐ TỰ ĐỘNG TRONG XE (hoặc gõ Tiếng Việt / English tự nhiên):",',
    '    "   [P] Chọn kèo & khách ($0):    /zai-play   \\"Gợi ý 3 kèo SaaS ngon nhất hôm nay\\"",',
    '    "   [D] Đúc 4 video 4K (~$2.17):  /zai-atoz   \\"Làm gói 1 dài 3 ngắn 4K cho cometly.com\\"",',
    '    "   [S] Giao ban & tuần tra ($0): /zai-opc    \\"Kiểm tra video đã đăng & tệp khách B2B\\"",',
    '    "   [R] Sửa nhanh miễn phí ($0):  /zai-fix    \\"Đổi tiêu đề video ngắn số 1 ($0)\\"",',
    '    "3. BẢO DƯỠNG 1 CHẠM:  zai update (cập nhật) · zai doctor (khám xe) · Option+A (duyệt chi tiền)",',
    '    "   (Kỹ sư: gõ \\"zai --help --all\\" để xem toàn bộ danh mục 31 lệnh hệ thống)",',
    '  ];',
    '  for (const line of lines) out(line);',
    '}',
    '',
    'async function main() {',
    '  const { flags, positionals } = parseFlags(process.argv.slice(2));',
    '  const [cmd, sub] = positionals;',
    '  if (!cmd && (flags["no-bypass"] || flags.safe || flags["permission-mode"] !== undefined)) {',
    '    await runCockpit("", flags);',
    '    return;',
    '  }',
    '  if (!cmd || cmd === "help" || flags.help || flags.h) {',
    '    printCarCockpitHelp(Boolean(flags.all));',
    '    return;',
    '  }',
    '  if (cmd === "doctor") { await runDoctor(flags); return; }',
    '  if (cmd === "byok") { await runByok(sub || "check", flags); return; }',
    '  if (cmd === "suntzu") { runSuntzu(sub || "advise", flags); return; }',
    '  if (cmd === "deals") { await runDeals(sub || "list", flags); return; }',
    '  if (cmd === "deep-research") { await runDeepResearchCmd(flags); return; }',
    '  if (cmd === "watzup") { runWatzup(flags); return; }',
    '  if (cmd === "play") { runPlay(sub || "list", flags); return; }',
    '  if (cmd === "opc") { runOpc(sub || "brief", flags); return; }',
    '  if (cmd === "config" && sub === "set-key") { runConfigSetKey(flags); return; }',
    '  if (cmd === "config" && sub === "set-permission") { runConfigSetPermission(flags, positionals[2]); return; }',
    '  if (cmd === "mcp") { await runMcpProxy(typeof flags.profile === "string" ? flags.profile : ""); return; }',
    '  if (cmd === "atoz") { await runAtoz(sub || "status", flags); return; }',
    '  if (cmd === "cockpit") { await runCockpit(sub || "", flags); return; }',
    '  if (cmd === "update") { await runUpdate(flags); return; }',
    '  printCarCockpitHelp(Boolean(flags.all));',
    '}',
    '',
    'main().catch((err) => {',
    '  errOut(err instanceof Error ? err.message : String(err));',
    '  process.exit(1);',
    '});',
    '',
  ].join('\n');
}

const REGEX_PRECEDING_KEYWORDS = new Set([
  'return',
  'case',
  'throw',
  'in',
  'of',
  'typeof',
  'void',
  'delete',
  'new',
  'yield',
  'await',
  'else',
  'do',
]);

type JsCompactMode = 'code' | 'template' | 'block_comment';

interface JsCompactLineState {
  mode: JsCompactMode;
  readonly templateExprBraceStack: number[];
  canStartRegex: boolean;
  rebuilt: string;
  index: number;
}

const NO_SPACE_AFTER_CHARS = new Set([' ', ';', '{', '(', '[', ',', ':', '!', '?', '&', '|', '<', '>', '=']);
const NO_SPACE_BEFORE_CHARS = new Set([',', ';', ')', ']', ':', '?', '&', '|', '<', '>', '=']);
const ASI_SAFE_JOIN_CHARS = new Set([';', '{', ',', '(', '[']);

function advanceCommentState(line: string, state: JsCompactLineState): void {
  const endIdx = line.indexOf('*/', state.index);
  if (endIdx === -1) {
    state.index = line.length;
    return;
  }
  state.mode = 'code';
  state.index = endIdx + 2;
  const prevCh = state.rebuilt[state.rebuilt.length - 1] ?? '';
  const nextCh = line[state.index] ?? '';
  if (
    state.rebuilt.length > 0 &&
    /[A-Za-z0-9_$]/.test(prevCh) &&
    state.index < line.length &&
    /[A-Za-z0-9_$]/.test(nextCh)
  ) {
    state.rebuilt += ' ';
  }
}

function advanceTemplateState(line: string, state: JsCompactLineState): void {
  const ch = line[state.index] ?? '';
  if (ch === '\\') {
    state.rebuilt += line.slice(state.index, state.index + 2);
    state.index += 2;
    return;
  }
  if (ch === '`') {
    state.rebuilt += '`';
    state.mode = 'code';
    state.canStartRegex = false;
    state.index += 1;
    return;
  }
  if (ch === '$' && line[state.index + 1] === '{') {
    state.rebuilt += '${';
    state.templateExprBraceStack.push(0);
    state.mode = 'code';
    state.canStartRegex = true;
    state.index += 2;
    return;
  }
  state.rebuilt += ch;
  state.index += 1;
}

function advanceStringState(line: string, state: JsCompactLineState, quote: string): void {
  const start = state.index;
  let i = start + 1;
  while (i < line.length) {
    const ch = line[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    i += 1;
    if (ch === quote) break;
  }
  state.rebuilt += line.slice(start, i);
  state.index = i;
  state.canStartRegex = false;
}

function advanceRegexState(line: string, state: JsCompactLineState): void {
  const start = state.index;
  let i = start + 1;
  let inCharClass = false;
  while (i < line.length) {
    const rch = line[i];
    if (rch === '\\') {
      i += 2;
      continue;
    }
    if (rch === '[') {
      inCharClass = true;
    } else if (rch === ']') {
      inCharClass = false;
    } else if (rch === '/' && !inCharClass) {
      i += 1;
      break;
    }
    i += 1;
  }
  while (i < line.length && /[a-z]/i.test(line[i] ?? '')) {
    i += 1;
  }
  state.rebuilt += line.slice(start, i);
  state.index = i;
  state.canStartRegex = false;
}

function advanceWhitespaceChar(state: JsCompactLineState): void {
  const prev = state.rebuilt[state.rebuilt.length - 1] ?? '';
  if (state.rebuilt.length > 0 && !NO_SPACE_AFTER_CHARS.has(prev)) {
    state.rebuilt += ' ';
  }
  state.index += 1;
}

function advanceOpenBrace(state: JsCompactLineState): void {
  if (state.templateExprBraceStack.length > 0) {
    const topIdx = state.templateExprBraceStack.length - 1;
    state.templateExprBraceStack[topIdx] = (state.templateExprBraceStack[topIdx] ?? 0) + 1;
  }
  if (state.rebuilt.endsWith(' ')) {
    state.rebuilt = state.rebuilt.slice(0, -1);
  }
  state.rebuilt += '{';
  state.canStartRegex = true;
  state.index += 1;
}

function advanceCloseBrace(state: JsCompactLineState): void {
  if (state.templateExprBraceStack.length > 0) {
    const topIdx = state.templateExprBraceStack.length - 1;
    const depth = state.templateExprBraceStack[topIdx] ?? 0;
    if (depth === 0) {
      state.templateExprBraceStack.pop();
      state.mode = 'template';
      state.rebuilt += '}';
      state.index += 1;
      return;
    }
    state.templateExprBraceStack[topIdx] = depth - 1;
  }
  if (state.rebuilt.endsWith(' ')) {
    state.rebuilt = state.rebuilt.slice(0, -1);
  }
  state.rebuilt += '}';
  state.canStartRegex = true;
  state.index += 1;
}

function advanceIdentifierOrNumber(line: string, state: JsCompactLineState, ch: string): boolean {
  if (/[A-Za-z_$]/.test(ch)) {
    const start = state.index;
    let i = start + 1;
    while (i < line.length && /[A-Za-z0-9_$]/.test(line[i] ?? '')) {
      i += 1;
    }
    const word = line.slice(start, i);
    state.rebuilt += word;
    state.index = i;
    state.canStartRegex = REGEX_PRECEDING_KEYWORDS.has(word);
    return true;
  }
  if (/[0-9]/.test(ch)) {
    const start = state.index;
    let i = start + 1;
    while (i < line.length && /[0-9a-fA-FxXoObBn._]/.test(line[i] ?? '')) {
      i += 1;
    }
    state.rebuilt += line.slice(start, i);
    state.index = i;
    state.canStartRegex = false;
    return true;
  }
  return false;
}

function advanceSlashChar(line: string, state: JsCompactLineState): boolean {
  const next = line[state.index + 1];
  if (next === '/') return true;
  if (next === '*') {
    state.mode = 'block_comment';
    state.index += 2;
    return false;
  }
  if (state.canStartRegex) {
    advanceRegexState(line, state);
    return false;
  }
  state.rebuilt += '/';
  state.canStartRegex = true;
  state.index += 1;
  return false;
}

function advanceCodeChar(line: string, state: JsCompactLineState): boolean {
  const ch = line[state.index] ?? '';
  if (ch === ' ' || ch === '\t' || ch === '\r') {
    advanceWhitespaceChar(state);
    return false;
  }
  if (ch === '/') return advanceSlashChar(line, state);
  if (ch === '\'' || ch === '"') {
    advanceStringState(line, state, ch);
    return false;
  }
  if (ch === '`') {
    state.rebuilt += '`';
    state.mode = 'template';
    state.index += 1;
    return false;
  }
  if (ch === '{') {
    advanceOpenBrace(state);
    return false;
  }
  if (ch === '}') {
    advanceCloseBrace(state);
    return false;
  }
  if (advanceIdentifierOrNumber(line, state, ch)) return false;
  if (NO_SPACE_BEFORE_CHARS.has(ch) && state.rebuilt.endsWith(' ')) {
    state.rebuilt = state.rebuilt.slice(0, -1);
  }
  state.rebuilt += ch;
  state.canStartRegex = ch !== ')' && ch !== ']';
  state.index += 1;
  return false;
}

function compactSingleJsLine(line: string, state: JsCompactLineState): void {
  state.rebuilt = '';
  state.index = 0;
  while (state.index < line.length) {
    if (state.mode === 'block_comment') {
      advanceCommentState(line, state);
      continue;
    }
    if (state.mode === 'template') {
      advanceTemplateState(line, state);
      continue;
    }
    if (advanceCodeChar(line, state)) break;
  }
}

function appendCompactedJsLine(
  out: string[],
  line: string,
  lineStartMode: JsCompactMode,
  state: JsCompactLineState,
  prevLineCanJoinNext: boolean,
): boolean {
  if (lineStartMode === 'template') {
    out.push(line);
    return false;
  }
  if (lineStartMode === 'code') {
    const compacted = state.mode === 'code' ? state.rebuilt.trim() : state.rebuilt.trimStart();
    if (compacted.length === 0) return prevLineCanJoinNext;
    if (prevLineCanJoinNext && out.length > 0) {
      out[out.length - 1] += compacted;
    } else {
      out.push(compacted);
    }
    return state.mode === 'code' && ASI_SAFE_JOIN_CHARS.has(compacted[compacted.length - 1] ?? '');
  }
  if (state.mode !== 'code') return prevLineCanJoinNext;
  const compacted = state.rebuilt.trim();
  if (compacted.length === 0) return prevLineCanJoinNext;
  out.push(compacted);
  return ASI_SAFE_JOIN_CHARS.has(compacted[compacted.length - 1] ?? '');
}

/**
 * Template-literal-safe JS line compactor for the generated zero-dependency CLI.
 * Strips leading indentation, blank lines, and `//` / `/* ... *\/` comments on normal
 * code lines, and joins ASI-safe code lines ending in `;`, `{`, `,`, `(`, or `[` while
 * leaving multiline template literals completely untouched.
 */
function compactGeneratedJsLines(source: string): string {
  const lines = source.split('\n');
  const out: string[] = [];
  const state: JsCompactLineState = {
    mode: 'code',
    templateExprBraceStack: [],
    canStartRegex: true,
    rebuilt: '',
    index: 0,
  };
  let prevLineCanJoinNext = false;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx += 1) {
    const line = lines[lineIdx] ?? '';
    if (lineIdx === 0 && line.startsWith('#!')) {
      out.push(line);
      prevLineCanJoinNext = false;
      continue;
    }
    const lineStartMode = state.mode;
    if (lineStartMode === 'code') {
      const trimmedStart = line.trimStart();
      if (trimmedStart.length === 0 || trimmedStart.startsWith('//')) continue;
    }
    compactSingleJsLine(line, state);
    prevLineCanJoinNext = appendCompactedJsLine(
      out,
      line,
      lineStartMode,
      state,
      prevLineCanJoinNext,
    );
  }

  return `${out.join('\n')}\n`;
}

/**
 * Build the zero-dependency Node ESM CLI served by `GET /api/zai/cli.mjs`.
 */
export function buildZeroIpMasterZaiCliScript(params: ZeroIpMasterZaiCliParams): string {
  const mcpUrl = `${normalizeOriginUrl(params.defaultMcpUrl)}/api/mcp`;
  const version = params.version?.trim() || DEFAULT_CLI_VERSION;
  const rawScript = [
    buildCliEnvAndHelpersBlock(mcpUrl, version),
    buildCliRedactionAndTelemetryMapperBlock(),
    buildCliHermeticHooksBlock(),
    buildCliHostLlmRouterBlock(),
    buildCliLocalMediaMuscleBlock(),
    buildCliMcpServerBlock(),
    buildCliAtozBlock(),
    buildCliSkillsSyncAndUpdateBlock(),
    buildCliCockpitProvisionBlock(),
    buildCliBentoTuiPrimitivesBlock(),
    buildCliRadarHudBlock(),
    buildCliCockpitLauncherBlock(),
    buildCliMainBlock(),
    buildCliHelpAndDispatchBlock(),
  ].join('\n');
  return compactGeneratedJsLines(rawScript);
}
