/** Telegram Bot API authenticates in the path: never export those URLs or credentials. */
export const TELEGRAM_BOT_URL =
  /https?:\/\/api\.telegram\.org(?::\d+)?\/(?:file\/)?bot[^\s/"'?#]+(?:\/[^\s"'?#]*)?/gi;
export const TELEGRAM_FETCH_IGNORE =
  /^https?:\/\/api\.telegram\.org(?::\d+)?\/(?:file\/)?bot/i;

/** Secret & PII patterns scrubbed from telemetry strings without mangling plain numeric IDs. */
const TELEMETRY_SECRET_PATTERNS: ReadonlyArray<[RegExp, string]> = [
  [/\b\d{8,12}:[A-Za-z0-9_-]{30,50}(?![A-Za-z0-9_-])/g, '[Filtered]'],
  [/sk-[a-zA-Z0-9_-]{16,}/g, '[Filtered]'],
  [/pk_[a-zA-Z0-9_]{20,}/g, '[Filtered]'],
  [/eyJ[a-zA-Z0-9._-]+/g, '[Filtered]'],
  [/Bearer\s+[a-zA-Z0-9._\-/+=]{8,}/gi, 'Bearer [Filtered]'],
  [/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g, '[Filtered]'],
];

let runtimeOpsToken: string | undefined;
/** Worker secrets need not be mirrored in process.env; retain only the current ops secret. */
export function registerOpsTelemetrySecret(token: string): void {
  runtimeOpsToken = token;
}

function scrubString(raw: string): string {
  let text = raw.replace(TELEGRAM_BOT_URL, 'https://api.telegram.org/bot[Filtered]');
  for (const token of [
    runtimeOpsToken,
    process.env.TELEGRAM_OPS_BOT_TOKEN,
    process.env.TELEGRAM_BOT_TOKEN,
  ]) {
    if (token) {
      text = text
        .split(token)
        .join('[Filtered]')
        .split(encodeURIComponent(token))
        .join('[Filtered]');
    }
  }
  for (const [pattern, replacement] of TELEMETRY_SECRET_PATTERNS) {
    text = text.replace(pattern, replacement);
  }
  return text;
}

function hasNonWritableOwnKey(item: object, keys: string[]): boolean {
  if (Object.isFrozen(item)) return true;
  return keys.some((k) => {
    const desc = Object.getOwnPropertyDescriptor(item, k);
    return !desc || (!desc.writable && !desc.set);
  });
}

function scrubArray(
  arr: unknown[],
  seen: WeakMap<object, unknown>,
  scrub: (item: unknown) => unknown,
): unknown[] {
  if (Object.isFrozen(arr)) {
    const clone: unknown[] = [];
    seen.set(arr, clone);
    for (const el of arr) clone.push(scrub(el));
    return clone;
  }
  seen.set(arr, arr);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = scrub(arr[i]);
  }
  return arr;
}

function scrubRecord(
  item: object,
  seen: WeakMap<object, unknown>,
  scrub: (item: unknown) => unknown,
): object {
  const keys = Object.keys(item);
  const source = item as Record<string, unknown>;
  if (hasNonWritableOwnKey(item, keys)) {
    const clone: Record<string, unknown> = {};
    seen.set(item, clone);
    for (const key of keys) clone[key] = scrub(source[key]);
    return clone;
  }
  seen.set(item, item);
  for (const key of keys) {
    try {
      source[key] = scrub(source[key]);
    } catch {
      // Never throw from telemetry scrubbing in request paths.
    }
  }
  return item;
}

/** Scrub all string fields (exceptions, requests, breadcrumbs, span attributes and names). Never throws. */
export function scrubTelegramTelemetry<T>(value: T): T {
  const seen = new WeakMap<object, unknown>();
  const scrub = (item: unknown): unknown => {
    if (typeof item === 'string') return scrubString(item);
    if (!item || typeof item !== 'object') return item;
    if (seen.has(item)) return seen.get(item);
    if (Array.isArray(item)) return scrubArray(item, seen, scrub);
    return scrubRecord(item, seen, scrub);
  };
  return scrub(value) as T;
}
