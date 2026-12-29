"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import ForceGraph2D, { type ForceGraphMethods } from "react-force-graph-2d";
import type { View } from "@/lib/explorer-state";
import { focusNodeIds, tiesOf, toForceGraphData, type GraphLink, type GraphNode } from "@/lib/graph";
import { anchorLayout, gravity, hitSpacing, nearestTap, reconcileLayout } from "@/lib/graph-layout";
import { DOT, dotRadius, hitRadius, LARGEST_DOT, MAX_ZOOM, MIN_ZOOM } from "@/lib/graph-view";
import type { GraphData } from "@/lib/types";
import { useMedia } from "@/lib/useMedia";
import { buildScene, drawMap, readLook, type Look, type NameBoxes } from "./draw-map";
import { useMapCamera, type MapHandle } from "./useMapCamera";

interface GraphViewProps {
  data: GraphData;
  meId: string | null;
  /** Whose profile is open, if any. The map fades back to them and the people they know. */
  selectedId: string | null;
  view: View;
  clearArea: RefObject<HTMLElement | null>;
  handle: RefObject<MapHandle | null>;
  /** Someone was picked, or null for a tap on empty map. */
  onSelect: (id: string | null) => void;
  /** The map has been drawn for the first time. */
  onReady: () => void;
}

const nothing = () => "";

/**
 * The map. The graph library runs the simulation and handles panning,
 * pinching, and dragging; what people see is drawn by draw-map.ts, and where
 * the camera goes is decided by useMapCamera.ts.
 */
