"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D, { type ForceGraphMethods } from "react-force-graph-2d";
import { endpointId, focusNodeIds, linkDistance, linkForceStrength, linkOpacity, linkWidth,
  type ForceGraphData, type GraphLink, type GraphNode } from "@/lib/graph";
import { anchorLayout, hitSpacing, nearestTap } from "@/lib/graph-layout";
import { hitRadius, nodeRadius, shouldShowLabel } from "@/lib/graph-view";
import { NEUTRAL_STRENGTH } from "@/lib/strength";
import { ACCENT, ACCENT_RGB, INK, INK_FAINT, INK_RGB, NODE_DIM, PAPER, PENDING, SURFACE } from "@/lib/theme";
import { MAX_ZOOM, MIN_ZOOM, useMapCamera, type CameraProps } from "./useMapCamera";

interface GraphViewProps extends CameraProps {
  data: ForceGraphData;
  projection: ForceGraphData;
  overlay: { people: Set<string>; ties: Set<string> } | null;
  visible: { people: Set<string>; ties: Set<string> };
  selectedId: string | null;
  meId: string | null;
  focusedId: string | null;
  onSelect: (id: string | null) => void;
  connectMode: boolean;
  pendingSourceId: string | null;
  onNodeClickConnect: (id: string) => void;
  onLinkClick: (linkId: string) => void;
}

