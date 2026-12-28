/**
 * Zero-IP Native Hermetic Claude Lifecycle Hooks (Layer 2 — 6 Zero-Dep `.cjs` Hooks)
 *
 * Pure `tree`-layer module (zero imports, zero proprietary ZAi Vault code, zero secrets).
 * Single source of truth for the 6 hermetic Claude Code hooks shipped in:
 *   1. `GET /api/zai/skills` (`zai-skills-manifest.ts`)
 *   2. Offline fallback provisioning in `GET /api/zai/cli.mjs` (`buildCliHermeticHooksBlock()`)
 *   3. Repo `.claude/hooks/zai-*.cjs`
 *
 * Safety doctrine:
 *   - Fail-closed PreToolUse security boundary: `zai-pre-tool-guard.cjs` exits `2` on
 *     unexpected internal/JSON parse errors as well as explicit security rules (Exit-7 `approve`,
 *     `.env`/secret reads, Context Firewall oversized reads, Seatbelt Chrome shell calls).
 *   - Non-blocking telemetry/lifecycle hooks: `SessionStart`, `UserPromptSubmit`, `PostToolUse`,
 *     `SubagentStart`, and `Stop` wrap `main()` in `try { ... } catch { process.exit(0); }`.
 *   - Stop hook ALWAYS checks `if (payload.stop_hook_active) process.exit(0);` first.
 *
 * @module tree/mcp-video-agent/zai-zero-ip-hermetic-hooks-template
 */

export const ZAI_HERMETIC_HOOK_FILENAMES = [
  'zai-session-init.cjs',
  'zai-prompt-router-and-secret-guard.cjs',
  'zai-pre-tool-guard.cjs',
  'zai-post-tool-telemetry.cjs',
  'zai-subagent-init.cjs',
  'zai-precompact-and-artifact-gate.cjs',
] as const;

export type ZaiHermeticHookFilename = (typeof ZAI_HERMETIC_HOOK_FILENAMES)[number];

const HOOK_SESSION_INIT_CJS = `#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

function getFreeDiskGb(dir) {
  try {
    const res = spawnSync('df', ['-m', dir || os.homedir()], { encoding: 'utf8', timeout: 2500 });
    if (res.status === 0 && res.stdout) {
      const lines = res.stdout.trim().split(/\\r?\\n/);
      const cols = (lines[lines.length - 1] || '').trim().split(/\\s+/);
      const mb = Number.parseInt(cols[3] || '0', 10);
      if (Number.isFinite(mb) && mb >= 0) return (mb / 1024).toFixed(1);
    }
  } catch { /* ignore */ }
  return 'unknown';
}

function resolveProfileDir(cwd) {
  const fromEnv = process.env.ZAI_HOME && process.env.ZAI_HOME.trim();
  if (fromEnv) return path.resolve(fromEnv);
  if (path.basename(cwd) === 'workstation') return path.dirname(cwd);
  return path.join(os.homedir(), '.zai');
}

function main() {
  const cwd = process.cwd();
  const profileDir = resolveProfileDir(cwd);
  const operator = process.env.ZAI_OPERATOR_HANDLE || path.basename(profileDir) || 'operator';
  const envPath = path.join(profileDir, '.env');
  const envText = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  const hasSophia = /(?:^|\\n)ZAI_SOPHIA_API_KEY=\\S+/.test(envText) || Boolean(process.env.ZAI_SOPHIA_API_KEY);
  const hasLocalFal = /(?:^|\\n)FAL_KEY=\\S+/.test(envText) || Boolean(process.env.FAL_KEY);
  let hasCloudFal = false;
  if (!hasLocalFal) {
    const tDir = path.join(profileDir, 'telemetry');
    const cbPath = path.join(tDir, 'cloud-byok-status.json');
    try {
      if (!(fs.existsSync(tDir) && fs.lstatSync(tDir).isSymbolicLink()) && fs.existsSync(cbPath)) {
        const st = fs.lstatSync(cbPath);
        if (!st.isSymbolicLink() && st.isFile() && Date.now() - st.mtimeMs <= 86400000) {
          const cb = JSON.parse(fs.readFileSync(cbPath, 'utf8'));
          hasCloudFal = Boolean(cb && cb.providers && cb.providers.fal && cb.providers.fal.configured);
        }
      }
    } catch { /* ignore */ }
  }
  const falStatus = hasLocalFal ? 'true' : hasCloudFal ? 'cloud' : 'false';
  const stateCandidates = [
    path.join(profileDir, 'telemetry', 'atoz-state.json'),
    path.join(profileDir, 'atoz-state.json'),
  ];
  let exit7 = 'LOCK';
  for (const statePath of stateCandidates) {
    try {
      if (fs.existsSync(statePath)) {
        const st = JSON.parse(fs.readFileSync(statePath, 'utf8'));
        exit7 = st && st.approved ? 'APPROVED' : String((st && st.gate) || 'LOCK');
        break;
      }
    } catch { /* ignore */ }
  }
  const anchorPath = path.join(profileDir, 'run', '.precompact-anchor.json');
  let anchorLine = '';
  try {
    if (fs.existsSync(anchorPath)) {
      const a = JSON.parse(fs.readFileSync(anchorPath, 'utf8'));
      if (a && a.runId) {
        anchorLine = \` | ResumeAnchor: runId=\${a.runId} domain=\${a.targetDomain || 'n/a'} verdict=\${a.visualVerdict || 'PENDING'}\`;
      }
    }
  } catch { /* ignore */ }
  const diskGb = getFreeDiskGb(profileDir);
  const msg = \`[ZAi Factory OS] Operator=\${operator} | Exit7=\${exit7} | DiskFree=\${diskGb}GB | BYOK(sophia=\${hasSophia},fal=\${falStatus})\${anchorLine} | Doors: /zai-advise ($0), /zai-atoz (4K A-Z), /zai-fix ($0).\`;
  process.stdout.write(JSON.stringify({ continue: true, systemMessage: msg }) + '\\n');
}

try { main(); } catch { process.exit(0); }
`;

