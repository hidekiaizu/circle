import { describe, expect, it } from "vitest";
import { ME, mine, person, SMALL_NETWORK, tie } from "@/app/preview/fixtures";
import { tiesOf, toForceGraphData } from "@/lib/graph";
import type { GraphData } from "@/lib/types";
import { buildScene, shownLines } from "./draw-map";

const sceneOf = (data: GraphData, selectedId: string | null = null, hoveredId: string | null = null) => {
  const graph = toForceGraphData(data);
  return buildScene(graph, graph, tiesOf(data, ME), ME, selectedId, hoveredId);
};
const dot = (scene: ReturnType<typeof sceneOf>, id: string) => scene.dots.find((each) => each.id === id)!;

describe("what the map draws", () => {
  const scene = sceneOf(SMALL_NETWORK);

  it("marks me and the people I know as mine, but nobody still to confirm", () => {
    expect(scene.dots.filter((each) => each.mine).map((each) => each.id).sort()).toEqual(["ines", "leo", ME, "noor", "sam", "yuki"]);
    expect(dot(scene, "jo")).toMatchObject({ mine: false, joined: false });
    expect(dot(scene, "hana").mine).toBe(false);
  });

  it("draws my own lines apart from everyone else's, dashed until confirmed", () => {
    expect(scene.lines.filter((line) => line.mine)).toHaveLength(7);
    expect(scene.lines.filter((line) => !line.confirmed).map((line) => [line.a.id, line.b.id].sort().join())).toEqual(["jo,me", "hana,me"]);
  });

  it("puts me on top, then who is selected, then who is pointed at, then the people I know", () => {
    const { dots } = sceneOf(SMALL_NETWORK, "tom", "ada");
    expect(dots.slice(-3).map((each) => each.id)).toEqual(["ada", "tom", ME]);
    expect(dots.slice(-8, -3).every((each) => each.mine)).toBe(true);
  });
});

it("keeps the selected person and everyone they know in view, and nothing else fades unless someone is selected", () => {
  expect([...sceneOf(SMALL_NETWORK, "tom").near!].sort()).toEqual(["ada", "priya", "ravi", "tom"]);
  expect(sceneOf(SMALL_NETWORK).near).toBeNull();
  expect(sceneOf(SMALL_NETWORK, "someone who left").near).toBeNull();
});

it("calls me You, and shortens names that would run across the map", () => {
  const long = "Bartholomew Featherstonehaugh-Cholmondeley";
  const scene = sceneOf({ people: [person(ME, "Maya"), person("bart", long)], relationships: [mine("bart", 1), tie("bart", "gone")] });
  expect(dot(scene, ME).name).toBe("You");
  expect(dot(scene, "bart").name).toBe("Bartholomew Featherstonehau…");
  expect(scene.lines).toHaveLength(1);
});

it("draws no lines until someone is pointed at or selected, and pointing wins", () => {
  const ends = (selected: string | null, hovered: string | null) =>
    shownLines(sceneOf(SMALL_NETWORK, selected, hovered)).map((line) => [line.a.id, line.b.id].sort().join()).sort();
  expect(ends(null, null)).toEqual([]);
  expect(ends("ben", null)).toEqual(["ben,kai", "ben,noor"]);
  expect(ends("ben", "ravi")).toEqual(["elle,ravi", "ravi,tom"]);
});

it("makes people I know bigger the closer I said we are", () => {
  const scene = sceneOf(SMALL_NETWORK);
  const size = (id: string) => dot(scene, id).size;
  // Very close, close, friend, acquaintance, and then someone I don't know.
  const order = ["leo", "ines", "sam", "noor", "priya"].map(size);
  expect(order).toEqual([...order].sort((a, b) => b - a));
  expect(new Set(order).size).toBe(order.length);
  // Not rated: smaller than an acquaintance, but still more than a stranger.
  expect(size("yuki")).toBeLessThan(size("noor"));
  expect(size("yuki")).toBeGreaterThan(size("priya"));
  // Still to confirm: no bigger than anyone else, whatever I said.
  expect(size("jo")).toBe(size("priya"));
});
