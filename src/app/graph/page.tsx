import { Suspense } from "react";
import AppShell from "@/components/shell/AppShell";
import { GraphStoreProvider } from "@/lib/GraphStore";
import { redirect } from "next/navigation";
import { currentPersonId } from "@/lib/server/auth";

export default async function GraphPage() {
  if (!(await currentPersonId())) redirect("/");
  return (
    <GraphStoreProvider>
      {/* AppShell reads the `person` query param via useSearchParams,
          which requires a Suspense boundary in the App Router so the static
          shell can prerender while the param-dependent UI renders on the
          client. */}
      <Suspense fallback={null}>
        <AppShell />
      </Suspense>
    </GraphStoreProvider>
  );
}
