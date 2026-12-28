/**
 * Referral Landing Page — /ref/[code]
 *
 * Public page (no auth required). Resolves an affiliate link by code,
 * records a click event in D1, sets a 30-day `ref` attribution cookie,
 * then renders a marketing landing page with CTA to /register.
 *
 * Invalid codes → redirect to homepage.
 */

import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import { getD1Raw } from '@/seed/db/client'
import { getDefaultPublicOrigin } from '@/seed/domain'
import { logger } from '@/seed/utils/logger-utility'
import { decodeConsentCookie } from '@/seed/compliance/consent-resolver'
import { CONSENT_COOKIE_NAME } from '@/seed/compliance/consent-types'
import { ReferralLandingView } from './referral-landing-view'

interface Props {
  params: Promise<{ code: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params
  const t = await getTranslations('landing.ref')
  return {
    title: t('brand'),
    description: t('subtitle'),
    openGraph: {
      title: t('brand'),
      description: t('subtitle'),
      url: `${getDefaultPublicOrigin()}/ref/${code}`,
      siteName: 'Sophia AI Factory',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: t('brand'),
      description: t('subtitle'),
    },
  }
}

interface AffiliateLinkRow {
  id: string
  tenant_id?: string | null
  offer_id: string
  user_id: string
}

async function resolveUnifiedReferralLink(
  db: D1Database,
  code: string,
): Promise<AffiliateLinkRow | null> {
  const primaryLink = await db
    .prepare(`SELECT id, tenant_id, offer_id, user_id FROM affiliate_links WHERE code = ?1 LIMIT 1`)
    .bind(code)
    .first<AffiliateLinkRow>()
  if (primaryLink) return primaryLink

  try {
    const partnerRow = await db
      .prepare(
        `SELECT id, 'default' AS tenant_id, 'sophia_partner_program' AS offer_id, user_id
         FROM affiliate_partners
         WHERE UPPER(partner_code) = UPPER(?1) AND status = 'active'
         LIMIT 1`,
      )
      .bind(code)
      .first<AffiliateLinkRow>()
    if (partnerRow) return partnerRow
  } catch (err) {
    logger.warn('[ref-page] affiliate_partners fallback lookup failed', {
      error: err instanceof Error ? err.message : String(err),
    })
  }

  try {
    const refCodeRow = await db
      .prepare(
        `SELECT id, 'default' AS tenant_id, 'sophia_referral' AS offer_id, COALESCE(user_id, org_id) AS user_id
         FROM referral_codes
         WHERE UPPER(code) = UPPER(?1)
         LIMIT 1`,
      )
      .bind(code)
      .first<AffiliateLinkRow>()
    if (refCodeRow) return refCodeRow
  } catch (err) {
    logger.warn('[ref-page] referral_codes fallback lookup failed', {
      error: err instanceof Error ? err.message : String(err),
    })
  }

  return null
}

async function setReferralCookiesSafe(code: string): Promise<void> {
  const cookieOpts = {
    path: '/',
    maxAge: 90 * 24 * 60 * 60,
    httpOnly: true,
    secure: true,
    sameSite: 'lax' as const,
  }
  const cookieStore = await cookies()
  try {
    cookieStore.set('sophia_ref', code, cookieOpts)
  } catch (err) {
    logger.warn('[ref-page] sophia_ref cookie set failed', {
      error: err instanceof Error ? err.message : String(err),
    })
  }

  let marketingConsent = false
  try {
    const rawConsent = cookieStore.get(CONSENT_COOKIE_NAME)?.value
    if (rawConsent) {
      marketingConsent = decodeConsentCookie(rawConsent)?.marketing === true
    }
  } catch (err) {
    logger.warn('[ref-page] consent cookie read failed', {
      error: err instanceof Error ? err.message : String(err),
    })
  }

  if (!marketingConsent) return
  try {
    cookieStore.set('ref', code, cookieOpts)
  } catch (err) {
    logger.warn('[ref-page] ref cookie set failed', {
      error: err instanceof Error ? err.message : String(err),
    })
  }
}

export default async function ReferralPage({ params }: Props) {
  const { code } = await params
  const [t, tFeatures] = await Promise.all([
    getTranslations('landing.ref'),
    getTranslations('landing.features.items'),
  ])

  let db: D1Database
  try {
    db = await getD1Raw()
  } catch {
    redirect('/')
  }

  const link = await resolveUnifiedReferralLink(db, code)

  if (!link) redirect('/')
  const resolvedTenantId = link.tenant_id?.trim() || 'default'

  // Functional first-party partner claim cookie carries the 90-day Double-Sided
  // Partner Discount claim to /contact and /register; legacy `ref` marketing
  // cookie remains gated on explicit marketing consent.
  await setReferralCookiesSafe(code)

  // Record click — non-critical, never blocks render
  try {
    await db
      .prepare(
        `INSERT OR IGNORE INTO click_events
      (id, tenant_id, link_id, offer_id, ip_hash, ua, referrer, country, clicked_at)
      VALUES (?1, ?2, ?3, ?4, NULL, NULL, NULL, NULL, ?5)`,
      )
      .bind(crypto.randomUUID(), resolvedTenantId, link.id, link.offer_id, Math.floor(Date.now() / 1000))
      .run()
  } catch (err) {
    logger.warn('[ref-page] click_events insert failed', {
      error: err instanceof Error ? err.message : String(err),
    })
  }

  const features = [
    {
      id: 'ai_engine' as const,
      title: tFeatures('ai_engine.title'),
      description: tFeatures('ai_engine.description'),
    },
    {
      id: 'video_factory' as const,
      title: tFeatures('video_factory.title'),
      description: tFeatures('video_factory.description'),
    },
    {
      id: 'api' as const,
      title: tFeatures('api.title'),
      description: tFeatures('api.description'),
    },
  ]

  return (
    <ReferralLandingView
      code={code}
      brand={t('brand')}
      subtitle={t('subtitle')}
      cta={t('cta')}
      footer={t('footer')}
      features={features}
    />
  )
}
