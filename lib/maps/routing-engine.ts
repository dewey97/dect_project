/**
 * Real-World Vector Map Routing Engine
 * Thuật toán tìm đường ngắn nhất Dijkstra / A* trên đồ thị giao thông thực tế của bản đồ Vector Hà Nội
 * Tỉ lệ: 1 đơn vị bản đồ = 1 mét
 */

import type { Point, RoadFeature, MapVectorData } from "@/lib/types/map-vector";
import type {
  CaseLocation,
  RouteResult,
  RouteStep,
  TransportMode,
} from "@/lib/maps/locations";

// Map space: 1 unit = 1 m, (0,0) = crime scene. Must match scripts/ops/osm-import-map.mjs.
export const METERS_PER_PIXEL = 1;
export const KM_PER_PIXEL = 0.001;

const GEO_ORIGIN = { lat: 21.04, lng: 105.851 };
const GEO_ROTATION = (75.7 * Math.PI) / 180;
const M_PER_DEG_LAT = 110574;
const M_PER_DEG_LNG = 111320 * Math.cos((GEO_ORIGIN.lat * Math.PI) / 180);

/**
 * Quy đổi tọa độ bản đồ (mét) sang GPS (Latitude, Longitude): phép xoay ngược của script nhập OSM
 */
export function canvasXYToLatLng(x: number, y: number): [number, number] {
  const cos = Math.cos(GEO_ROTATION);
  const sin = Math.sin(GEO_ROTATION);
  const east = x * cos + y * sin;
  const north = -y * cos + x * sin;
  const lat = GEO_ORIGIN.lat + north / M_PER_DEG_LAT;
  const lng = GEO_ORIGIN.lng + east / M_PER_DEG_LNG;
  return [Number(lat.toFixed(6)), Number(lng.toFixed(6))];
}

interface GraphEdge {
  to: string;
  weight: number;
  streetName: string;
}

// Spatial grid bucket index for fast node lookup (O(1) instead of scanning thousands of nodes)
const GRID_CELL_SIZE = 150;

class SpatialGrid {
  private cells = new Map<string, string[]>();

  private cellKey(x: number, y: number): string {
    const cx = Math.floor(x / GRID_CELL_SIZE);
    const cy = Math.floor(y / GRID_CELL_SIZE);
    return `${cx}:${cy}`;
  }

  insert(nodeKey: string, pt: Point) {
    const ck = this.cellKey(pt.x, pt.y);
    let list = this.cells.get(ck);
    if (!list) {
      list = [];
      this.cells.set(ck, list);
    }
    list.push(nodeKey);
  }

  getNearby(pt: Point, searchRadiusPx = GRID_CELL_SIZE * 2): string[] {
    const minCx = Math.floor((pt.x - searchRadiusPx) / GRID_CELL_SIZE);
    const maxCx = Math.floor((pt.x + searchRadiusPx) / GRID_CELL_SIZE);
    const minCy = Math.floor((pt.y - searchRadiusPx) / GRID_CELL_SIZE);
    const maxCy = Math.floor((pt.y + searchRadiusPx) / GRID_CELL_SIZE);

    const result: string[] = [];
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cy = minCy; cy <= maxCy; cy++) {
        const bucket = this.cells.get(`${cx}:${cy}`);
        if (bucket) {
          for (let i = 0; i < bucket.length; i++) {
            result.push(bucket[i]);
          }
        }
      }
    }
    return result;
  }
}

interface CachedGraph {
  roadsRef: RoadFeature[];
  adjList: Map<string, GraphEdge[]>;
  nodeCoords: Map<string, Point>;
  nodeKeys: string[];
  spatialGrid: SpatialGrid;
}

let graphCache: CachedGraph | null = null;

function coordToKey(p: Point): string {
  return `${Math.round(p.x)}_${Math.round(p.y)}`;
}

// Road ends closer than this to another road are joined to it (metres)
const JUNCTION_SNAP_M = 8;
const SEG_CELL = 200;

interface Segment {
  a: Point;
  b: Point;
  street: string;
  bridge: boolean;
  isStart: boolean; // first segment of its road
  isEnd: boolean; // last segment of its road
  cuts: number[]; // positions (0..1) where other roads meet this segment
}

/**
 * Finds where roads meet. Map roads rarely share exact vertices (OSM simplification drops
 * junction nodes, GM strokes are drawn freehand), so segments are split at crossings and
 * road ends near another road are joined to it. A bridge does not connect to roads it passes over.
 */
