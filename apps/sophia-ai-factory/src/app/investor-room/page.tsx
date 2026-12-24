/**
 * /investor-room — Investor data room.
 *
 * Server Component: renders the client DataRoom shell.
 *
 * Access is gated via the client-side NDA prompt.
 * In production this would be behind auth + invite-only.
 */
import { Metadata } from "next";
import { headers } from "next/headers";
import { M11ScreenSwitch } from "@/components/stitch/v2/m11/m11-screen-switch";
import type { M11Locale } from "@/components/stitch/v2/m11/m11-contract";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Investor Data Room | Sophia AI Factory",
  description: "Confidential investor documents. Access restricted to qualified investors.",
};

export default async function InvestorRoomPage() {
  const reqHeaders = await headers();
  const headerLocale = reqHeaders.get("x-next-intl-locale");
  const initialLocale: M11Locale = headerLocale === "en" ? "en" : "vi";
  return <M11ScreenSwitch initialLocale={initialLocale} />;
}
