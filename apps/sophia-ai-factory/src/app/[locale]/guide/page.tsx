import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { buildCorePagePayload } from '@/seed/aeo';
import { normalizeAeoLocale } from '@/tree/aeo';
import { DualReadPageSection } from '@/forest/components/aeo';
import type { GuideActiveTarget } from '@/seed/guide';
import { M09ScreenSwitch } from '@/components/stitch/v2/m09/m09-screen-switch';
import { GuideQuickstart2026 } from './guide-quickstart-2026';
import { GuideSections } from './guide-sections';
import { GuideWorkbench } from './guide-workbench';

export const dynamic = 'force-static';

/** Landing view: the first station of the pipeline, with no hash to read. */
const GUIDE_INITIAL_TARGET: GuideActiveTarget = { mode: 'stage', step: 1 };

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'guide' });
  return {
    title: `${t('gettingStarted.hero_title')} | Sophia AI Factory`,
    description: t('gettingStarted.hero_subtitle'),
  };
}

export default async function GuidePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const normalizedLocale = normalizeAeoLocale(locale);
  const t = await getTranslations({ locale, namespace: 'guide' });
  const v3Core = await getTranslations({ locale, namespace: 'v3-core' });
  const aeoPayload = buildCorePagePayload('guide', normalizedLocale);

  const interactiveGuideSlot = (
    <>
      <GuideQuickstart2026 locale={normalizedLocale} />
      <GuideWorkbench locale={normalizedLocale} initialTarget={GUIDE_INITIAL_TARGET} />
      <GuideSections t={t} />
    </>
  );

  const aeoSlot = <DualReadPageSection payload={aeoPayload} />;

  return (
    <M09ScreenSwitch
      aeoSlot={aeoSlot}
      eyebrow={v3Core('guide.eyebrow')}
      interactiveGuideSlot={interactiveGuideSlot}
      locale={normalizedLocale}
    />
  );
}
