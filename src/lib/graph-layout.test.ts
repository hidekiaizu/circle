import { describe, expect, it } from "vitest";
import { anchorLayout, hitSpacing, nearestTap, reconcileLayout } from "./graph-layout";
import { type ForceGraphData, type GraphNode } from "./graph";
import { nearestDistance } from "./graph-view";

const node = (id: string, x: number, y = 0): GraphNode => ({
  id, x, y, name: id, claimed: true, color: "black", colorKey: "default",
});
const link = (a: string, b: string) => ({ id: a + b, source: a, target: b, confirmed: true, strength: 0.5 });
function example(): ForceGraphData {
  return { nodes: [node("a", 100), node("b", 200), node("c", 300)], links: [link("a", "b")] };
}

describe("simulation reconciliation", () => {
  it("keeps the running engine across reordered polls, profile, acknowledgment and private style edits", () => {
    const initial = reconcileLayout(example());
    initial.links[0].source = initial.nodes[0]; // d3 resolves ids in place
    const updated = example();
    updated.nodes.reverse();
    updated.nodes[0].name = "New name";
    updated.links[0].strength = 1;
    updated.links[0].confirmed = false;
    expect(reconcileLayout(updated, initial)).toBe(initial);
  });

  it("attaches a new person beside their endpoint and holds other landmarks still", () => {
    const initial = reconcileLayout(example());
    const updated = example();
    updated.nodes.push(node("d", -800));
    updated.links.push(link("b", "d"));
    const layout = reconcileLayout(updated, initial);
    expect(layout).not.toBe(initial);
    expect(layout.nodes[0]).toMatchObject({ x: 100, fx: 100, fy: 0 });
    expect(layout.nodes[1].fx).toBeUndefined();
    const d = layout.nodes[3];
    expect(Math.hypot(d.x! - 200, d.y!)).toBeCloseTo(48);
    expect(updated.nodes[3].x).toBe(-800);
  });

  it("releases just the endpoints of a deleted tie and handles isolated arrivals and departures", () => {
    const initial = reconcileLayout(example());
    const updated = { nodes: example().nodes, links: [] };
    const after = reconcileLayout(updated, initial);
    expect(after.nodes.map(n => n.fx)).toEqual([undefined, undefined, 300]);
    const isolated = { nodes: [...updated.nodes, node("d", 400)], links: [] };
    expect(reconcileLayout(isolated, after).nodes).toHaveLength(4);
    expect(reconcileLayout({ nodes: [], links: [] }, after).nodes).toEqual([]);
  });

  it("frees a local neighborhood for dragging and anchors it when settled", () => {
    const { nodes } = example();
    anchorLayout(nodes, new Set(["b"]));
    expect(nodes.map(n => n.fx)).toEqual([100, undefined, 300]);
    nodes[1].x = 230;
    anchorLayout(nodes);
    expect(nodes[1].fx).toBe(230);
  });
});

it("matches exact nearest-neighbor hit spacing up to the target diameter across grid boundaries", () => {
  const nodes = [node("a", -2, -1), node("b", 1, 1), node("c", 40, 5), node("d", 250, -15), node("e", 40, 5)];
  for (const diameter of [8, 44, 120]) {
    const gap = hitSpacing(nodes, diameter);
    for (const n of nodes) expect(gap(n)).toBeCloseTo(Math.min(diameter, nearestDistance(n.id, n.x!, n.y!, nodes)));
  }
});

it("picks the closest visible dot inside a touch target and leaves empty space for the canvas", () => {
  const nodes = [node("a", 15), node("b", 21), node("c", 80)];
  expect(nearestTap(nodes, 20, 3, 22)?.id).toBe("b");
  expect(nearestTap(nodes, 13, 8, 22)?.id).toBe("a");
  expect(nearestTap(nodes, 48, 0, 22)).toBeUndefined();
});
