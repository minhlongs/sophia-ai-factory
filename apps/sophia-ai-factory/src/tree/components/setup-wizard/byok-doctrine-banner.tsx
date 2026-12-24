'use client'

/**
 * BYOK doctrine reminder shown at top of Setup Wizard system-check step.
 *
 * 3-bullet bilingual reminder per Sophia no-tech doctrine v1.28.1:
 *  - Customer owns 100% of API keys (BYOK)
 *  - Operator manages platform code only (no operator third-party setup)
 *  - Pilot refund is independent of usage; existing plan policies stay unchanged
 *
 * Bilingual via next-intl namespace `setupWizard.doctrine.*`.
 *
 * @module tree/components/setup-wizard/byok-doctrine-banner
 */

import { Key, Server, ShieldCheck } from 'lucide-react'
import { useTranslations } from 'next-intl'

interface BulletProps {
  icon: React.ReactNode
  title: string
  body: string
}

function Bullet({ icon, title, body }: BulletProps) {
  return (
    <div className="flex items-start gap-3 rounded-lg bg-muted/30 px-3.5 py-3 border border-border">
      <div className="shrink-0 w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs sm:text-sm font-semibold text-foreground">{title}</p>
        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{body}</p>
      </div>
    </div>
  )
}

export function ByokDoctrineBanner() {
  const t = useTranslations('setupWizard.doctrine')
  return (
    <section
      aria-label={t('aria_label')}
      className="rounded-xl border border-border bg-card px-4 py-4 space-y-3 shadow-xs"
    >
      <header className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-foreground tracking-tight">{t('title')}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{t('subtitle')}</p>
        </div>
        <span className="hidden sm:inline-flex items-center font-mono text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md bg-primary/10 text-primary-text border border-primary/25 shrink-0">
          1-KEY FAL · AES-256-GCM
        </span>
      </header>
      <div className="rounded-lg bg-primary/10 border border-primary/20 px-3.5 py-2.5 text-xs text-foreground leading-relaxed">
        <span className="font-semibold text-primary-text">1-Key Economy ($10 Pay-As-You-Go · $0/mo): </span>
        Chỉ cần 1 khóa <span className="font-mono font-semibold">FAL_KEY</span> (nạp $10 tại fal.ai, tắt Auto-Topup) để chạy trọn bộ Kịch bản + Giọng đọc + KOL Trung Quốc <span className="font-medium">Kling Avatar v2 / OmniHuman v2</span> (~$0.33/video = ~28–30 video). Không cần thuê bao HeyGen hay ElevenLabs.
      </div>
      <div className="grid sm:grid-cols-3 gap-2.5">
        <Bullet
          icon={<Key className="w-4 h-4" aria-hidden="true" />}
          title={t('bullet_keys_title')}
          body={t('bullet_keys_body')}
        />
        <Bullet
          icon={<Server className="w-4 h-4" aria-hidden="true" />}
          title={t('bullet_platform_title')}
          body={t('bullet_platform_body')}
        />
        <Bullet
          icon={<ShieldCheck className="w-4 h-4" aria-hidden="true" />}
          title={t('bullet_refund_title')}
          body={t('bullet_refund_body')}
        />
      </div>
    </section>
  )
}
