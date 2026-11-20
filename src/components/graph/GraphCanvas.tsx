"use client";

import dynamic from "next/dynamic";

// The force graph reads window and owns a canvas. Its props are inferred from
// GraphView, keeping the server-rendering boundary independent of map behavior.
export default dynamic(() => import("./GraphView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-sm text-ink-3">
      Drawing the map…
    </div>
  ),
});
