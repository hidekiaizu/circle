import type { Metadata } from "next";
import ClaimProfile from "./ClaimProfile";

export const metadata: Metadata = {
  title: "You’re invited to Circle",
  // The address is a one-time key, so it stays out of search results and other sites' logs.
  referrer: "no-referrer",
  robots: { index: false },
};

export default async function ClaimPage({ params }: { params: Promise<{ token: string }> }) {
  return <ClaimProfile token={(await params).token} />;
}
