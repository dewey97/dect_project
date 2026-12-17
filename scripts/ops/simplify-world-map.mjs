#!/usr/bin/env node
/**
 * scripts/ops/simplify-world-map.mjs
 *
 * One-off cleanup of the shared world map (map_vectors, id 'world'):
 *   1. Merge road fragments that share name, style and an endpoint into one polyline
 *      (the OSM import split streets into many 2-point pieces).
 *   2. Simplify every line and shape with Douglas-Peucker at 1 canvas px.
 *
 * Reads the live row from Supabase, writes a backup to .tmp/, prints stats.
 * Nothing is written to the database without --apply.
 *
 * Usage (from project root):
 *   node --env-file-if-exists=.env --env-file-if-exists=.env.local scripts/ops/simplify-world-map.mjs
 *   ...same... --apply     # write to Supabase and data/maps/world_vector_map.json
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { simplifyPolyline } from "../../lib/maps/simplify-polyline.ts";

const APPLY = process.argv.includes("--apply");
const TOLERANCE = 1;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY");
const supabase = createClient(url, key, { auth: { persistSession: false } });

const { data: row, error } = await supabase
  .from("map_vectors")
  .select("data")
  .eq("id", "world")
  .single();
if (error) throw new Error(error.message);
const map = row.data;

fs.mkdirSync(".tmp", { recursive: true });
const backupPath = path.join(".tmp", `world_vector_map.backup-${Date.now()}.json`);
fs.writeFileSync(backupPath, JSON.stringify(map));

const pointKey = (p) => `${Math.round(p.x * 2)},${Math.round(p.y * 2)}`;
const countPoints = (features) => features.reduce((n, f) => n + f.points.length, 0);

// 1. Merge road fragments: same look + name, chained end-to-start
function mergeRoads(roads) {
  const groups = new Map();
  for (const road of roads) {
    const k = [road.name, road.type, road.width, road.color, road.casingColor,
      road.casingWidth, !!road.isBridge, !!road.dashed, road.zIndex].join("|");
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push({ ...road, points: [...road.points] });
  }

  const merged = [];
  for (const group of groups.values()) {
    let changed = true;
    while (changed) {
      changed = false;
      // index endpoints for this pass
      const byEnd = new Map();
      group.forEach((r, i) => {
        for (const end of [r.points[0], r.points[r.points.length - 1]]) {
          const k = pointKey(end);
          if (!byEnd.has(k)) byEnd.set(k, []);
          byEnd.get(k).push(i);
        }
      });
      for (let i = 0; i < group.length && !changed; i++) {
        const a = group[i];
        const tail = pointKey(a.points[a.points.length - 1]);
        const head = pointKey(a.points[0]);
        for (const [joinKey, atTail] of [[tail, true], [head, false]]) {
          const j = (byEnd.get(joinKey) || []).find((idx) => idx !== i);
          if (j === undefined) continue;
          const b = group[j];
          // orient b so it starts (atTail) or ends (!atTail) at the join point
          let bp = b.points;
          if (atTail && pointKey(bp[0]) !== joinKey) bp = [...bp].reverse();
          if (!atTail && pointKey(bp[bp.length - 1]) !== joinKey) bp = [...bp].reverse();
          a.points = atTail ? [...a.points, ...bp.slice(1)] : [...bp.slice(0, -1), ...a.points];
          a.smooth = a.smooth || b.smooth;
          group.splice(j, 1);
          changed = true;
          break;
        }
      }
    }
    merged.push(...group);
  }
  return merged;
}

const simplify = (features) =>
  features.map((f) => {
    const pts = simplifyPolyline(f.points, TOLERANCE, true);
    return { ...f, points: pts.length >= 2 ? pts : f.points };
  });

const before = {
  roads: map.roads.length,
  points: countPoints([...map.roads, ...map.water, ...map.zones, ...map.railways]),
};

const next = {
  ...map,
  roads: simplify(mergeRoads(map.roads)),
  water: simplify(map.water),
  zones: simplify(map.zones),
  railways: simplify(map.railways),
  updatedAt: new Date().toISOString(),
};

const after = {
  roads: next.roads.length,
  points: countPoints([...next.roads, ...next.water, ...next.zones, ...next.railways]),
};

console.log(`Backup: ${backupPath}`);
console.log(`Roads:    ${before.roads} -> ${after.roads}`);
console.log(`Vertices: ${before.points} -> ${after.points}`);
console.log(`JSON:     ${JSON.stringify(map).length} -> ${JSON.stringify(next).length} bytes`);

if (!APPLY) {
  fs.writeFileSync(path.join(".tmp", "world_vector_map.preview.json"), JSON.stringify(next));
  console.log("Dry run: preview in .tmp/world_vector_map.preview.json. Add --apply to write.");
  process.exit(0);
}

const { error: saveError } = await supabase
  .from("map_vectors")
  .upsert({ id: "world", data: next, updated_at: next.updatedAt }, { onConflict: "id" });
if (saveError) throw new Error(saveError.message);
fs.writeFileSync("data/maps/world_vector_map.json", JSON.stringify(next, null, 2) + "\n");
console.log("Saved to map_vectors (id 'world') and data/maps/world_vector_map.json");
