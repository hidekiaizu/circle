"use client";

import dynamic from "next/dynamic";
import type { ForceGraphData } from "@/lib/graph";

// react-force-graph-2d touches the DOM/window and must not be server-rendered.
const GraphView = dynamic(() => import("./GraphView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-sm text-ink-3">
      Drawing the map…
    </div>
  ),
});

export default function GraphCanvas({
  data,
  selectedId,
  meId,
  focusedId,
  onSelect,
  focusRequest,
  fitRequest,
  zoomRequest,
  connectMode,
  pendingSourceId,
  onNodeClickConnect,
  onLinkClick,
}: {
  data: ForceGraphData;
  selectedId: string | null;
  meId: string | null;
  focusedId: string | null;
  onSelect: (id: string | null) => void;
  focusRequest: { id: string; nonce: number } | null;
  fitRequest: number;
  zoomRequest: { direction: 1 | -1; nonce: number } | null;
  connectMode: boolean;
  pendingSourceId: string | null;
  onNodeClickConnect: (id: string) => void;
  onLinkClick: (linkId: string) => void;
}) {
  return (
    <GraphView
      data={data}
      selectedId={selectedId}
      meId={meId}
      focusedId={focusedId}
      onSelect={onSelect}
      focusRequest={focusRequest}
      fitRequest={fitRequest}
      zoomRequest={zoomRequest}
      connectMode={connectMode}
      pendingSourceId={pendingSourceId}
      onNodeClickConnect={onNodeClickConnect}
      onLinkClick={onLinkClick}
    />
  );
}
