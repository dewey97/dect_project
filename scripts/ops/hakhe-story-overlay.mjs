// Lay the case_000 story (TP. Hà Khê) over the OSM base: 32 places, district names, canals, story street names.
// usage: node scripts/ops/hakhe-story-overlay.mjs <base.json> <out.json>
// Coordinates are story km from the crime scene (x east, y north), as on the case reference map; map units = metres.
import { readFileSync, writeFileSync } from "fs";

const [, , basePath, outPath] = process.argv;
const base = JSON.parse(readFileSync(basePath, "utf-8"));
const toMap = (kx, ky) => ({ x: Math.round(kx * 1000), y: Math.round(-ky * 1000) });

// [badge, category, label, sub-line, kx, ky]
const PLACES = [
  [1, "crime_scene", "Số 14 Đường Bờ Sông", "Hiện trường chính vụ án mạng, 0 m", 0, 0],
  [2, "residential", "Số 12 Đường Bờ Sông", "Nhà bà Lụa, cách 40 m", 0.03, 0.03],
  [3, "residential", "Số 45 Đường Đoàn Kết", "Nhà Mai Vũ, 3.2 km", 2.1, 2.4],
  [4, "residential", "Số 52 Đường Cầu Cảng", "Nhà Đạt gà, 4.0 km", 3.1, 2.5],
  [5, "business", "Cty CP ĐT&XD Thành Công", "4.6 km", 3.6, 2.85],
  [6, "police", "Công an Quận Sông Hồng", "Số 08 Đường Vĩnh Hưng, 4.5 km", 1.8, 4.1],
  [7, "entertainment", "CLB Billiards X-Club", "4.2 km", -2.5, 3.4],
  [8, "residential", "Số 8 Đường Bình Minh", "Nhà trọ Hà, 5.0 km", -3.0, 4.0],
  [9, "food", "Quán Cơm Chị Ba", "5.2 km", -3.15, 4.15],
  [10, "business", "Chợ Cầu Cảng", "Sạp Đạt gà, 2.8 km", 2.2, 1.75],
  [11, "residential", "Nhà nghỉ Hải Đăng", "3.3 km", 1.2, -3.1],
  [12, "residential", "Số 125 Đường Vĩnh Hà", "Nhà Vy, 4.2 km", 1.6, -3.9],
  [13, "land", "Số 52 Đường Đại Phát", "Đất tranh chấp, 4.0 km", 2.8, -2.85],
  [14, "business", "Quán Bia 88", "Số 88 Đường Đại Phát, 4.5 km", 3.2, -3.15],
  [15, "government", "Phòng Cảnh sát Hình sự (PC02)", "Số 87 Phố Thành Công, 5.8 km", 3.6, -4.55],
  [16, "government", "Viện KSND TP. Hà Khê", "6.2 km", 4.0, -4.75],
  [17, "government", "TAND Quận Sông Hồng", "Số 01 Phố Chiến Thắng, 7.0 km", 4.5, -5.35],
  [18, "jewelry", "Vàng bạc Việt Tín", "4.0 km", 2.1, -3.4],
  [19, "construction", "Công trường An Hòa", "Đường Tân Lộc, 8.6 km", -8.2, 2.6],
  [20, "transit", "Bến xe cũ (Tân Lộc)", "Đường Tân Lộc, 8.5 km", -8.1, 2.55],
  [21, "canal", "Kênh thoát nước An Hòa", "8.8 km", -8.4, 2.65],
  [22, "construction", "Công trường Bình Minh", "Đường Bình Lộc, 10.2 km", -5.2, 8.8],
  [23, "canal", "Kênh dân sinh Bình Minh", "10.3 km", -5.3, 8.85],
  [24, "construction", "Công trường Đông Phát", "Đại lộ Trần Hưng Đạo, 11.4 km", 10.5, 4.45],
  [25, "canal", "Mương thoát nước Đông Phát", "11.6 km", 10.7, 4.5],
  [26, "construction", "Công trường Thành Lợi", "Đường Công Nghiệp, 13.7 km", 13.1, -4.0],
  [27, "canal", "Kênh thoát nước Thành Lợi", "13.9 km", 13.3, -4.05],
  [28, "construction", "Công trường Nam Sông", "9.6 km", -2.8, -9.2],
  [29, "canal", "Kênh phía Nam Nam Sông", "9.8 km", -2.85, -9.4],
  [30, "construction", "Công trường Phú An", "Đường Phú An, 13.0 km", -5.8, -11.65],
  [31, "canal", "Mương thoát nước Phú An", "13.2 km", -5.9, -11.8],
  [32, "residential", "Khu tập thể CN Mỏ quặng (Lạc Hà)", "Xã Lạc Hà, phòng trọ Tùng, 9.5 km", -8.6, -4.0],
];

