/**
 * Analytics Admin and Feature Check Helpers
 *
 * @module forest/analytics/rbac-admin
 */

import type { Tier } from '@/seed/types';

/**
 * Check if user is a verified platform admin (explicit admin role in user_profiles).
 * Subscription tiers (including MASTER) never escalate to platform admin.
 */
export async function checkAdmin(userId: string): Promise<boolean> {
  // Check for admin role in user profile
  try {
    const { createServerClient } = await import('@/seed/db/client');
    const db = createServerClient();

    const { data: profile } = await db
      .from<{ role: string | null }>('user_profiles')
      .select('role')
      .eq('user_id', userId)
      .single();

    return profile?.role === 'admin';
  } catch {
    // Missing row or D1 error — default to not admin (fail closed)
    return false;
  }
}

/**
 * Check if user has access to revenue metrics
 */
export function canAccessRevenue(tier: Tier, isAdmin: boolean): boolean {
  if (isAdmin) return true;
  if (tier === 'MASTER' || tier === 'ENTERPRISE') return true;
  return false;
}

/**
 * Check if user has access to export functionality
 */
export function canExport(tier: Tier, isAdmin: boolean): boolean {
  if (isAdmin) return true;
  if (tier === 'PREMIUM' || tier === 'ENTERPRISE' || tier === 'MASTER') return true;
  return false;
}