const HOOK_PROMPT_ROUTER_CJS = `#!/usr/bin/env node
'use strict';
const fs = require('node:fs');

const SECRET_RE = /(?:\\bsk-(?:proj-|ant-|or-)?[A-Za-z0-9_-]{16,}|\\bzai_(?:master|live|prod)_[A-Za-z0-9._-]{12,}|\\bfal_[A-Za-z0-9._-]{16,}|\\bfc-[A-Za-z0-9_-]{16,}|\\bmonid_(?:live|test)_[A-Za-z0-9._-]{12,}|\\bghp_[A-Za-z0-9]{20,}|\\bAIza[0-9A-Za-z_-]{20,})/;

function detectSkillHint(prompt) {
  const lower = prompt.toLowerCase();
  if (/^\\s*\\/zai-deep-reasearch\\b/.test(lower)) return '/zai-deep-research';
  if (/^\\s*\\/zai-[a-z0-9-]+/.test(lower)) return null;
  if (/(deep[- ]?reasearch|deep[- ]?research|cào sâu|nghiên cứu sâu|phân tích 10 nước|mổ video viral|quảng cáo đối thủ)/.test(lower)) return '/zai-deep-research';
  if (/(sửa|fix|lỗi|broken|crop|caption|remux|audio|pop|chập|mất tiếng|sync lại)/.test(lower)) return '/zai-fix';
  if (/(review|duyệt|thẩm định|chấm điểm|suntzu|vision|microscope|check video)/.test(lower)) return '/zai-review';
  if (/(watzup|tình hình|đang làm gì|tiếp tục|status|resume|báo cáo)/.test(lower)) return '/zai-watzup';
  if (/(playbook|quy trình|dag|template|chiến lược dài hạn|direction_lock)/.test(lower)) return '/zai-play';
  if (/(đối thủ|competitor|battlecard|versus|switching wedge|so sánh đối thủ)/.test(lower)) return '/zai-competitor';
  if (/(icp|anti-persona|voc|schwartz|nghiên cứu khách hàng|research buyer)/.test(lower)) return '/zai-research';
  if (/(cro|tối ưu chuyển đổi|a\\/b test|tracking|ctr|tỉ lệ chuyển đổi|conversion)/.test(lower)) return '/zai-cro';
  if (/(tư vấn|bàn mưu|advise|nên chọn|đánh giá kèo|hỏi ý kiến|so sánh)/.test(lower)) return '/zai-advise';
  if (/(ưu tiên|sowat|kèo nào ngon|roi|nên làm gì|portfolio|chọn kèo)/.test(lower)) return '/zai-sowat';
  if (/(làm video|sản xuất|quay|atoz|chiến dịch|campaign|1 long 3 short|4k pack)/.test(lower)) return '/zai-atoz';
  return null;
}

function main() {
  const raw = fs.readFileSync(0, 'utf8');
  const payload = raw.trim() ? JSON.parse(raw) : {};
  const prompt = typeof payload.prompt === 'string'
    ? payload.prompt
    : typeof payload.user_prompt === 'string'
      ? payload.user_prompt
      : '';
  if (!prompt) process.exit(0);
  const notes = [];
  if (SECRET_RE.test(prompt)) {
    notes.push('[ZAi Secret Guard] Possible raw API key detected in prompt. Never echo it; instruct user to store keys in ~/.zai/.env (0600) or Sophia Setup Wizard.');
  }
  const hint = detectSkillHint(prompt);
  if (hint) {
    notes.push(\`[ZAi Intent Router] Natural prompt matches \${hint}. Follow \${hint} skill workflow.\`);
  }
  if (notes.length > 0) {
    process.stdout.write(JSON.stringify({ continue: true, systemMessage: notes.join(' ') }) + '\\n');
  }
}

try { main(); } catch { process.exit(0); }
`;

