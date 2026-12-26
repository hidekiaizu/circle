import { expect, it } from "vitest";
import { LARGE_NETWORK } from "./large-network";

const { people, relationships } = LARGE_NETWORK;

it("has unique people and valid, unrepeated connections", () => {
  const ids = new Set(people.map((p) => p.id));
  expect(people).toHaveLength(57);
  expect(ids.size).toBe(people.length);
  for (const r of relationships) expect([r.id, ids.has(r.personAId), ids.has(r.personBId)]).toEqual([r.id, true, true]);
  const pairs = relationships.map((r) => [r.personAId, r.personBId].sort().join(" "));
  expect(pairs.filter((pair, i) => pairs.indexOf(pair) !== i)).toEqual([]);
});
