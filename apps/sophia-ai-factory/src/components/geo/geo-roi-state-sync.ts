/**
 * Shared client-side CustomEvent contract synchronizing live ROI slider/seat/rate
 * adjustments from <GeoDeterministicRoiCalculator /> into <GeoB2bStackVaultCard />.
 *
 * Zero network calls, zero SSR drift.
 *
 * @module components/geo/geo-roi-state-sync
 */

import type { RoiUsageMode } from '@/tree/affiliate/geo-landing';

export const GEO_ROI_STATE_EVENT = 'sophia:geo-roi-state';

export interface GeoRoiStateEventDetail {
  readonly slug: string;
  readonly mode: 'review' | 'compare';
  readonly monthlyUnits: number;
  readonly teamSeats: number;
  readonly hourlyLaborRateCents: number;
  readonly usageMode: RoiUsageMode;
}

export function dispatchGeoRoiState(detail: GeoRoiStateEventDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<GeoRoiStateEventDetail>(GEO_ROI_STATE_EVENT, { detail }));
}
