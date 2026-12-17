"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  Search,
  Navigation,
  ArrowUpDown,
  ChevronLeft,
  X,
  MapPin,
  Bookmark,
  Phone,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  type CaseLocation,
  type RouteResult,
  type TransportMode,
} from "@/lib/maps/locations";
import {
  calculateVectorRoute,
  METERS_PER_PIXEL,
} from "@/lib/maps/routing-engine";
import type { MapVectorData } from "@/lib/types/map-vector";
import { transformPoiToCaseLocation } from "@/lib/maps/vector-utils";
import {
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  VectorMapCanvas,
} from "./vector-map-canvas";

interface MapsAppProps {
  onBackToHome?: () => void;
}

// Client-side module cache so opening and closing MapsApp doesn't trigger 1.5MB network requests & re-parsing
let _clientMapCache: MapVectorData | null = null;

// Road routing runs in a Web Worker (graph build takes seconds on a phone). One worker per page,
// kept across app opens so the graph is built once. `null` where workers are unavailable.
let _routeWorker: Worker | null | undefined;
let _routeWorkerRoads: MapVectorData["roads"] | null = null;
let _routeRequestId = 0;

function getRouteWorker(roads: MapVectorData["roads"]): Worker | null {
  if (_routeWorker === undefined) {
    try {
      _routeWorker = new Worker(
        new URL("../../../lib/maps/route-worker.ts", import.meta.url),
      );
    } catch {
      _routeWorker = null;
    }
  }
  if (_routeWorker && _routeWorkerRoads !== roads) {
    _routeWorker.postMessage({ type: "roads", roads });
    _routeWorkerRoads = roads;
  }
  return _routeWorker;
}

