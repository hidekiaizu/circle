import { Suspense } from "react";
import { notFound } from "next/navigation";
import AppShell from "@/components/shell/AppShell";
import { PreviewGraphStoreProvider } from "./PreviewGraphStore";

/**
 * Design preview: the real map screen running on made-up people held in
 * memory. No sign-in and no database, so it can be opened (and screenshotted)
 * anywhere. Development only; in a production build this route is a 404.
 */
export default function PreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <PreviewGraphStoreProvider>
      <Suspense fallback={null}>
        <AppShell preview />
      </Suspense>
    </PreviewGraphStoreProvider>
  );
}