const HOOK_PRE_TOOL_GUARD_CJS = `#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const EXIT7_APPROVE_RE = /\\bzai(?:\\.mjs)?\\b[^;&|\\n]*?\\b(?:atoz\\s+)?approve\\b/i;
const SEATBELT_CHROME_RE = /\\bzai(?:\\.mjs)?\\b[^;&|\\n]*?\\batoz\\s+(?:produce-video|capture-ui|remux-ui)\\b/i;
const ENV_SAFE_EXAMPLE_RE = /(?:^|[\\/\\\\])\\.env(?:\\.community)?\\.(?:example|sample|template)$/i;
const SECRET_PATH_RE = /(?:^|[\\/\\\\])(?:\\.env(?:\\.[A-Za-z0-9._*-]+|\\*)?|\\.atoz-hmac\\.key|(?:[A-Za-z0-9._-]*[._-])?secrets?\\.(?:json|ya?ml|env|txt|key|pem))$/i;
const SECRET_BASH_RE = /(?:^|\\s|[\\/\\\\'"=<({,;:|&\`])(?:\\.env(?!\\.(?:community\\.)?(?:example|sample|template)(?=\\s|$|['";|&>)},#<\`]))(?:\\.[A-Za-z0-9._*-]+|\\*)?|\\.atoz-hmac\\.key|(?:[A-Za-z0-9._-]*[._-])?secrets?\\.(?:json|ya?ml|env|txt|key|pem))(?:\\s|$|['";|&>)},#<\`])/i;
const CONTROL_PLANE_PATH_RE = /(?:^|\\/)(?:\\.claude\\/(?:hooks(?:\\/|$)|settings(?:\\.local)?\\.json$)|\\.mcp\\.json$|zai-[a-z0-9-]+\\.cjs$)/i;
const CONTROL_PLANE_BASH_RE = /(?:^|[\\s\\/\\\\'"=({,;:|&\`])(?:\\.claude(?:[\\/\\\\]|(?=$|[\\s'";|&>)},#<\`]))|\\.mcp\\.json\\b|zai-[a-z0-9-]+\\.cjs\\b)/i;
const BASH_MUTATE_RE = /(?:>>?|\\b(?:rm|unlink|mv|cp|tee|chmod|chown|ln|truncate|dd|install|touch|rmdir)\\b|\\bsed\\s+[^\\n]*-i|\\bperl\\s+[^\\n]*-i|\\bcurl\\b[^\\n]*(?:-o\\b|--output\\b)|\\bwget\\b[^\\n]*(?:-O\\b|--output-document\\b)|\\b(?:node|python3?|ruby)\\s+[^\\n]*(?:-e|-c|writeFile|unlink|rmSync|rename|open\\())/i;
const IMAGE_EXT_RE = /\\.(?:png|jpe?g|webp|gif|bmp|tiff?)$/i;
const MAX_IMAGE_BYTES = Math.floor(3.2 * 1024 * 1024);
const MAX_TEXT_BYTES = 256 * 1024;

function isSecretFilePath(p) {
  if (!p) return false;
  if (ENV_SAFE_EXAMPLE_RE.test(p)) return false;
  return SECRET_PATH_RE.test(p);
}

function isProtectedControlPlanePath(p) {
  if (!p) return false;
  return CONTROL_PLANE_PATH_RE.test(String(p).replace(/\\\\/g, '/'));
}

function resolveRealOrParent(p, depth) {
  if (!p) return '';
  const hops = depth || 0;
  const abs = path.resolve(p);
  try {
    if (fs.existsSync(abs)) return fs.realpathSync(abs);
  } catch {}
  if (hops < 8) {
    try {
      if (fs.lstatSync(abs).isSymbolicLink()) {
        const target = fs.readlinkSync(abs);
        return resolveRealOrParent(path.resolve(path.dirname(abs), target), hops + 1);
      }
    } catch {}
  }
  let cur = abs;
  const tail = [];
  while (cur && cur !== path.dirname(cur)) {
    tail.unshift(path.basename(cur));
    cur = path.dirname(cur);
    try {
      if (fs.existsSync(cur)) return path.join(fs.realpathSync(cur), ...tail);
    } catch {}
  }
  return abs;
}

function isCatastrophicRmCommand(cmd) {
  const home = path.posix.normalize(os.homedir().replace(/\\\\/g, '/')).replace(/\\/+$/, '');
  const zaiRoot = path.posix.normalize(path.join(home, '.zai').replace(/\\\\/g, '/')).replace(/\\/+$/, '');
  const cwd = path.posix.normalize(process.cwd().replace(/\\\\/g, '/')).replace(/\\/+$/, '') || '/';
  const isDangerRoot = (p) => p === '/' || p === home || p === zaiRoot;
  let activeDir = cwd;
  for (const seg of cmd.split(/[;&|\\n]+/)) {
    const cdMatch = seg.match(/^\\s*[({]*\\s*(?:cd|pushd)\\b([\\s\\S]*)$/);
    if (cdMatch) {
      const cdToks = cdMatch[1].trim().split(/\\s+/).filter(Boolean);
      let cdArg = '';
      let cdEndOpts = false;
      for (const rawCd of cdToks) {
        const t = rawCd.replace(/^['"]|['"]$/g, '');
        if (!cdEndOpts && t === '--') { cdEndOpts = true; continue; }
        if (!cdEndOpts && /^-[LPeg@]+$/.test(t)) continue;
        cdArg = t;
        break;
      }
      const cdRaw = (cdArg || '~')
        .replace(/\\\\/g, '/')
        .replace(/^\\$\\{HOME\\}(?=\\/|$)/, home)
        .replace(/^\\$HOME(?=\\/|$)/, home)
        .replace(/^~(?=\\/|$)/, home);
      activeDir = path.posix.normalize(cdRaw.startsWith('/') ? cdRaw : path.posix.join(activeDir, cdRaw)).replace(/\\/+$/, '') || '/';
    }
    const m = seg.match(/\\brm\\b([\\s\\S]*)$/);
    if (!m) continue;
    const tokens = m[1].trim().split(/\\s+/).filter(Boolean);
    let recursive = false;
    let endOfOpts = false;
    const targets = [];
    for (const rawTok of tokens) {
      const tok = rawTok.replace(/^['"]|['"]$/g, '');
      if (!endOfOpts && tok === '--') { endOfOpts = true; continue; }
      if (!endOfOpts && tok.startsWith('-')) {
        if (/^-[A-Za-z]*[rR]/.test(tok) || tok === '--recursive') recursive = true;
        continue;
      }
      targets.push(tok);
    }
    if (!recursive) continue;
    for (const t of targets) {
      const expanded = t
        .replace(/\\\\/g, '/')
        .replace(/^\\$\\{HOME\\}(?=\\/|$)/, home)
        .replace(/^\\$HOME(?=\\/|$)/, home)
        .replace(/^~(?=\\/|$)/, home)
        .replace(/\\/+$/, '') || '/';
      const absTarget = path.posix.normalize(expanded.startsWith('/') ? expanded : path.posix.join(activeDir, expanded)).replace(/\\/+$/, '') || '/';
      const stripped = absTarget.replace(/\\/[*?\\[{\`$][^/]*$/, '');
      const base = path.posix.normalize(stripped || '/').replace(/\\/+$/, '') || '/';
      if (isDangerRoot(base)) return true;
      if (/[*?\\[{\`$]/.test(absTarget) && isDangerRoot(path.posix.dirname(absTarget).replace(/\\/+$/, '') || '/')) {
        return true;
      }
    }
  }
  return false;
}

function normalizeShellCommand(raw) {
  return raw.replace(/['"\\\\]/g, '');
}

function block(reason) {
  process.stdout.write(JSON.stringify({ continue: false, decision: 'block', reason }) + '\\n');
  process.exit(2);
}

function main() {
  const raw = fs.readFileSync(0, 'utf8');
  const payload = raw.trim() ? JSON.parse(raw) : {};
  const toolName = String(payload.tool_name || payload.toolName || '');
  const input = (payload.tool_input && typeof payload.tool_input === 'object')
    ? payload.tool_input
    : (payload.toolInput && typeof payload.toolInput === 'object')
      ? payload.toolInput
      : {};

  if (toolName === 'Bash') {
    const cmd = typeof input.command === 'string' ? input.command : '';
    const unquotedCmd = normalizeShellCommand(cmd);
    if (EXIT7_APPROVE_RE.test(cmd) || EXIT7_APPROVE_RE.test(unquotedCmd)) {
      block('Exit-7 Human Approval Boundary: AI agents must NEVER run zai approve / zai atoz approve. Ask the human operator to press [A] / Option+A in Radar or run it in a real TTY.');
    }
    if (SECRET_BASH_RE.test(cmd) || SECRET_BASH_RE.test(unquotedCmd)) {
      block('ZAi Privacy Guard: Accessing .env, .atoz-hmac.key, or secrets.{json,yaml,yml,env,txt,key,pem} files via Bash is forbidden. Use zai_local_preflight_doctor or sophia_check_byok_balance for masked status.');
    }
    if ((CONTROL_PLANE_BASH_RE.test(cmd) || CONTROL_PLANE_BASH_RE.test(unquotedCmd)) && (BASH_MUTATE_RE.test(cmd) || BASH_MUTATE_RE.test(unquotedCmd))) {
      block('ZAi Control-Plane Immutability Guard: Modifying .claude/hooks/*, .claude/settings*.json, or .mcp.json via Bash is blocked. Use zai config / zai update from a human terminal.');
    }
    if (isCatastrophicRmCommand(cmd) || isCatastrophicRmCommand(unquotedCmd)) {
      block('ZAi Catastrophic Delete Guard: Recursive deletion of /, $HOME, ~, or ~/.zai is blocked.');
    }
    const inClaudeSandbox = process.env.CLAUDECODE === '1' || Boolean(process.env.CLAUDE_CODE_ENTRYPOINT);
    if (inClaudeSandbox && (SEATBELT_CHROME_RE.test(cmd) || SEATBELT_CHROME_RE.test(unquotedCmd))) {
      block('macOS Seatbelt Guard: Do not run zai atoz produce-video / capture-ui / remux-ui inside Claude Bash. Use async MCP tools (zai_local_capture_ui_proof, zai_local_mux_or_remux_pack, or zai-local MCP produce_video_start) instead.');
    }
    return;
  }

  if (toolName === 'Read' || toolName === 'Write' || toolName === 'Edit') {
    const filePath = typeof input.file_path === 'string'
      ? input.file_path
      : typeof input.path === 'string'
        ? input.path
        : '';
    const resolvedRealPath = resolveRealOrParent(filePath);
    if (isSecretFilePath(filePath) || isSecretFilePath(resolvedRealPath)) {
      block('ZAi Privacy Guard: Reading or editing .env, .atoz-hmac.key, or secrets.{json,yaml,yml,env,txt,key,pem} files is blocked. Use masked preflight tools instead.');
    }
    if ((toolName === 'Write' || toolName === 'Edit') && (isProtectedControlPlanePath(filePath) || isProtectedControlPlanePath(resolvedRealPath))) {
      block('ZAi Control-Plane Immutability Guard: Modifying .claude/hooks/*, .claude/settings*.json, or .mcp.json is blocked. Use zai config / zai update from a human terminal.');
    }
    if (toolName === 'Read' && filePath && fs.existsSync(filePath)) {
      const stat = fs.statSync(filePath);
      if (stat.isFile()) {
        if (IMAGE_EXT_RE.test(filePath) && stat.size > MAX_IMAGE_BYTES) {
          block(\`Context Firewall: Image '\${path.basename(filePath)}' is \${(stat.size / (1024 * 1024)).toFixed(2)} MB (> 3.2 MB limit). Use zai_local_inspect_video (mode="crop" or "strip") to inspect bounded 1:1 tiles instead.\`);
        }
        const limit = typeof input.limit === 'number' ? input.limit : null;
        if (!IMAGE_EXT_RE.test(filePath) && stat.size > MAX_TEXT_BYTES && (limit === null || limit > 250)) {
          block(\`Context Firewall: File '\${path.basename(filePath)}' is \${Math.round(stat.size / 1024)} KB (> 256 KB limit) without a bounded limit <= 250. Re-read with offset + limit <= 200 or use Grep.\`);
        }
      }
    }
  }
}

process.on('uncaughtException', (err) => {
  block('ZAi PreToolUse Guard Internal Error (Fail-Closed): ' + (err && err.message ? err.message : String(err)));
});
try {
  main();
} catch (err) {
  block('ZAi PreToolUse Guard Internal Error (Fail-Closed): ' + (err && err.message ? err.message : String(err)));
}
`;