function findJunctions(segs: Segment[]): Array<[Point, Point]> {
  // Grid of segments by padded bounding box. Numeric cell keys; each pair is tested only in
  // the cell holding the top-left corner of the overlap of their boxes, so no pair set is needed.
  const cells = new Map<number, number[]>();
  const minCx = new Int32Array(segs.length);
  const minCy = new Int32Array(segs.length);
  // Padded bounding boxes: cheap reject before the intersection maths
  const box = new Float64Array(segs.length * 4);
  const cellKey = (cx: number, cy: number) => (cx + 32768) * 65536 + (cy + 32768);
  segs.forEach((s, i) => {
    const x0 = Math.floor((Math.min(s.a.x, s.b.x) - JUNCTION_SNAP_M) / SEG_CELL);
    const x1 = Math.floor((Math.max(s.a.x, s.b.x) + JUNCTION_SNAP_M) / SEG_CELL);
    const y0 = Math.floor((Math.min(s.a.y, s.b.y) - JUNCTION_SNAP_M) / SEG_CELL);
    const y1 = Math.floor((Math.max(s.a.y, s.b.y) + JUNCTION_SNAP_M) / SEG_CELL);
    minCx[i] = x0;
    minCy[i] = y0;
    box[i * 4] = Math.min(s.a.x, s.b.x) - JUNCTION_SNAP_M;
    box[i * 4 + 1] = Math.min(s.a.y, s.b.y) - JUNCTION_SNAP_M;
    box[i * 4 + 2] = Math.max(s.a.x, s.b.x) + JUNCTION_SNAP_M;
    box[i * 4 + 3] = Math.max(s.a.y, s.b.y) + JUNCTION_SNAP_M;
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const k = cellKey(cx, cy);
        const list = cells.get(k);
        if (list) list.push(i);
        else cells.set(k, [i]);
      }
    }
  });

  const links: Array<[Point, Point]> = [];
  // Joins an end point of segment `from` to the closest point of segment `to`
  const snapEnd = (p: Point, fromBridge: boolean, to: Segment) => {
    if (to.bridge && !fromBridge) return;
    const dx = to.b.x - to.a.x;
    const dy = to.b.y - to.a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return;
    const t = Math.max(
      0,
      Math.min(1, ((p.x - to.a.x) * dx + (p.y - to.a.y) * dy) / len2),
    );
    const q = { x: to.a.x + dx * t, y: to.a.y + dy * t };
    if (Math.hypot(q.x - p.x, q.y - p.y) > JUNCTION_SNAP_M) return;
    to.cuts.push(t);
    links.push([p, q]);
  };

  for (const [key, list] of cells) {
    for (let li = 0; li < list.length; li++) {
      for (let lj = li + 1; lj < list.length; lj++) {
        const i = list[li];
        const j = list[lj];
        if (
          box[i * 4] > box[j * 4 + 2] ||
          box[j * 4] > box[i * 4 + 2] ||
          box[i * 4 + 1] > box[j * 4 + 3] ||
          box[j * 4 + 1] > box[i * 4 + 3]
        )
          continue;
        if (cellKey(Math.max(minCx[i], minCx[j]), Math.max(minCy[i], minCy[j])) !== key) continue;
        const s = segs[i];
        const o = segs[j];

        // Proper crossing (a bridge passing over a road is not a junction)
        if (s.bridge === o.bridge) {
          const rx = s.b.x - s.a.x;
          const ry = s.b.y - s.a.y;
          const qx = o.b.x - o.a.x;
          const qy = o.b.y - o.a.y;
          const den = rx * qy - ry * qx;
          if (den !== 0) {
            const t = ((o.a.x - s.a.x) * qy - (o.a.y - s.a.y) * qx) / den;
            const u = ((o.a.x - s.a.x) * ry - (o.a.y - s.a.y) * rx) / den;
            if (t > 0 && t < 1 && u > 0 && u < 1) {
              s.cuts.push(t);
              o.cuts.push(u);
            }
          }
        }

        // Road ends that stop at (or just short of) another road
        if (s.isStart) snapEnd(s.a, s.bridge, o);
        if (s.isEnd) snapEnd(s.b, s.bridge, o);
        if (o.isStart) snapEnd(o.a, o.bridge, s);
        if (o.isEnd) snapEnd(o.b, o.bridge, s);
      }
    }
  }
  return links;
}

/**
 * Xây dựng đồ thị giao thông từ các trục đường Vector (Được Cache tối ưu + Spatial Grid Index)
 */
