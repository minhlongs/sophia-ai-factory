/**
 * Unit Economics Submodule: Types.
 * Layer: land (Domain service)
 *
 * @module land/economics/unit/types
 */

export type {
  EconomicsProviderId,
  LtvCacMetrics,
  ProviderCostItem,
  TierMarginItem,
  UnitEconomicsSummary,
} from '@/seed/types/unit-economics-types';

import type { UnitEconomicsSummary } from '@/seed/types/unit-economics-types';

export type UnitEconomicsDataSource = 'live_d1' | 'empty_d1' | 'd1_error';

export interface UnitEconomicsSummaryWithProvenance extends UnitEconomicsSummary {
  dataSource?: UnitEconomicsDataSource;
}

export interface ProviderStatsBucket {
  jobs: number;
  success: number;
  costCents: number;
  latencyTotal: number;
}
