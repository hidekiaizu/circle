import { describe, expect, it } from "vitest";
import { ME, mine, person, SMALL_NETWORK, tie } from "@/app/preview/fixtures";
import { toForceGraphData } from "@/lib/graph";
import type { GraphData } from "@/lib/types";
import { buildScene } from "./draw-map";

const sceneOf = (data: GraphData, selectedId: string | null = null, hoveredId: string | null = null) => {
  const graph = toForceGraphData(data);
  return buildScene(graph, graph, ME, selectedId, hoveredId);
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