export default function GraphView({ data, meId, selectedId, view, clearArea, handle, onSelect, onReady }: GraphViewProps) {
  const fgRef = useRef<ForceGraphMethods<GraphNode, GraphLink> | undefined>(undefined);
  const container = useRef<HTMLDivElement>(null);
  const look = useRef<Look | null>(null);
  const nameBoxes = useRef<NameBoxes>(new Map());
  const [size, setSize] = useState({ width: 0, height: 0 });
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");
  const touchScreen = useMedia("(pointer: coarse)");
  const [ready, setReady] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // ----- Who is where -------------------------------------------------------
  // The simulation owns positions, so they are kept apart from names and
  // closeness, which can change without anyone moving.
  const graph = useMemo(() => toForceGraphData(data), [data]);
  const [layout, setLayout] = useState(() => ({ graph, placed: reconcileLayout(graph, undefined, meId) }));
  let { placed } = layout;
  if (layout.graph !== graph) {
    placed = reconcileLayout(graph, placed.nodes.length ? placed : undefined, meId);
    setLayout({ graph, placed });
  }
  const mounted = size.width > 0 && placed.nodes.length > 0;

  const ties = useMemo(() => tiesOf(data, meId), [data, meId]);
  const scene = useMemo(() => buildScene(graph, placed, ties, meId, selectedId, hoveredId),
    [graph, placed, ties, meId, selectedId, hoveredId]);
  const sizes = useMemo(() => new Map(scene.dots.map((dot) => [dot.id, dot.size])), [scene]);
  const sizeOf = (node: GraphNode) => sizes.get(node.id) ?? DOT.other;
  const latestScene = useRef(scene);

  const redraw = () => {
    // The library only paints when its camera or simulation moves.
    const center = fgRef.current?.centerAt();
    if (center) fgRef.current?.centerAt(center.x, center.y);
  };
  useLayoutEffect(() => {
    latestScene.current = scene;
    redraw();
  }, [scene]);

  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const resized = new ResizeObserver(() => {
      const width = el.clientWidth, height = el.clientHeight;
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    });
    resized.observe(el);
    return () => resized.disconnect();
  }, []);

  // A canvas doesn't repaint when a font arrives, and one file of ours doesn't
  // cover every alphabet. So ask for what these names need, then paint again.
  const names = useMemo(() => data.people.map((person) => person.name).join(""), [data.people]);
  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const read = () => { look.current = readLook(el); redraw(); };
    read();
    // This rejects if any font in the list is missing, even one that only stands
    // in for ours, so wait for the ones still on their way either way.
    void document.fonts.load(`600 13px ${look.current!.family}`, names)
      .catch(() => {}).then(() => document.fonts.ready).then(read);
  }, [names]);

  // Before the library's first ticks: links pull, people push each other away,
  // and everyone leans toward the middle, more firmly across the screen's
  // shorter side so the map takes the shape of the screen.
  const shape = useRef(size);
  useLayoutEffect(() => { shape.current = size; }, [size]);
  useLayoutEffect(() => {
    const fg = fgRef.current;
    if (!mounted || !fg) return;
    const { width, height } = shape.current;
    fg.d3Force("center", null);
    fg.d3Force("charge")?.strength(-900).distanceMax(900);
    fg.d3Force("link")?.distance(90);
    fg.d3Force("gravity", gravity(0.15 * Math.min(1, height / width) ** 1.5, 0.15 * Math.min(1, width / height) ** 1.5));
  }, [mounted]);

  // ----- Camera ---------------------------------------------------------------
  const camera = useMapCamera({
    fgRef, container, clearArea, handle, view, ready, reducedMotion,
    groupFor(asked) {
      const near = asked.show === "person" && placed.nodes.some((node) => node.id === asked.id)
        ? focusNodeIds(asked.id, graph) : null;
      const me = near ? undefined : placed.nodes.find((node) => node.id === meId);
      return {
        people: scene.dots.flatMap((dot) => near && !near.has(dot.id) ? [] : [{
          x: dot.at.x ?? 0, y: dot.at.y ?? 0, width: look.current?.nameWidth(dot) ?? 0,
        }]),
        center: me && { x: me.x ?? 0, y: me.y ?? 0 },
      };
    },
  });

  // ----- Pointer --------------------------------------------------------------
  // Picking is worked out from the pointer's own position: the library's hover
  // target can lag behind the map by most of a second after a zoom.
  const press = useRef<{ id: number; x: number; y: number } | null>(null);
  const usingMouse = useRef(false);
  const personAt = (x: number, y: number) => {
    const fg = fgRef.current;
    if (!fg) return undefined;
    const zoom = fg.zoom();
    const point = fg.screen2GraphCoords(x, y);
    const dot = nearestTap(placed.nodes, point.x, point.y, hitRadius(zoom, dotRadius(LARGEST_DOT, zoom)),
      (node) => dotRadius(sizeOf(node), zoom) / zoom);
    if (dot) return dot.id;
    for (const [id, [left, top, right, bottom]] of nameBoxes.current) {
      const px = point.x * zoom, py = point.y * zoom;
      if (px > left && px < right && py > top && py < bottom) return id;
    }
  };

  const dragged = useRef<string | null>(null);
  const tick = useRef(0);
  const spacing = useRef<{ tick: number; nodes: GraphNode[]; zoom: number; gap: (node: GraphNode) => number } | null>(null);

  return (
    <div
      ref={container}
      role="region"
      aria-label="Map of people. Use the Find someone field to reach anyone with a keyboard."
      className={`h-full w-full touch-none transition-opacity duration-500 ${ready ? "" : "opacity-0"} ${
        hoveredId ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"}`}
      onPointerDownCapture={(event) => {
        usingMouse.current = event.pointerType === "mouse";
        if (event.button !== 0) return;
        camera.hold();
        if (!event.isPrimary) camera.steer(); // A second finger: this is a pinch.
        press.current = event.isPrimary ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
      }}
      onPointerMoveCapture={(event) => {
        usingMouse.current = event.pointerType === "mouse";
        const start = press.current;
        if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > (usingMouse.current ? 4 : 7)) {
          press.current = null;
          camera.steer();
        }
      }}
      onPointerCancelCapture={() => { press.current = null; }}
      onPointerUpCapture={(event) => {
        const start = press.current;
        press.current = null;
        if (!start || start.id !== event.pointerId) return;
        const rect = event.currentTarget.getBoundingClientRect();
        onSelect(personAt(event.clientX - rect.left, event.clientY - rect.top) ?? null);
      }}
      onWheelCapture={camera.steer}
    >
      {mounted && (
        <ForceGraph2D
          ref={fgRef}
          width={size.width}
          height={size.height}
          graphData={placed}
          minZoom={MIN_ZOOM}
          maxZoom={MAX_ZOOM}
          // Settle unseen the first time. After that, glide to make room for changes.
          warmupTicks={!ready ? Math.min(300, Math.round(60_000 / placed.nodes.length)) : reducedMotion ? 120 : 0}
          cooldownTicks={reducedMotion ? 1 : 120}
          d3AlphaDecay={ready ? 0.045 : 0.0228}
          onEngineTick={() => {
            tick.current++;
            if (!ready) { setReady(true); onReady(); }
            else if (tick.current % 15 === 0) camera.follow();
          }}
          onEngineStop={() => { anchorLayout(placed.nodes); camera.follow(); }}
          // Fingers always move or zoom the map, even when they land on someone.
          enableNodeDrag={!touchScreen}
          onNodeDrag={(node) => {
            if (dragged.current === node.id) return;
            dragged.current = node.id;
            const neighbors = focusNodeIds(node.id, placed);
            neighbors.delete(node.id);
            anchorLayout(placed.nodes, neighbors);
          }}
          onNodeDragEnd={(node) => { node.fx = node.x; node.fy = node.y; dragged.current = null; }}
          // A touch leaves the library "hovering" wherever the finger last was.
          onNodeHover={(node) => setHoveredId(usingMouse.current ? node?.id ?? null : null)}
          nodeLabel={nothing}
          linkVisibility={false}
          nodeCanvasObject={nothing}
          onRenderFramePost={(ctx, zoom) => {
            if (look.current) nameBoxes.current = drawMap(ctx, zoom, latestScene.current, look.current);
          }}
          nodePointerAreaPaint={(node, color, ctx, zoom) => {
            const last = spacing.current;
            if (!last || last.tick !== tick.current || last.zoom !== zoom || last.nodes !== placed.nodes) {
              spacing.current = { tick: tick.current, zoom, nodes: placed.nodes, gap: hitSpacing(placed.nodes, 44 / zoom) };
            }
            const radius = hitRadius(zoom, dotRadius(sizeOf(node), zoom), spacing.current!.gap(node));
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(node.x ?? 0, node.y ?? 0, radius, 0, 2 * Math.PI);
            ctx.fill();
            const name = nameBoxes.current.get(node.id);
            if (name) ctx.fillRect(name[0] / zoom, name[1] / zoom, (name[2] - name[0]) / zoom, (name[3] - name[1]) / zoom);
          }}
        />
      )}
    </div>
  );
}