export function buildRoadGraph(roads: RoadFeature[]): CachedGraph {
  if (graphCache && graphCache.roadsRef === roads) {
    return graphCache;
  }

  const adjList = new Map<string, GraphEdge[]>();
  const nodeCoords = new Map<string, Point>();
  const spatialGrid = new SpatialGrid();

  const addNode = (p: Point): string => {
    const k = coordToKey(p);
    if (!nodeCoords.has(k))
      nodeCoords.set(k, { x: Math.round(p.x), y: Math.round(p.y) });
    return k;
  };
  const addEdge = (p1: Point, p2: Point, streetName: string) => {
    const k1 = addNode(p1);
    const k2 = addNode(p2);
    if (k1 === k2) return;
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    let edges1 = adjList.get(k1);
    if (!edges1) adjList.set(k1, (edges1 = []));
    edges1.push({ to: k2, weight: dist, streetName });
    let edges2 = adjList.get(k2);
    if (!edges2) adjList.set(k2, (edges2 = []));
    edges2.push({ to: k1, weight: dist, streetName });
  };

  const segs: Segment[] = [];
  for (const road of roads) {
    const pts = road.points;
    if (!pts || pts.length < 2) continue;
    const street = road.name || "Đường nội bộ";
    for (let i = 0; i < pts.length - 1; i++) {
      segs.push({
        a: pts[i],
        b: pts[i + 1],
        street,
        bridge: Boolean(road.isBridge),
        cuts: [],
        isStart: i === 0,
        isEnd: i === pts.length - 2,
      });
    }
  }

  const links = findJunctions(segs);

  // Split every segment at the junctions found on it
  for (const s of segs) {
    const ts = [0, ...s.cuts.sort((x, y) => x - y), 1];
    let prev = s.a;
    for (let i = 1; i < ts.length; i++) {
      const t = ts[i];
      const p = {
        x: s.a.x + (s.b.x - s.a.x) * t,
        y: s.a.y + (s.b.y - s.a.y) * t,
      };
      addEdge(prev, p, s.street);
      prev = p;
    }
  }
  for (const [p, q] of links) addEdge(p, q, "Đường nội bộ");

  // Snap only onto the largest connected network, so every route can be found
  const component = new Map<string, number>();
  let largestId = -1;
  let largestSize = 0;
  for (const start of nodeCoords.keys()) {
    if (component.has(start)) continue;
    const id = component.size;
    const stack = [start];
    component.set(start, id);
    let size = 0;
    while (stack.length > 0) {
      const u = stack.pop()!;
      size++;
      for (const e of adjList.get(u) || []) {
        if (!component.has(e.to)) {
          component.set(e.to, id);
          stack.push(e.to);
        }
      }
    }
    if (size > largestSize) {
      largestSize = size;
      largestId = id;
    }
  }
  const nodeKeys: string[] = [];
  for (const [k, pt] of nodeCoords) {
    if (component.get(k) !== largestId) continue;
    nodeKeys.push(k);
    spatialGrid.insert(k, pt);
  }
  graphCache = { roadsRef: roads, adjList, nodeCoords, nodeKeys, spatialGrid };
  return graphCache;
}

/**
 * Bắt dính (Snap) một điểm bất kỳ vào nút giao / tim đường gần nhất trên mạng lưới
 * Sử dụng Spatial Grid để tìm kiếm theo bucket O(1) thay vì O(N) toàn bộ đồ thị
 */
export function snapToNearestRoadNode(
  pt: Point,
  graph: CachedGraph,
): { nodeKey: string; coord: Point; distPx: number } {
  let bestKey = "";
  let bestDistSq = Infinity;

  // 1. Tìm trong bucket lân cận trước
  let candidateKeys = graph.spatialGrid?.getNearby(pt, 300) || [];
  if (candidateKeys.length === 0) {
    // Nếu điểm nằm ngoài khu vực mật độ đường sá cao, mở rộng bán kính
    candidateKeys = graph.spatialGrid?.getNearby(pt, 800) || [];
  }
  // Fallback toàn bộ nếu vẫn không thấy
  if (candidateKeys.length === 0) {
    candidateKeys = graph.nodeKeys;
  }

  for (const key of candidateKeys) {
    const coord = graph.nodeCoords.get(key);
    if (!coord) continue;
    const dx = coord.x - pt.x;
    const dy = coord.y - pt.y;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestKey = key;
    }
  }

  const coord = bestKey ? graph.nodeCoords.get(bestKey)! : pt;
  return {
    nodeKey: bestKey,
    coord,
    distPx: Math.sqrt(bestDistSq),
  };
}

