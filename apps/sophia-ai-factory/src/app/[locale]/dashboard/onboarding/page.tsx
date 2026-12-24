import { redirect } from 'next/navigation';

interface OnboardingRedirectProps {
  params: Promise<{ locale: string }>;
}

/**
 * Legacy onboarding route redirect.
 * Preserves deep links from older emails/bookmarks by forwarding to `/[locale]/setup`.
 */
export default async function DashboardOnboardingRedirectPage({
  params,
}: OnboardingRedirectProps) {
  const { locale } = await params;
  const resolvedLocale = locale === 'en' ? 'en' : 'vi';
  redirect(`/${resolvedLocale}/setup`);
}
