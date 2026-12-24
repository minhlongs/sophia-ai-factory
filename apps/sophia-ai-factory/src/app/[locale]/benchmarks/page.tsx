/**
 * /benchmarks — Public benchmarks page (M06 Golden Reference Pattern).
 *
 * Server Component: displays Sophia AI Factory performance benchmarks.
 * Bilingual (vi + en) with ISR at 3600s.
 *
 * @module app/benchmarks/page
 */

import React from "react";
import { Metadata } from "next";
import {
  EN_BENCHMARKS,
  VI_BENCHMARKS,
  EN_PROVIDERS,
  VI_PROVIDERS,
} from "./components/benchmark-data";
import { M06ScreenSwitch } from "@/components/stitch/v2/m06/m06-screen-switch";

export const revalidate = 3600;
export const dynamic = "force-static";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const resolvedLocale = locale === "vi" ? "vi" : "en";
  const isVi = resolvedLocale === "vi";
  const title = isVi
    ? "Benchmark Hiệu Suất | Sophia AI Factory"
    : "Performance Benchmarks | Sophia AI Factory";
  const description = isVi
    ? "Các chỉ số benchmark hiệu suất của Sophia AI Factory bao gồm tỷ lệ tạo video thành công, uptime, bộ kiểm thử tự động và so sánh đa nhà cung cấp."
    : "Platform performance benchmarks including video generation success rate, uptime, test suite health, and multi-provider comparison.";

  return {
    title,
    description,
    alternates: {
      canonical: `/${resolvedLocale}/benchmarks`,
      languages: {
        vi: "/vi/benchmarks",
        en: "/en/benchmarks",
      },
    },
    openGraph: {
      title,
      description,
      url: `/${resolvedLocale}/benchmarks`,
      locale: isVi ? "vi_VN" : "en_US",
      type: "website",
    },
  };
}

export default async function BenchmarksPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const resolvedLocale = locale === "vi" ? "vi" : "en";
  const isVi = resolvedLocale === "vi";
  const benchmarks = isVi ? VI_BENCHMARKS : EN_BENCHMARKS;
  const providers = isVi ? VI_PROVIDERS : EN_PROVIDERS;

  return (
    <M06ScreenSwitch
      benchmarks={benchmarks}
      locale={resolvedLocale}
      providers={providers}
    />
  );
}
