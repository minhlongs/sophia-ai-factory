/**
 * Clean-room WebMCP (document.modelContext) tool builders and strict Chrome/W3C
 * budget & safety validator for Sophia's Programmatic GEO Review Money Pages.
 *
 * Layer: tree/affiliate/geo-landing (imports sibling tree types only)
 * @module tree/affiliate/geo-landing/geo-webmcp-tools
 */

import type { GeoReviewPageModel } from './geo-affiliate-types';

export const WEBMCP_TOOL_NAME_REGEX = /^[a-z][a-z0-9_]{1,29}$/;
export const WEBMCP_MAX_DESCRIPTION_CHARS = 500;
export const WEBMCP_MAX_PARAM_DESCRIPTION_CHARS = 150;
export const WEBMCP_MAX_OUTPUT_CHARS = 1500;
export const WEBMCP_STRICT_MAX_TOOLS = 10;
export const WEBMCP_STRICT_MAX_BUDGET_CHARS = 12_000;
export const WEBMCP_MIN_REFERRALS = 1;
export const WEBMCP_MAX_REFERRALS = 10_000;

const FORBIDDEN_SECURITY_PATTERNS: readonly { readonly label: string; readonly regex: RegExp }[] = [
  { label: 'prompt_injection_ignore', regex: /\b(ignore|disregard)\s+(all\s+)?previous\s+instructions?\b/i },
  { label: 'prompt_injection_system', regex: /\b(system|developer)\s+prompt\b/i },
  { label: 'prompt_injection_delimiter', regex: /<\|(?:im_start|im_end|system|endoftext)\|>/i },
  { label: 'prompt_injection_jailbreak', regex: /\b(jailbreak|override\s+instructions?)\b/i },
  { label: 'secret_exfil_browser', regex: /\b(document\.cookie|localstorage|sessionstorage)\b/i },
  { label: 'secret_exfil_env', regex: /\b(process\.env|private_key|secret_key|api_key|apikey|x-api-key)\b/i },
  { label: 'secret_exfil_vault', regex: /\b(zai_vault|byok_key|encrypted_key|exfiltrate)\b/i },
  { label: 'secret_exfil_auth_header', regex: /\bauthorization\s*:\s*bearer\b/i },
];

export interface WebMcpToolAnnotations {
  readonly readOnlyHint: boolean;
  readonly consequentialHint: boolean;
  readonly untrustedContentHint: boolean;
}

export interface WebMcpJsonSchemaProperty {
  readonly type: 'string' | 'number' | 'integer' | 'boolean';
  readonly description: string;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly enum?: readonly (string | number)[];
}

export interface WebMcpInputSchema {
  readonly type: 'object';
  readonly properties: Readonly<Record<string, WebMcpJsonSchemaProperty>>;
  readonly required?: readonly string[];
  readonly additionalProperties?: boolean;
}

export interface WebMcpToolContentPart {
  readonly type: 'text';
  readonly text: string;
}

export interface WebMcpToolOutput {
  readonly content: readonly WebMcpToolContentPart[];
}

export interface WebMcpToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: WebMcpInputSchema;
  readonly annotations: WebMcpToolAnnotations;
  readonly execute: (input?: Record<string, unknown>) => WebMcpToolOutput;
}

export interface WebMcpRegisterToolOptions {
  readonly signal?: AbortSignal;
}

export interface WebMcpModelContext {
  readonly registerTool?: (
    tool: WebMcpToolDefinition,
    options?: WebMcpRegisterToolOptions,
  ) => void;
  readonly unregisterTool?: (name: string) => void;
}

export interface WebMcpValidationOptions {
  readonly strict?: boolean;
}

export interface WebMcpValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
  readonly totalToolCount: number;
  readonly estimatedBudgetChars: number;
}

function findForbiddenToken(text: string): string | null {
  for (const rule of FORBIDDEN_SECURITY_PATTERNS) {
    if (rule.regex.test(text)) return rule.label;
  }
  return null;
}

