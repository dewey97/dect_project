// Build the world map base layer from OpenStreetMap (Hanoi geometry, re-oriented for the fictional city).
// usage: node scripts/ops/osm-import-map.mjs [out.json]
// Map space: 1 unit = 1 m, origin (0,0) = crime scene; x right, y down. Story km (kx, ky) = map (kx*1000, -ky*1000).
import { existsSync, readFileSync, writeFileSync } from "fs";

const ORIGIN = { lat: 21.04, lng: 105.851 }; // west foot of Long Bien bridge, river dyke by the railway
const ROTATION_DEG = 75.7; // clockwise; turns the local Red River axis (159 deg) onto the story's river line (55 deg)
// Map-space extent in metres (story extent plus margin, extended south)
const EXTENT = { minX: -9600, maxX: 14300, minY: -9850, maxY: 16000 };
const CORE_RADIUS_M = 2500; // every street, named alley, park path
const MID_RADIUS_M = 4500; // named residential streets and up
const CACHE_DIR = process.env.OSM_CACHE_DIR; // optional: reuse raw Overpass responses while tuning

const M_PER_DEG_LAT = 110574;
const M_PER_DEG_LNG = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);
const TH = (ROTATION_DEG * Math.PI) / 180;
const COS = Math.cos(TH);
const SIN = Math.sin(TH);

function geoToMap(lat, lng) {
  const e = (lng - ORIGIN.lng) * M_PER_DEG_LNG;
  const n = (lat - ORIGIN.lat) * M_PER_DEG_LAT;
  return { x: Math.round(e * COS + n * SIN), y: Math.round(-(n * COS - e * SIN)) };
}
function mapToGeo(x, y) {
  const e2 = x, n2 = -y;
  const e = e2 * COS - n2 * SIN;
  const n = n2 * COS + e2 * SIN;
  return { lat: ORIGIN.lat + n / M_PER_DEG_LAT, lng: ORIGIN.lng + e / M_PER_DEG_LNG };
}
function geoBox(corners) {
  const g = corners.map(([x, y]) => mapToGeo(x, y));
  const r = (v) => v.toFixed(5);
  return `${r(Math.min(...g.map((p) => p.lat)))},${r(Math.min(...g.map((p) => p.lng)))},${r(Math.max(...g.map((p) => p.lat)))},${r(Math.max(...g.map((p) => p.lng)))}`;
}
const squareBox = (rad) => geoBox([[-rad, -rad], [rad, -rad], [rad, rad], [-rad, rad]]);
const E = EXTENT;
const outerBox = geoBox([[E.minX, E.minY], [E.maxX, E.minY], [E.maxX, E.maxY], [E.minX, E.maxY]]);

const GREEN_LEISURE = "park|garden|pitch|playground|recreation_ground";
const GREEN_LANDUSE = "grass|recreation_ground|forest|meadow|village_green|cemetery|orchard";
const areaQuery = (bb) => `
way["natural"~"^(water|wood|scrub|wetland)$"](${bb});relation["natural"~"^(water|wood)$"](${bb});
way["water"](${bb});way["waterway"~"^(river|canal|stream)$"](${bb});
way["leisure"~"^(${GREEN_LEISURE})$"](${bb});relation["leisure"~"^(park|garden)$"](${bb});
way["landuse"~"^(${GREEN_LANDUSE})$"](${bb});`;

const TIERS = [
  {
    name: "core",
    tolerance: 2,
    query: (bb) => `way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|footway|service)(_link)?$"](${bb});${areaQuery(bb)}`,
    box: squareBox(CORE_RADIUS_M),
  },
  {
    name: "mid",
    tolerance: 3,
    query: (bb) => `way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street)(_link)?$"](${bb});${areaQuery(bb)}`,
    box: squareBox(MID_RADIUS_M),
    minAreaM2: 1500,
    namedStreetsOnly: true,
  },
  {
    name: "outer",
    tolerance: 6,
    query: (bb) => `way["highway"~"^(motorway|trunk|primary|secondary|tertiary)(_link)?$"](${bb});way["railway"~"^(rail|light_rail|subway|narrow_gauge)$"](${bb});
way["natural"="water"](${bb});relation["natural"="water"](${bb});way["waterway"~"^(river|canal)$"](${bb});
way["leisure"="park"](${bb});relation["leisure"="park"](${bb});way["natural"="wood"](${bb});`,
    box: outerBox,
    minAreaM2: 20000,
  },
];