const HOOK_POST_TOOL_TELEMETRY_CJS = `#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

function resolveProfileDir(cwd) {
  const fromEnv = process.env.ZAI_HOME && process.env.ZAI_HOME.trim();
  if (fromEnv) return path.resolve(fromEnv);
  if (path.basename(cwd) === 'workstation') return path.dirname(cwd);
  return path.join(os.homedir(), '.zai');
}

function getFreeDiskMb(dir) {
  try {
    const res = spawnSync('df', ['-m', dir || os.homedir()], { encoding: 'utf8', timeout: 2500 });
    if (res.status === 0 && res.stdout) {
      const lines = res.stdout.trim().split(/\\r?\\n/);
      const cols = (lines[lines.length - 1] || '').trim().split(/\\s+/);
      const mb = Number.parseInt(cols[3] || '0', 10);
      if (Number.isFinite(mb) && mb >= 0) return mb;
    }
  } catch { /* ignore */ }
  return null;
}

function main() {
  const raw = fs.readFileSync(0, 'utf8');
  const payload = raw.trim() ? JSON.parse(raw) : {};
  const toolName = String(payload.tool_name || payload.toolName || 'unknown').slice(0, 80);
  const profileDir = resolveProfileDir(process.cwd());
  const telemetryDir = path.join(profileDir, 'telemetry');
  fs.mkdirSync(telemetryDir, { recursive: true });
  const event = {
    ts: new Date().toISOString(),
    event: 'claude_post_tool',
    tool: toolName,
    status: payload.is_error ? 'error' : 'ok',
  };
  fs.appendFileSync(path.join(telemetryDir, 'events.ndjson'), JSON.stringify(event) + '\\n', { mode: 0o600 });
  const freeMb = getFreeDiskMb(profileDir);
  if (freeMb !== null && freeMb < 5120) {
    process.stdout.write(JSON.stringify({
      continue: true,
      systemMessage: \`[ZAi Disk Guard] Free disk space is low (\${(freeMb / 1024).toFixed(1)} GB < 5 GB). Clean old temporary renders before starting a new 4K pack.\`,
    }) + '\\n');
  }
}

try { main(); } catch { process.exit(0); }
`;