// Districts: label anchors as placed on the reference map
const DISTRICTS = [
  ["QUẬN PHÚ LÂM", -5.3, 9.8],
  ["QUẬN AN BÌNH", -2.9, 5.1],
  ["QUẬN SÔNG HỒNG", 1.8, 4.7],
  ["QUẬN TÂY THÀNH", -8.3, 3.7],
  ["QUẬN TÂN LẬP", 11.8, 5.6],
  ["QUẬN HÒA PHÚ", 2.8, -2.0],
  ["XÃ LẠC HÀ", -8.6, -3.15],
  ["QUẬN NAM HÒA", -4.4, -8.1],
];

// Canal segments through each canal place: [badge, angle deg from east, length km]
const CANALS = [
  [21, 95, 1.0],
  [23, 85, 1.0],
  [25, 85, 1.1],
  [27, 80, 1.1],
  [29, 5, 1.1],
  [31, 8, 1.1],
];

// Story street name -> places it must pass near (nearest real street gets renamed, whole length)
const STREETS = [
  ["Đường Bờ Sông", [1, 2]],
  ["Đường Đoàn Kết", [3]],
  ["Đường Cầu Cảng", [4, 10]],
  ["Đường Vĩnh Hưng", [6]],
  ["Đường Bình Minh", [8]],
  ["Đường Vĩnh Hà", [12]],
  ["Đường Đại Phát", [13, 14]],
  ["Phố Thành Công", [15]],
  ["Phố Chiến Thắng", [17]],
  ["Đường Tân Lộc", [19, 20]],
  ["Đường Bình Lộc", [22]],
  ["Đại lộ Trần Hưng Đạo", [24]],
  ["Đường Công Nghiệp", [26]],
  ["Đường Phú An", [30]],
];

const segDist = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
};
const lineDist = (p, pts) => pts.slice(1).reduce((m, b, i) => Math.min(m, segDist(p, pts[i], b)), Infinity);

const placeById = new Map(PLACES.map((p) => [p[0], toMap(p[4], p[5])]));
const renamed = new Map(); // real name -> story name
for (const [story, ids] of STREETS) {
  const pts = ids.map((id) => placeById.get(id));
  const ranked = base.roads
    .filter((r) => r.name && r.type !== "bridge" && r.type !== "alley" && !renamed.has(r.name))
    .map((r) => ({ name: r.name, d: Math.max(...pts.map((p) => lineDist(p, r.points))) }))
    .sort((a, b) => a.d - b.d);
  if (!ranked.length) continue;
  renamed.set(ranked[0].name, story);
  console.log(`${story.padEnd(22)} <- ${ranked[0].name} (${Math.round(ranked[0].d)} m)`);
}
for (const r of base.roads) if (renamed.has(r.name)) r.name = renamed.get(r.name);

