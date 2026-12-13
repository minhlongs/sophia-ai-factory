#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_LINES = 200;
const ALLOWED_TOOLS = new Set(['Read', 'Edit', 'Grep', 'Glob', 'Bash', 'Skill']);
const SKILL_ALLOWED = new Set(['sophia-orchestrator', 'ceo']);
const NO_BASH = new Set(['cmo', 'coo', 'cso']);
const STRICT_LINE_LIMIT = new Set(['cmo', 'marketing-team']);

/** @param {string} raw */
const stripComment = (raw) => {
  const s = raw.trim();
  if (!s) return '';
  if (s[0] === '"' || s[0] === "'") {
    const q = s[0];
    for (let i = 1; i < s.length; i += 1) {
      if (q === '"' && s[i] === '\\') { i += 1; continue; }
      if (s[i] === q) return s.slice(0, i + 1);
    }
    return s;
  }
  const idx = s.search(/\s+#/);
  return (idx === -1 ? s : s.slice(0, idx)).trim();
};

/** @param {string} raw */
const stripQuotes = (raw) => {
  const s = stripComment(raw);
  const q = (s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"));
  return (q ? s.slice(1, -1) : s).trim();
};

/** @param {string[]} fmLines */
function parseFrontmatter(fmLines) {
  /** @type {Record<string, string | string[]>} */
  const data = {};
  /** @type {Record<string, 'inline' | 'literal' | 'folded' | 'list'>} */
  const styles = {};
  /** @type {string[]} */
  const parseErrors = [];
  /** @type {string | null} */
  let key = null;

  for (let i = 0; i < fmLines.length; i += 1) {
    const line = fmLines[i];
    const indented = /^\s+/.test(line);
    if (key && (styles[key] === 'literal' || styles[key] === 'folded')) {
      if (indented || line.trim() === '') {
        const prev = typeof data[key] === 'string' ? data[key] : '';
        data[key] = prev ? `${prev}\n${line.trim()}` : line.trim();
        continue;
      }
      key = null;
    }
    if (line.trim() === '' || line.trim().startsWith('#')) continue;
    if (indented) {
      const m = line.match(/^\s+-\s*(.*)$/);
      if (m && key) {
        if (!Array.isArray(data[key])) { data[key] = []; styles[key] = 'list'; }
        /** @type {string[]} */ (data[key]).push(stripQuotes(m[1]));
      } else {
        parseErrors.push(`Invalid YAML indentation at line ${i + 2}`);
      }
      continue;
    }
    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (!kv) { parseErrors.push(`Invalid YAML frontmatter syntax at line ${i + 2}`); key = null; continue; }
    key = kv[1];
    if (Object.hasOwn(data, key)) { parseErrors.push(`Duplicate YAML key "${key}" at line ${i + 2}`); key = null; continue; }
    const val = stripComment(kv[2]);
    if (/^\|[-+]?$/.test(val)) { styles[key] = 'literal'; data[key] = ''; }
    else if (/^>[-+]?$/.test(val)) { styles[key] = 'folded'; data[key] = ''; }
    else if (val === '') { styles[key] = 'list'; data[key] = []; }
    else if (val.startsWith('[') && val.endsWith(']')) {
      styles[key] = 'list';
      const inner = val.slice(1, -1).trim();
      data[key] = inner ? inner.split(',').map(stripQuotes) : [];
    } else { styles[key] = 'inline'; data[key] = stripQuotes(val); }
  }
  return { data, styles, parseErrors };
}

/**
 * @param {string} filePath
 * @param {string} [content]
 */
export function lintAgentFile(filePath, content) {
  const raw = content ?? readFileSync(filePath, 'utf8');
  /** @type {string[]} */
  const errors = [];
  /** @type {string[]} */
  const warnings = [];

  if (raw.includes('\r')) errors.push('CRLF line endings detected; use LF only');

  const lines = raw.split(/\r?\n/);
  const lineCount = lines.at(-1) === '' ? lines.length - 1 : lines.length;
  const endIdx = lines[0] === '---' ? lines.indexOf('---', 1) : -1;

  if (lines[0] !== '---' || endIdx === -1) {
    errors.push('Missing or unclosed YAML frontmatter delimited by ---');
    return { filePath, name: null, errors, warnings, lineCount };
  }

  const { data, styles, parseErrors } = parseFrontmatter(lines.slice(1, endIdx));
  errors.push(...parseErrors);

  for (const k of ['description', 'spawn-policy']) {
    if (styles[k] === 'folded') errors.push(`Folded scalar (>) forbidden on "${k}"; use "|" or quoted string`);
  }
  for (const k of ['name', 'description', 'spawn-policy']) {
    if (typeof data[k] !== 'string' || data[k].trim() === '') errors.push(`Missing or empty required key "${k}"`);
  }
  for (const k of ['tools', 'allowed-paths']) {
    const v = data[k];
    if (!Array.isArray(v) || v.length === 0 || v.some((item) => item.trim() === '')) {
      errors.push(`Missing or empty required list "${k}"`);
    }
  }

  const name = typeof data.name === 'string' && data.name.trim() ? data.name.trim() : null;
  const tools = Array.isArray(data.tools) ? data.tools : [];

  for (const tool of tools) {
    const base = tool.replace(/\(.*$/, '').trim().toLowerCase();
    if (base === 'write') errors.push('RED TEAM #14: "Write" tool is forbidden for all agents');
    else if (!ALLOWED_TOOLS.has(tool)) errors.push(`RED TEAM #14: Unrecognized or non-allowlisted tool "${tool}"`);
  }
  if (tools.includes('Skill') && (!name || !SKILL_ALLOWED.has(name))) {
    errors.push('RED TEAM #14: "Skill" tool is restricted to sophia-orchestrator and ceo');
  }
  if (name && NO_BASH.has(name) && tools.includes('Bash')) {
    errors.push(`RED TEAM #14: "Bash" tool is forbidden for read/content-only agent "${name}"`);
  }

  if (lineCount > MAX_LINES) {
    const msg = `File exceeds ${MAX_LINES} lines (${lineCount} lines)`;
    (name && STRICT_LINE_LIMIT.has(name) ? errors : warnings).push(msg);
  }
  return { filePath, name, errors, warnings, lineCount };
}

/** @param {string} rootDir */
export function lintSophiaAgents(rootDir) {
  const factoryDir = path.join(rootDir, '.sophia-factory');
  const orchestrator = path.join(factoryDir, 'orchestrator.md');
  const agentsDir = path.join(factoryDir, 'agents');
  /** @type {string[]} */
  const files = existsSync(orchestrator) ? [orchestrator] : [];

  if (existsSync(agentsDir)) {
    for (const f of readdirSync(agentsDir).filter((n) => n.endsWith('.md')).sort()) {
      files.push(path.join(agentsDir, f));
    }
  }
  if (files.length === 0) {
    const message = `No Sophia agent files found under ${factoryDir}`;
    return { ok: false, filesChecked: 0, results: [], errors: [{ file: '.sophia-factory', message }], warnings: [] };
  }

  const results = files.map((fp) => lintAgentFile(fp));
  /** @type {Array<{ file: string; message: string }>} */
  const errors = [];
  /** @type {Array<{ file: string; message: string }>} */
  const warnings = [];
  /** @type {Map<string, string>} */
  const seen = new Map();

  for (const res of results) {
    const rel = path.relative(rootDir, res.filePath);
    if (res.name) {
      const prev = seen.get(res.name);
      if (prev) res.errors.push(`Duplicate agent name "${res.name}" (already declared in ${prev})`);
      else seen.set(res.name, rel);
    }
    for (const message of res.errors) errors.push({ file: rel, message });
    for (const message of res.warnings) warnings.push({ file: rel, message });
  }
  return { ok: errors.length === 0, filesChecked: files.length, results, errors, warnings };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const idx = process.argv.indexOf('--root');
  const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const rootDir = idx !== -1 && process.argv[idx + 1] ? path.resolve(process.argv[idx + 1]) : defaultRoot;
  const summary = lintSophiaAgents(rootDir);

  for (const w of summary.warnings) console.warn(`WARN: ${w.file}: ${w.message}`);
  if (summary.ok) {
    console.log(`PASS: ${summary.filesChecked}/${summary.filesChecked} Sophia agent definitions valid`);
    process.exit(0);
  }
  console.error(`FAIL: ${summary.errors.length} violation(s) across ${summary.filesChecked} Sophia agent definitions`);
  for (const e of summary.errors) console.error(`  - ${e.file}: ${e.message}`);
  process.exit(1);
}
