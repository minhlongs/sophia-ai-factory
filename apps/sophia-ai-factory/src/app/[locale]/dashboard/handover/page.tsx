export const dynamic = 'force-dynamic';

/**
 * Customer Handover & Acceptance Sign-off Route
 * Layer: app router (Next.js App Router; can import from all layers)
 *
 * Route: /dashboard/handover & /vi/dashboard/handover
 * Loads customer handover record, active certificate, and wires digital acceptance sign-off.
 *
 * @module app/[locale]/dashboard/handover/page
 */

import { isVnPaymentRailsEnabled } from '@/seed/config/flags';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';
import { getUserTier } from '@/seed/db/get-user-tier';
import type {
  CustomerHandoverRecord,
  HandoverCertificate,
} from '@/seed/handover/handover-types';
import {
  getCustomerHandover,
  getHandoverCertificate,
} from '@/tree/handover/customer-handover-service';
import { signHandoverAcceptanceAction } from '@/land/actions/handover-actions';
import { HandoverAcceptanceClient } from '@/forest/components/handover/handover-acceptance-client';
import {
  loadHandoverInitialTier,
  shouldPromoteHandoverTier,
  type HandoverTier,
} from './handover-tier-helper';

async function syncStaleHandoverTier(
  db: NonNullable<Awaited<ReturnType<typeof getD1>>>,
  userId: string,
  handover: CustomerHandoverRecord,
): Promise<CustomerHandoverRecord> {
  const liveTier = await loadHandoverInitialTier(userId, getUserTier);
  if (liveTier === handover.tier || !shouldPromoteHandoverTier(handover.tier, liveTier)) {
    return handover;
  }
  try {
    await db
      .prepare('UPDATE customer_handovers SET tier = ?1 WHERE id = ?2')
      .bind(liveTier, handover.id)
      .run();
  } catch {
    // Best-effort sync; still reflect live tier in rendered handover
  }
  return { ...handover, tier: liveTier };
}

export default async function CustomerHandoverPageRoute({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="space-y-6 p-4 md:p-6">
        <p className="text-sm text-muted-foreground">
          {locale === 'vi' ? 'Vui lòng đăng nhập để xem hồ sơ bàn giao.' : 'Please sign in to view your handover certificate.'}
        </p>
      </div>
    );
  }

  const db = await getD1();
  let handover: CustomerHandoverRecord | null = null;
  let resolvedTier: HandoverTier | null = null;

  if (db) {
    handover = await getCustomerHandover(db, user.id);

    // If customer record not yet initialized, provision initial active record with real tier
    if (!handover) {
      resolvedTier = await loadHandoverInitialTier(user.id, getUserTier);
      const initialId = `hnd_${user.id.slice(0, 16)}_${Date.now()}`;
      const agencyName = (user as { name?: string }).name || user.email.split('@')[0] || 'My Studio';
      const now = Date.now();
      try {
        await db
          .prepare(`
            INSERT INTO customer_handovers (
              id, customer_user_id, agency_name, tier, status, source,
              acceptance_status, created_at, created_by_admin_id
            ) VALUES (?1, ?2, ?3, ?4, 'active', 'auto_signup', 'pending', ?5, ?2)
          `)
          .bind(initialId, user.id, agencyName, resolvedTier, now)
          .run();

        handover = await getCustomerHandover(db, user.id);
      } catch {
        // Fallback gracefully if database write has schema variation
      }
    } else {
      handover = await syncStaleHandoverTier(db, user.id, handover);
    }
  }

  // Graceful in-memory fallback for local dev or uninitialized DB
  if (!handover) {
    const fallbackTier =
      resolvedTier ?? (await loadHandoverInitialTier(user.id, getUserTier));
    handover = {
      id: `hnd_${user.id}`,
      customer_user_id: user.id,
      agency_name: (user as { name?: string }).name || user.email.split('@')[0] || 'Sovereign Studio',
      agency_type: 'b2b_saas',
      tier: fallbackTier,
      starter_sops: null,
      magic_link_token: null,
      magic_link_expires_at: null,
      created_by_admin_id: user.id,
      created_at: Date.now(),
      welcome_email_sent_at: Date.now(),
      customer_first_login_at: Date.now(),
      customer_first_sop_install_at: Date.now(),
      customer_first_run_at: Date.now(),
      status: 'active',
      source: 'auto_signup',
      trigger_payment_id: null,
      tenant_id: null,
      signer_name: null,
      signer_email: user.email,
      signer_role: 'Chief Executive Officer (CEO)',
      certificate_hash: null,
      acceptance_status: 'pending',
      verification_results: null,
      signed_at: null,
      verification_passed_at: null,
      certificate_r2_key: null,
      notes: null,
    };
  }

  let certificate: HandoverCertificate | null = null;
  if (db && handover.id) {
    certificate = await getHandoverCertificate(db, handover.id);
  }

  return (
    <div className="space-y-6">
      <HandoverAcceptanceClient
        handover={handover}
        initialCertificate={certificate}
        locale={locale}
        vnRailsEnabled={isVnPaymentRailsEnabled()}
        onSignAction={signHandoverAcceptanceAction}
      />
    </div>
  );
}
