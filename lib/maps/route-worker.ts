// Web Worker for the phone Maps app: builds the road graph (~40k nodes, ~0.7 s on desktop,
// several seconds on a phone) and runs Dijkstra off the main thread, so the UI never freezes.
// Messages in:  { type: "roads", roads }  then  { type: "route", id, origin, destination, mode }
// Message out: { id, route }
import type { MapVectorData, RoadFeature } from "@/lib/types/map-vector";
import type { CaseLocation, TransportMode } from "@/lib/maps/locations";
import {
  buildRoadGraph,
  calculateVectorRoute,
} from "@/lib/maps/routing-engine";

type WorkerMessage =
  | { type: "roads"; roads: RoadFeature[] }
  | {
      type: "route";
      id: number;
      origin: CaseLocation;
      destination: CaseLocation;
      mode: TransportMode;
    };

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<WorkerMessage>) => void) | null;
  postMessage: (message: unknown) => void;
};

let mapData: MapVectorData | null = null;

scope.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === "roads") {
    // Only roads are needed for routing
    mapData = { roads: msg.roads } as MapVectorData;
    buildRoadGraph(msg.roads);
    return;
  }
  const route = calculateVectorRoute(
    msg.origin,
    msg.destination,
    mapData,
    msg.mode,
  );
  scope.postMessage({ id: msg.id, route });
};
