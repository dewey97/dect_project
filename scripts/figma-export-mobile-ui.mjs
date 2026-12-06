// Export the physical-play mobile UI assets from Figma (file XPLORE, page "UIUX New").
// Usage: node --env-file=.env.local scripts/figma-export-mobile-ui.mjs
// Needs FIGMA_ACCESS_TOKEN (read-only file scope). Writes to public/images/ui/physical/.
import { mkdir, writeFile } from "node:fs/promises";

const FILE_KEY = "sIAYKRy84xtmgGs7oAqxg6";
const OUT = "public/images/ui/physical";
const token = process.env.FIGMA_ACCESS_TOKEN;
if (!token) {
  console.error("FIGMA_ACCESS_TOKEN is missing");
  process.exit(1);
}

const ICONS = {
  "icon-settings": "554:23",
  "icon-bell": "554:28",
  "icon-people": "554:33",
  "icon-phone": "625:99",
  "icon-360": "625:104",
  "icon-suspects": "625:109",
  "icon-question": "624:863",
  "icon-replay": "554:199",
  "icon-sound": "554:203",
  "icon-feedback": "554:209",
  "icon-home": "554:213",
  "icon-leave": "554:219",
  "icon-crown": "623:972",
  "icon-share": "623:1008",
  "icon-phone-call": "624:134",
  "icon-call-answer": "554:526",
  "icon-signal": "623:1291",
  "badge-1": "567:391",
  "badge-2": "623:486",
  "badge-3": "623:500",
};
const BACKGROUND_REF = "20c2bf69f033b59debe3e31c834410ae8cf0999e";
const WALL_REF = "4fca890c07a035939b88a59067cbac3bc176f30c";
const SUSPECT_FRAME = "554:102";

async function api(path) {
  const res = await fetch(`https://api.figma.com/v1/${path}`, {
    headers: { "X-Figma-Token": token },
  });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

async function download(url, file) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  await writeFile(`${OUT}/${file}`, Buffer.from(await res.arrayBuffer()));
  console.log("saved", `${OUT}/${file}`);
}

await mkdir(OUT, { recursive: true });

const svg = await api(
  `images/${FILE_KEY}?ids=${Object.values(ICONS).join(",")}&format=svg`,
);
for (const [name, id] of Object.entries(ICONS)) {
  if (svg.images[id]) await download(svg.images[id], `${name}.svg`);
}

const fills = await api(`files/${FILE_KEY}/images`);
const bgUrl = fills.meta.images[BACKGROUND_REF];
if (bgUrl) await download(bgUrl, "bg-door.source");
const wallUrl = fills.meta.images[WALL_REF];
if (wallUrl) await download(wallUrl, "bg-wall.source");

// Suspect board: the largest child of the "Nghi phạm" frame, rendered as PNG.
const frame = await api(`files/${FILE_KEY}/nodes?ids=${SUSPECT_FRAME}`);
const children = frame.nodes[SUSPECT_FRAME].document.children || [];
const area = (n) =>
  (n.absoluteBoundingBox?.width || 0) * (n.absoluteBoundingBox?.height || 0);
const board = children
  .filter((n) => !/Group 57|Frame 62|Frame 61/.test(n.name))
  .sort((a, b) => area(b) - area(a))[0];
if (board) {
  const png = await api(
    `images/${FILE_KEY}?ids=${board.id}&format=png&scale=2`,
  );
  if (png.images[board.id])
    await download(png.images[board.id], "suspect-board.png");
}