// Landmarks that give the real city away (bridges, lakes, metro, "Hà Nội", "Thăng Long"...):
// substring replacements over every feature name, longest first. Ordinary street names stay real.
const LANDMARKS = [
  [/Đường sắt đô thị (\w+) Hà Nội \([^)]*\)/g, "Tuyến metro số $1"],
  [/Đường cao tốc Vành đai 3 TP\. Hà Nội/g, "Đường cao tốc Vành đai 3"],
  [/Cầu vượt Nút giao Long Biên/g, "Cầu vượt Nút giao Bờ Sông"],
  [/Vòng xoay Cầu Chương Dương/g, "Vòng xoay Cầu Bến Cảng"],
  [/[Cc]ầu Long Biên/g, "Cầu Sắt Hà Khê"],
  [/Cầu Thê Húc/g, "Cầu Son"],
  [/[Cc]ầu Chương Dương/g, "Cầu Bến Cảng"],
  [/[Cc]ầu Vĩnh Tuy/g, "Cầu Vĩnh An"],
  [/[Cc]ầu Thanh Trì/g, "Cầu Nam Hòa"],
  [/[Cc]ầu Nhật Tân/g, "Cầu Phú Lâm"],
  [/[Cc]ầu Thăng Long/g, "Cầu Tây Thành"],
  [/[Cc]ầu Đông Trù/g, "Cầu Tân Lập"],
  [/[Cc]ầu Phù Đổng/g, "Cầu Đông Hà"],
  [/Đê Long Biên/g, "Đê Tả Ngạn"],
  [/Long Biên/g, "Bờ Đông"],
  [/Đại lộ Thăng Long/g, "Đại lộ Tây Thành"],
  [/Bắc Thăng Long/g, "Bắc Tây Thành"],
  [/Nam Thăng Long/g, "Nam Tây Thành"],
  [/Tây Thăng Long/g, "Tây Thành"],
  [/Thăng Long/g, "Tây Thành"],
  [/Hồ Hoàn Kiếm/g, "Hồ Trung Tâm"],
  [/Hoàn Kiếm/g, "Trung Tâm"],
  [/Hồ Trúc Bạch/g, "Hồ Trúc"],
  [/Trúc Bạch/g, "Hồ Trúc"],
  [/Thung lũng hoa Hồ Tây/g, "Thung lũng hoa Hồ Lớn"],
  [/^Hồ Tây$/g, "Hồ Lớn"],
  [/Văn Miếu/g, "Văn Thánh"],
  [/Công viên Thống Nhất/g, "Công viên Trung Tâm"],
  [/TP\. Hà Nội/g, "TP. Hà Khê"],
  [/Hà Nội/g, "Hà Khê"],
];
let landmarkRenames = 0;
for (const f of [...base.roads, ...base.water, ...base.railways, ...base.zones, ...(base.labels || [])]) {
  const key = f.name !== undefined ? "name" : f.text !== undefined ? "text" : null;
  if (!key || !f[key]) continue;
  let next = f[key];
  for (const [re, to] of LANDMARKS) next = next.replace(re, to);
  if (next !== f[key]) {
    f[key] = next;
    landmarkRenames++;
  }
}
console.log(`landmark renames: ${landmarkRenames}`);

// Drop any previous story layer, then add it fresh
base.pois = base.pois.filter((p) => !p.id.startsWith("poi-hk-"));
base.labels = base.labels.filter((l) => !l.id.startsWith("label-hk-"));
base.water = base.water.filter((w) => !w.id.startsWith("water-hk-"));

