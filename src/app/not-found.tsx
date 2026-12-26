import type { Metadata } from "next";
import Link from "next/link";
import AuthFrame from "@/components/auth/AuthFrame";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <AuthFrame title="There’s nothing here">
      <p className="mt-3 text-[15px] leading-relaxed text-muted">The address may be mistyped, or the page is gone.</p>
      <p className="mt-5 text-sm">
        <Link href="/" className="-my-3 inline-block py-3 font-semibold text-accent-strong underline-offset-4 hover:underline">Go to Circle</Link>
      </p>
    </AuthFrame>
  );
}
