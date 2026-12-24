/**
 * Brand Footer HTML Sanitizer (Zero-DOM, SSR & Edge-safe).
 *
 * Layer: tree/partners/whitelabel
 *
 * Uses a strict allowlist tokenizer/parser: strips all tags except safe inline/block
 * formatting tags, strips all attributes except validated href/target/rel/class,
 * decodes HTML entities before URL scheme validation, and escapes attribute values.
 *
 * @module tree/partners/whitelabel/footer-sanitizer
 */

const DANGEROUS_BLOCK_TAGS = [
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'form',
  'svg',
  'math',
  'template',
  'noscript',
  'applet',
  'canvas',
] as const;

const ALLOWED_TAGS = new Set(['a', 'p', 'span', 'strong', 'em', 'br', 'small']);
const ALLOWED_TARGETS = new Set(['_blank', '_self', '_parent', '_top']);
const ALLOWED_REL_TOKENS = new Set(['noopener', 'noreferrer', 'nofollow', 'ugc', 'external']);

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  colon: ':',
  tab: '\t',
  newline: '\n',
  nbsp: ' ',
};

function decodeHtmlEntities(input: string): string {
  return input.replace(/&(?:#x([0-9a-fA-F]+);?|#([0-9]+);?|([a-zA-Z]+);?)/g, (match, hex, dec, named) => {
    if (hex) {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    if (dec) {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    if (named) {
      return NAMED_ENTITIES[String(named).toLowerCase()] ?? match;
    }
    return match;
  });
}

function escapeAttrValue(value: string): string {
  return value
    .replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeHref(rawHref: string): string {
  const decoded = decodeHtmlEntities(rawHref).replace(/[\x00-\x1F\x7F]/g, '').trim();
  const compact = decoded.replace(/\s+/g, '');

  const isSafeHttp = /^https?:\/\//i.test(compact);
  const isSafeMailto = /^mailto:[^\s]+$/i.test(compact);
  const isSafeRelative = /^\/(?!\/)/.test(decoded) || /^#/.test(decoded) || /^\.\.?\//.test(decoded);

  return isSafeHttp || isSafeMailto || isSafeRelative ? escapeAttrValue(decoded) : '#';
}

function readAttrValue(source: string, start: number): { value: string; next: number } {
  const len = source.length;
  let i = start;
  while (i < len && /\s/.test(source[i])) i++;
  if (i >= len || source[i] !== '=') {
    return { value: '', next: i };
  }
  i++;
  while (i < len && /\s/.test(source[i])) i++;

  if (i < len && (source[i] === '"' || source[i] === "'")) {
    const quote = source[i++];
    const valStart = i;
    while (i < len && source[i] !== quote) i++;
    const value = source.slice(valStart, i);
    return { value, next: i < len ? i + 1 : i };
  }

  const valStart = i;
  while (i < len && !/[\s/>]/.test(source[i])) i++;
  return { value: source.slice(valStart, i), next: i };
}

function parseAttributes(attrSource: string): Array<{ name: string; value: string }> {
  const attrs: Array<{ name: string; value: string }> = [];
  const len = attrSource.length;
  let i = 0;

  while (i < len) {
    while (i < len && /[\s/]/.test(attrSource[i])) i++;
    if (i >= len) break;

    const nameStart = i;
    while (i < len && /[a-zA-Z0-9_:-]/.test(attrSource[i])) i++;
    if (i === nameStart) {
      i++;
      continue;
    }

    const name = attrSource.slice(nameStart, i).toLowerCase();
    const { value, next } = readAttrValue(attrSource, i);
    i = next;
    attrs.push({ name, value });
  }

  return attrs;
}

function formatAllowedAttr(tagName: string, name: string, value: string): string | null {
  if (name === 'href' && tagName === 'a') {
    return `href="${sanitizeHref(value)}"`;
  }
  if (name === 'target' && tagName === 'a') {
    const targetVal = value.trim().toLowerCase();
    return ALLOWED_TARGETS.has(targetVal) ? `target="${targetVal}"` : null;
  }
  if (name === 'rel' && tagName === 'a') {
    const tokens = value
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter((tok) => ALLOWED_REL_TOKENS.has(tok));
    return tokens.length > 0 ? `rel="${tokens.join(' ')}"` : null;
  }
  if (name === 'class') {
    const cleanClass = value.trim().replace(/[^a-zA-Z0-9_\s:-]/g, '');
    return cleanClass ? `class="${escapeAttrValue(cleanClass)}"` : null;
  }
  return null;
}

function sanitizeTag(rawTag: string): string {
  const inner = rawTag.slice(1, -1).trim();
  if (!inner) return '';

  if (inner.startsWith('/')) {
    const closeMatch = /^\/\s*([a-zA-Z0-9_-]+)/.exec(inner);
    const tagName = closeMatch?.[1]?.toLowerCase() ?? '';
    return ALLOWED_TAGS.has(tagName) && tagName !== 'br' ? `</${tagName}>` : '';
  }

  const openMatch = /^([a-zA-Z0-9_-]+)([\s\S]*)$/.exec(inner);
  const tagName = openMatch?.[1]?.toLowerCase() ?? '';
  if (!openMatch || !ALLOWED_TAGS.has(tagName)) return '';
  if (tagName === 'br') return '<br>';

  const safeAttrs: string[] = [];
  const seen = new Set<string>();
  for (const { name, value } of parseAttributes(openMatch[2])) {
    if (seen.has(name)) continue;
    const formatted = formatAllowedAttr(tagName, name, value);
    if (formatted) {
      seen.add(name);
      safeAttrs.push(formatted);
    }
  }

  return safeAttrs.length > 0 ? `<${tagName} ${safeAttrs.join(' ')}>` : `<${tagName}>`;
}

function stripDangerousBlocks(input: string): string {
  let working = input
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/<[a-zA-Z0-9_-]+(?=<)/g, '')
    .replace(/<[a-zA-Z0-9_-]+$/g, '');

  let prev = '';
  for (let pass = 0; working !== prev && pass < 4; pass++) {
    prev = working;
    for (const tag of DANGEROUS_BLOCK_TAGS) {
      working = working.replace(
        new RegExp(`<${tag}(?:[\\s/][^>]*)?>[\\s\\S]*?(?:<\\/${tag}\\s*>|$)`, 'gi'),
        '',
      );
      working = working.replace(new RegExp(`<\\/?${tag}(?:[\\s/][^>]*)?\\/?>`, 'gi'), '');
    }
  }

  return working.replace(/<!--[\s\S]*?-->/g, '').replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '');
}

function findTagEnd(input: string, tagStart: number): number {
  let quote: string | null = null;
  for (let i = tagStart + 1; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i;
    }
  }
  return -1;
}

/**
 * Sanitizes agency footer HTML to prevent Stored XSS, script injection,
 * iframe breakouts, and inline event handlers, while preserving safe formatting.
 *
 * Edge & SSR safe (pure allowlist tokenizer, zero DOM dependency).
 */
export function sanitizeFooterHtml(rawHtml: string | null | undefined): string {
  if (!rawHtml || typeof rawHtml !== 'string') {
    return '';
  }

  const working = stripDangerousBlocks(rawHtml);
  let output = '';
  let cursor = 0;

  while (cursor < working.length) {
    const tagStart = working.indexOf('<', cursor);
    if (tagStart === -1) {
      output += working.slice(cursor);
      break;
    }
    output += working.slice(cursor, tagStart);

    const tagEnd = findTagEnd(working, tagStart);
    if (tagEnd === -1) break;

    output += sanitizeTag(working.slice(tagStart, tagEnd + 1));
    cursor = tagEnd + 1;
  }

  return output.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
}