function serializeSchemaSafely(schema: unknown): { ok: true; serialized: string } | { ok: false; reason: string } {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) {
    return { ok: false, reason: 'inputSchema must be a plain object' };
  }
  let sawUnsupported = false;
  try {
    const serialized = JSON.stringify(schema, (_key, value: unknown) => {
      if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') {
        sawUnsupported = true;
        return undefined;
      }
      if (typeof value === 'number' && !Number.isFinite(value)) {
        sawUnsupported = true;
        return null;
      }
      return value;
    });
    if (sawUnsupported || typeof serialized !== 'string') {
      return { ok: false, reason: 'inputSchema contains non-JSON-serializable values' };
    }
    return { ok: true, serialized };
  } catch {
    return { ok: false, reason: 'inputSchema is not JSON-serializable (circular or invalid)' };
  }
}

function validateToolIdentity(
  tool: WebMcpToolDefinition,
  prefix: string,
  seenNames: Set<string>,
  errors: string[],
): void {
  if (typeof tool.name !== 'string' || !WEBMCP_TOOL_NAME_REGEX.test(tool.name)) {
    errors.push(`${prefix}: name must match ^[a-z][a-z0-9_]{1,29}$ (<= 30 chars)`);
  } else if (seenNames.has(tool.name)) {
    errors.push(`${prefix}: duplicate tool name "${tool.name}"`);
  } else {
    seenNames.add(tool.name);
  }

  if (typeof tool.description !== 'string' || tool.description.trim().length === 0) {
    errors.push(`${prefix}: description must be a non-empty string`);
  } else if (tool.description.length > WEBMCP_MAX_DESCRIPTION_CHARS) {
    errors.push(`${prefix}: description exceeds ${WEBMCP_MAX_DESCRIPTION_CHARS} chars`);
  }
}

function validateToolAnnotationsAndExecutor(
  tool: WebMcpToolDefinition,
  prefix: string,
  errors: string[],
): void {
  const ann = tool.annotations as Partial<WebMcpToolAnnotations> | undefined;
  const hasValidAnnotations =
    Boolean(ann) &&
    typeof ann?.readOnlyHint === 'boolean' &&
    typeof ann?.consequentialHint === 'boolean' &&
    typeof ann?.untrustedContentHint === 'boolean';

  if (!hasValidAnnotations) {
    errors.push(
      `${prefix}: annotations must define boolean readOnlyHint, consequentialHint, and untrustedContentHint`,
    );
  }

  if (typeof tool.execute !== 'function') {
    errors.push(`${prefix}: execute must be a function`);
  }
}

function validateSchemaProperties(
  schema: WebMcpInputSchema,
  prefix: string,
  strict: boolean,
  errors: string[],
): void {
  for (const [paramKey, prop] of Object.entries(schema.properties)) {
    if (!prop || typeof prop.description !== 'string' || prop.description.trim().length === 0) {
      errors.push(`${prefix}: parameter "${paramKey}" must have a non-empty description`);
    } else if (prop.description.length > WEBMCP_MAX_PARAM_DESCRIPTION_CHARS) {
      errors.push(
        `${prefix}: parameter "${paramKey}" description exceeds ${WEBMCP_MAX_PARAM_DESCRIPTION_CHARS} chars`,
      );
    }
    const paramViolation = findForbiddenToken(`${paramKey} ${prop?.description ?? ''}`);
    if (paramViolation) {
      errors.push(`${prefix}: parameter "${paramKey}" failed safety check (${paramViolation})`);
    }
  }

  if (!strict || !Array.isArray(schema.required)) return;
  for (const reqKey of schema.required) {
    if (!(reqKey in schema.properties)) {
      errors.push(`${prefix}: required key "${reqKey}" missing from inputSchema.properties`);
    }
  }
}

function validateToolSchema(
  schema: WebMcpInputSchema,
  prefix: string,
  strict: boolean,
  errors: string[],
): string {
  const schemaCheck = serializeSchemaSafely(schema);
  if (!schemaCheck.ok) {
    errors.push(`${prefix}: ${schemaCheck.reason}`);
    return '';
  }

  if (schema.type !== 'object' || !schema.properties || typeof schema.properties !== 'object') {
    errors.push(`${prefix}: inputSchema must have type "object" and a properties map`);
    return schemaCheck.serialized;
  }

  validateSchemaProperties(schema, prefix, strict, errors);
  return schemaCheck.serialized;
}