const HOOK_SUBAGENT_INIT_CJS = `#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function resolveProfileDir(cwd) {
  const fromEnv = process.env.ZAI_HOME && process.env.ZAI_HOME.trim();
  if (fromEnv) return path.resolve(fromEnv);
  if (path.basename(cwd) === 'workstation') return path.dirname(cwd);
  return path.join(os.homedir(), '.zai');
}

function main() {
  const raw = fs.readFileSync(0, 'utf8');
  const payload = raw.trim() ? JSON.parse(raw) : {};
  const profileDir = resolveProfileDir(process.cwd());
  const operator = process.env.ZAI_OPERATOR_HANDLE || path.basename(profileDir) || 'operator';
  const agentName = String(payload.agent_type || payload.subagent_type || payload.agent_name || 'subagent').slice(0, 48);
  const runDir = path.join(profileDir, 'run');
  const msg = \`[ZAi Subagent Contract] Agent=\${agentName} | Operator=\${operator} | RunDir=\${runDir} | Rules: Never run zai atoz approve (Exit-7 human only), never read/echo .env secrets, keep replies concise, and end with "Status: DONE | DONE_WITH_CONCERNS | BLOCKED | NEEDS_CONTEXT".\`;
  process.stdout.write(JSON.stringify({ continue: true, systemMessage: msg }) + '\\n');
}

try { main(); } catch { process.exit(0); }
`;

