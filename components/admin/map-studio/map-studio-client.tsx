"use client";

import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import type {
  Point,
  MapVectorData,
  AnyMapFeature,
  MapStudioTool,
  WaterFeature,
  RoadFeature,
  RailwayFeature,
  ZoneFeature,
  PoiFeature,
  PoiCategory,
  LabelFeature,
} from "@/lib/types/map-vector";
import { snapPoint, getEmptyMapVectorData } from "@/lib/maps/vector-utils";
import { simplifyPolyline } from "@/lib/maps/simplify-polyline";
import { MapStudioSidebar, type FeatureLayerItem } from "./map-studio-sidebar";
import { MapStudioHeader, MapStudioToolsPalette } from "./map-studio-toolbar";
import { MapStudioCanvas } from "./map-studio-canvas";

// Color palettes for authentic Apple Maps-style urban vector map aesthetic

const NO_HIDDEN_FEATURES: Record<string, boolean> = {};
const MIN_ZOOM = 0.02;

// Put one edited feature back into the map (used when a drag is committed)
function replaceFeature(
  data: MapVectorData,
  feat: AnyMapFeature,
): MapVectorData {
  const swap = <T extends { id: string }>(list: T[]): T[] =>
    list.map((f) => (f.id === feat.id ? (feat as unknown as T) : f));
  return {
    ...data,
    water: swap(data.water),
    zones: swap(data.zones),
    roads: swap(data.roads),
    railways: swap(data.railways),
    pois: swap(data.pois),
    labels: swap(data.labels),
  };
}