export function MapsApp({ onBackToHome }: MapsAppProps) {
  // Custom Map Studio Vector Data Integration (Nạp 100% từ Database/API, không dùng seed hardcode)
  const [customMapVector, setCustomMapVector] = useState<MapVectorData | null>(
    _clientMapCache,
  );
  const [mapStatus, setMapStatus] = useState<"loading" | "ready" | "error">(
    _clientMapCache ? "ready" : "loading",
  );
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (_clientMapCache) return;
    let isMounted = true;

    async function loadCustomMap() {
      try {
        const res = await fetch("/api/map-vector", { cache: "no-store" });
        const json = await res.json();
        if (!isMounted) return;
        if (json.success && json.data) {
          _clientMapCache = json.data;
          setCustomMapVector(json.data);
          setMapStatus("ready");
        } else {
          console.warn("Map vector unavailable:", json.error);
          setMapStatus("error");
        }
      } catch (err) {
        console.warn("Could not fetch custom map vector:", err);
        if (isMounted) setMapStatus("error");
      }
    }
    loadCustomMap();
    return () => {
      isMounted = false;
    };
  }, [reloadKey]);

  // Nạp 100% danh sách địa điểm từ hệ thống tọa độ Vector của vụ án (không dùng Google Sheets / mock)
  const caseLocations: CaseLocation[] = useMemo(() => {
    if (
      customMapVector &&
      customMapVector.pois &&
      customMapVector.pois.length > 0
    ) {
      return customMapVector.pois.map(transformPoiToCaseLocation);
    }
    return [];
  }, [customMapVector]);

  // Navigation & UI States
  const [activeTab, setActiveTab] = useState<"explore" | "directions">(
    "explore",
  );

  // Location selections (Default: 1: Số 14 Đường Bờ Sông -> 6: Số 8 Ngõ 12 Đường Bờ Kè)
  const [originId, setOriginId] = useState<string>("1");
  const [destinationId, setDestinationId] = useState<string>("6");
  const [transportMode, setTransportMode] =
    useState<TransportMode>("motorbike");
  const [useAlternativeRoute, setUseAlternativeRoute] =
    useState<boolean>(false);

  // Auto-sync origin and destination IDs to available POIs
  useEffect(() => {
    if (caseLocations && caseLocations.length > 0) {
      const originMatch = caseLocations.find((l) => l.id === originId);
      const destMatch = caseLocations.find((l) => l.id === destinationId);
      if (!originMatch) {
        setOriginId(caseLocations[0].id);
      }
      if (!destMatch && caseLocations.length > 1) {
        setDestinationId(caseLocations[1].id);
      }
    }
  }, [caseLocations, originId, destinationId]);

  // Selector dropdown modal state ('single' | 'origin' | 'destination' | null)
  const [pickingTarget, setPickingTarget] = useState<
    "single" | "origin" | "destination" | null
  >(null);
  const [selectorSearch, setSelectorSearch] = useState("");
  const [selectingStep, setSelectingStep] = useState<1 | 2>(1);

  // Map view & Layer state
  const [mapLayer, setMapLayer] = useState<"standard" | "satellite">(
    "standard",
  );
  const [showTrafficLayer, setShowTrafficLayer] = useState<boolean>(true);
  const [showLayersSheet, setShowLayersSheet] = useState<boolean>(false);
  const [is3DView, setIs3DView] = useState<boolean>(false);

  // Selected Place Details State (Full Google Place Sheet)
  const [selectedPlace, setSelectedPlace] = useState<CaseLocation | null>(null);
  const [isPlaceSheetExpanded, setIsPlaceSheetExpanded] =
    useState<boolean>(false);
  const [isBookmarked, setIsBookmarked] = useState<boolean>(false);

  // Map Pan & Zoom state: zoom = screen px per metre; opens on the crime scene at (0,0), ~2 km across
  const [zoom, setZoom] = useState(0.2);
  const [pan, setPan] = useState({ x: 195, y: 350 });
  const [isDragging, setIsDragging] = useState(false);
  const [isCentered, setIsCentered] = useState(true);
  const isDraggingRef = useRef(false);
  const hasMovedRef = useRef(false);
  const rAFRef = useRef<number | null>(null);
  const dragStart = useRef({ x: 0, y: 0 });
  const panStart = useRef({ x: 0, y: 0 });
  const mapContainerRef = useRef<HTMLDivElement>(null);

  // Current Origin and Destination objects
  const origin = useMemo(
    () =>
      caseLocations.find(
        (l) =>
          l.id === originId ||
          l.id === `poi-${originId}` ||
          l.id.replace(/^poi-/, "") === originId ||
          l.id === originId.replace(/^loc-0?/, "") ||
          `loc-${l.id.padStart?.(2, "0") || l.id}` === originId,
      ) || caseLocations[0],
    [caseLocations, originId],
  );
  const destination = useMemo(
    () =>
      caseLocations.find(
        (l) =>
          l.id === destinationId ||
          l.id === `poi-${destinationId}` ||
          l.id.replace(/^poi-/, "") === destinationId ||
          l.id === destinationId.replace(/^loc-0?/, "") ||
          `loc-${l.id.padStart?.(2, "0") || l.id}` === destinationId,
      ) ||
      caseLocations[1] ||
      caseLocations[0],
    [caseLocations, destinationId],
  );

  // Computed Route & Distance from A to B via Real Vector Road Network & Dijkstra.
  // The road graph (~40k nodes) is built only once Directions is opened: in Explore no route
  // is shown, so a straight-line placeholder (mapData null) keeps opening the app instant.
  const needsRoadRoute = activeTab === "directions";
  const routeKey =
    origin && destination
      ? `${origin.id}>${destination.id}:${transportMode}`
      : "";
  const [roadRoute, setRoadRoute] = useState<{
    key: string;
    route: RouteResult;
  } | null>(null);

  useEffect(() => {
    if (!needsRoadRoute || !origin || !destination || !customMapVector) return;
    if (roadRoute?.key === routeKey) return;
    const worker = getRouteWorker(customMapVector.roads);
    if (!worker) {
      // No worker support: compute on the main thread
      setRoadRoute({
        key: routeKey,
        route: calculateVectorRoute(origin, destination, customMapVector, transportMode),
      });
      return;
    }
    const id = ++_routeRequestId;
    const onMessage = (e: MessageEvent<{ id: number; route: RouteResult }>) => {
      if (e.data.id !== id) return;
      worker.removeEventListener("message", onMessage);
      setRoadRoute({ key: routeKey, route: e.data.route });
    };
    worker.addEventListener("message", onMessage);
    worker.postMessage({
      type: "route",
      id,
      origin,
      destination,
      mode: transportMode,
    });
    return () => worker.removeEventListener("message", onMessage);
  }, [
    needsRoadRoute,
    routeKey,
    origin,
    destination,
    customMapVector,
    transportMode,
    roadRoute?.key,
  ]);

  const baseRoute: RouteResult | null = useMemo(() => {
    if (!origin || !destination) return null;
    if (roadRoute?.key === routeKey) return roadRoute.route;
    // Straight line until the road route arrives (Explore shows no route at all)
    const straight = calculateVectorRoute(origin, destination, null, transportMode);
    return needsRoadRoute
      ? { ...straight, distanceText: "…", durationText: "", viaRoute: "Đang tính lộ trình…" }
      : straight;
  }, [origin, destination, transportMode, roadRoute, routeKey, needsRoadRoute]);

  // Active route points & duration depending on whether alternative route is selected
  const activeRoute = useMemo(() => {
    if (!baseRoute) return null;
    if (useAlternativeRoute && baseRoute.alternativePoints) {
      return {
        ...baseRoute,
        points: baseRoute.alternativePoints,
        durationText:
          baseRoute.alternativeDurationText || baseRoute.durationText,
        durationMinutes:
          baseRoute.alternativeDurationMinutes || baseRoute.durationMinutes,
        distanceText:
          baseRoute.alternativeDistanceText || baseRoute.distanceText,
        viaRoute: baseRoute.alternativeViaRoute || baseRoute.viaRoute,
      };
    }
    return baseRoute;
  }, [baseRoute, useAlternativeRoute]);

  // Midpoint on active route for the floating duration callout bubble
  const routeMidpoint = useMemo(() => {
    if (!activeRoute?.points || activeRoute.points.length === 0) {
      if (origin && destination) {
        return {
          x: (origin.x + destination.x) / 2,
          y: (origin.y + destination.y) / 2,
        };
      }
      return { x: 1800, y: 1400 };
    }
    const midIdx = Math.floor(activeRoute.points.length / 2);
    return activeRoute.points[midIdx];
  }, [activeRoute?.points, origin, destination]);

  // Frame two places (route ends) on the phone screen: zoom out if needed, never zoom in
  const frameBetween = (
    a: { x: number; y: number },
    b: { x: number; y: number },
  ) => {
    const fit = Math.min(
      300 / Math.max(1, Math.abs(a.x - b.x)),
      420 / Math.max(1, Math.abs(a.y - b.y)),
    );
    const nextZoom = Math.max(MAP_MIN_ZOOM, Math.min(zoom, fit));
    setZoom(nextZoom);
    setPan({
      x: 195 - ((a.x + b.x) / 2) * nextZoom,
      y: 350 - ((a.y + b.y) / 2) * nextZoom,
    });
  };

  // Swap A and B
  const handleSwapLocations = () => {
    const temp = originId;
    setOriginId(destinationId);
    setDestinationId(temp);
    setUseAlternativeRoute(false);
    setSelectedPlace(null);
  };

  // Center on current position (Origin)
  const handleCenterMyLocation = () => {
    const target = origin || caseLocations[0];
    if (!target) return;
    const newZoom = 0.5;
    setZoom(newZoom);
    setPan({
      x: 195 - target.x * newZoom,
      y: 350 - target.y * newZoom,
    });
    setIsCentered(true);
    setIs3DView(false);
  };

  // Handle Pointer / Drag / Pan Map
  const handlePointerDown = (e: React.PointerEvent) => {
    if (
      (e.target as HTMLElement).closest("button") ||
      (e.target as HTMLElement).closest(".map-pin-btn")
    )
      return;
    if (e.button !== 0 && e.pointerType === "mouse") return;

    isDraggingRef.current = true;
    hasMovedRef.current = false;
    setIsDragging(true);
    setIsCentered(false);

    dragStart.current = { x: e.clientX, y: e.clientY };
    panStart.current = { ...pan };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;

    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;

    if (Math.hypot(dx, dy) > 4) {
      hasMovedRef.current = true;
    }

    if (rAFRef.current) {
      cancelAnimationFrame(rAFRef.current);
    }

    rAFRef.current = requestAnimationFrame(() => {
      setPan({
        x: panStart.current.x + dx,
        y: panStart.current.y + dy,
      });
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    if (rAFRef.current) {
      cancelAnimationFrame(rAFRef.current);
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
  };

  // Mouse wheel zoom centered on cursor position (Google Maps style smooth zoom)
  const handleWheel = (e: React.WheelEvent) => {
    e.stopPropagation();
    const container = mapContainerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const cursorX = e.clientX - rect.left;
    const cursorY = e.clientY - rect.top;

    // Smooth exponential zoom factor
    const zoomFactor = e.deltaY < 0 ? 1.15 : 0.87;
    setZoom((prevZoom) => {
      const nextZoom = Math.min(
        MAP_MAX_ZOOM,
        Math.max(MAP_MIN_ZOOM, prevZoom * zoomFactor),
      );
      if (Math.abs(nextZoom - prevZoom) < 0.001) return prevZoom;

      // Điều chỉnh pan để điểm dưới con trỏ chuột giữ nguyên vị trí trên màn hình
      const scaleChange = nextZoom / prevZoom;
      setPan((prevPan) => ({
        x: cursorX - (cursorX - prevPan.x) * scaleChange,
        y: cursorY - (cursorY - prevPan.y) * scaleChange,
      }));

      return nextZoom;
    });
    setIsCentered(false);
  };

  // Map click
  const handleMapClick = (e: React.MouseEvent) => {
    if (hasMovedRef.current || isDraggingRef.current) return;
    const target = e.target as HTMLElement;
    if (target.closest(".map-pin-btn") || target.closest("button")) return;
    setSelectedPlace(null);
  };

  // Filter locations for picker modal
  const filteredPickerLocations = useMemo(() => {
    const q = selectorSearch.toLowerCase().trim();
    return caseLocations.filter((loc) => {
      if (!q) return true;
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.address.toLowerCase().includes(q) ||
        loc.shortName.toLowerCase().includes(q) ||
        loc.description.toLowerCase().includes(q) ||
        (loc.plusCode && loc.plusCode.toLowerCase().includes(q))
      );
    });
  }, [caseLocations, selectorSearch]);

  // Select location from picker
  const handleSelectPickedLocation = (loc: CaseLocation) => {
    if (pickingTarget === "single") {
      setSelectedPlace(loc);
      setPickingTarget(null);
      setSelectorSearch("");
      setPan({
        x: 195 - loc.x * zoom,
        y: 350 - loc.y * zoom,
      });
      setIsCentered(false);
      setIsPlaceSheetExpanded(false);
      return;
    }

    if (pickingTarget === "origin") {
      setOriginId(loc.id);
      setSelectingStep(2);
      setPickingTarget("destination"); // Khi chọn vị trí 1 thì hiện ra cái chọn vị trí 2 luôn
      setSelectorSearch("");
      return;
    }

    // Selected Position 2 (destination)
    setDestinationId(loc.id);
    setSelectingStep(1);
    setPickingTarget(null);
    setSelectorSearch("");
    setActiveTab("directions");

    // Frame origin and destination
    frameBetween(origin, loc);
    setIsCentered(false);
  };

  // Pin click on map
  const handlePinClick = (loc: CaseLocation) => {
    if (activeTab === "explore") {
      setSelectedPlace(loc);
      setIsPlaceSheetExpanded(false);
      setPan({
        x: 195 - loc.x * zoom,
        y: 350 - loc.y * zoom,
      });
      setIsCentered(false);
      return;
    }

    // When in directions mode:
    if (selectingStep === 2) {
      setDestinationId(loc.id);
      setSelectingStep(1);
      setSelectedPlace(null);
      frameBetween(origin, loc);
      setIsCentered(false);
      return;
    }

    // First position picked -> immediately prompt for second position
    setOriginId(loc.id);
    setSelectingStep(2);
    setSelectedPlace(null);
    setPickingTarget("destination");
  };

  // Scale bar: 48 px on screen, in metres
  const scaleMeters = Math.round((48 / zoom) * METERS_PER_PIXEL);

  // No map yet (loading, API error or map without POIs): show status instead of a broken canvas
  if (!origin || !destination || !baseRoute || !activeRoute) {
    const isLoading = mapStatus === "loading";
    return (
      <div className="flex flex-col h-full w-full bg-[#E5E3DF] text-[#202124] font-sans relative">
        {onBackToHome && (
          <button
            onClick={onBackToHome}
            className="absolute top-2 left-2 size-11 flex items-center justify-center rounded-xl bg-white/95 shadow-[0_2px_8px_rgba(60,64,67,0.18)] cursor-pointer"
            aria-label="Về màn hình chính"
          >
            <ChevronLeft className="size-4 text-gray-700" />
          </button>
        )}
        <div
          className="flex-1 flex flex-col items-center justify-center gap-3 px-8 text-center"
          role="status"
        >
          <MapPin className="size-8 text-gray-400" />
          <p className="text-[13px] font-medium text-gray-700">
            {isLoading
              ? "Đang tải bản đồ..."
              : mapStatus === "ready"
                ? "Bản đồ chưa có địa điểm nào."
                : "Không tải được bản đồ."}
          </p>
          {mapStatus === "error" && (
            <button
              onClick={() => {
                setMapStatus("loading");
                setReloadKey((k) => k + 1);
              }}
              className="min-h-11 px-5 rounded-full bg-[#1A73E8] text-white text-xs font-semibold cursor-pointer active:scale-95 transition-transform"
            >
              Thử lại
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full bg-[#E5E3DF] text-[#202124] select-none overflow-hidden font-sans relative">
      {/* ========================================================================= */}
      {/* 1. TOP SEGMENT SWITCHER & HEADER PANELS (PHƯƠNG ÁN 1)                     */}
      {/* ========================================================================= */}
      <div className="absolute top-2 left-2 right-2 z-30 flex flex-col gap-1.5 pointer-events-auto">
        {/* Top 2-Mode Segment Bar */}
        <div className="bg-white/95 backdrop-blur-md p-1 rounded-2xl shadow-[0_2px_8px_rgba(60,64,67,0.18)] border border-gray-200/80 flex items-center gap-1.5">
          {onBackToHome && (
            <button
              onClick={onBackToHome}
              className="p-1.5 text-gray-600 hover:text-black cursor-pointer rounded-xl active:bg-gray-100 shrink-0"
              title="Về màn hình chính"
            >
              <ChevronLeft className="size-4 text-gray-700" />
            </button>
          )}
          <div className="grid grid-cols-2 gap-1 flex-1 bg-gray-100 p-0.5 rounded-xl">
            <button
              onClick={() => {
                setActiveTab("explore");
                setSelectingStep(1);
              }}
              className={cn(
                "py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                activeTab === "explore"
                  ? "bg-white text-[#1A73E8] shadow-xs"
                  : "text-gray-600 hover:text-gray-900",
              )}
            >
              <Search className="size-3.5" />
              <span>Tra cứu</span>
            </button>
            <button
              onClick={() => {
                setActiveTab("directions");
              }}
              className={cn(
                "py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                activeTab === "directions"
                  ? "bg-white text-[#1A73E8] shadow-xs"
                  : "text-gray-600 hover:text-gray-900",
              )}
            >
              <Navigation className="size-3.5" />
              <span>Chỉ đường</span>
            </button>
          </div>
        </div>

        {activeTab === "explore" ? (
          /* EXPLORE / SEARCH BAR */
          <div className="flex flex-col gap-1.5">
            <div className="h-10 rounded-xl bg-white shadow-[0_2px_6px_rgba(60,64,67,0.22)] border border-gray-200/70 px-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <Search className="size-4 text-gray-400 shrink-0" />
                <input
                  type="text"
                  placeholder="Tìm kiếm địa điểm..."
                  onClick={() => {
                    setPickingTarget("single");
                  }}
                  readOnly
                  className="w-full text-[13px] font-normal text-gray-800 placeholder-gray-500 bg-transparent outline-none cursor-pointer"
                />
              </div>
            </div>
          </div>
        ) : (
          /* DIRECTIONS PANEL */
          <div className="rounded-2xl bg-white shadow-[0_4px_14px_rgba(60,64,67,0.22)] border border-gray-200/90 p-2.5 space-y-2 animate-in fade-in-50">
            {/* Origin A & Destination B with Swap Button */}
            <div className="flex items-center gap-2">
              {/* Visual Route Connectors (Blue ring, dotted line, Red pin) */}
              <div className="flex flex-col items-center justify-between py-2 shrink-0 w-4 h-16">
                <div className="size-3 rounded-full border-2 border-[#1A73E8] bg-white flex items-center justify-center">
                  <div className="size-1 rounded-full bg-[#1A73E8]" />
                </div>
                <div className="w-[1.5px] flex-1 my-0.5 border-l-2 border-dotted border-gray-400" />
                <MapPin className="size-3.5 text-[#EA4335] fill-[#EA4335]" />
              </div>

              {/* Input Fields for Origin A and Destination B */}
              <div className="flex-1 space-y-1.5 min-w-0">
                {/* Point A Selector */}
                <button
                  onClick={() => {
                    setSelectingStep(1);
                    setPickingTarget("origin");
                  }}
                  className="w-full h-8 px-2.5 rounded-lg bg-gray-100 hover:bg-gray-200/80 text-left flex items-center justify-between transition-colors border border-gray-200/60 cursor-pointer"
                >
                  <span className="text-[11.5px] font-medium text-gray-800 truncate">
                    {origin.name}
                  </span>
                  <span className="text-[9px] text-[#1A73E8] font-bold shrink-0 font-mono ml-1">
                    ĐIỂM 1
                  </span>
                </button>

                {/* Point B Selector */}
                <button
                  onClick={() => {
                    setSelectingStep(2);
                    setPickingTarget("destination");
                  }}
                  className="w-full h-8 px-2.5 rounded-lg bg-gray-100 hover:bg-gray-200/80 text-left flex items-center justify-between transition-colors border border-gray-200/60 cursor-pointer"
                >
                  <span className="text-[11.5px] font-semibold text-gray-900 truncate">
                    {destination.name}
                  </span>
                  <span className="text-[9px] text-[#EA4335] font-bold shrink-0 font-mono ml-1">
                    ĐIỂM 2
                  </span>
                </button>
              </div>

              {/* Swap A/B Button */}
              <button
                onClick={handleSwapLocations}
                className="size-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-700 cursor-pointer transition-transform active:rotate-180"
                title="Đổi chiều 1 - 2"
              >
                <ArrowUpDown className="size-3.5" />
              </button>
            </div>

            {/* Mode & Distance Summary Bar */}
            <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs gap-1.5">
              <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded-lg">
                <button
                  onClick={() => setTransportMode("motorbike")}
                  className={cn(
                    "px-2 py-0.5 rounded text-[11px] font-semibold transition-all cursor-pointer",
                    transportMode === "motorbike"
                      ? "bg-white text-[#1A73E8] shadow-xs"
                      : "text-gray-500 hover:text-black",
                  )}
                  title="Xe máy"
                >
                  🏍️
                </button>
                <button
                  onClick={() => setTransportMode("car")}
                  className={cn(
                    "px-2 py-0.5 rounded text-[11px] font-semibold transition-all cursor-pointer",
                    transportMode === "car"
                      ? "bg-white text-[#1A73E8] shadow-xs"
                      : "text-gray-500 hover:text-black",
                  )}
                  title="Ô tô"
                >
                  🚗
                </button>
                <button
                  onClick={() => setTransportMode("walk")}
                  className={cn(
                    "px-2 py-0.5 rounded text-[11px] font-semibold transition-all cursor-pointer",
                    transportMode === "walk"
                      ? "bg-white text-[#1A73E8] shadow-xs"
                      : "text-gray-500 hover:text-black",
                  )}
                  title="Đi bộ"
                >
                  🚶
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-bold text-[#1A73E8] font-mono text-[12px] bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                  {activeRoute.distanceText}
                </span>
                <span className="font-semibold text-gray-700 text-[11px]">
                  {activeRoute.durationText}
                </span>
              </div>
            </div>

            {/* Floating guide when selecting position 2 directly on map */}
            {selectingStep === 2 && !pickingTarget && (
              <div className="px-3 py-1.5 rounded-xl bg-[#1A73E8] text-white text-[11px] font-medium shadow-xs flex items-center justify-between">
                <span className="truncate">
                  Điểm 1: {origin.name}. Chạm điểm thứ 2 trên bản đồ
                </span>
                <button
                  onClick={() => setSelectingStep(1)}
                  className="p-0.5 ml-2 hover:bg-white/20 rounded-full cursor-pointer shrink-0"
                  title="Hủy"
                >
                  <X className="size-3" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 2. THE GOOGLE MAPS INTERACTIVE VECTOR CANVAS (STANDALONE COMPONENT)       */}
      {/* ========================================================================= */}
      <VectorMapCanvas
        pan={pan}
        zoom={zoom}
        is3DView={is3DView}
        mapLayer={mapLayer}
        showTrafficLayer={showTrafficLayer}
        origin={origin}
        destination={destination}
        activeRoute={activeRoute}
        baseRoute={baseRoute}
        useAlternativeRoute={useAlternativeRoute}
        setUseAlternativeRoute={setUseAlternativeRoute}
        isNavigating={false}
        vehiclePos={{ x: 0, y: 0 }}
        caseLocations={caseLocations}
        selectedPlace={selectedPlace}
        handlePinClick={handlePinClick}
        handleMapClick={handleMapClick}
        handlePointerDown={handlePointerDown}
        handlePointerMove={handlePointerMove}
        handlePointerUp={handlePointerUp}
        handleWheel={handleWheel}
        isDragging={isDragging}
        customMapVector={customMapVector}
        mapContainerRef={mapContainerRef}
        scaleMeters={scaleMeters}
        setPan={setPan}
        setZoom={setZoom}
        setIs3DView={setIs3DView}
        setShowLayersSheet={setShowLayersSheet}
        handleCenterMyLocation={handleCenterMyLocation}
        isCentered={isCentered}
        setIsCentered={setIsCentered}
        routeMidpoint={routeMidpoint}
        showRoutePolyline={activeTab === "directions"}
      />

      {/* ========================================================================= */}
      {/* 3. GOOGLE MAPS BOTTOM SHEET & PLACE DETAILS / ROUTE SUMMARY               */}
      {/* ========================================================================= */}
      {(selectedPlace || activeTab === "directions") && (
        <div
          className={cn(
            "absolute bottom-0 inset-x-0 z-30 bg-white border-t border-gray-200/90 rounded-t-2xl shadow-[0_-4px_20px_rgba(0,0,0,0.15)] pointer-events-auto transition-all duration-300 overflow-y-auto",
            isPlaceSheetExpanded ? "h-[75%]" : "max-h-[46%]",
          )}
        >
          <div
            onClick={() => setIsPlaceSheetExpanded(!isPlaceSheetExpanded)}
            className="w-full py-2 flex items-center justify-center cursor-pointer hover:bg-gray-50 transition-colors"
          >
            <div className="w-9 h-1 bg-gray-300 rounded-full" />
          </div>

          <div className="px-4 pb-4 space-y-3">
            {selectedPlace ? (
              <div className="space-y-3 animate-in slide-in-from-bottom-2">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-[16px] font-bold text-gray-900 leading-tight">
                      {selectedPlace.name}
                    </h3>
                    <div className="flex items-center gap-1.5 text-[11px] text-gray-600 mt-1">
                      <span className="text-gray-600">
                        {selectedPlace.categoryLabel || "Địa điểm"}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => setSelectedPlace(null)}
                    className="p-1 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                <div className="flex items-center gap-2 py-1 overflow-x-auto no-scrollbar">
                  {/* Button Chỉ đường từ đây */}
                  <button
                    onClick={() => {
                      setOriginId(selectedPlace.id);
                      setActiveTab("directions");
                      setSelectingStep(2);
                      setSelectedPlace(null);
                      setPickingTarget("destination");
                    }}
                    className="py-2 px-3 rounded-full text-xs font-semibold bg-[#1A73E8] text-white hover:bg-blue-600 flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
                  >
                    <Navigation className="size-3.5" />
                    <span>Chỉ đường từ đây</span>
                  </button>

                  {selectedPlace.phone && (
                    <a
                      href={`tel:${selectedPlace.phone.replace(/\s+/g, "")}`}
                      className="py-2 px-3 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-full text-xs font-medium flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Phone className="size-3.5 text-gray-600" />
                      <span>Gọi điện</span>
                    </a>
                  )}

                  <button
                    onClick={() => setIsBookmarked(!isBookmarked)}
                    className={cn(
                      "py-2 px-3 rounded-full text-xs font-medium flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0",
                      isBookmarked
                        ? "bg-blue-50 text-[#1A73E8] border border-blue-200"
                        : "bg-gray-100 hover:bg-gray-200 text-gray-800",
                    )}
                  >
                    <Bookmark
                      className={cn(
                        "size-3.5",
                        isBookmarked && "fill-[#1A73E8] text-[#1A73E8]",
                      )}
                    />
                    <span>{isBookmarked ? "Đã lưu" : "Lưu"}</span>
                  </button>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-gray-100 text-[12px] text-gray-700">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="size-4 text-gray-500 shrink-0 mt-0.5" />
                    <span>{selectedPlace.address}</span>
                  </div>

                  {selectedPlace.phone && (
                    <div className="flex items-start gap-2.5">
                      <Phone className="size-4 text-gray-500 shrink-0 mt-0.5" />
                      <span className="text-[#1A73E8] font-mono">
                        {selectedPlace.phone}
                      </span>
                    </div>
                  )}

                  {selectedPlace.plusCode && (
                    <div className="flex items-start gap-2.5">
                      <ExternalLink className="size-4 text-gray-500 shrink-0 mt-0.5" />
                      <span className="text-gray-500 font-mono text-[11px]">
                        Plus Code: {selectedPlace.plusCode}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* DISTANCE MEASUREMENT & DIJKSTRA ROUTE SUMMARY BOTTOM SHEET */
              <div className="space-y-2.5 animate-in slide-in-from-bottom-2">
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-[11px] font-medium text-gray-500 uppercase tracking-wider block">
                      Lộ trình & Khoảng cách
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="text-[24px] font-bold text-[#1A73E8] tracking-tight font-mono">
                        {activeRoute.distanceText}
                      </span>
                      <span className="text-[14px] font-bold text-gray-800">
                        • {activeRoute.durationText}
                      </span>
                    </div>
                    {activeRoute.viaRoute && (
                      <span className="text-[11px] text-gray-500 block mt-0.5">
                        {activeRoute.viaRoute}
                      </span>
                    )}
                  </div>

                  <button
                    onClick={handleSwapLocations}
                    className="px-3 py-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors"
                    title="Đổi chiều"
                  >
                    <ArrowUpDown className="size-3" />
                    <span>Đổi chiều</span>
                  </button>
                </div>

                <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-200/80 space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 text-gray-800">
                    <div className="size-2 rounded-full bg-[#1A73E8] shrink-0" />
                    <span className="font-semibold truncate">
                      A: {origin.name}
                    </span>
                  </div>
                  <div className="w-[1px] h-2 bg-gray-300 ml-1" />
                  <div className="flex items-center gap-2 text-gray-800">
                    <div className="size-2 rounded-full bg-[#EA4335] shrink-0" />
                    <span className="font-semibold truncate">
                      B: {destination.name}
                    </span>
                  </div>
                </div>

                {/* Step-by-step turns along real roads */}
                {activeRoute.steps && activeRoute.steps.length > 0 && (
                  <div className="space-y-1.5 pt-1 border-t border-gray-100">
                    <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
                      Lộ trình chi tiết:
                    </span>
                    <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                      {activeRoute.steps.map((st, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-2 text-[11px] text-gray-700 bg-gray-50/80 p-1.5 rounded-lg border border-gray-100"
                        >
                          <span className="font-mono font-bold text-[#1A73E8] shrink-0">
                            {idx + 1}.
                          </span>
                          <div className="flex-1 min-w-0">
                            <span className="font-medium text-gray-900 block truncate">
                              {st.instruction}
                            </span>
                            {st.subInstruction && (
                              <span className="text-[10px] text-gray-500 block truncate">
                                {st.subInstruction}
                              </span>
                            )}
                          </div>
                          {st.distance && (
                            <span className="text-[10px] font-mono text-gray-500 shrink-0">
                              {st.distance}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => setActiveTab("explore")}
                    className="flex-1 py-2.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <X className="size-3.5" />
                    <span>Đóng chỉ đường</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. LOCATION PICKER MODAL (NO CATEGORY CHIPS, NO STARS)                    */}
      {/* ========================================================================= */}
      {pickingTarget && (
        <div className="absolute inset-0 z-50 bg-white flex flex-col animate-in slide-in-from-bottom-4">
          <div className="p-3 border-b border-gray-200 flex items-center gap-2 bg-gray-50">
            <button
              onClick={() => setPickingTarget(null)}
              className="p-1 rounded-full text-gray-600 hover:text-black cursor-pointer"
            >
              <ChevronLeft className="size-5" />
            </button>
            <div className="flex-1 flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-gray-200 shadow-xs">
              <Search className="size-4 text-gray-400 shrink-0" />
              <input
                type="text"
                value={selectorSearch}
                onChange={(e) => setSelectorSearch(e.target.value)}
                placeholder={
                  pickingTarget === "single"
                    ? "Tìm kiếm địa điểm..."
                    : pickingTarget === "origin"
                      ? "Chọn vị trí thứ 1..."
                      : "Chọn vị trí thứ 2..."
                }
                className="w-full text-xs text-gray-800 bg-transparent outline-none placeholder-gray-400"
              />
              {selectorSearch && (
                <button onClick={() => setSelectorSearch("")}>
                  <X className="size-3.5 text-gray-400" />
                </button>
              )}
            </div>
          </div>

          {/* Subheader when picking destination (Position 2) */}
          {pickingTarget === "destination" && (
            <div className="px-3.5 py-2 bg-blue-50/80 border-b border-blue-100 flex items-center justify-between">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[10px] font-bold text-[#1A73E8] bg-blue-100 px-1.5 py-0.5 rounded">
                  VỊ TRÍ 1
                </span>
                <span className="text-xs font-semibold text-gray-800 truncate">
                  {origin.name}
                </span>
              </div>
              <button
                onClick={() => setPickingTarget(null)}
                className="text-[11px] text-[#1A73E8] font-semibold hover:underline shrink-0 ml-2 cursor-pointer"
              >
                Chạm trên bản đồ
              </button>
            </div>
          )}

          <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
            {filteredPickerLocations.map((loc: CaseLocation) => {
              const isCurrent =
                pickingTarget === "single"
                  ? selectedPlace?.id === loc.id
                  : pickingTarget === "origin"
                    ? loc.id === originId
                    : loc.id === destinationId;

              return (
                <button
                  key={loc.id}
                  onClick={() => handleSelectPickedLocation(loc)}
                  className={cn(
                    "w-full p-3 flex items-start gap-3 text-left hover:bg-blue-50/50 transition-colors cursor-pointer",
                    isCurrent && "bg-blue-50",
                  )}
                >
                  <div
                    className={cn(
                      "size-8 rounded-full flex items-center justify-center shrink-0 mt-0.5",
                      loc.category === "residential"
                        ? "bg-slate-100 text-slate-700"
                        : loc.category === "food"
                          ? "bg-orange-100 text-orange-700"
                          : loc.category === "transit"
                            ? "bg-cyan-100 text-cyan-700"
                            : "bg-blue-100 text-blue-700",
                    )}
                  >
                    <MapPin className="size-4" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <span className="text-[12px] font-bold text-gray-900 block truncate">
                      {loc.name}
                    </span>
                    <p className="text-[10.5px] text-gray-500 truncate mt-0.5">
                      {loc.address}
                    </p>
                    <p className="text-[10px] text-gray-400 line-clamp-1 mt-0.5">
                      {loc.categoryLabel}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. GOOGLE MAPS LAYERS SHEET                                               */}
      {/* ========================================================================= */}
      {showLayersSheet && (
        <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-xs flex flex-col justify-end animate-in fade-in-50">
          <div className="bg-white rounded-t-3xl p-4 shadow-2xl space-y-4 animate-in slide-in-from-bottom-6">
            <div className="flex items-center justify-between border-b border-gray-100 pb-2">
              <h3 className="text-sm font-bold text-gray-900">Loại bản đồ</h3>
              <button
                onClick={() => setShowLayersSheet(false)}
                className="p-1 text-gray-500 hover:text-black cursor-pointer"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => {
                  setMapLayer("standard");
                  setShowLayersSheet(false);
                }}
                className={cn(
                  "p-3 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer",
                  mapLayer === "standard"
                    ? "border-[#1A73E8] bg-blue-50/50"
                    : "border-gray-200 hover:bg-gray-50",
                )}
              >
                <div className="w-16 h-12 rounded-lg bg-[#E5E3DF] border border-gray-300 flex items-center justify-center font-bold text-[10px] text-gray-700">
                  Mặc định
                </div>
                <span className="text-xs font-semibold text-gray-800">
                  Mặc định
                </span>
              </button>

              <button
                onClick={() => {
                  setMapLayer("satellite");
                  setShowLayersSheet(false);
                }}
                className={cn(
                  "p-3 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer",
                  mapLayer === "satellite"
                    ? "border-[#1A73E8] bg-blue-50/50"
                    : "border-gray-200 hover:bg-gray-50",
                )}
              >
                <div className="w-16 h-12 rounded-lg bg-[#18232c] border border-gray-700 flex items-center justify-center font-bold text-[10px] text-gray-200">
                  Vệ tinh
                </div>
                <span className="text-xs font-semibold text-gray-800">
                  Vệ tinh
                </span>
              </button>
            </div>

            <div className="border-t border-gray-100 pt-3">
              <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                Chi tiết bản đồ
              </div>
              <button
                onClick={() => setShowTrafficLayer(!showTrafficLayer)}
                className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-gray-50 cursor-pointer"
              >
                <span className="text-xs text-gray-800 font-medium">
                  Giao thông trực tiếp
                </span>
                <div
                  className={cn(
                    "w-9 h-5 rounded-full transition-colors relative flex items-center px-0.5",
                    showTrafficLayer ? "bg-[#1A73E8]" : "bg-gray-300",
                  )}
                >
                  <div
                    className={cn(
                      "size-4 rounded-full bg-white shadow-sm transition-transform",
                      showTrafficLayer ? "translate-x-4" : "translate-x-0",
                    )}
                  />
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
