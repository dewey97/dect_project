// Screen-space clustering of map pins, shared by Map Studio and the phone Maps app.
// Places closer than `radiusPx` on screen at the current zoom fold into the
// highest-priority place among them (crime scene first, then badge number), like web maps do
// when zoomed out. Greedy and O(n * clusters): fine for the few dozen places of a case.

export interface ClusterInput {
  id: string;
  x: number;
  y: number;
  priority: number; // lower comes first
}

export interface PoiClusters {
  /** id of a place hidden inside another place's cluster, mapped to that leader's id */
  hiddenBy: Map<string, string>;
  /** leader id mapped to every member id (leader included), only for clusters of 2+ */
  members: Map<string, string[]>;
}

export function clusterPois(
  items: ClusterInput[],
  zoom: number,
  radiusPx = 32,
): PoiClusters {
  const leaders: ClusterInput[] = [];
  const hiddenBy = new Map<string, string>();
  const members = new Map<string, string[]>();
  const r2 = (radiusPx / zoom) ** 2;

  for (const item of [...items].sort((a, b) => a.priority - b.priority)) {
    const leader = leaders.find(
      (l) => (l.x - item.x) ** 2 + (l.y - item.y) ** 2 < r2,
    );
    if (!leader) {
      leaders.push(item);
      continue;
    }
    hiddenBy.set(item.id, leader.id);
    const list = members.get(leader.id) ?? [leader.id];
    list.push(item.id);
    members.set(leader.id, list);
  }
  return { hiddenBy, members };
}

/** Priority used by both maps: crime scene, then badge number, then unnumbered places */
export function poiPriority(
  category: string | undefined,
  badgeNumber?: number,
): number {
  if (category === "crime_scene") return -1;
  return badgeNumber ?? 999;
}
