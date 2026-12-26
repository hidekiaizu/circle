import { describe, expect, it } from "vitest";
import { DOT, dotRadius, fitView, hitRadius, MAX_ZOOM, MIN_ZOOM, NAME_HEIGHT, nameBox, placeNames, viewBetween, type NamedDot } from "./graph-view";

describe("dots", () => {
  it("grow more slowly than the map, and stay visible when it is far away", () => {
    expect(dotRadius(DOT.other, 1)).toBe(DOT.other);
    expect(dotRadius(DOT.other, 2) / DOT.other).toBeCloseTo(Math.SQRT2);
    expect(dotRadius(DOT.other, 4)).toBe(dotRadius(DOT.other, 2));
    expect(dotRadius(DOT.other, 0.01)).toBeGreaterThan(3);
  });

  it("can be tapped within 22px of screen at any zoom", () => {
    expect(hitRadius(1, 6)).toBe(22);
    expect(hitRadius(0.5, 6)).toBe(44); // Map units: still 22px on screen.
  });

  it("share the space between two that are close, but never shrink below what is drawn", () => {
    expect(hitRadius(0.5, 6, 40)).toBe(20);
    expect(hitRadius(1, 6, 4)).toBe(8);
  });
});

describe("names", () => {
  const dot = (x: number, y: number, more: Partial<NamedDot> = {}): NamedDot => ({ x, y, r: 6, width: 60, rank: 0, ...more });

  it("sit centered under their dot, or above it", () => {
    const [left, top, right, bottom] = nameBox(dot(100, 100), 1);
    expect([(left + right) / 2, right - left, bottom - top]).toEqual([100, 60, NAME_HEIGHT]);
    expect(top).toBeGreaterThan(106);
    expect(nameBox(dot(100, 100), -1)[3]).toBeLessThan(94);
  });

  it("go above when there is no room below, and are left out when there is none at all", () => {
    expect(placeNames([dot(0, 0)])).toEqual([1]);
    expect(placeNames([dot(0, 0), dot(0, 20)])).toEqual([-1, 1]);
    expect(placeNames([dot(0, 20), dot(0, 0), dot(0, 40)])).toEqual([0, -1, 1]);
  });

  it("never overlap, and the most important ones are placed first", () => {
    const crowd = Array.from({ length: 60 }, (_, i) => dot((i * 37) % 200, (i * 61) % 160, { rank: i < 5 ? 1 : 0 }));
    const sides = placeNames(crowd);
    const boxes = crowd.flatMap((each, i) => (sides[i] ? [nameBox(each, sides[i] as 1 | -1)] : []));
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) {
        expect(a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]).toBe(false);
      }
    }
    expect(boxes.length).toBeGreaterThan(5);
    expect(boxes.length).toBeLessThan(crowd.length);
  });

  it("may cover a less important dot, and always show for whoever is in focus", () => {
    expect(placeNames([dot(0, 0, { rank: 1 }), dot(0, 20)])[0]).toBe(1);
    const blocked = [dot(0, 20, { rank: 3, always: true }), dot(0, 0, { rank: 3, always: true }), dot(0, 40, { rank: 3 })];
    expect(placeNames(blocked)[0]).toBe(1);
  });
});

describe("framing people", () => {
  const at = (x: number, y: number, width = 40) => ({ x, y, width });
  const screen = { width: 400, height: 800 };

  it("shows everyone, names included", () => {
    const people = [at(-100, 0, 120), at(300, 50), at(40, -400)];
    const { x, y, zoom } = fitView({ people, ...screen });
    for (const person of people) {
      expect(Math.abs(person.x - x) * zoom + person.width / 2).toBeLessThanOrEqual(200);
      expect(Math.abs(person.y - y) * zoom + NAME_HEIGHT).toBeLessThanOrEqual(400);
    }
  });

  it("keeps me in the middle with everyone still in view", () => {
    const { x, y, zoom } = fitView({ people: [at(0, 0), at(300, 0)], ...screen, center: { x: 0, y: 0 } });
    expect([x, y]).toEqual([0, 0]);
    expect(300 * zoom + 20).toBeLessThanOrEqual(200);
  });

  it("makes room for a long name at the edge, but not for one in the middle", () => {
    const zoomFor = (edge: number, middle: number) => fitView({ people: [at(-100, 0, edge), at(0, 0, middle), at(100, 0, edge)], ...screen }).zoom;
    expect(zoomFor(160, 40)).toBeLessThan(zoomFor(40, 40));
    expect(zoomFor(40, 160)).toBe(zoomFor(40, 40));
  });

  it("stays within the zoom limits, and copes with nobody and with a tiny area", () => {
    expect(fitView({ people: [at(5, 5)], ...screen }).zoom).toBe(MAX_ZOOM);
    expect(fitView({ people: [at(5, 5)], ...screen, maxZoom: 1.5 })).toEqual({ x: 5, y: 5, zoom: 1.5 });
    expect(fitView({ people: [at(-1e6, 0), at(1e6, 0)], ...screen }).zoom).toBe(MIN_ZOOM);
    expect(fitView({ people: [], ...screen })).toMatchObject({ x: 0, y: 0 });
    expect(fitView({ people: [at(-10, 0), at(10, 0)], width: 30, height: 10 }).zoom).toBeGreaterThan(MIN_ZOOM);
  });
});

describe("gliding between two views", () => {
  const from = { x: 0, y: 0, zoom: 0.5 }, to = { x: 100, y: 60, zoom: 2 };

  it("starts at one and ends at the other", () => {
    expect(viewBetween(from, to, 0)).toEqual(from);
    const { x, y, zoom } = viewBetween(from, to, 1);
    expect([x, y, zoom].map((value) => Math.round(value * 1e6) / 1e6)).toEqual([100, 60, 2]);
  });

  it("zooms by a constant ratio, and also works when only the place changes", () => {
    expect(viewBetween(from, to, 0.5).zoom).toBeCloseTo(1);
    expect(viewBetween({ ...from, zoom: 1 }, { ...to, zoom: 1 }, 0.25)).toEqual({ x: 25, y: 15, zoom: 1 });
  });

  it("moves whatever both views show in one direction only", () => {
    // Where a dot at (80, 50) is on screen, relative to the middle.
    const along = Array.from({ length: 21 }, (_, i) => { const { x, zoom } = viewBetween(from, to, i / 20); return (80 - x) * zoom; });
    const steps = along.slice(1).map((value, i) => Math.sign(value - along[i]));
    expect(new Set(steps).size).toBe(1);
  });
});