const ENDPOINTS = [
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

async function overpass(body) {
  const query = `[out:json][timeout:300];(${body});out geom;`;
  for (let attempt = 0; attempt < 8; attempt++) {
    for (const url of ENDPOINTS) {
      const host = new URL(url).hostname;
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "MapStudioImporter/1.0" },
          body: `data=${encodeURIComponent(query)}`,
        });
        const text = await res.text();
        try {
          const data = JSON.parse(text);
          if (data.elements?.length) return data.elements;
          console.log(`  ${host}: empty ${data.remark || ""}`);
        } catch {
          const msg = text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").match(/(runtime error|rate_limited|timeout)[^.]*/i);
          console.log(`  ${host}: HTTP ${res.status} ${msg ? msg[0].slice(0, 100) : ""}`);
        }
      } catch (err) {
        console.log(`  ${host}: ${err.message}`);
      }
    }
    await new Promise((r) => setTimeout(r, 30000));
  }
  throw new Error("All Overpass endpoints failed");
}

// Outer area is large: split into a grid so each request stays small
async function fetchTier(tier) {
  const cache = CACHE_DIR && `${CACHE_DIR}/osm-${tier.name}-${tier.box}.json`;
  if (cache && existsSync(cache)) return JSON.parse(readFileSync(cache, "utf-8"));
  const els = await fetchTierRemote(tier);
  if (cache) writeFileSync(cache, JSON.stringify(els));
  return els;
}

async function fetchTierRemote(tier) {
  if (tier.name !== "outer") return overpass(tier.query(tier.box));
  const [s, w, n, e] = tier.box.split(",").map(Number);
  const els = [];
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      const bb = [s + ((n - s) * i) / 2, w + ((e - w) * j) / 2, s + ((n - s) * (i + 1)) / 2, w + ((e - w) * (j + 1)) / 2].map((v) => v.toFixed(5)).join(",");
      console.log(`  outer tile ${i}${j}`);
      els.push(...(await overpass(tier.query(bb))));
    }
  return els;
}

const geom = (g) => (g || []).filter(Boolean).map((p) => geoToMap(p.lat, p.lon));
const same = (a, b) => a.x === b.x && a.y === b.y;
const isClosed = (pts) => pts.length > 3 && same(pts[0], pts[pts.length - 1]);
const area = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a.x * b.y - b.x * a.y; }, 0)) / 2;

// Join lines sharing endpoints (multipolygon rings, or same-name road pieces)
function stitch(lines, closeRings) {
  const pool = lines.map((l) => [...l]);
  const out = [];
  while (pool.length) {
    let cur = pool.shift();
    let grew = true;
    while (grew && !(closeRings && isClosed(cur))) {
      grew = false;
      for (let i = 0; i < pool.length; i++) {
        const l = pool[i];
        const end = cur[cur.length - 1];
        if (same(end, l[0])) cur = [...cur, ...l.slice(1)];
        else if (same(end, l[l.length - 1])) cur = [...cur, ...[...l].reverse().slice(1)];
        else if (same(cur[0], l[l.length - 1])) cur = [...l, ...cur.slice(1)];
        else if (same(cur[0], l[0])) cur = [...[...l].reverse(), ...cur.slice(1)];
        else continue;
        pool.splice(i, 1);
        grew = true;
        break;
      }
    }
    out.push(cur);
  }
  return out;
}

const ROAD = {
  motorway: ["highway", 20, "#FDE68A", "#D97706", 3, 15],
  trunk: ["highway", 18, "#FDE68A", "#D97706", 3, 15],
  primary: ["highway", 16, "#FFFFFF", "#94A3B8", 3, 14],
  secondary: ["avenue", 12, "#FFFFFF", "#B8CBD8", 2, 13],
  tertiary: ["avenue", 10, "#FFFFFF", "#B8CBD8", 2, 12],
  unclassified: ["street", 7, "#FFFFFF", "#CBD5E1", 1.5, 11],
  residential: ["street", 7, "#FFFFFF", "#CBD5E1", 1.5, 11],
  living_street: ["street", 6, "#FFFFFF", "#CBD5E1", 1.5, 11],
  pedestrian: ["alley", 5, "#FEF3C7", "#D4A574", 1, 10],
  footway: ["alley", 3, "#F0FDF4", "#86EFAC", 1, 9],
  service: ["alley", 4, "#F8FAFC", "#E2E8F0", 1, 9],
};

