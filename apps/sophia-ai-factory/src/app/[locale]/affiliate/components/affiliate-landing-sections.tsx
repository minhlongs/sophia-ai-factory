// i18n-namespace: affiliateProgram
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { StepCard } from './affiliate-cards';
import { COMMISSION_ROWS } from '../join/view/commission-table';

/**
 * Derived from the same constants the attribution resolver applies, so the
 * marketing page cannot drift from what partners are actually paid. Rates
 * follow the referred customer's plan, and the programme pays a single level
 * only — the earlier hardcoded copy advertised a "Tier 2 (Sub-Affiliate) 5%
 * override" that the terms explicitly rule out.
 */
export const EARNINGS_ROWS = COMMISSION_ROWS.map((row) => ({
  tier: row.tier,
  price: row.price,
  cut: `${row.rate}${row.recurring ? ' recurring' : ' one-time'} (${row.perReferral}${row.recurring ? '/mo' : ''})`,
}));

export function AffiliateEarningsSection({ t }: { t: (key: string) => string }) {
  return (
    <section className="space-y-6">
      <h2 className="font-headline text-2xl md:text-3xl font-bold text-center text-on-surface">
        {t('earnings.title')}
      </h2>
      <div className="rounded-card border border-outline-variant/30 bg-surface-container overflow-x-auto max-w-2xl mx-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-container-high text-on-surface-variant text-xs uppercase tracking-wide">
            <tr>
              <th scope="col" className="px-5 py-3 text-left">{t('earnings.tier_col')}</th>
              <th scope="col" className="px-5 py-3 text-right">{t('earnings.price_col')}</th>
              <th scope="col" className="px-5 py-3 text-right text-primary">{t('earnings.your_cut_col')}</th>
            </tr>
          </thead>
          <tbody>
            {EARNINGS_ROWS.map(({ tier, price, cut }) => (
              <tr key={tier} className="border-t border-outline-variant/20">
                <td className="px-5 py-3 font-medium text-on-surface">{tier}</td>
                <td className="px-5 py-3 text-on-surface-variant text-right tabular-nums">{price}</td>
                <td className="px-5 py-3 font-semibold text-primary text-right tabular-nums">{cut}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-5 py-3 bg-surface-container-low text-xs text-on-surface-variant">
          {t('earnings.note')}
        </p>
      </div>
    </section>
  );
}

export function AffiliateFooterSections({
  signupUrl,
  t,
}: {
  signupUrl: string;
  t: (key: string) => string;
}) {
  return (
    <>
      {/* How It Works section */}
      <section className="space-y-8">
        <h2 className="font-headline text-2xl md:text-3xl font-bold text-center text-on-surface">
          {t('howItWorks.title')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StepCard title={t('howItWorks.step1Title')} description={t('howItWorks.step1Desc')} />
          <StepCard title={t('howItWorks.step2Title')} description={t('howItWorks.step2Desc')} />
          <StepCard title={t('howItWorks.step3Title')} description={t('howItWorks.step3Desc')} />
        </div>
      </section>

      {/* Features */}
      <section className="space-y-6">
        <h2 className="font-headline text-2xl md:text-3xl font-bold text-center text-on-surface">
          {t('features.title')}
        </h2>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl mx-auto">
          {(['recurring', 'highEpc', 'transparent', 'noMinimum'] as const).map((key) => (
            <li key={key} className="flex gap-3 items-start rounded-xl border border-outline-variant/25 bg-surface-container p-4">
              <span className="mt-1.5 inline-block w-2 h-2 rounded-full bg-primary flex-shrink-0" />
              <span className="text-sm text-on-surface-variant leading-relaxed">{t(`features.${key}`)}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* CTA */}
      <section className="text-center space-y-4 py-8 border-t border-outline-variant/20">
        <h2 className="font-headline text-2xl md:text-3xl font-bold text-on-surface">{t('cta.title')}</h2>
        <p className="text-on-surface-variant">{t('cta.subtitle')}</p>
        <Link
          href={signupUrl}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 bg-primary hover:bg-primary-container text-on-primary px-8 py-3 rounded-pill font-semibold shadow-sm transition-colors"
        >
          {t('cta.button')}
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
        <p className="text-xs text-on-surface-variant pt-4 max-w-md mx-auto">{t('footer.disclaimer')}</p>
      </section>
    </>
  );
}
