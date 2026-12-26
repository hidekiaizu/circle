import { Suspense } from "react";
import { notFound } from "next/navigation";
import AppShell from "@/components/shell/AppShell";
import { PreviewGraphStoreProvider } from "./PreviewGraphStore";

/**
 * Design preview: the real map screen running on made-up people held in
 * memory. No sign-in and no database, so it can be opened (and screenshotted)
 * anywhere. Development only; in a production build this route is a 404.
 * `?network=large` swaps in a denser network of 57 people.
 */
export default async function PreviewPage({ searchParams }: {
  searchParams: Promise<{ network?: string | string[] }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const large = (await searchParams).network === "large";
  return (
    <PreviewGraphStoreProvider key={large ? "large" : "small"} large={large}>
      <Suspense fallback={null}>
        <AppShell preview />
      </Suspense>
    </PreviewGraphStoreProvider>
  );
}
