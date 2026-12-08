import type { D1Database } from '@/seed/db/client';

interface SummaryMetricRow {
  org_id: string;
  peak_mrr_cents: number;
  total_throughput: number;
  avg_viral_score: number;
  total_affiliate_cents: number;
  total_spend_cents: number;
  row_count: number;
}

interface DetailMetricRow {
  id: string;
  org_id: string;
  period_start: number;
  period_end: number;
  mrr_cents: number;
  throughput_count: number;
  viral_score: number;
  affiliate_revenue_cents: number;
  marketing_spend_cents: number;
  created_at: number;
}

function computeRoiRatio(affCents: number, spendCents: number): number {
  if (spendCents > 0) return Number((affCents / spendCents).toFixed(2));
  return affCents > 0 ? 99.0 : 0;
}

async function fetchSummaryMetricRecord(
  db: D1Database,
  orgId: string,
  startTimestamp: number,
  endTimestamp: number,
): Promise<Record<string, unknown> | null> {
  const res = await db
    .prepare(
      `SELECT
        org_id,
        MAX(mrr_cents) AS peak_mrr_cents,
        SUM(throughput_count) AS total_throughput,
        AVG(viral_score) AS avg_viral_score,
        SUM(affiliate_revenue_cents) AS total_affiliate_cents,
        SUM(marketing_spend_cents) AS total_spend_cents,
        COUNT(*) AS row_count
      FROM executive_bi_metrics
      WHERE org_id = ?1 AND period_start >= ?2 AND period_end <= ?3
      GROUP BY org_id`,
    )
    .bind(orgId, startTimestamp, endTimestamp)
    .first<SummaryMetricRow>();

  if (!res || res.row_count <= 0) return null;
  const spend = res.total_spend_cents ?? 0;
  const aff = res.total_affiliate_cents ?? 0;
  return {
    org_id: res.org_id,
    period_start: new Date(startTimestamp).toISOString(),
    period_end: new Date(endTimestamp).toISOString(),
    peak_mrr_usd: ((res.peak_mrr_cents ?? 0) / 100).toFixed(2),
    total_throughput: res.total_throughput ?? 0,
    average_viral_score: Number((res.avg_viral_score ?? 0).toFixed(2)),
    total_affiliate_revenue_usd: (aff / 100).toFixed(2),
    total_marketing_spend_usd: (spend / 100).toFixed(2),
    roi_multiplier: `${computeRoiRatio(aff, spend)}x`,
    record_count: res.row_count,
  };
}

function formatDetailMetricRow(row: DetailMetricRow): Record<string, unknown> {
  const spend = row.marketing_spend_cents ?? 0;
  const aff = row.affiliate_revenue_cents ?? 0;
  return {
    id: row.id,
    org_id: row.org_id,
    period_start: new Date(row.period_start).toISOString(),
    period_end: new Date(row.period_end).toISOString(),
    mrr_usd: (row.mrr_cents / 100).toFixed(2),
    throughput: row.throughput_count,
    viral_score: row.viral_score,
    affiliate_revenue_usd: (aff / 100).toFixed(2),
    marketing_spend_usd: (spend / 100).toFixed(2),
    roi: `${computeRoiRatio(aff, spend)}x`,
    created_at: new Date(row.created_at).toISOString(),
  };
}

export async function* fetchExecutiveBIMetricsStream(
  db: D1Database,
  orgId: string,
  startTimestamp: number,
  endTimestamp: number,
  category?: string,
): AsyncGenerator<Record<string, unknown>> {
  if (category === 'summary') {
    const summary = await fetchSummaryMetricRecord(db, orgId, startTimestamp, endTimestamp);
    if (summary) yield summary;
    return;
  }

  const PAGE_SIZE = 1000;
  let offset = 0;
  let hasMore = true;

  while (hasMore) {
    const batch = await db
      .prepare(
        `SELECT id, org_id, period_start, period_end, mrr_cents, throughput_count,
                viral_score, affiliate_revenue_cents, marketing_spend_cents, created_at
         FROM executive_bi_metrics
         WHERE org_id = ?1 AND period_start >= ?2 AND period_end <= ?3
         ORDER BY period_start ASC
         LIMIT ?4 OFFSET ?5`,
      )
      .bind(orgId, startTimestamp, endTimestamp, PAGE_SIZE, offset)
      .all<DetailMetricRow>();

    const results = batch.results ?? [];
    if (results.length === 0) break;

    for (const row of results) {
      yield formatDetailMetricRow(row);
    }

    offset += results.length;
    if (results.length < PAGE_SIZE) {
      hasMore = false;
    }
  }
}