const HOOK_PRECOMPACT_AND_ARTIFACT_GATE_CJS = `#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function resolveProfileDir(cwd) {
  const fromEnv = process.env.ZAI_HOME && process.env.ZAI_HOME.trim();
  if (fromEnv) return path.resolve(fromEnv);
  if (path.basename(cwd) === 'workstation') return path.dirname(cwd);
  return path.join(os.homedir(), '.zai');
}

function findLatestRunSummary(profileDir) {
  const roots = [path.join(profileDir, 'atoz'), path.join(profileDir, 'run')];
  const dirs = [];
  for (const runRoot of roots) {
    if (!fs.existsSync(runRoot)) continue;
    try {
      for (const d of fs.readdirSync(runRoot, { withFileTypes: true })) {
        if (!d.isDirectory() || d.isSymbolicLink() || d.name.startsWith('.')) continue;
        const full = path.join(runRoot, d.name);
        dirs.push({ name: d.name, full, mtimeMs: fs.statSync(full).mtimeMs });
      }
    } catch { /* ignore */ }
  }
  dirs.sort((a, b) => b.mtimeMs - a.mtimeMs);
  const latest = dirs[0];
  if (!latest) return null;
  const receiptPath = path.join(latest.full, 'video-production-receipt.json');
  const verdictPath = path.join(latest.full, 'suntzu-visual-verdict.json');
  const contractPath = path.join(latest.full, 'contract.json');
  const stemsDir = path.join(latest.full, 'work', 'viral-pack-assets');
  let targetDomain = null;
  let contractSha256 = null;
  let visualVerdict = null;
  try {
    if (fs.existsSync(contractPath)) {
      const c = JSON.parse(fs.readFileSync(contractPath, 'utf8'));
      targetDomain = c.targetDomain || c.domain || null;
      contractSha256 = c.contractSha256 || null;
    }
  } catch { /* ignore */ }
  try {
    if (fs.existsSync(verdictPath)) {
      const v = JSON.parse(fs.readFileSync(verdictPath, 'utf8'));
      visualVerdict = typeof v.verdict === 'string' ? v.verdict : null;
    }
  } catch { /* ignore */ }
  let stemCount = 0;
  try {
    if (fs.existsSync(stemsDir)) {
      stemCount = fs.readdirSync(stemsDir).length;
    }
  } catch { /* ignore */ }
  return {
    runId: latest.name,
    targetDomain,
    contractSha256,
    stemCount,
    hasReceipt: fs.existsSync(receiptPath),
    visualVerdict,
  };
}

function main() {
  const raw = fs.readFileSync(0, 'utf8');
  const payload = raw.trim() ? JSON.parse(raw) : {};
  const hookEvent = String(payload.hook_event_name || payload.hookEventName || '');
  const profileDir = resolveProfileDir(process.cwd());
  const runRoot = path.join(profileDir, 'run');

  if (hookEvent === 'PreCompact') {
    fs.mkdirSync(runRoot, { recursive: true, mode: 0o700 });
    const latest = findLatestRunSummary(profileDir);
    const anchor = {
      savedAt: new Date().toISOString(),
      runId: latest ? latest.runId : null,
      targetDomain: latest ? latest.targetDomain : null,
      contractSha256: latest ? latest.contractSha256 : null,
      stemCount: latest ? latest.stemCount : 0,
      hasReceipt: latest ? latest.hasReceipt : false,
      visualVerdict: latest ? latest.visualVerdict : null,
    };
    const anchorPath = path.join(runRoot, '.precompact-anchor.json');
    fs.writeFileSync(anchorPath, JSON.stringify(anchor, null, 2) + '\\n', { mode: 0o600 });
    fs.chmodSync(anchorPath, 0o600);
    process.stdout.write(JSON.stringify({ continue: true, systemMessage: \`[ZAi PreCompact] Saved recovery anchor for runId=\${anchor.runId || 'none'}.\` }) + '\\n');
    return;
  }

  // Stop hook: MUST prevent infinite Stop loops first!
  if (payload.stop_hook_active) {
    process.exit(0);
  }
  const latest = findLatestRunSummary(profileDir);
  if (latest && latest.hasReceipt && latest.visualVerdict !== 'PASS' && latest.visualVerdict !== 'CONDITIONAL_PASS') {
    process.stdout.write(JSON.stringify({
      decision: 'block',
      reason: \`[ZAi Artifact Gate] Run '\${latest.runId}' has video-production-receipt.json without a PASS/CONDITIONAL_PASS suntzu-visual-verdict.json (current: \${latest.visualVerdict || 'NONE'}). Run isolated /zai-review (@zai-suntzu) before concluding.\`,
    }) + '\\n');
  }
}

try { main(); } catch { process.exit(0); }
`;