// [fillColor, strokeColor, opacity, zIndex]
function greenStyle(t) {
  if (t.natural === "wood" || t.landuse === "forest" || t.landuse === "orchard") return ["#A3D9A5", "#6BBF73", 0.85, 3];
  if (t.natural === "scrub" || t.natural === "wetland") return ["#C5E5B4", "#9CCB8A", 0.8, 3];
  if (t.leisure === "pitch" || t.leisure === "playground") return ["#B7E4C0", "#7CC98F", 0.85, 4];
  if (t.landuse === "cemetery") return ["#D1E7D0", "#A3C9A1", 0.8, 3];
  if (t.leisure === "park" || t.leisure === "garden" || t.leisure === "recreation_ground") return ["#BBF7D0", "#4ADE80", 0.75, 3];
  return ["#D3F0CF", "#A7D8A0", 0.75, 3];
}
const isWaterArea = (t) => t.natural === "water" || !!t.water;
const isGreen = (t) =>
  new RegExp(`^(${GREEN_LEISURE})$`).test(t.leisure || "") ||
  new RegExp(`^(${GREEN_LANDUSE})$`).test(t.landuse || "") ||
  /^(wood|scrub|wetland)$/.test(t.natural || "");

const seen = new Set();
const roadPieces = new Map(); // name|style -> { style, lines, tolerance }
const out = { water: [], zones: [], buildings: [], roads: [], railways: [], pois: [], labels: [], backgroundColor: "#F4F6F8" };
let unnamedRoad = 0;

function addArea(id, tags, ring, tier) {
  let pts = same(ring[0], ring[ring.length - 1]) ? ring.slice(0, -1) : ring;
  pts = clipPolygon(pts);
  if (pts.length < 3) return;
  const a = area(pts);
  if (a < (tier.minAreaM2 ?? 200)) return;
  pts = simplify([...pts, pts[0]], tier.tolerance).slice(0, -1);
  if (pts.length < 3) return;
  if (isWaterArea(tags)) {
    out.water.push({ id: `water-osm-${id}`, name: tags.name || "", type: "lake", points: pts, closed: true, color: "#76C3E8", opacity: 1, smooth: true, zIndex: 2 });
  } else if (isGreen(tags)) {
    const [fillColor, strokeColor, opacity, zIndex] = greenStyle(tags);
    out.zones.push({ id: `zone-osm-${id}`, name: tags.name || "", category: "park", points: pts, fillColor, strokeColor, strokeWidth: 1, opacity, zIndex });
  }
}

function addLines(list, make, tolerance) {
  for (const pts of list.flatMap(clipLine)) {
    const s = simplify(pts, tolerance);
    if (s.length >= 2) make(s);
  }
}