// Simple MinHeap Priority Queue for Dijkstra
class MinPriorityQueue {
  private heap: { node: string; priority: number }[] = [];

  push(node: string, priority: number) {
    this.heap.push({ node, priority });
    this.bubbleUp(this.heap.length - 1);
  }

  pop(): { node: string; priority: number } | undefined {
    if (this.heap.length === 0) return undefined;
    const top = this.heap[0];
    const bottom = this.heap.pop()!;
    if (this.heap.length > 0) {
      this.heap[0] = bottom;
      this.sinkDown(0);
    }
    return top;
  }

  get size(): number {
    return this.heap.length;
  }

  private bubbleUp(index: number) {
    const element = this.heap[index];
    while (index > 0) {
      const parentIdx = (index - 1) >> 1;
      const parent = this.heap[parentIdx];
      if (element.priority >= parent.priority) break;
      this.heap[index] = parent;
      this.heap[parentIdx] = element;
      index = parentIdx;
    }
  }

  private sinkDown(index: number) {
    const length = this.heap.length;
    const element = this.heap[index];
    while (true) {
      const leftChildIdx = (index << 1) + 1;
      const rightChildIdx = leftChildIdx + 1;
      let swapIdx: number | null = null;

      if (leftChildIdx < length) {
        if (this.heap[leftChildIdx].priority < element.priority) {
          swapIdx = leftChildIdx;
        }
      }

      if (rightChildIdx < length) {
        if (
          (swapIdx === null &&
            this.heap[rightChildIdx].priority < element.priority) ||
          (swapIdx !== null &&
            this.heap[rightChildIdx].priority <
              this.heap[leftChildIdx].priority)
        ) {
          swapIdx = rightChildIdx;
        }
      }

      if (swapIdx === null) break;
      this.heap[index] = this.heap[swapIdx];
      this.heap[swapIdx] = element;
      index = swapIdx;
    }
  }
}

/**
 * Thuật toán Dijkstra tìm đường ngắn nhất trên đồ thị đường sá
 */
export function findShortestPathDijkstra(
  startNode: string,
  endNode: string,
  graph: CachedGraph,
): { pathKeys: string[]; totalPx: number; streets: string[] } {
  if (startNode === endNode) {
    return { pathKeys: [startNode], totalPx: 0, streets: [] };
  }

  const distances = new Map<string, number>();
  const previous = new Map<string, { node: string; street: string }>();
  const visited = new Set<string>();
  const pq = new MinPriorityQueue();

  distances.set(startNode, 0);
  pq.push(startNode, 0);

  while (pq.size > 0) {
    const current = pq.pop()!;
    const u = current.node;

    if (u === endNode) break;
    if (visited.has(u)) continue;
    visited.add(u);

    const edges = graph.adjList.get(u) || [];
    const curDist = distances.get(u)!;

    for (const edge of edges) {
      if (visited.has(edge.to)) continue;
      const newDist = curDist + edge.weight;
      const oldDist = distances.get(edge.to) ?? Infinity;

      if (newDist < oldDist) {
        distances.set(edge.to, newDist);
        previous.set(edge.to, { node: u, street: edge.streetName });
        pq.push(edge.to, newDist);
      }
    }
  }

  if (!previous.has(endNode) && startNode !== endNode) {
    return { pathKeys: [startNode, endNode], totalPx: 0, streets: [] };
  }

  const pathKeys: string[] = [];
  const streets: string[] = [];
  let curr: string | undefined = endNode;

  while (curr && curr !== startNode) {
    pathKeys.unshift(curr);
    const prevEntry = previous.get(curr);
    if (prevEntry) {
      if (prevEntry.street && !streets.includes(prevEntry.street)) {
        streets.unshift(prevEntry.street);
      }
      curr = prevEntry.node;
    } else {
      break;
    }
  }
  pathKeys.unshift(startNode);

  const totalPx = distances.get(endNode) || 0;
  return { pathKeys, totalPx, streets };
}

/**
 * Hàm tính toán chỉ đường chính xác kết nối với Map Studio Vector Data
 */