export default function GraphView(props: GraphViewProps) {
  const { data: graphData, projection, visible, overlay, selectedId, meId, focusedId,
    connectMode, pendingSourceId, onSelect, onNodeClickConnect, onLinkClick } = props;
  const fgRef = useRef<ForceGraphMethods<GraphNode, GraphLink> | undefined>(undefined);
  const container = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const font = useRef("system-ui, sans-serif");
  const [hovered, setHovered] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const el = container.current;
    if (!el) return;
    font.current = getComputedStyle(el).fontFamily;
    const resize = new ResizeObserver(() => {
      const width = el.clientWidth, height = el.clientHeight;
      setSize(prev => prev.width === width && prev.height === height ? prev : { width, height });
    });
    resize.observe(el);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => { resize.disconnect(); motion.removeEventListener("change", update); };
  }, []);

  const ready = size.width > 0;
  useEffect(() => {
    const fg = fgRef.current;
    if (!fg) return;
    fg.d3Force("charge")?.strength(-240).distanceMax(400);
    fg.d3Force("link")?.distance(linkDistance(NEUTRAL_STRENGTH)).strength(linkForceStrength(NEUTRAL_STRENGTH));
    fg.d3Force("center")?.strength(0.03);
  }, [ready]);

  const people = useMemo(() => new Map(projection.nodes.map(n => [n.id, n])), [projection]);
  const ties = useMemo(() => new Map(projection.links.map(l => [l.id, l])), [projection]);
  const visibleLinks = useMemo(() => projection.links.filter(l => visible.ties.has(l.id)), [projection, visible]);
  const focusIds = useMemo(() => focusedId && visible.people.has(focusedId)
    ? focusNodeIds(focusedId, { nodes: [], links: visibleLinks }) : null, [focusedId, visible, visibleLinks]);
  const nodes = useMemo(() => graphData.nodes.filter(n => overlay?.people.has(n.id) || (visible.people.has(n.id) && (!focusIds || focusIds.has(n.id)))),
    [graphData, visible, focusIds, overlay]);
  const drawn = useMemo(() => new Set(nodes.map(n => n.id)), [nodes]);
  const frameNodes = useMemo(() => overlay ? nodes.filter(n => overlay.people.has(n.id)) : nodes, [nodes, overlay]);
  const frameKey = useMemo(() => overlay ? JSON.stringify([...overlay.people]) : undefined, [overlay]);
  const camera = useMapCamera(fgRef, container, size, frameNodes, props, frameKey);
  const radius = nodeRadius(size.width);
  const dragId = useRef<string | null>(null);
  const tick = useRef(0);
  const spacing = useRef<{ tick: number; nodes: GraphNode[]; scale: number; gap: ReturnType<typeof hitSpacing> } | null>(null);
  // Screen-space bins prevent ordinary labels from painting over one another.
  const occupied = useRef(new Set<string>());
  const labelCells = (x: number, y: number, name: string, scale: number) => {
    const half = (name.length * 7 + 8) / 2;
    const cells = [];
    for (let col = Math.floor((x * scale - half) / 36); col <= Math.floor((x * scale + half) / 36); col++) {
      for (let row = Math.floor(y * scale / 16); row <= Math.floor((y * scale + 14) / 16); row++) cells.push(col + ":" + row);
    }
    return cells;
  };
  const nameFor = (n: GraphNode) => {
    const name = people.get(n.id)?.name ?? n.name;
    return n.id === meId ? name + " · You" : name;
  };
  const important = (id: string) => overlay?.people.has(id) || id === (selectedId ?? focusedId) || id === hovered || id === meId;
  const dotSize = (scale: number) => nodes.length <= 32 ? Math.max(radius, 7 / scale) : radius;
  const incident = (l: GraphLink) => selectedId && (endpointId(l.source) === selectedId || endpointId(l.target) === selectedId);

  // A quick click or tap may finish before the library's throttled hover
  // canvas repaints after a zoom. Resolve the target from the current pointer coordinates.
  const press = useRef<{ id: number; x: number; y: number } | null>(null);
  const handledPress = useRef(false);
  const choose = (id: string) => connectMode ? onNodeClickConnect(id) : onSelect(id);
  return <div ref={container} className="h-full w-full touch-none" role="region"
    onPointerDownCapture={e => {
      if (e.button !== 0) return;
      handledPress.current = !e.isPrimary;
      press.current = e.isPrimary ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
    }}
    onPointerMoveCapture={e => {
      const start = press.current;
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > (e.pointerType === "mouse" ? 4 : 7)) {
        press.current = null;
        handledPress.current = true;
      }
    }}
    onPointerCancelCapture={() => { press.current = null; handledPress.current = true; }}
    onPointerUpCapture={e => {
      const start = press.current;
      press.current = null;
      const fg = fgRef.current;
      if (!start || start.id !== e.pointerId || !fg) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const point = fg.screen2GraphCoords(e.clientX - rect.left, e.clientY - rect.top);
      const target = nearestTap(nodes, point.x, point.y, hitRadius(fg.zoom(), 22, radius));
      if (target) {
        handledPress.current = true;
        choose(target.id);
      }
    }}
    aria-label="Social map. Search people to explore profiles with a keyboard.">
    {ready && <ForceGraph2D
          ref={fgRef}
          width={size.width} height={size.height}
          graphData={graphData}
          backgroundColor="rgba(0,0,0,0)" minZoom={MIN_ZOOM} maxZoom={MAX_ZOOM}
          nodeVisibility={n => drawn.has(n.id)}
          linkVisibility={l => overlay?.ties.has(l.id) || (visible.ties.has(l.id) && drawn.has(endpointId(l.source)) && drawn.has(endpointId(l.target)))}
          nodeRelSize={radius}
          nodeLabel={() => ""}
          linkColor={l => {
            const style = ties.get(l.id) ?? l;
            if (overlay) {
              if (overlay.ties.has(l.id)) return ACCENT;
              return style.confirmed ? `rgba(${INK_RGB},0.09)` : PENDING + "42";
            }
            if (!style.confirmed) return PENDING;
            const alpha = linkOpacity(style.strength);
            return incident(l) ? `rgba(${ACCENT_RGB},${Math.min(1, alpha + 0.25)})` :
              `rgba(${INK_RGB},${alpha * (selectedId ? 0.36 : 0.72)})`;
          }}
          linkWidth={l => overlay ? (overlay.ties.has(l.id) ? 3.5 : 0.7) : linkWidth((ties.get(l.id) ?? l).strength) * 0.5 + (incident(l) ? 0.6 : 0)}
          linkLineDash={l => (ties.get(l.id) ?? l).confirmed ? null : [3, 3]}
          d3AlphaDecay={0.065} d3VelocityDecay={0.32}
          warmupTicks={graphData.nodes.length > 500 ? 18 : 38} cooldownTicks={reducedMotion ? 1 : 55}
          onEngineTick={() => { tick.current++; }}
          onEngineStop={() => { anchorLayout(graphData.nodes); camera.settled(); }}
          onNodeDrag={n => {
            if (dragId.current === n.id) return;
            dragId.current = n.id;
            const neighbors = focusNodeIds(n.id, graphData);
            neighbors.delete(n.id);
            anchorLayout(graphData.nodes, neighbors);
          }}
          onNodeDragEnd={n => { n.fx = n.x; n.fy = n.y; dragId.current = null; }}
          onNodeHover={n => setHovered(n?.id ?? null)}
          onNodeClick={n => { if (!handledPress.current) choose(n.id); }}
          onLinkClick={l => { if (!handledPress.current) onLinkClick(l.id); }}
          onBackgroundClick={() => { if (!handledPress.current) onSelect(null); }}
          onRenderFramePre={(_, scale) => {
            occupied.current.clear();
            for (const n of nodes) {
              if (important(n.id)) for (const cell of labelCells(n.x ?? 0, (n.y ?? 0) + dotSize(scale) + 4 / scale, nameFor(n), scale)) occupied.current.add(cell);
            }
          }}
          onRenderFramePost={camera.firstPaint}
          nodeCanvasObjectMode={() => "replace"}
          nodeCanvasObject={(n, ctx, scale) => {
            const x = n.x ?? 0, y = n.y ?? 0;
            const style = people.get(n.id) ?? n;
            const dot = overlay?.people.has(n.id) ? Math.max(radius, 6 / scale) : dotSize(scale);
            const marked = important(n.id) || (connectMode && n.id === pendingSourceId);
            const muted = overlay && !marked;
            ctx.beginPath();
            ctx.arc(x, y, dot, 0, 2 * Math.PI);
            ctx.fillStyle = muted ? NODE_DIM : style.claimed ? style.color : SURFACE;
            ctx.fill();
            if (!style.claimed) {
              ctx.save(); ctx.setLineDash([2 / scale, 2 / scale]);
              ctx.strokeStyle = PENDING; ctx.lineWidth = 1 / scale; ctx.stroke(); ctx.restore();
            }
            if (marked) {
              ctx.beginPath();
              ctx.arc(x, y, dot + 2.5 / scale, 0, 2 * Math.PI);
              ctx.strokeStyle = n.id === hovered && n.id !== selectedId && n.id !== meId ? INK : ACCENT;
              ctx.lineWidth = 1.6 / scale; ctx.stroke();
            }
            if (muted) return;
            if (dot * scale >= 7) {
              ctx.font = `600 ${dot * 0.9}px ${font.current}`;
              ctx.textAlign = "center"; ctx.textBaseline = "middle";
              ctx.fillStyle = style.claimed ? "#fff" : INK_FAINT;
              ctx.fillText(style.name.split(/\s+/).slice(0, 2).map(s => s[0]).join("").toUpperCase(), x, y);
            }
            if (!shouldShowLabel({ globalScale: scale, isSelected: marked, isHighlighted: false,
              isFocusContext: !!focusIds, nodeCount: nodes.length })) return;
            const name = nameFor(n), labelY = y + dot + 4 / scale;
            if (!marked) {
              const cells = labelCells(x, labelY, name, scale);
              if (cells.some(cell => occupied.current.has(cell))) return;
              for (const cell of cells) occupied.current.add(cell);
            }
            ctx.font = `${marked ? "600" : "400"} ${(marked ? 13 : 12) / scale}px ${font.current}`;
            ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.lineJoin = "round";
            ctx.lineWidth = 3 / scale; ctx.strokeStyle = PAPER; ctx.strokeText(name, x, labelY);
            ctx.fillStyle = INK; ctx.fillText(name, x, labelY);
          }}
          nodePointerAreaPaint={(n, color, ctx, scale) => {
            if (!drawn.has(n.id)) return;
            if (!spacing.current || spacing.current.tick !== tick.current || spacing.current.scale !== scale || spacing.current.nodes !== nodes) {
              spacing.current = { tick: tick.current, scale, nodes, gap: hitSpacing(nodes, Math.max(44 / scale, 2 * (radius + 2))) };
            }
            const gap = spacing.current.gap(n);
            ctx.beginPath(); ctx.arc(n.x ?? 0, n.y ?? 0, Math.min(gap / 2, hitRadius(scale, 22, radius)), 0, 2 * Math.PI);
            ctx.fillStyle = color; ctx.fill();
          }}
    />}
  </div>;
}
