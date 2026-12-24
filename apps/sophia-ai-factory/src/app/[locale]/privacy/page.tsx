export const dynamic = 'force-dynamic';

/**
 * Bilingual Privacy Policy & Data Processing Disclosure (/[locale]/privacy).
 *
 * Discloses actual data controller responsibilities, third-party processors
 * (Cloudflare Access/Workers/D1 and OpenRouter BYOK inference), AES-256-GCM
 * key encryption, retention window, and operational in-app Support & Data
 * Deletion request handling (72-hour SLA) without any unverified email address.
 *
 * @module app/[locale]/privacy/page
 */

import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { getLocale } from 'next-intl/server';
import { SOPHIA_LEGAL_OPERATOR_NAME } from '@/seed/config/legal-brand-firewall';
import { M10ScreenSwitch } from '@/components/stitch/v2/m10/m10-screen-switch';

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) === 'en' ? 'en' : 'vi';
  const isVi = locale === 'vi';

  return {
    title: isVi
      ? `Chính Sách Bảo Mật & Xử Lý Dữ Liệu — ${SOPHIA_LEGAL_OPERATOR_NAME}`
      : `Privacy Policy & Data Processing Notice — ${SOPHIA_LEGAL_OPERATOR_NAME}`,
    description: isVi
      ? `Áp dụng cho ${SOPHIA_LEGAL_OPERATOR_NAME}, bao gồm kho khóa BYOK mã hóa AES-256-GCM, cô lập workspace Cloudflare D1 và cam kết xóa dữ liệu trong 72 giờ.`
      : `Applies to ${SOPHIA_LEGAL_OPERATOR_NAME}, including AES-256-GCM BYOK encryption, workspace-isolated Cloudflare D1 storage, and a 72-hour data deletion SLA.`,
  };
}

export default async function PrivacyPage() {
  const locale = (await getLocale()) === 'en' ? 'en' : 'vi';
  let ua = '';
  try {
    ua = (await headers()).get('user-agent') ?? '';
  } catch {
    ua = '';
  }
  const initialIsMobile = /Android|iPhone|iPod|Mobile/i.test(ua);

  return <M10ScreenSwitch initialIsMobile={initialIsMobile} locale={locale} />;
}
