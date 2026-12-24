import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { SkipNav } from '@/components/skip-nav';
import { ZenThemeProvider } from '@/forest/theme/zen-theme-provider';
import { SUPPORTED_LOCALES } from '@/middleware/middleware-shared-config';
import { getCspNonce } from '@/seed/security/get-csp-nonce';
import { getZenSemanticColor } from '@/seed/design-tokens';
import { getDefaultPublicOrigin } from '@/seed/domain';
import { isRtlLocale } from '@/seed/types/edge-mesh';
import './globals.css';

export const viewport: Viewport = {
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: getZenSemanticColor('dark', 'surface') },
    { media: '(prefers-color-scheme: light)', color: getZenSemanticColor('light', 'surface') },
  ],
};

export const metadata: Metadata = {
  // Resolve relative og:image/twitter:image URLs against the active public or
  // Cloudflare technical workers.dev origin instead of a hardcoded brand domain.
  metadataBase: new URL(getDefaultPublicOrigin()),
  title: 'Sophia AI Factory — AI Video Generation Platform',
  description:
    'Generate AI-powered videos for faceless YouTube channels and affiliate marketing empires.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Sophia',
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Middleware mints a per-request nonce and emits `script-src 'nonce-…'`
  // without `'unsafe-inline'`. `next-themes` restores the saved theme with an
  // inline script before paint, so the same nonce must reach it — otherwise the
  // script is blocked and a light-mode user flashes the dark default on load.
  const nonce = await getCspNonce();
  let locale = 'vi';
  try {
    const headerList = await headers();
    const candidate = headerList.get('x-next-intl-locale');
    if (
      candidate &&
      (SUPPORTED_LOCALES as readonly string[]).includes(candidate)
    ) {
      locale = candidate;
    }
  } catch {
    // Non-request build-time prerender contexts fall back safely to 'vi'.
  }
  const dir = isRtlLocale(locale) ? 'rtl' : 'ltr';

  return (
    <html lang={locale} dir={dir} className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..112,400..800&family=Google+Sans+Flex:opsz,wght@6..144,400..700&family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased bg-background text-foreground selection:bg-indigo-500/30 selection:text-indigo-200 min-h-screen">
        <ZenThemeProvider defaultTheme="dark" nonce={nonce}>
          <SkipNav />
          {children}
        </ZenThemeProvider>
      </body>
    </html>
  );
}