export function calculateVectorRoute(
  origin: CaseLocation,
  destination: CaseLocation,
  mapData: MapVectorData | null,
  mode: TransportMode = "motorbike",
): RouteResult {
  // 1. Kiểm tra nếu có dữ liệu đường sá thật từ Vector Map
  if (mapData && mapData.roads && mapData.roads.length > 0) {
    const graph = buildRoadGraph(mapData.roads);
    const snapStart = snapToNearestRoadNode(
      { x: origin.x, y: origin.y },
      graph,
    );
    const snapEnd = snapToNearestRoadNode(
      { x: destination.x, y: destination.y },
      graph,
    );

    const { pathKeys, totalPx, streets } = findShortestPathDijkstra(
      snapStart.nodeKey,
      snapEnd.nodeKey,
      graph,
    );

    // Xây dựng danh sách tọa độ Polyline
    const points: Point[] = [{ x: origin.x, y: origin.y }];
    for (const key of pathKeys) {
      const coord = graph.nodeCoords.get(key);
      if (coord) {
        points.push(coord);
      }
    }
    points.push({ x: destination.x, y: destination.y });

    // Tính khoảng cách thực tế (km)
    const extraDistPx = snapStart.distPx + snapEnd.distPx;
    const routeDistancePx =
      totalPx > 0
        ? totalPx + extraDistPx
        : Math.hypot(destination.x - origin.x, destination.y - origin.y);
    const distanceKm = Math.max(
      0.1,
      Number((routeDistancePx * KM_PER_PIXEL).toFixed(1)),
    );

    // Vận tốc thực tế theo phương tiện
    let speedKmH = 30;
    if (mode === "walk") speedKmH = 4.8;
    else if (mode === "car") speedKmH = distanceKm > 10 ? 42 : 28;
    else speedKmH = distanceKm > 10 ? 38 : 30; // Xe máy

    const durationMinutes = Math.max(
      1,
      Math.round((distanceKm / speedKmH) * 60),
    );
    const distanceText =
      distanceKm < 1
        ? `${Math.round(distanceKm * 1000)} m`
        : `${distanceKm.toFixed(1)} km`;
    const durationText =
      durationMinutes < 60
        ? `${durationMinutes} phút`
        : `${Math.floor(durationMinutes / 60)} giờ ${durationMinutes % 60} phút`;

    // Tọa độ GPS tương ứng
    const latLngs: [number, number][] = points.map((p) =>
      canvasXYToLatLng(p.x, p.y),
    );

    // Tên các trục đường chính đi qua
    const topStreets = streets
      .filter((s) => s && s !== "Đường nội bộ")
      .slice(0, 3);
    const viaRoute =
      topStreets.length > 0
        ? `Qua ${topStreets.join(" - ")}`
        : "Qua các trục đường chính";

    // Danh sách các bước chỉ đường GPS
    const steps: RouteStep[] = [
      {
        instruction: `Xuất phát từ ${origin.name}`,
        distance: `${Math.round(snapStart.distPx * METERS_PER_PIXEL)} m`,
        iconType: "straight",
        subInstruction: "Tiến vào trục đường lớn gần nhất",
      },
    ];

    for (let i = 0; i < topStreets.length; i++) {
      steps.push({
        instruction: `Đi theo ${topStreets[i]}`,
        distance: `${(distanceKm / (topStreets.length || 1)).toFixed(1)} km`,
        iconType: i % 2 === 0 ? "turn-right" : "turn-left",
        subInstruction: "Đi thẳng theo chỉ dẫn",
      });
    }

    steps.push({
      instruction: `Đến điểm hẹn ${destination.name}`,
      distance: "0 m",
      iconType: "arrive",
      subInstruction: destination.address || "Điểm đến ở bên phải bạn",
    });

    return {
      origin,
      destination,
      mode,
      distanceKm,
      distanceText,
      durationMinutes,
      durationText,
      trafficStatus: "good",
      viaRoute,
      points,
      latLngs,
      steps,
    };
  }

  // Fallback direct geometry
  const dx = destination.x - origin.x;
  const dy = destination.y - origin.y;
  const directDistPx = Math.hypot(dx, dy);
  const distanceKm = Math.max(
    0.1,
    Number((directDistPx * KM_PER_PIXEL).toFixed(1)),
  );
  const durationMinutes = Math.max(1, Math.round((distanceKm / 30) * 60));

  return {
    origin,
    destination,
    mode,
    distanceKm,
    distanceText: `${distanceKm.toFixed(1)} km`,
    durationMinutes,
    durationText: `${durationMinutes} phút`,
    trafficStatus: "good",
    viaRoute: "Đường chim bay",
    points: [
      { x: origin.x, y: origin.y },
      { x: destination.x, y: destination.y },
    ],
    latLngs: [
      canvasXYToLatLng(origin.x, origin.y),
      canvasXYToLatLng(destination.x, destination.y),
    ],
    steps: [],
  };
}