function processElements(elements, tier) {
  for (const el of elements) {
    const key = `${el.type}/${el.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const t = el.tags || {};
    if (el.type === "relation") {
      const outers = (el.members || []).filter((m) => m.type === "way" && m.role !== "inner").map((m) => geom(m.geometry)).filter((g) => g.length >= 2);
      stitch(outers, true).forEach((ring, i) => ring.length >= 4 && addArea(`rel-${el.id}-${i}`, t, ring, tier));
      continue;
    }
    const pts = geom(el.geometry);
    if (pts.length < 2) continue;
    const hw = t.highway?.replace("_link", "");
    if (hw && ROAD[hw]) {
      if (t.area === "yes") continue;
      if (tier.name === "core" && !t.name && (hw === "service" || hw === "footway")) {
        // unnamed driveways and sidewalks: keep only paths inside parks (checked after parks are known)
        if (hw === "service") continue;
        out._footways ??= [];
        out._footways.push(pts);
        continue;
      }
      if (tier.namedStreetsOnly && !t.name && ROAD[hw][0] === "street") continue;
      const bridge = t.bridge === "yes";
      const k = `${t.name || `#${unnamedRoad++}`}|${hw}|${bridge}`;
      if (!roadPieces.has(k)) roadPieces.set(k, { hw, bridge, name: t.name || "", lines: [], tolerance: tier.tolerance, id: el.id });
      roadPieces.get(k).lines.push(pts);
    } else if (t.railway) {
      if (t.tunnel === "yes" || (t.layer ?? "").startsWith("-")) continue;
      addLines([pts], (p) => out.railways.push({ id: `rail-osm-${el.id}-${out.railways.length}`, name: t.name || "", points: p, width: t.railway === "rail" ? 6 : 5, color: t.railway === "rail" ? "#475569" : "#7C3AED", sleeperSpacing: 10, smooth: true, zIndex: 16 }), tier.tolerance);
    } else if (t.waterway) {
      const river = t.waterway === "river";
      addLines([pts], (p) => out.water.push({ id: `water-osm-${el.id}-${out.water.length}`, name: t.name || "", type: "river", points: p, closed: false, width: river ? 60 : t.waterway === "canal" ? 14 : 8, color: "#76C3E8", opacity: 1, smooth: true, zIndex: 2 }), tier.tolerance);
    } else if (isClosed(pts)) {
      addArea(`${el.id}`, t, pts, tier);
    }
  }
}

// --- clipping to EXTENT ---
const B = EXTENT;
const inside = (p) => p.x >= B.minX && p.x <= B.maxX && p.y >= B.minY && p.y <= B.maxY;
const lerpX = (a, b, x) => ({ x, y: a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y) });
const lerpY = (a, b, y) => ({ x: a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x), y });
function clipPolygon(pts) {
  if (pts.every(inside)) return pts;
  const edges = [
    [(p) => p.x >= B.minX, (a, b) => lerpX(a, b, B.minX)],
    [(p) => p.x <= B.maxX, (a, b) => lerpX(a, b, B.maxX)],
    [(p) => p.y >= B.minY, (a, b) => lerpY(a, b, B.minY)],
    [(p) => p.y <= B.maxY, (a, b) => lerpY(a, b, B.maxY)],
  ];
  let res = pts;
  for (const [isIn, cut] of edges) {
    const input = res;
    res = [];
    for (let i = 0; i < input.length; i++) {
      const cur = input[i], prev = input[(i + input.length - 1) % input.length];
      if (isIn(cur)) { if (!isIn(prev)) res.push(cut(prev, cur)); res.push(cur); }
      else if (isIn(prev)) res.push(cut(prev, cur));
    }
    if (!res.length) break;
  }
  return res.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }));
}
function clipSegment(a, b) {
  let t0 = 0, t1 = 1;
  const dx = b.x - a.x, dy = b.y - a.y;
  for (const [p, q] of [[-dx, a.x - B.minX], [dx, B.maxX - a.x], [-dy, a.y - B.minY], [dy, B.maxY - a.y]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  const at = (t) => ({ x: Math.round(a.x + t * dx), y: Math.round(a.y + t * dy) });
  return [at(t0), at(t1), t0 > 0, t1 < 1];
}
function clipLine(pts) {
  if (pts.every(inside)) return [pts];
  const pieces = [];
  let cur = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const seg = clipSegment(pts[i], pts[i + 1]);
    if (!seg) { if (cur.length >= 2) pieces.push(cur); cur = []; continue; }
    const [s, e, late, early] = seg;
    if (late || !cur.length) { if (cur.length >= 2) pieces.push(cur); cur = [s]; }
    cur.push(e);
    if (early) { pieces.push(cur); cur = []; }
  }
  if (cur.length >= 2) pieces.push(cur);
  return pieces;
}

// --- Douglas-Peucker ---
function distToSeg(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  if (!l2) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
function simplify(pts, tol) {
  if (pts.length <= 2) return pts;
  let max = 0, idx = 0;
  for (let i = 1; i < pts.length - 1; i++) { const d = distToSeg(pts[i], pts[0], pts[pts.length - 1]); if (d > max) { max = d; idx = i; } }
  if (max <= tol) return [pts[0], pts[pts.length - 1]];
  return [...simplify(pts.slice(0, idx + 1), tol).slice(0, -1), ...simplify(pts.slice(idx), tol)];
}
const pip = (pt, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > pt.y) !== (b.y > pt.y) && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
};

for (const tier of TIERS) {
  console.log(`tier ${tier.name} bbox ${tier.box}`);
  const els = await fetchTier(tier);
  console.log(`  ${els.length} elements`);
  processElements(els, tier);
}

// Same-name pieces become one road: far fewer SVG nodes
let n = 0;
for (const r of roadPieces.values()) {
  const [type, width, color, casingColor, casingWidth, zIndex] = ROAD[r.hw];
  const lines = r.name ? stitch(r.lines, false) : r.lines;
  addLines(lines, (points) => out.roads.push({
    id: `road-osm-${r.id}-${n++}`, name: r.name, type: r.bridge ? "bridge" : type, points, width, color, casingColor, casingWidth, smooth: true, zIndex: r.bridge ? zIndex + 2 : zIndex,
  }), r.tolerance);
}
const parks = out.zones.filter((z) => area(z.points) >= 2000);
addLines((out._footways || []).filter((pts) => parks.some((z) => pip(pts[Math.floor(pts.length / 2)], z.points))), (points) => out.roads.push({
  id: `road-osm-path-${n++}`, name: "", type: "alley", points, width: 3, color: "#F0FDF4", casingColor: "#86EFAC", casingWidth: 1, smooth: true, zIndex: 9,
}), 2);
delete out._footways;

const byType = {};
for (const r of out.roads) byType[r.type] = (byType[r.type] || 0) + 1;
const json = JSON.stringify(out);
console.log({ roads: out.roads.length, byType, railways: out.railways.length, water: out.water.length, zones: out.zones.length, KB: Math.round(json.length / 1024) });
writeFileSync(process.argv[2] || "data/maps/world_vector_map.base.json", json);
