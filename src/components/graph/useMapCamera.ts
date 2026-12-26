"use client";

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type RefObject } from "react";
import type { ForceGraphMethods } from "react-force-graph-2d";
import type { FocusRequest } from "@/lib/explorer-state";
import type { GraphLink, GraphNode } from "@/lib/graph";
import { fitView, nodeRadius, type FitResult } from "@/lib/graph-view";

export const MIN_ZOOM = 0.03;
export const MAX_ZOOM = 3.6;

export interface CameraProps {
  focusRequest: FocusRequest | null;
  fitRequest: number;
  zoomRequest: { direction: 1 | -1; nonce: number } | null;
  restoreRequest?: { camera: FitResult };
  readCamera: RefObject<(() => FitResult | undefined) | null>;
}

type Size = { width: number; height: number };

export function useMapCamera(
  fgRef: RefObject<ForceGraphMethods<GraphNode, GraphLink> | undefined>,
  container: RefObject<HTMLDivElement | null>,
  size: Size,
  nodes: GraphNode[],
  props: CameraProps,
) {
  const { readCamera, restoreRequest, focusRequest, fitRequest, zoomRequest } = props;
  const manual = useRef(false);
  const framed = useRef(false);
  const followSettle = useRef(false);

  function frame() {
    const fg = fgRef.current;
    if (!fg || !nodes.length || !size.width || !size.height) return false;
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    const labels = [];
    for (const node of nodes) {
      if (node.x == null || node.y == null) continue;
      left = Math.min(left, node.x);
      right = Math.max(right, node.x);
      top = Math.min(top, node.y);
      bottom = Math.max(bottom, node.y);
      labels.push({ x: node.x, chars: node.name.length });
    }
    if (!labels.length) return false;
    const height = window.matchMedia("(min-width: 64rem)").matches ? Math.max(size.height / 2, size.height - 144) : size.height;
    const center = focusRequest?.everyone ? nodes.find(node => node.id === focusRequest.id) : undefined;
    const view = fitView({ left, right, top, bottom, width: size.width, height, labels,
      radius: nodeRadius(size.width), minZoom: MIN_ZOOM, maxZoom: nodes.length === 1 ? 2 : MAX_ZOOM,
      center: center?.x != null && center.y != null ? { x: center.x, y: center.y } : undefined });
    fg.zoom(view.zoom);
    fg.centerAt(view.x, view.y);
    return true;
  }

  useImperativeHandle(readCamera, () => () => {
    const fg = fgRef.current;
    return fg ? { ...fg.centerAt(), zoom: fg.zoom() } : undefined;
  }, [fgRef]);

  useEffect(() => {
    const el = container.current;
    const touched = () => { manual.current = true; followSettle.current = false; };
    el?.addEventListener("pointerdown", touched, true);
    el?.addEventListener("wheel", touched, { capture: true, passive: true });
    return () => {
      el?.removeEventListener("pointerdown", touched, true);
      el?.removeEventListener("wheel", touched, true);
    };
  }, [container]);

  const last = useRef<{ restore?: CameraProps["restoreRequest"]; focus: CameraProps["focusRequest"];
    fit: number; zoom: CameraProps["zoomRequest"]; size: Size } | null>(null);
  useLayoutEffect(() => {
    const fg = fgRef.current;
    if (!fg || !size.width || !nodes.length) return;
    const prev = last.current;
    last.current = { restore: restoreRequest, focus: focusRequest, fit: fitRequest, zoom: zoomRequest, size };
    if (restoreRequest && prev?.restore !== restoreRequest) {
      const view = restoreRequest.camera;
      fg.zoom(view.zoom);
      fg.centerAt(view.x, view.y);
      manual.current = true;
      followSettle.current = false;
    } else if (zoomRequest && prev?.zoom !== zoomRequest) {
      fg.zoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, fg.zoom() * (zoomRequest.direction > 0 ? 1.5 : 1 / 1.5))));
      manual.current = true;
      followSettle.current = false;
    } else if (!prev || prev.focus !== focusRequest || prev.fit !== fitRequest) {
      manual.current = false;
      followSettle.current = nodes.some(n => n.fx == null);
      framed.current = false; // The next paint includes the library’s warmup ticks.
      frame();
    } else if (prev.size !== size && !manual.current) {
      frame();
    }
  });

  return {
    firstPaint() {
      if (!framed.current && !manual.current) framed.current = frame();
    },
    settled() {
      if (followSettle.current && !manual.current) frame();
      followSettle.current = false;
    },
  };
}
