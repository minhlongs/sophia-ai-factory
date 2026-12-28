/**
 * Anonymized B2B Vault Whale Demand Signals Reader (Circuit A8).
 *
 * Aggregates `b2b_saved_scenarios` strictly by `slug` within `tenant_scope_id`
 * to feed Cloud MCP telemetry -> `/zai-sowat` portfolio EV prioritization.
 * Guarantees ZERO PII (zero emails, zero email domains, zero lead IDs).
 *
 * Layer: tree/affiliate/b2b-vault (imports seed types & sibling tree only)
 * @module tree/affiliate/b2b-vault/b2b-vault-demand-signals
 */

import type { D1Database } from '@/seed/db/client';
import { DEFAULT_OPERATOR_TENANT_SCOPE_ID } from './b2b-stack-vault-engine';

export interface AnonymizedB2bVaultDemandSignal {
  readonly slug: string;
  readonly totalScenarios: number;
  readonly whaleScenarioCount: number;
  readonly proScenarioCount: number;
  readonly avgEstimatedMonthlySpendCents: number;
  readonly demandBoostMultiplier: number;
}

interface RawDemandRow {
  slug: string;
  total_scenarios: number;
  whale_count: number;
  pro_count: number;
  avg_spend_cents: number | null;
}

export function computeDemandBoostMultiplier(
  whaleScenarioCount: number,
  proScenarioCount: number,
): number {
  const whale = Math.max(0, whaleScenarioCount);
  const pro = Math.max(0, proScenarioCount);
  return Number((1 + Math.min(1.5, Math.log1p(whale * 2 + pro * 0.5) * 0.35)).toFixed(4));
}

export async function queryAnonymizedB2bVaultDemandSignals(
  db: D1Database | null | undefined,
  options?: { readonly tenantScopeId?: string; readonly limit?: number },
): Promise<readonly AnonymizedB2bVaultDemandSignal[]> {
  if (!db) return [];
  const tenantScopeId = options?.tenantScopeId?.trim() || DEFAULT_OPERATOR_TENANT_SCOPE_ID;
  const limit = Math.max(1, Math.min(100, Math.trunc(options?.limit ?? 50)));

  try {
    const { results } = await db
      .prepare(
        `SELECT
           slug,
           COUNT(*) AS total_scenarios,
           SUM(CASE WHEN lead_tier = 'tier_a_whale' THEN 1 ELSE 0 END) AS whale_count,
           SUM(CASE WHEN lead_tier = 'tier_b_pro' THEN 1 ELSE 0 END) AS pro_count,
           AVG(estimated_spend_cents) AS avg_spend_cents
         FROM b2b_saved_scenarios
         WHERE tenant_scope_id = ?
         GROUP BY slug
         ORDER BY whale_count DESC, pro_count DESC, total_scenarios DESC
         LIMIT ?`,
      )
      .bind(tenantScopeId, limit)
      .all<RawDemandRow>();

    return (results ?? []).map((row) => {
      const whaleScenarioCount = Math.max(0, Number(row.whale_count ?? 0));
      const proScenarioCount = Math.max(0, Number(row.pro_count ?? 0));
      return {
        slug: String(row.slug ?? '').trim().toLowerCase(),
        totalScenarios: Math.max(0, Number(row.total_scenarios ?? 0)),
        whaleScenarioCount,
        proScenarioCount,
        avgEstimatedMonthlySpendCents: Math.max(0, Math.round(Number(row.avg_spend_cents ?? 0))),
        demandBoostMultiplier: computeDemandBoostMultiplier(whaleScenarioCount, proScenarioCount),
      };
    });
  } catch {
    return [];
  }
}