export function MapStudioClient() {
  // Core Map Vector Data (Khởi tạo rỗng, nạp 100% dữ liệu thật từ Database)
  const [mapData, setMapData] = useState<MapVectorData>(() =>
    getEmptyMapVectorData("case_000"),
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [history, setHistory] = useState<MapVectorData[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const mapDataRef = useRef<MapVectorData>(mapData);
  const historyRef = useRef<MapVectorData[]>([]);
  const historyIndexRef = useRef<number>(-1);

  useEffect(() => {
    mapDataRef.current = mapData;
  }, [mapData]);

  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  useEffect(() => {
    historyIndexRef.current = historyIndex;
  }, [historyIndex]);

  // Canvas Viewport Pan & Zoom
  // Zoom cao hơn để không render toàn bộ bản đồ lúc mở, pan vào trung tâm thế giới
  const [zoom, setZoom] = useState<number>(1.8);
  const [pan, setPan] = useState<Point>({ x: -4000, y: -8000 });
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const panRef = useRef(pan);
  panRef.current = pan;
  const pendingFitRef = useRef(false);
  const [isPanning, setIsPanning] = useState(false);
  const isPanningRef = useRef(false);
  const panStart = useRef<Point>({ x: 0, y: 0 });
  const currentPanRef = useRef<Point>({ x: 80, y: 50 });
  const rafPanId = useRef<number | null>(null);
  const rafZoomId = useRef<number | null>(null);
  const zoomDebounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Active Tool & State
  const [activeTool, setActiveTool] = useState<MapStudioTool>("select");
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(
    null,
  );
  const [selectedVertexIndex, setSelectedVertexIndex] = useState<number | null>(
    null,
  );
  const [isDraggingVertex, setIsDraggingVertex] = useState(false);
  const [isDraggingFeature, setIsDraggingFeature] = useState(false);
  const dragFeatureStartRef = useRef<Point>({ x: 0, y: 0 });
  const initialFeatureRef = useRef<AnyMapFeature | null>(null);
  // While dragging a vertex or a whole feature, only this copy changes; mapData,
  // history, layer list and spatial indexes are updated once on mouse up.
  const [dragPreview, setDragPreview] = useState<AnyMapFeature | null>(null);
  const dragPreviewRef = useRef<AnyMapFeature | null>(null);
  const showDragPreview = (feat: AnyMapFeature) => {
    dragPreviewRef.current = feat;
    setDragPreview(feat);
  };
  const commitDragPreview = () => {
    const feat = dragPreviewRef.current;
    if (!feat) return;
    dragPreviewRef.current = null;
    setDragPreview(null);
    pushHistory(replaceFeature(mapDataRef.current, feat));
  };
  const hasFeatureMovedRef = useRef<boolean>(false);

  // In-progress Drawing State
  const [drawingPoints, setDrawingPoints] = useState<Point[]>([]);
  // Freehand stroke being dragged (draw tools and pen), kept out of React state
  const strokeRef = useRef<Point[] | null>(null);
  const strokePreviewRef = useRef<SVGPolylineElement>(null);
  // Vertex handles are hidden until the author asks for them (E)
  const [editPoints, setEditPoints] = useState(false);

  // Tool Sub-options
  const [poiCategory, setPoiCategory] = useState<PoiCategory>("crime_scene");

  // Canvas Settings
  const [showGrid, setShowGrid] = useState(false);
  const gridSize = 25;
  const [showPhoneOverlay, setShowPhoneOverlay] = useState(false);
  const [viewMode, setViewMode] = useState<"admin" | "player">("admin");
  // Inspector panel opens on double-click of a feature and closes with the selection
  const [inspectorOpen, setInspectorOpen] = useState(false);

  // UI state
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "success" | "error">(
    "idle",
  );

  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const isSpacePressedRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const containerRectRef = useRef<DOMRect | null>(null);
  const coordRef = useRef<HTMLSpanElement>(null);
  const candidateLineRef = useRef<SVGLineElement>(null);
  const candidateDotRef = useRef<SVGCircleElement>(null);

  const handleSelectFeature = useCallback((id: string) => {
    setSelectedFeatureId(id);
    setSelectedVertexIndex(null);
  }, []);

  // 1. Load initial data from API
  useEffect(() => {
    // Local draft recovery was removed: free the old ~700 KB draft left in browsers
    localStorage.removeItem("map_studio_draft_case_000");
    let isMounted = true;
    async function loadData() {
      try {
        const res = await fetch("/api/admin/map-vector");
        const json = await res.json();
        if (json.success && json.data && isMounted) {
          setMapData(json.data);
          mapDataRef.current = json.data;
          setHistory([json.data]);
          historyRef.current = [json.data];
          setHistoryIndex(0);
          historyIndexRef.current = 0;
          pendingFitRef.current = true;
        }
      } catch (err) {
        console.warn("Could not load map vector from server:", err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }
    loadData();
    return () => {
      isMounted = false;
    };
  }, []);

  // Cache container bounding rect to eliminate synchronous layout reflows during pointermove
  useEffect(() => {
    const updateRect = () => {
      if (containerRef.current) {
        containerRectRef.current = containerRef.current.getBoundingClientRect();
      }
    };
    updateRect();
    window.addEventListener("resize", updateRect);
    window.addEventListener("scroll", updateRect, true);
    return () => {
      window.removeEventListener("resize", updateRect);
      window.removeEventListener("scroll", updateRect, true);
    };
  }, []);

  // Push state to undo/redo history
  const pushHistory = useCallback((newData: MapVectorData) => {
    setMapData(newData);
    mapDataRef.current = newData;
    const currentIdx = historyIndexRef.current;
    const currentHist = historyRef.current;
    const sliced = currentHist.slice(0, currentIdx + 1);
    const nextHist = [...sliced, newData];
    const nextIdx = sliced.length;

    historyRef.current = nextHist;
    historyIndexRef.current = nextIdx;
    setHistory(nextHist);
    setHistoryIndex(nextIdx);
    setSaveStatus("idle");
  }, []);

  const handleUndo = useCallback(() => {
    const currentIdx = historyIndexRef.current;
    const currentHist = historyRef.current;
    if (currentIdx > 0) {
      const newIndex = currentIdx - 1;
      historyIndexRef.current = newIndex;
      setHistoryIndex(newIndex);
      const targetState = currentHist[newIndex];
      mapDataRef.current = targetState;
      setMapData(targetState);
      setSelectedFeatureId(null);
      setSelectedVertexIndex(null);
    }
  }, []);

  const handleRedo = useCallback(() => {
    const currentIdx = historyIndexRef.current;
    const currentHist = historyRef.current;
    if (currentIdx < currentHist.length - 1) {
      const newIndex = currentIdx + 1;
      historyIndexRef.current = newIndex;
      setHistoryIndex(newIndex);
      const targetState = currentHist[newIndex];
      mapDataRef.current = targetState;
      setMapData(targetState);
      setSelectedFeatureId(null);
      setSelectedVertexIndex(null);
    }
  }, []);

  // Save map data to API
  const handleSave = async () => {
    setIsSaving(true);
    setSaveStatus("idle");
    try {
      const res = await fetch("/api/admin/map-vector", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId: mapData.caseId || "case_000",
          mapData,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setSaveStatus("success");
        setTimeout(() => setSaveStatus("idle"), 3000);
      } else {
        setSaveStatus("error");
      }
    } catch {
      setSaveStatus("error");
    } finally {
      setIsSaving(false);
    }
  };

  // Nhân bản đối tượng đang chọn (Ctrl+D)
  const handleDuplicateSelected = () => {
    if (!selectedFeatureId) return;
    const offset = 40;
    const offsetPoints = (pts: Point[]) =>
      pts.map((p) => ({ x: p.x + offset, y: p.y + offset }));

    const newWater = mapData.water.find((w) => w.id === selectedFeatureId);
    if (newWater) {
      const dup = {
        ...newWater,
        id: `water-${Date.now()}`,
        name: `${newWater.name} (Bản sao)`,
        points: offsetPoints(newWater.points),
      };
      pushHistory({ ...mapData, water: [...mapData.water, dup] });
      setSelectedFeatureId(dup.id);
      return;
    }
    const newRoad = mapData.roads.find((r) => r.id === selectedFeatureId);
    if (newRoad) {
      const dup = {
        ...newRoad,
        id: `road-${Date.now()}`,
        name: `${newRoad.name} (Bản sao)`,
        points: offsetPoints(newRoad.points),
      };
      pushHistory({ ...mapData, roads: [...mapData.roads, dup] });
      setSelectedFeatureId(dup.id);
      return;
    }
    const newRw = mapData.railways.find((rw) => rw.id === selectedFeatureId);
    if (newRw) {
      const dup = {
        ...newRw,
        id: `railway-${Date.now()}`,
        name: `${newRw.name} (Bản sao)`,
        points: offsetPoints(newRw.points),
      };
      pushHistory({ ...mapData, railways: [...mapData.railways, dup] });
      setSelectedFeatureId(dup.id);
      return;
    }
    const newZone = mapData.zones.find((z) => z.id === selectedFeatureId);
    if (newZone) {
      const dup = {
        ...newZone,
        id: `zone-${Date.now()}`,
        name: `${newZone.name} (Bản sao)`,
        points: offsetPoints(newZone.points),
      };
      pushHistory({ ...mapData, zones: [...mapData.zones, dup] });
      setSelectedFeatureId(dup.id);
      return;
    }
    const newPoi = mapData.pois.find((p) => p.id === selectedFeatureId);
    if (newPoi) {
      const dup = {
        ...newPoi,
        id: `poi-${Date.now()}`,
        name: `${newPoi.name} (Bản sao)`,
        x: newPoi.x + offset,
        y: newPoi.y + offset,
      };
      pushHistory({ ...mapData, pois: [...mapData.pois, dup] });
      setSelectedFeatureId(dup.id);
      return;
    }
    const newLabel = mapData.labels.find((l) => l.id === selectedFeatureId);
    if (newLabel) {
      const dup = {
        ...newLabel,
        id: `label-${Date.now()}`,
        text: `${newLabel.text} (Bản sao)`,
        x: newLabel.x + offset,
        y: newLabel.y + offset,
      };
      pushHistory({ ...mapData, labels: [...mapData.labels, dup] });
      setSelectedFeatureId(dup.id);
      return;
    }
  };

  // Spatial Hash Grid for O(1) localized vertex magnetic snapping (cell size: 80px)
  const vertexSpatialGrid = useMemo(() => {
    const cellSize = 80;
    const grid = new Map<string, Point[]>();

    const addPoint = (p: Point) => {
      const cx = Math.floor(p.x / cellSize);
      const cy = Math.floor(p.y / cellSize);
      const key = `${cx},${cy}`;
      let cell = grid.get(key);
      if (!cell) {
        cell = [];
        grid.set(key, cell);
      }
      cell.push(p);
    };

    mapData.roads.forEach((r) => r.points.forEach(addPoint));
    mapData.railways.forEach((rw) => rw.points.forEach(addPoint));
    mapData.water.forEach((w) => w.points.forEach(addPoint));
    mapData.pois.forEach((p) => addPoint({ x: p.x, y: p.y }));

    return { grid, cellSize };
  }, [mapData]);

  // Screen to Canvas Coordinates Converter (Zero layout thrashing & O(1) snapping)
  const getCanvasCoords = useCallback(
    (
      e: React.MouseEvent | React.TouchEvent | MouseEvent,
      snap = true,
    ): Point => {
      if (!containerRef.current) return { x: 0, y: 0 };
      const rect =
        containerRectRef.current ||
        containerRef.current.getBoundingClientRect();
      const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
      const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;

      const curPan = currentPanRef.current;
      const curZoom = zoomRef.current;
      const rawX = (clientX - rect.left - curPan.x) / curZoom;
      const rawY = (clientY - rect.top - curPan.y) / curZoom;
      if (!snap) return { x: rawX, y: rawY };

      // O(1) Snap candidates: check only 3x3 surrounding spatial cells (10-20 points max instead of 10,000)
      const candidatePoints: Point[] = [];
      const { grid, cellSize } = vertexSpatialGrid;
      const cx = Math.floor(rawX / cellSize);
      const cy = Math.floor(rawY / cellSize);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const cell = grid.get(`${cx + dx},${cy + dy}`);
          if (cell) {
            candidatePoints.push(...cell);
          }
        }
      }

      return snapPoint(
        { x: rawX, y: rawY },
        gridSize,
        false,
        candidatePoints,
        14,
      );
    },
    [gridSize, vertexSpatialGrid],
  );

  // Find currently selected feature
  const selectedFeature = useMemo(() => {
    if (!selectedFeatureId) return null;
    return (
      mapData.water.find((w) => w.id === selectedFeatureId) ||
      mapData.zones.find((z) => z.id === selectedFeatureId) ||
      mapData.roads.find((r) => r.id === selectedFeatureId) ||
      mapData.railways.find((rw) => rw.id === selectedFeatureId) ||
      mapData.pois.find((p) => p.id === selectedFeatureId) ||
      mapData.labels.find((l) => l.id === selectedFeatureId) ||
      null
    );
  }, [selectedFeatureId, mapData]);

  // Native Non-Passive Wheel Event Listener on Canvas Container:
  // - Vị trí chuột ở TRONG Canvas:
  //   + Ctrl / Command + Wheel: Zoom Canvas mượt mà (Exponential Continuous Zoom) theo vị trí con trỏ chuột
  //   + Cuộn chuột thông thường (không Ctrl): Pan / di chuyển góc nhìn Canvas (Shift + Wheel = cuộn ngang)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const onNativeWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        // Chặn hoàn toàn trình duyệt zoom toàn trang khi chuột đang ở trong Canvas
        e.preventDefault();
        e.stopPropagation();

        // Tính toán tỉ lệ zoom mượt mà theo deltaY chuẩn hóa (hỗ trợ cả trackpad pinch và con lăn chuột vật lý)
        const delta = Math.max(-100, Math.min(100, e.deltaY));
        const zoomFactor = Math.exp(-delta * 0.0035);

        const currentZoom = zoomRef.current;
        const currentPan = currentPanRef.current;
        const newZoom = Math.min(
          4.0,
          Math.max(MIN_ZOOM, currentZoom * zoomFactor),
        );

        const rect = container.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        const newPan = {
          x: mouseX - (mouseX - currentPan.x) * (newZoom / currentZoom),
          y: mouseY - (mouseY - currentPan.y) * (newZoom / currentZoom),
        };

        currentPanRef.current = newPan;
        panRef.current = newPan;
        zoomRef.current = newZoom;

        // 144Hz direct GPU transform update: loại bỏ hoàn toàn glitch và khựng hình do React reconciliation
        if (!rafZoomId.current) {
          rafZoomId.current = requestAnimationFrame(() => {
            if (svgRef.current) {
              svgRef.current.style.transform = `translate3d(${currentPanRef.current.x}px, ${currentPanRef.current.y}px, 0px) scale(${zoomRef.current})`;
              svgRef.current.style.setProperty("--map-zoom", String(zoomRef.current));
            }
            rafZoomId.current = null;
          });
        }

        // Debounce commit state về React sau khi ngừng lăn bánh xe chuột để Viewport Culling cập nhật chính xác
        if (zoomDebounceTimerRef.current) {
          clearTimeout(zoomDebounceTimerRef.current);
        }
        zoomDebounceTimerRef.current = setTimeout(() => {
          setPan({ ...currentPanRef.current });
          setZoom(zoomRef.current);
        }, 80);
      } else {
        // Cuộn chuột bình thường trong canvas: Pan góc nhìn mượt mà
        e.preventDefault();
        const newPan = {
          x: currentPanRef.current.x - (e.shiftKey ? e.deltaY : e.deltaX),
          y: currentPanRef.current.y - (e.shiftKey ? 0 : e.deltaY),
        };
        currentPanRef.current = newPan;
        panRef.current = newPan;

        if (!rafPanId.current) {
          rafPanId.current = requestAnimationFrame(() => {
            if (svgRef.current) {
              svgRef.current.style.transform = `translate3d(${currentPanRef.current.x}px, ${currentPanRef.current.y}px, 0px) scale(${zoomRef.current})`;
              svgRef.current.style.setProperty("--map-zoom", String(zoomRef.current));
            }
            rafPanId.current = null;
          });
        }

        if (zoomDebounceTimerRef.current) {
          clearTimeout(zoomDebounceTimerRef.current);
        }
        zoomDebounceTimerRef.current = setTimeout(() => {
          setPan({ ...currentPanRef.current });
        }, 80);
      }
    };

    container.addEventListener("wheel", onNativeWheel, { passive: false });
    return () => {
      container.removeEventListener("wheel", onNativeWheel);
      if (zoomDebounceTimerRef.current)
        clearTimeout(zoomDebounceTimerRef.current);
      if (rafZoomId.current) cancelAnimationFrame(rafZoomId.current);
    };
  }, []);

  // Start dragging an entire feature (Move Tool)
  const handleFeatureMouseDown = useCallback(
    (e: React.MouseEvent, id: string) => {
      if (e.button !== 0) return;
      if (isSpacePressedRef.current || activeTool === "pan") return;
      if (activeTool !== "select") return;

      e.stopPropagation();
      setSelectedFeatureId(id);
      setSelectedVertexIndex(null);

      const pt = getCanvasCoords(e);
      setIsDraggingFeature(true);
      dragFeatureStartRef.current = pt;

      const feat =
        mapDataRef.current.water.find((w) => w.id === id) ||
        mapDataRef.current.zones.find((z) => z.id === id) ||
        mapDataRef.current.roads.find((r) => r.id === id) ||
        mapDataRef.current.railways.find((rw) => rw.id === id) ||
        mapDataRef.current.pois.find((p) => p.id === id) ||
        mapDataRef.current.labels.find((l) => l.id === id);

      if (feat) {
        initialFeatureRef.current = JSON.parse(JSON.stringify(feat));
        hasFeatureMovedRef.current = false;
      }
    },
    [activeTool, getCanvasCoords],
  );

  // Pointer Down on Canvas
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    // Middle click or Spacebar or Pan tool triggers panning
    if (e.button === 1 || activeTool === "pan" || isSpacePressedRef.current) {
      setIsPanning(true);
      isPanningRef.current = true;
      panStart.current = {
        x: e.clientX - currentPanRef.current.x,
        y: e.clientY - currentPanRef.current.y,
      };
      return;
    }

    if (e.button !== 0) return;
    const pt = getCanvasCoords(e);

    // Tool: SELECT
    if (activeTool === "select") {
      const target = e.target as HTMLElement;
      // If clicking directly on empty canvas background
      if (target.id === "map-canvas-bg" || target.tagName === "svg") {
        setSelectedFeatureId(null);
        setSelectedVertexIndex(null);
      }
      return;
    }

    // Tool: POI (One-click pin drop)
    if (activeTool === "poi") {
      const newPoi: PoiFeature = {
        id: `poi-${Date.now()}`,
        name: `Địa danh mới #${mapData.pois.length + 1}`,
        category: poiCategory,
        x: Math.round(pt.x),
        y: Math.round(pt.y),
        address: "Đang cập nhật địa chỉ...",
        description: "Ghi chú nghiệp vụ điều tra...",
        badgeNumber: mapData.pois.length + 1,
        zIndex: 30,
      };
      pushHistory({
        ...mapData,
        pois: [...mapData.pois, newPoi],
      });
      setSelectedFeatureId(newPoi.id);
      setActiveTool("select");
      return;
    }

    // Tool: LABEL (One-click text drop)
    if (activeTool === "label") {
      const newLabel: LabelFeature = {
        id: `label-${Date.now()}`,
        text: "TÊN ĐỊA DANH / PHÂN KHU",
        x: Math.round(pt.x),
        y: Math.round(pt.y),
        fontSize: 16,
        color: "#475569",
        letterSpacing: 4,
        fontWeight: "bold",
        zIndex: 25,
      };
      pushHistory({
        ...mapData,
        labels: [...mapData.labels, newLabel],
      });
      setSelectedFeatureId(newLabel.id);
      setActiveTool("select");
      return;
    }

    // Tool: WATER / ROAD / RAILWAY / ZONE / RESHAPE: start a stroke.
    // Mouse up decides: a short press adds one vertex, a drag becomes a freehand line.
    strokeRef.current = [pt];
  };

  // Click (no drag) with a draw tool: add one vertex to the multi-point line
  const addClickPoint = (pt: Point) => {
    setDrawingPoints((prev) => {
      if (prev.length > 0) {
        const last = prev[prev.length - 1];
        // Distance filter: ignore duplicate/accidental clicks within 3px of last vertex
        if (Math.hypot(pt.x - last.x, pt.y - last.y) < 3) {
          return prev;
        }
      }
      return [...prev, pt];
    });
  };

  // Pointer Move on Canvas
  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    // 144Hz Zero-Latency Pan Engine: bypass React reconciliation loop during drag
    if (isPanningRef.current) {
      const newX = e.clientX - panStart.current.x;
      const newY = e.clientY - panStart.current.y;
      currentPanRef.current = { x: newX, y: newY };
      panRef.current = currentPanRef.current;

      if (!rafPanId.current) {
        rafPanId.current = requestAnimationFrame(() => {
          if (svgRef.current) {
            svgRef.current.style.transform = `translate3d(${currentPanRef.current.x}px, ${currentPanRef.current.y}px, 0px) scale(${zoomRef.current})`;
          }
          rafPanId.current = null;
        });
      }
      return;
    }

    const pt = getCanvasCoords(e);

    // Freehand stroke: sample raw (unsnapped) points, at most one every 2 screen px
    const stroke = strokeRef.current;
    if (stroke) {
      const raw = getCanvasCoords(e, false);
      const last = stroke[stroke.length - 1];
      if (Math.hypot(raw.x - last.x, raw.y - last.y) >= 2 / zoomRef.current) {
        stroke.push(raw);
        strokePreviewRef.current?.setAttribute(
          "points",
          stroke.map((p) => `${p.x},${p.y}`).join(" "),
        );
      }
      return;
    }

    // Direct DOM update for zero-cost coordinate tracking (no React re-renders during hover)
    if (coordRef.current) {
      coordRef.current.textContent = `X: ${Math.round(pt.x)} Y: ${Math.round(pt.y)}`;
    }

    // Direct 144Hz DOM mutation for candidate drawing preview (Zero React reconciliation overhead)
    if (drawingPoints.length > 0) {
      if (candidateLineRef.current) {
        candidateLineRef.current.setAttribute("x2", pt.x.toString());
        candidateLineRef.current.setAttribute("y2", pt.y.toString());
      }
      if (candidateDotRef.current) {
        candidateDotRef.current.setAttribute("cx", pt.x.toString());
        candidateDotRef.current.setAttribute("cy", pt.y.toString());
      }
    }

    // Dragging an existing vertex
    if (isDraggingVertex && selectedFeatureId && selectedVertexIndex !== null) {
      updateVertex(selectedFeatureId, selectedVertexIndex, pt);
      return;
    }

    // Dragging an entire feature (Move Tool)
    if (isDraggingFeature && selectedFeatureId && initialFeatureRef.current) {
      const dx = pt.x - dragFeatureStartRef.current.x;
      const dy = pt.y - dragFeatureStartRef.current.y;

      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        hasFeatureMovedRef.current = true;
        const initial = initialFeatureRef.current;
        if ("points" in initial) {
          showDragPreview({
            ...initial,
            points: (initial.points as Point[]).map((p) => ({
              x: Math.round(p.x + dx),
              y: Math.round(p.y + dy),
            })),
          } as AnyMapFeature);
        } else if ("x" in initial && "y" in initial) {
          showDragPreview({
            ...initial,
            x: Math.round(initial.x + dx),
            y: Math.round(initial.y + dy),
          } as AnyMapFeature);
        }
      }
      return;
    }
  };

  // Pointer Up
  const handleCanvasMouseUp = () => {
    const stroke = strokeRef.current;
    if (stroke) {
      strokeRef.current = null;
      strokePreviewRef.current?.setAttribute("points", "");
      let length = 0;
      for (let i = 1; i < stroke.length; i++) {
        length += Math.hypot(
          stroke[i].x - stroke[i - 1].x,
          stroke[i].y - stroke[i - 1].y,
        );
      }
      const isDrag = length > 6 / zoomRef.current;
      // Simplify in screen space: ~1.5 screen px of error at any zoom level
      const tolerance = Math.max(0.8, 1.5 / zoomRef.current);
      if (activeTool === "pen") {
        if (isDrag) reshapeSelected(simplifyPolyline(stroke, tolerance, false));
      } else if (!isDrag) {
        addClickPoint(stroke[0]);
      } else {
        finishDrawing([...drawingPoints, ...stroke], tolerance);
      }
      return;
    }

    if (isPanningRef.current) {
      isPanningRef.current = false;
      setIsPanning(false);
      if (rafPanId.current) {
        cancelAnimationFrame(rafPanId.current);
        rafPanId.current = null;
      }
      // Đồng bộ React state 1 lần duy nhất khi thả tay để Viewport Culling tính toán lại bounds chính xác
      setPan({ ...currentPanRef.current });
    }
    if (isDraggingVertex) {
      setIsDraggingVertex(false);
      // Lưu lại vị trí đỉnh sau khi kéo vào lịch sử Undo
      commitDragPreview();
    }
    if (isDraggingFeature) {
      setIsDraggingFeature(false);
      if (hasFeatureMovedRef.current) {
        commitDragPreview();
      }
      initialFeatureRef.current = null;
    }
  };

  // Double-click: open the inspector for the selected feature (select tool),
  // or finish a click-by-click line (draw tools)
  const handleCanvasDoubleClick = () => {
    if (activeTool === "select") {
      if (selectedFeatureId) setInspectorOpen(true);
      return;
    }
    finishDrawing();
  };

  useEffect(() => {
    if (!selectedFeatureId) setInspectorOpen(false);
  }, [selectedFeatureId]);

  // Finish multi-point drawing (Double click or Enter)
  const finishDrawing = (
    rawPoints: Point[] = drawingPoints,
    tolerance = 1.2,
  ) => {
    if (rawPoints.length < 2) {
      setDrawingPoints([]);
      return;
    }

    // Auto-simplify polyline using RDP & Radial distance (simplify-js algorithm)
    // Compresses redundant collinear vertices by 70-85% while preserving true visual curves
    const simplified = simplifyPolyline(rawPoints, tolerance, false);
    const pts = simplified.length >= 2 ? simplified : rawPoints;

    const id = `${activeTool}-${Date.now()}`;

    if (activeTool === "line") {
      const newRoad: RoadFeature = {
        id,
        name: "",
        type: "avenue",
        points: pts,
        width: 10,
        color: "#FFFFFF",
        casingColor: "#B8CBD8",
        casingWidth: 2,
        smooth: true,
        zIndex: 12,
      };
      pushHistory({ ...mapData, roads: [...mapData.roads, newRoad] });
      setSelectedFeatureId(newRoad.id);
    } else if (activeTool === "shape") {
      const newZone: ZoneFeature = {
        id,
        name: "",
        category: "residential",
        points: pts,
        fillColor: "#E2E8F0",
        strokeColor: "#CBD5E1",
        strokeWidth: 1.5,
        opacity: 0.85,
        zIndex: 4,
      };
      pushHistory({ ...mapData, zones: [...mapData.zones, newZone] });
      setSelectedFeatureId(newZone.id);
    }

    setDrawingPoints([]);
  };

  // Update vertex of selected feature
  const updateVertex = (
    featureId: string,
    vertexIdx: number,
    newPoint: Point,
  ) => {
    const base =
      dragPreviewRef.current?.id === featureId
        ? dragPreviewRef.current
        : selectedFeature;
    if (!base || base.id !== featureId || !("points" in base)) return;
    const points = [...base.points];
    points[vertexIdx] = newPoint;
    showDragPreview({ ...base, points } as AnyMapFeature);
  };

  // Reshape tool (Illustrator pencil style): a stroke that starts and ends near the
  // selected line replaces the section between those two points. On an open line,
  // a stroke that only starts near it redraws the nearer end.
  const reshapeSelected = (stroke: Point[]) => {
    const feat = selectedFeature;
    if (!feat || !("points" in feat) || stroke.length < 2) return;
    const id = feat.id;
    const pts = feat.points as Point[];
    const closed =
      mapData.zones.some((z) => z.id === id) ||
      ("closed" in feat && feat.closed === true);

    const nearest = (p: Point) => {
      let index = -1;
      let dist = Infinity;
      pts.forEach((q, i) => {
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < dist) {
          dist = d;
          index = i;
        }
      });
      return { index, dist };
    };

    const reach = 24 / zoomRef.current;
    const start = nearest(stroke[0]);
    const end = nearest(stroke[stroke.length - 1]);
    if (start.dist > reach) return;

    let next: Point[];
    if (end.dist > reach) {
      if (closed) return;
      next =
        start.index >= pts.length / 2
          ? [...pts.slice(0, start.index), ...stroke]
          : [...[...stroke].reverse(), ...pts.slice(start.index + 1)];
    } else {
      let i = start.index;
      let j = end.index;
      let s = stroke;
      if (i > j) {
        [i, j] = [j, i];
        s = [...stroke].reverse();
      }
      if (closed && j - i > pts.length / 2) {
        // Shorter side of a closed shape is the wrap-around part: keep i..j
        next = [...pts.slice(i + 1, j), ...[...s].reverse()];
      } else {
        next = [...pts.slice(0, i), ...s, ...pts.slice(j + 1)];
      }
    }
    if (next.length < 2) return;

    const withPoints = <T extends { id: string; points: Point[] }>(f: T): T =>
      f.id === id ? { ...f, points: next } : f;
    pushHistory({
      ...mapData,
      water: mapData.water.map(withPoints),
      zones: mapData.zones.map(withPoints),
      roads: mapData.roads.map(withPoints),
      railways: mapData.railways.map(withPoints),
    });
    setSelectedVertexIndex(null);
  };

  // Delete selected feature or active vertex
  const handleDeleteSelected = () => {
    if (!selectedFeatureId) return;

    pushHistory({
      ...mapData,
      water: mapData.water.filter((w) => w.id !== selectedFeatureId),
      zones: mapData.zones.filter((z) => z.id !== selectedFeatureId),
      roads: mapData.roads.filter((r) => r.id !== selectedFeatureId),
      railways: mapData.railways.filter((rw) => rw.id !== selectedFeatureId),
      pois: mapData.pois.filter((p) => p.id !== selectedFeatureId),
      labels: mapData.labels.filter((l) => l.id !== selectedFeatureId),
    });
    setSelectedFeatureId(null);
    setSelectedVertexIndex(null);
  };

  // Reorder Layer Z-Index (Bring forward / Send backward)
  const handleReorder = (direction: "up" | "down") => {
    if (!selectedFeatureId) return;

    const delta = direction === "up" ? 1 : -1;
    const updateZ = (item: { id: string; zIndex: number }) =>
      item.id === selectedFeatureId
        ? { ...item, zIndex: Math.max(1, item.zIndex + delta) }
        : item;

    pushHistory({
      ...mapData,
      water: mapData.water.map(updateZ) as WaterFeature[],
      zones: mapData.zones.map(updateZ) as ZoneFeature[],
      roads: mapData.roads.map(updateZ) as RoadFeature[],
      railways: mapData.railways.map(updateZ) as RailwayFeature[],
      pois: mapData.pois.map(updateZ) as PoiFeature[],
      labels: mapData.labels.map(updateZ) as LabelFeature[],
    });
  };

  // Keyboard Shortcuts (Delete, Undo, Redo, Finish Drawing, Space Panning)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        (e.target as HTMLElement).tagName === "INPUT" ||
        (e.target as HTMLElement).tagName === "TEXTAREA"
      )
        return;

      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        isSpacePressedRef.current = true;
        setIsSpacePressed(true);
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        handleDeleteSelected();
      } else if (e.key === "Enter") {
        finishDrawing();
      } else if (e.key === "Escape") {
        strokeRef.current = null;
        strokePreviewRef.current?.setAttribute("points", "");
        setDrawingPoints([]);
        setSelectedFeatureId(null);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key === "d") {
        e.preventDefault();
        handleDuplicateSelected();
      } else if (e.key === "v") setActiveTool("select");
      else if (e.key === "l") setActiveTool("line");
      else if (e.key === "s") setActiveTool("shape");
      else if (e.key === "b") setActiveTool("pen");
      else if (e.key === "p") setActiveTool("poi");
      else if (e.key === "n") setActiveTool("label");
      else if (e.key === "h") setActiveTool("pan");
      else if (e.key === "e") setEditPoints((v) => !v);
      else if (e.key === "+" || e.key === "=") {
        if (e.ctrlKey || e.metaKey) e.preventDefault();
        setZoom((z) => Math.min(4.0, z + 0.15));
      } else if (e.key === "-" || e.key === "_") {
        if (e.ctrlKey || e.metaKey) e.preventDefault();
        setZoom((z) => Math.max(MIN_ZOOM, z - 0.15));
      } else if ((e.ctrlKey || e.metaKey) && e.key === "0") {
        e.preventDefault();
        fitAllFeatures();
      } else if (e.key === "f" && !e.ctrlKey && !e.metaKey) {
        fitAllFeatures();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        isSpacePressedRef.current = false;
        setIsSpacePressed(false);
      }
    };

    const handleWindowBlur = () => {
      isSpacePressedRef.current = false;
      setIsSpacePressed(false);
      if (isPanningRef.current) {
        handleCanvasMouseUp();
      }
    };

    const handleWindowMouseUp = () => {
      if (isPanningRef.current || isDraggingVertex || isDraggingFeature) {
        handleCanvasMouseUp();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("mouseup", handleWindowMouseUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("mouseup", handleWindowMouseUp);
    };
  }, [
    selectedFeatureId,
    drawingPoints,
    historyIndex,
    history,
    isDraggingVertex,
    isDraggingFeature,
  ]);

  // Sorting all features for z-index order
  const allFeaturesSorted = useMemo(() => {
    const list: FeatureLayerItem[] = [];
    mapData.water.forEach((item) => list.push({ type: "water", item }));
    mapData.zones.forEach((item) => list.push({ type: "zone", item }));
    mapData.buildings?.forEach((item) => list.push({ type: "building", item }));
    mapData.roads.forEach((item) => list.push({ type: "road", item }));
    mapData.railways.forEach((item) => list.push({ type: "railway", item }));
    mapData.labels.forEach((item) => list.push({ type: "label", item }));
    mapData.pois.forEach((item) => list.push({ type: "poi", item }));

    return list.sort((a, b) => (a.item.zIndex || 0) - (b.item.zIndex || 0));
  }, [mapData]);

  // Canvas draws the drag preview in place of the committed feature
  const renderFeatures = useMemo(() => {
    if (!dragPreview) return allFeaturesSorted;
    return allFeaturesSorted.map((layer) =>
      layer.item.id === dragPreview.id
        ? ({ ...layer, item: dragPreview } as FeatureLayerItem)
        : layer,
    );
  }, [allFeaturesSorted, dragPreview]);

  // =========================================================================
  // VIEWPORT CULLING ENGINE (LEVEL 2 OPTIMIZATION)
  // Chỉ render các đối tượng vector nằm trong tầm nhìn thực tế của người dùng
  // =========================================================================
  const [viewportSize, setViewportSize] = useState({
    width: 1920,
    height: 1080,
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateSize = () => {
      setViewportSize({
        width: container.clientWidth || window.innerWidth || 1920,
        height: container.clientHeight || window.innerHeight || 1080,
      });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  // Fit toàn bộ bản đồ vào viewport (phím F hoặc Ctrl+0)
  const fitAllFeatures = useCallback(() => {
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    const scan = (pts: Point[]) => {
      for (const p of pts) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
    };
    mapData.roads.forEach((r) => scan(r.points));
    mapData.water.forEach((w) => scan(w.points));
    mapData.zones.forEach((z) => scan(z.points));
    mapData.pois.forEach((p) => {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    });
    if (!isFinite(minX)) return;
    const w = maxX - minX || 1;
    const h = maxY - minY || 1;
    const vw = viewportSize.width || 1920;
    const vh = viewportSize.height || 1080;
    const pad = 60;
    const newZoom = Math.min(
      2.0,
      Math.max(MIN_ZOOM, Math.min((vw - pad * 2) / w, (vh - pad * 2) / h)),
    );
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const newPan = { x: vw / 2 - cx * newZoom, y: vh / 2 - cy * newZoom };
    setZoom(newZoom);
    setPan(newPan);
    zoomRef.current = newZoom;
    currentPanRef.current = newPan;
    if (svgRef.current) {
      svgRef.current.style.transform = `translate3d(${newPan.x}px, ${newPan.y}px, 0px) scale(${newZoom})`;
      svgRef.current.style.setProperty("--map-zoom", String(newZoom));
    }
  }, [mapData, viewportSize]);

  // Fit once after the server data arrives and the canvas has measured itself
  useEffect(() => {
    if (pendingFitRef.current && viewportSize.width > 0) {
      pendingFitRef.current = false;
      fitAllFeatures();
    }
  }, [fitAllFeatures, viewportSize.width]);

  // Khung chữ nhật toạ độ thế giới thực tế đang nhìn thấy (+ đệm 400px an toàn tránh giật hình/popping khi zoom nhanh)
  const visibleBounds = useMemo(() => {
    const safeZoom = Math.max(MIN_ZOOM, zoom);
    const buffer = 400 / safeZoom;
    return {
      minX: -pan.x / safeZoom - buffer,
      minY: -pan.y / safeZoom - buffer,
      maxX: (viewportSize.width - pan.x) / safeZoom + buffer,
      maxY: (viewportSize.height - pan.y) / safeZoom + buffer,
    };
  }, [pan.x, pan.y, zoom, viewportSize]);

  // Tính trước AABB Bounding Box cho từng đối tượng để truy vấn siêu tốc O(1)
  const featureBBoxes = useMemo(() => {
    const map = new Map<
      string,
      {
        minX: number;
        minY: number;
        maxX: number;
        maxY: number;
        minZoom?: number;
        maxZoom?: number;
      }
    >();

    // Level of detail: small features drop out when zoomed far out, like web maps do
    const ROAD_MIN_ZOOM: Partial<Record<RoadFeature["type"], number>> = {
      avenue: 0.06,
      street: 0.35,
      alley: 0.6,
    };
    const sizeMinZoom = (points: Point[], minScreenPx: number) => {
      let minX = Infinity,
        maxX = -Infinity,
        minY = Infinity,
        maxY = -Infinity;
      for (const pt of points) {
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
      }
      return minScreenPx / Math.max(1, Math.hypot(maxX - minX, maxY - minY));
    };

    const addPointsBBox = (
      id: string,
      points: Point[],
      extra = 40,
      minZoom?: number,
    ) => {
      if (!points || points.length === 0) return;
      let minX = points[0].x;
      let maxX = points[0].x;
      let minY = points[0].y;
      let maxY = points[0].y;
      for (let i = 1; i < points.length; i++) {
        const pt = points[i];
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
      }
      map.set(id, {
        minX: minX - extra,
        minY: minY - extra,
        maxX: maxX + extra,
        maxY: maxY + extra,
        minZoom,
      });
    };

    mapData.water.forEach((w) =>
      addPointsBBox(
        w.id,
        w.points,
        (w.width || 80) + 50,
        sizeMinZoom(w.points, 6),
      ),
    );
    mapData.zones.forEach((z) =>
      addPointsBBox(z.id, z.points, 50, sizeMinZoom(z.points, 12)),
    );
    mapData.roads.forEach((r) =>
      addPointsBBox(
        r.id,
        r.points,
        (r.width || 14) + (r.casingWidth || 2) * 2 + 40,
        ROAD_MIN_ZOOM[r.type],
      ),
    );
    mapData.railways.forEach((rw) =>
      addPointsBBox(rw.id, rw.points, (rw.width || 8) + 40),
    );
    mapData.pois.forEach((p) => {
      map.set(p.id, {
        minX: p.x - 80,
        minY: p.y - 80,
        maxX: p.x + 80,
        maxY: p.y + 80,
      });
    });
    mapData.labels.forEach((l) => {
      map.set(l.id, {
        minX: l.x - 250,
        minY: l.y - 80,
        maxX: l.x + 250,
        maxY: l.y + 80,
        maxZoom: l.maxZoom,
      });
    });

    return map;
  }, [mapData]);

  // Kiểm tra đối tượng có giao với khung nhìn hay không
  const isFeatureInView = useCallback(
    (id: string) => {
      // Đối tượng đang chọn luôn luôn được hiển thị
      if (selectedFeatureId === id) return true;

      const bbox = featureBBoxes.get(id);
      if (!bbox) return true;
      if (bbox.minZoom !== undefined && zoom < bbox.minZoom) return false;
      if (bbox.maxZoom !== undefined && zoom > bbox.maxZoom) return false;

      return (
        bbox.minX <= visibleBounds.maxX &&
        bbox.maxX >= visibleBounds.minX &&
        bbox.minY <= visibleBounds.maxY &&
        bbox.maxY >= visibleBounds.minY
      );
    },
    [selectedFeatureId, featureBBoxes, visibleBounds, zoom],
  );

  return (
    <div className="flex flex-col h-full w-full bg-[#0a0a0d] text-zinc-100 select-none overflow-hidden font-sans">
      {/* ========================================================================= */}
      {/* 1. TOP HEADER TOOLBAR                                                     */}
      {/* ========================================================================= */}
      <MapStudioHeader
        handleUndo={handleUndo}
        handleRedo={handleRedo}
        historyIndex={historyIndex}
        historyLength={history.length}
        showGrid={showGrid}
        setShowGrid={setShowGrid}
        viewMode={viewMode}
        setViewMode={setViewMode}
        showPhoneOverlay={showPhoneOverlay}
        setShowPhoneOverlay={setShowPhoneOverlay}
        drawingPoints={drawingPoints}
        finishDrawing={finishDrawing}
        setDrawingPoints={setDrawingPoints}
        handleSave={handleSave}
        isSaving={isSaving}
        saveStatus={saveStatus}
        setSelectedFeatureId={setSelectedFeatureId}
        setSelectedVertexIndex={setSelectedVertexIndex}
      />

      {/* ========================================================================= */}
      {/* 2. MAIN WORKSPACE (TOOLS PALETTE + CANVAS + INSPECTOR)                     */}
      {/* ========================================================================= */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* FLOATING TOOLS PALETTE & OPTIONS STRIP */}
        <MapStudioToolsPalette
          activeTool={activeTool}
          setActiveTool={setActiveTool}
          setDrawingPoints={setDrawingPoints}
          poiCategory={poiCategory}
          setPoiCategory={setPoiCategory}
          coordRef={coordRef}
        />

        {/* MAIN CANVAS VIEWPORT */}
        <MapStudioCanvas
          containerRef={containerRef}
          handleCanvasMouseDown={handleCanvasMouseDown}
          handleCanvasMouseMove={handleCanvasMouseMove}
          handleCanvasMouseUp={handleCanvasMouseUp}
          onCanvasDoubleClick={handleCanvasDoubleClick}
          isDraggingFeature={isDraggingFeature}
          activeTool={activeTool}
          isSpacePressed={isSpacePressed}
          mapData={mapData}
          isLoading={isLoading}
          svgRef={svgRef}
          pan={pan}
          zoom={zoom}
          gridSize={gridSize}
          showGrid={showGrid}
          viewMode={viewMode}
          allFeaturesSorted={renderFeatures}
          hiddenFeatureIds={NO_HIDDEN_FEATURES}
          isFeatureInView={isFeatureInView}
          selectedFeatureId={selectedFeatureId}
          handleSelectFeature={handleSelectFeature}
          handleFeatureMouseDown={handleFeatureMouseDown}
          isPanning={isPanning}
          drawingPoints={drawingPoints}
          candidateLineRef={candidateLineRef}
          candidateDotRef={candidateDotRef}
          selectedFeature={dragPreview ?? selectedFeature}
          selectedVertexIndex={selectedVertexIndex}
          setSelectedVertexIndex={setSelectedVertexIndex}
          setIsDraggingVertex={setIsDraggingVertex}
          showPhoneOverlay={showPhoneOverlay}
          strokePreviewRef={strokePreviewRef}
          editPoints={editPoints}
        />

        {/* ========================================================================= */}
        {/* 3. RIGHT SIDEBAR (UNIFIED LAYERS HIERARCHY + BOTTOM INSPECTOR)           */}
        {/* ========================================================================= */}
        {inspectorOpen && selectedFeature && (
          <MapStudioSidebar
            selectedFeature={selectedFeature}
            mapData={mapData}
            onClose={() => setInspectorOpen(false)}
            handleDeleteSelected={handleDeleteSelected}
            handleReorder={handleReorder}
            setMapData={setMapData}
          />
        )}
      </div>
    </div>
  );
}
