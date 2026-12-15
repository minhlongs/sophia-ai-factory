export const dynamic = 'force-dynamic';

import React from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import { GeoBlockClient } from '@/components/admin/geo-block/geo-block-client';

interface PageProps {
  params: Promise<{
    locale: string;
  }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resolved = await params;
  const isVi = resolved.locale === 'vi';
  return {
    title: isVi
      ? 'Chặn IP Việt Nam (Geo-Block) — Sophia Admin'
      : 'Vietnam IP Geo-Block — Sophia Admin',
    description: isVi
      ? 'Quản lý cấu hình chặn truy cập theo IP Việt Nam và danh sách IP/CIDR ngoại lệ.'
      : 'Manage Vietnam IP geo-blocking and admin IP/CIDR allowlist.',
  };
}

export default async function AdminGeoBlockPage({ params }: PageProps) {
  const resolved = await params;
  const locale = resolved.locale === 'vi' ? 'vi' : 'en';

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${locale}/login?redirect=/admin/geo-block`);
  }

  const { isAdmin } = await isUserAdminWithRole(user);
  if (!isAdmin) {
    redirect(`/${locale}/dashboard?error=admin_required`);
  }

  return (
    <main className="min-h-screen bg-[#F8F9FC] dark:bg-[#090A10] px-4 py-8">
      <div className="mx-auto max-w-5xl">
        <GeoBlockClient locale={locale} />
      </div>
    </main>
  );
}