for (const [badge, category, label, sub, kx, ky] of PLACES) {
  base.pois.push({
    id: `poi-hk-${String(badge).padStart(2, "0")}`,
    name: label,
    shortName: label,
    category,
    ...toMap(kx, ky),
    address: sub,
    badgeNumber: badge === 1 ? undefined : badge,
    caseId: "case_000",
    zIndex: badge === 1 ? 60 : 50,
  });
}
DISTRICTS.forEach(([text, kx, ky], i) => {
  base.labels.push({
    id: `label-hk-district-${i + 1}`,
    text,
    ...toMap(kx, ky),
    fontSize: 13,
    color: "#475569",
    letterSpacing: 1.5,
    fontWeight: "bold",
    screenSize: true,
    maxZoom: 0.35,
    zIndex: 40,
  });
});
for (const [badge, angle, lenKm] of CANALS) {
  const c = placeById.get(badge);
  const [, , name] = PLACES.find((p) => p[0] === badge);
  const a = (angle * Math.PI) / 180;
  const h = (lenKm * 1000) / 2;
  const dx = Math.cos(a) * h, dy = -Math.sin(a) * h;
  base.water.push({
    id: `water-hk-canal-${badge}`,
    name,
    type: "river",
    points: [
      { x: Math.round(c.x - dx), y: Math.round(c.y - dy) },
      { x: Math.round(c.x - dx * 0.3 + dy * 0.04), y: Math.round(c.y - dy * 0.3 - dx * 0.04) },
      { x: Math.round(c.x + dx * 0.3 - dy * 0.04), y: Math.round(c.y + dy * 0.3 + dx * 0.04) },
      { x: Math.round(c.x + dx), y: Math.round(c.y + dy) },
    ],
    closed: false,
    width: 14,
    color: "#76C3E8",
    opacity: 1,
    smooth: true,
    zIndex: 2,
  });
}

// A place that lands in a lake keeps its story coordinates: a spit of land joins it to the nearest shore
base.zones = base.zones.filter((z) => !z.id.startsWith("zone-hk-land-"));
const pip = (pt, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > pt.y) !== (b.y > pt.y) && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
};
for (const poi of base.pois.filter((p) => p.id.startsWith("poi-hk-"))) {
  const lake = base.water.find((w) => w.closed && pip(poi, w.points));
  if (!lake) continue;
  let shore = null, best = Infinity;
  lake.points.forEach((a, i) => {
    const b = lake.points[(i + 1) % lake.points.length];
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((poi.x - a.x) * dx + (poi.y - a.y) * dy) / l2)) : 0;
    const q = { x: a.x + t * dx, y: a.y + t * dy };
    const d = Math.hypot(poi.x - q.x, poi.y - q.y);
    if (d < best) { best = d; shore = q; }
  });
  // Capsule from 60 m inland of the shore to 110 m past the place, 240 m wide
  const ux = (poi.x - shore.x) / (best || 1), uy = (poi.y - shore.y) / (best || 1);
  const start = { x: shore.x - ux * 60, y: shore.y - uy * 60 };
  const end = { x: poi.x + ux * 110, y: poi.y + uy * 110 };
  const r = 120, ang = Math.atan2(uy, ux), ring = [];
  for (let k = 0; k <= 8; k++) { const a = ang + Math.PI / 2 + (Math.PI * k) / 8; ring.push({ x: Math.round(start.x + Math.cos(a) * r), y: Math.round(start.y + Math.sin(a) * r) }); }
  for (let k = 0; k <= 8; k++) { const a = ang - Math.PI / 2 + (Math.PI * k) / 8; ring.push({ x: Math.round(end.x + Math.cos(a) * r), y: Math.round(end.y + Math.sin(a) * r) }); }
  base.zones.push({ id: `zone-hk-land-${poi.id.slice(7)}`, name: "", category: "custom", points: ring, fillColor: base.backgroundColor || "#F4F6F8", strokeWidth: 0, opacity: 1, zIndex: 3 });
  console.log(`land spit for ${poi.name}: ${Math.round(best)} m from ${lake.name || lake.id}`);
}

const out = {
  version: "hakhe-1",
  caseId: "case_000",
  canvasWidth: 24000,
  canvasHeight: 26000,
  ...base,
};
writeFileSync(outPath, JSON.stringify(out));
console.log({ pois: out.pois.length, labels: out.labels.length, roads: out.roads.length, KB: Math.round(JSON.stringify(out).length / 1024) });