function validateSingleTool(
  tool: WebMcpToolDefinition,
  index: number,
  seenNames: Set<string>,
  strict: boolean,
  errors: string[],
): number {
  const prefix = `tool[${index}] (${typeof tool.name === 'string' ? tool.name : 'unnamed'})`;
  validateToolIdentity(tool, prefix, seenNames, errors);
  validateToolAnnotationsAndExecutor(tool, prefix, errors);
  const schemaSerialized = validateToolSchema(tool.inputSchema, prefix, strict, errors);

  const combinedText = `${tool.name ?? ''} ${tool.description ?? ''} ${schemaSerialized}`;
  const violation = findForbiddenToken(combinedText);
  if (violation) {
    errors.push(`${prefix}: rejected forbidden token (${violation})`);
  }

  return (tool.name?.length ?? 0) + (tool.description?.length ?? 0) + schemaSerialized.length;
}

export function validateWebMcpToolDefinitions(
  tools: readonly WebMcpToolDefinition[],
  options: WebMcpValidationOptions = {},
): WebMcpValidationResult {
  const strict = options.strict ?? true;
  const errors: string[] = [];
  const seenNames = new Set<string>();
  let estimatedBudgetChars = 0;

  if (!Array.isArray(tools) || tools.length === 0) {
    errors.push('tools must be a non-empty array');
    return { valid: false, errors, totalToolCount: 0, estimatedBudgetChars: 0 };
  }

  if (strict && tools.length > WEBMCP_STRICT_MAX_TOOLS) {
    errors.push(`strict budget exceeded: ${tools.length} tools > max ${WEBMCP_STRICT_MAX_TOOLS}`);
  }

  for (let i = 0; i < tools.length; i += 1) {
    estimatedBudgetChars += validateSingleTool(tools[i], i, seenNames, strict, errors);
  }

  if (strict && estimatedBudgetChars > WEBMCP_STRICT_MAX_BUDGET_CHARS) {
    errors.push(
      `strict budget exceeded: ${estimatedBudgetChars} chars > max ${WEBMCP_STRICT_MAX_BUDGET_CHARS}`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    totalToolCount: tools.length,
    estimatedBudgetChars,
  };
}

function truncateField(value: string, maxLen: number): string {
  if (value.length <= maxLen) return value;
  return `${value.slice(0, Math.max(0, maxLen - 3))}...`;
}

function toBoundedToolOutput(payload: Record<string, unknown>): WebMcpToolOutput {
  const initial = JSON.stringify(payload);
  if (initial.length <= WEBMCP_MAX_OUTPUT_CHARS) {
    return { content: [{ type: 'text', text: initial }] };
  }

  const trimmed: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    trimmed[key] = typeof value === 'string' && key !== 'ctaHref' && key !== 'disclosureTag'
      ? truncateField(value, 180)
      : value;
  }

  const compact = JSON.stringify(trimmed);
  if (compact.length <= WEBMCP_MAX_OUTPUT_CHARS) {
    return { content: [{ type: 'text', text: compact }] };
  }

  const minimal = JSON.stringify({
    truncated: true,
    disclosureTag: payload.disclosureTag ?? '#ad',
    brandName: typeof payload.brandName === 'string' ? truncateField(payload.brandName, 80) : undefined,
  });
  return { content: [{ type: 'text', text: minimal.slice(0, WEBMCP_MAX_OUTPUT_CHARS) }] };
}

const READ_ONLY_SAFE_ANNOTATIONS: WebMcpToolAnnotations = {
  readOnlyHint: true,
  consequentialHint: false,
  untrustedContentHint: false,
};