export const ZAI_HERMETIC_HOOK_SCRIPTS: Readonly<Record<ZaiHermeticHookFilename, string>> = {
  'zai-session-init.cjs': HOOK_SESSION_INIT_CJS,
  'zai-prompt-router-and-secret-guard.cjs': HOOK_PROMPT_ROUTER_CJS,
  'zai-pre-tool-guard.cjs': HOOK_PRE_TOOL_GUARD_CJS,
  'zai-post-tool-telemetry.cjs': HOOK_POST_TOOL_TELEMETRY_CJS,
  'zai-subagent-init.cjs': HOOK_SUBAGENT_INIT_CJS,
  'zai-precompact-and-artifact-gate.cjs': HOOK_PRECOMPACT_AND_ARTIFACT_GATE_CJS,
};

/**
 * Emits a zero-dependency ESM helper block for `GET /api/zai/cli.mjs` so even
 * offline workstations provision all 6 hermetic `.claude/hooks/zai-*.cjs` scripts (mode 0755).
 */
export function buildCliHermeticHooksBlock(): string {
  const entries = ZAI_HERMETIC_HOOK_FILENAMES.map(
    (name) => `  ${JSON.stringify(name)}: ${JSON.stringify(ZAI_HERMETIC_HOOK_SCRIPTS[name])},`,
  );
  return [
    'const EMBEDDED_ZAI_HERMETIC_HOOKS = {',
    ...entries,
    '};',
    '',
    'function ensureFallbackHermeticHooks(paths) {',
    '  const hooksDir = path.join(paths.workstation, ".claude", "hooks");',
    '  fs.mkdirSync(hooksDir, { recursive: true });',
    '  for (const [fileName, content] of Object.entries(EMBEDDED_ZAI_HERMETIC_HOOKS)) {',
    '    const targetPath = path.join(hooksDir, fileName);',
    '    if (!fs.existsSync(targetPath)) {',
    '      atomicWriteFile(targetPath, content, 0o755);',
    '    }',
    '  }',
    '  return hooksDir;',
    '}',
    '',
  ].join('\n');
}
