/**
 * Referral Landing Page View Component
 *
 * Extracted presentation layout for /ref/[code].
 *
 * @module app/ref/[code]/referral-landing-view
 */

import { Link } from '@/navigation'
import { Sparkles, Zap, TrendingUp, ArrowRight } from 'lucide-react'

export type ReferralFeatureId = 'ai_engine' | 'video_factory' | 'api'

export interface ReferralFeatureItem {
  id: ReferralFeatureId
  title: string
  description: string
}

export interface ReferralLandingViewProps {
  code: string
  brand: string
  subtitle: string
  cta: string
  footer: string
  buyerBonusLabel?: string
  features: readonly ReferralFeatureItem[]
}

const DEFAULT_BUYER_BONUS_LABEL =
  'Partner Invite Unlocked: 10% Off First B2B USD License (Up to $250) + 4K Fast-Start Blueprint'

const FEATURE_ICON_MAP = {
  ai_engine: Zap,
  video_factory: TrendingUp,
  api: Sparkles,
} as const

export function ReferralLandingView({
  code,
  brand,
  subtitle,
  cta,
  footer,
  buyerBonusLabel = DEFAULT_BUYER_BONUS_LABEL,
  features,
}: ReferralLandingViewProps) {
  const registerHref = `/register?ref=${encodeURIComponent(code)}`

  return (
    <main id="main-content" className="min-h-screen bg-background text-white">
      {/* Hero */}
      <div className="max-w-3xl mx-auto px-6 py-20 text-center">
        <div className="flex items-center justify-center gap-2 mb-6">
          <Sparkles className="w-8 h-8 text-primary-400" aria-hidden="true" />
          <h1 className="text-4xl font-bold bg-gradient-to-r from-violet-400 to-pink-400 bg-clip-text text-transparent">
            {brand}
          </h1>
        </div>

        <p className="text-xl text-foreground/70 mb-6 max-w-xl mx-auto">
          {subtitle}
        </p>

        <div
          data-testid="double-sided-buyer-bonus-pill"
          className="inline-flex items-center gap-2 px-4 py-2 mb-8 rounded-full border border-emerald-400/30 bg-emerald-500/10 text-sm font-medium text-emerald-200"
        >
          <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
          <span>
            {buyerBonusLabel}
          </span>
        </div>

        <div>
          <Link
            href={registerHref}
            className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-primary-600 hover:bg-primary-500 text-lg font-semibold transition-colors"
          >
            {cta}
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Features */}
      <div className="max-w-4xl mx-auto px-6 pb-20 grid grid-cols-1 sm:grid-cols-3 gap-6">
        {features.map((f) => {
          const Icon = FEATURE_ICON_MAP[f.id]
          return (
            <div
              key={f.id}
              className="rounded-2xl bg-muted/20 border border-border p-6 text-center"
            >
              <Icon className="w-8 h-8 text-primary-400 mx-auto mb-3" aria-hidden="true" />
              <h2 className="font-semibold mb-2">{f.title}</h2>
              <p className="text-sm text-muted-foreground">{f.description}</p>
            </div>
          )
        })}
      </div>

      {/* Footer */}
      <div className="text-center pb-10 text-xs text-muted-foreground/50">
        {footer}
      </div>
    </main>
  )
}