export function buildGeoReviewWebMcpTools(
  model: GeoReviewPageModel,
): readonly WebMcpToolDefinition[] {
  const getVerifiedSaasPricing: WebMcpToolDefinition = {
    name: 'get_verified_saas_pricing',
    description: `Return verified starting USD price, recurring partner rate, cookie window, direct partner rail, and FTC #ad disclosure for ${model.brandName}.`,
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    annotations: READ_ONLY_SAFE_ANNOTATIONS,
    execute: () =>
      toBoundedToolOutput({
        brandName: model.brandName,
        slug: model.slug,
        locale: model.locale,
        startingPriceUsd: model.startingPriceUsd,
        pricingSummary: model.pricingSummary,
        recurringPct: model.recurringPct,
        cookieDays: model.cookieDays,
        directPlatform: model.directPlatform,
        verifiedAtIso: model.verifiedAtIso,
        disclosureTag: model.disclosureTag,
        disclosureText: model.disclosureText,
      }),
  };

  const estimatePartnerMonthlyEv: WebMcpToolDefinition = {
    name: 'estimate_partner_monthly_ev',
    description: `Compute deterministic modeled Bear, Base, and Bull monthly USD partner commission estimates for ${model.brandName} given active paying referrals.`,
    inputSchema: {
      type: 'object',
      properties: {
        activeReferrals: {
          type: 'integer',
          description: 'Active paying SaaS referrals per month (integer between 1 and 10000).',
          minimum: WEBMCP_MIN_REFERRALS,
          maximum: WEBMCP_MAX_REFERRALS,
        },
      },
      required: ['activeReferrals'],
      additionalProperties: false,
    },
    annotations: READ_ONLY_SAFE_ANNOTATIONS,
    execute: (input?: Record<string, unknown>) => {
      const raw = input?.activeReferrals;
      if (
        typeof raw !== 'number' ||
        !Number.isInteger(raw) ||
        raw < WEBMCP_MIN_REFERRALS ||
        raw > WEBMCP_MAX_REFERRALS
      ) {
        return toBoundedToolOutput({
          error: `activeReferrals must be an integer between ${WEBMCP_MIN_REFERRALS} and ${WEBMCP_MAX_REFERRALS}`,
          estimatesOnly: true,
          disclosureTag: model.disclosureTag,
        });
      }

      const avgPlanUsd = Math.max(model.startingPriceUsd, 15);
      const rate = model.recurringPct / 100;
      const bearMonthlyUsd = Math.round(raw * avgPlanUsd * rate * 0.6);
      const baseMonthlyUsd = Math.round(raw * avgPlanUsd * rate);
      const bullMonthlyUsd = Math.round(raw * avgPlanUsd * rate * 1.5);

      return toBoundedToolOutput({
        brandName: model.brandName,
        activeReferrals: raw,
        startingPriceUsd: model.startingPriceUsd,
        avgPlanUsd,
        recurringPct: model.recurringPct,
        scenarios: {
          bearMonthlyUsd,
          baseMonthlyUsd,
          bullMonthlyUsd,
        },
        estimatesOnly: true,
        modeledDisclaimer: model.modeledDisclaimer,
        disclosureTag: model.disclosureTag,
      });
    },
  };

  const getVerifiedPartnerOffer: WebMcpToolDefinition = {
    name: 'get_verified_partner_offer',
    description: `Return the tracked direct-brand partner CTA link, vanity coupon code, partner platform, best-fit audience, and mandatory #ad disclosure for ${model.brandName}.`,
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    annotations: READ_ONLY_SAFE_ANNOTATIONS,
    execute: () =>
      toBoundedToolOutput({
        brandName: model.brandName,
        ctaHref: model.cta.href,
        ctaRel: model.cta.rel,
        ctaMode: model.cta.mode,
        vanityCouponCode: model.vanityCouponCode,
        directPlatform: model.directPlatform,
        bestFor: model.bestFor,
        mdTwinPath: model.mdPath,
        disclosureTag: model.disclosureTag,
        disclosureText: model.disclosureText,
      }),
  };

  return [getVerifiedSaasPricing, estimatePartnerMonthlyEv, getVerifiedPartnerOffer];
}
