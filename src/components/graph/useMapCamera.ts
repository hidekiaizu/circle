"use client";

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { ForceGraphMethods } from "react-force-graph-2d";
import type { View } from "@/lib/explorer-state";
import type { GraphLink, GraphNode } from "@/lib/graph";
import { fitView, MAX_ZOOM, MIN_ZOOM, viewBetween, type Camera, type FitInput } from "@/lib/graph-view";

type ForceGraphRef = RefObject<ForceGraphMethods<GraphNode, GraphLink> | undefined>;

/** What the rest of the screen can ask of the map. */
export interface MapHandle {
  /** Where the user has moved the map to, or undefined while it frames itself. */
  moved(): Camera | undefined;
  zoomBy(factor: number): void;
}

const FLIGHT_MS = 450;

const sameView = (a: Camera, b: Camera) =>
  Math.abs(a.zoom / b.zoom - 1) < 0.002 && Math.hypot(a.x - b.x, a.y - b.y) * a.zoom < 0.5;

/** Reads and moves the library's camera, one glide at a time. */
function createPilot(fgRef: ForceGraphRef) {
  let frame = 0;
  let destination: Camera | undefined;

  const read = (): Camera | undefined => {
    const fg = fgRef.current;
    return fg ? { ...fg.centerAt(), zoom: fg.zoom() } : undefined;
  };
  const show = ({ x, y, zoom }: Camera) => {
    fgRef.current?.zoom(zoom);
    fgRef.current?.centerAt(x, y);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    destination = undefined;
  };

  return {
    read,
    stop,
    /** Where the map is, or where it is about to be. */
    heading: () => destination ?? read(),
    flyTo(to: Camera, glide: boolean) {
      const heading = destination ?? read();
      if (!heading || sameView(heading, to)) return;
      stop();
      const from = read();
      if (!from || !glide) return show(to);
      const start = performance.now();
      destination = to;
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, now - start) / FLIGHT_MS);
        show(viewBetween(from, to, 1 - (1 - t) ** 3));
        if (t < 1) frame = requestAnimationFrame(step);
        else destination = undefined;
      };
      frame = requestAnimationFrame(step);
    },
  };
}

/**
 * Moves the map to what `view` asks for, and keeps it framed there as panels
 * open, the window resizes, and people settle, until the user takes over by
 * dragging or zooming.
 */
export function useMapCamera({ fgRef, container, clearArea, handle, view, groupFor, ready, reducedMotion }: {
  fgRef: ForceGraphRef;
  container: RefObject<HTMLElement | null>;
  /** The part of the map no panel or bar covers. */
  clearArea: RefObject<HTMLElement | null>;
  handle: RefObject<MapHandle | null>;
  view: View;
  /** The people a view shows, and who belongs in the middle. */
  groupFor: (view: View) => Pick<FitInput, "people" | "center">;
  /** Whether everyone has been given a place. */
  ready: boolean;
  reducedMotion: boolean;
}) {
  const [pilot] = useState(() => createPilot(fgRef));
  const byHand = useRef(false);
  const framed = useRef(false);

  /** The clear area's size, and how far its middle is from the canvas's, in px. */
  function measure() {
    const all = container.current?.getBoundingClientRect();
    const free = clearArea.current?.getBoundingClientRect();
    if (!all || !free?.width || !free.height) return null;
    return {
      width: free.width,
      height: free.height,
      dx: free.left + free.width / 2 - (all.left + all.width / 2),
      dy: free.top + free.height / 2 - (all.top + all.height / 2),
    };
  }

  function frame(glide: boolean) {
    glide &&= !reducedMotion;
    if (view.show === "camera") return pilot.flyTo(view.camera, glide);
    const area = measure();
    if (!area) return;
    const { x, y, zoom } = fitView({
      ...groupFor(view), width: area.width, height: area.height, maxZoom: view.show === "person" ? 1.7 : 1.5,
    });
    pilot.flyTo({ zoom, x: x - area.dx / zoom, y: y - area.dy / zoom }, glide);
  }

  // The effects below outlive a render, so they call the latest `frame`.
  const latestFrame = useRef(frame);
  useLayoutEffect(() => { latestFrame.current = frame; });

  useLayoutEffect(() => {
    if (!ready) return;
    byHand.current = view.show === "camera";
    latestFrame.current(framed.current);
    framed.current = true;
  }, [view, ready]);

  useEffect(() => {
    const el = container.current, area = clearArea.current;
    if (!ready || !el || !area) return;
    let width = 0, height = 0;
    const resized = new ResizeObserver(() => {
      // Glide when a panel opened or closed; keep up when the window itself changed.
      const windowChanged = el.clientWidth !== width || el.clientHeight !== height;
      width = el.clientWidth;
      height = el.clientHeight;
      if (framed.current && !byHand.current) latestFrame.current(!windowChanged);
    });
    resized.observe(area);
    return () => {
      resized.disconnect();
      pilot.stop();
    };
  }, [container, clearArea, pilot, ready]);

  useImperativeHandle(handle, () => ({
    moved: () => (byHand.current ? pilot.read() : undefined),
    zoomBy(factor) {
      // Build on where the map is heading, so quick presses add up.
      const from = pilot.heading();
      if (!from) return;
      byHand.current = true;
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, from.zoom * factor));
      const { dx, dy } = measure() ?? { dx: 0, dy: 0 };
      const shift = 1 / from.zoom - 1 / zoom; // Keeps the middle of the clear area still.
      pilot.flyTo({ zoom, x: from.x + dx * shift, y: from.y + dy * shift }, !reducedMotion);
    },
  }));

  return {
    /** A finger or button went down: hold still under it. */
    hold: pilot.stop,
    /** The user is dragging, pinching, or scrolling: the map is theirs now. */
    steer() {
      byHand.current = true;
      pilot.stop();
    },
    /** People are moving: keep them framed, unless the user has taken over. */
    follow() {
      if (framed.current && !byHand.current) frame(true);
    },
  };
}
