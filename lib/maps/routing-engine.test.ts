// Unit test cho đồ thị đường và gom cụm ghim. Chạy: `pnpm test:unit`.
import { test } from "node:test";
import assert from "node:assert/strict";

import type { RoadFeature } from "../types/map-vector.ts";
import type { CaseLocation } from "./locations.ts";
import {
  buildRoadGraph,
  calculateVectorRoute,
  canvasXYToLatLng,
} from "./routing-engine.ts";
import { clusterPois } from "./poi-cluster.ts";

const road = (
  id: string,
  points: [number, number][],
  extra: Partial<RoadFeature> = {},
): RoadFeature =>
  ({
    id,
    name: id,
    type: "street",
    width: 7,
    color: "#FFFFFF",
    points: points.map(([x, y]) => ({ x, y })),
    ...extra,
  }) as RoadFeature;

const place = (id: string, x: number, y: number): CaseLocation =>
  ({ id, name: id, shortName: id, address: "", x, y }) as CaseLocation;

const components = (roads: RoadFeature[]) => {
  const g = buildRoadGraph(roads);
  const seen = new Set<string>();
  let count = 0;
  for (const start of g.adjList.keys()) {
    if (seen.has(start)) continue;
    count++;
    const stack = [start];
    seen.add(start);
    while (stack.length) {
      for (const e of g.adjList.get(stack.pop()!) || []) {
        if (!seen.has(e.to)) {
          seen.add(e.to);
          stack.push(e.to);
        }
      }
    }
  }
  return count;
};

test("two roads crossing without a shared vertex become one network", () => {
  const roads = [
    road("A", [
      [0, 0],
      [1000, 0],
    ]),
    road("B", [
      [500, -500],
      [500, 500],
    ]),
  ];
  assert.equal(components(roads), 1);
  const r = calculateVectorRoute(place("p", 0, 0), place("q", 500, 500), {
    roads,
  } as never);
  // along A to the crossing (500 m), then down B (500 m)
  assert.equal(r.distanceKm, 1);
});

test("a road ending a few metres short of another is joined to it", () => {
  const roads = [
    road("A", [
      [0, 0],
      [1000, 0],
    ]),
    road("B", [
      [300, 6],
      [300, 400],
    ]), // T-junction with a 6 m gap
  ];
  assert.equal(components(roads), 1);
});

test("a bridge does not connect to the road it passes over", () => {
  const roads = [
    road("Street", [
      [0, 0],
      [1000, 0],
    ]),
    road(
      "Bridge",
      [
        [500, -500],
        [500, 500],
      ],
      { type: "bridge", isBridge: true },
    ),
  ];
  assert.equal(components(roads), 2);
});

test("map (0,0) is the crime scene GPS origin", () => {
  assert.deepEqual(canvasXYToLatLng(0, 0), [21.04, 105.851]);
});

test("places close on screen fold into the most important one", () => {
  const items = [
    { id: "far", x: 5000, y: 0, priority: 3 },
    { id: "scene", x: 0, y: 0, priority: -1 },
    { id: "near", x: 300, y: 0, priority: 2 },
  ];
  // zoom 0.05: 300 m = 15 px on screen, inside the 26 px radius
  const zoomedOut = clusterPois(items, 0.05, 26);
  assert.equal(zoomedOut.hiddenBy.get("near"), "scene");
  assert.deepEqual(zoomedOut.members.get("scene"), ["scene", "near"]);
  assert.equal(zoomedOut.hiddenBy.has("far"), false);
  // zoom 1: 300 px apart, nothing folds
  assert.equal(clusterPois(items, 1, 26).hiddenBy.size, 0);
});
