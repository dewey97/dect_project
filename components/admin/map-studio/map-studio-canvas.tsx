"use client";

import React from "react";
import { cn } from "@/lib/utils";
import type {
  Point,
  MapVectorData,
  MapStudioTool,
  WaterFeature,
  RailwayFeature,
  ZoneFeature,
  PoiFeature,
  LabelFeature,
  AnyMapFeature,
} from "@/lib/types/map-vector";
import { pointsToSvgPath } from "@/lib/maps/vector-utils";
import { clusterPois, poiPriority } from "@/lib/maps/poi-cluster";
import {
  MemoWaterFeature,
  RoadCasingItem,
  RoadSurfaceItem,
  MemoRailwayFeature,
  MemoZoneFeature,
  MemoPoiFeature,
  MemoLabelFeature,
  ActiveDrawingPreview,
} from "./map-features";
import { type FeatureLayerItem } from "./map-studio-sidebar";

export interface MapStudioCanvasProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  handleCanvasMouseDown: (e: React.MouseEvent) => void;
  handleCanvasMouseMove: (e: React.MouseEvent) => void;
  handleCanvasMouseUp: () => void;
  onCanvasDoubleClick: () => void;
  isDraggingFeature: boolean;
  activeTool: MapStudioTool;
  isSpacePressed: boolean;
  mapData: MapVectorData;
  isLoading: boolean;
  svgRef: React.RefObject<SVGSVGElement | null>;
  pan: Point;
  zoom: number;
  gridSize: number;
  showGrid: boolean;
  viewMode: "admin" | "player";
  allFeaturesSorted: FeatureLayerItem[];
  hiddenFeatureIds: Record<string, boolean>;
  isFeatureInView: (id: string) => boolean;
  selectedFeatureId: string | null;
  handleSelectFeature: (id: string) => void;
  handleFeatureMouseDown: (e: React.MouseEvent, id: string) => void;
  isPanning: boolean;
  drawingPoints: Point[];
  candidateLineRef: React.RefObject<SVGLineElement | null>;
  candidateDotRef: React.RefObject<SVGCircleElement | null>;
  selectedFeature: AnyMapFeature | null;
  selectedVertexIndex: number | null;
  setSelectedVertexIndex: React.Dispatch<React.SetStateAction<number | null>>;
  setIsDraggingVertex: React.Dispatch<React.SetStateAction<boolean>>;
  showPhoneOverlay: boolean;
  strokePreviewRef: React.RefObject<SVGPolylineElement | null>;
  editPoints: boolean;
}

export function MapStudioCanvas({
  containerRef,
  handleCanvasMouseDown,
  handleCanvasMouseMove,
  handleCanvasMouseUp,
  onCanvasDoubleClick,
  isDraggingFeature,
  activeTool,
  isSpacePressed,
  mapData,
  isLoading,
  svgRef,
  pan,
  zoom,
  gridSize,
  showGrid,
  viewMode,
  allFeaturesSorted,
  hiddenFeatureIds,
  isFeatureInView,
  selectedFeatureId,
  handleSelectFeature,
  handleFeatureMouseDown,
  isPanning,
  drawingPoints,
  candidateLineRef,
  candidateDotRef,
  selectedFeature,
  selectedVertexIndex,
  setSelectedVertexIndex,
  setIsDraggingVertex,
  showPhoneOverlay,
  strokePreviewRef,
  editPoints,
}: MapStudioCanvasProps) {
  // Vertex handles: only in edit-points mode, a constant size on screen, and thinned
  // so neighbours closer than 12 screen px collapse into one handle.
  const vertexHandles = React.useMemo(() => {
    if (!editPoints || !selectedFeature || !("points" in selectedFeature)) {
      return [];
    }
    const minGap = 12 / zoom;
    const shown: { pt: Point; idx: number }[] = [];
    selectedFeature.points.forEach((pt, idx) => {
      const last = shown[shown.length - 1];
      const isEnd = idx === 0 || idx === selectedFeature.points.length - 1;
      if (
        !last ||
        isEnd ||
        idx === selectedVertexIndex ||
        Math.hypot(pt.x - last.pt.x, pt.y - last.pt.y) >= minGap
      ) {
        shown.push({ pt, idx });
      }
    });
    return shown;
  }, [editPoints, selectedFeature, selectedVertexIndex, zoom]);

  // Pins closer than ~32px on screen fold into the most important one, which shows a "+N" count
  const poiClusters = React.useMemo(
    () =>
      clusterPois(
        mapData.pois.map((p) => ({
          id: p.id,
          x: p.x,
          y: p.y,
          priority: poiPriority(p.category, p.badgeNumber),
        })),
        zoom,
      ),
    [mapData.pois, zoom],
  );

  // POI labels that would overlap an earlier one on screen are hidden (pins stay):
  // crime scene first, then by badge number, like web maps thin out labels when zoomed out
  const poiLabelIds = React.useMemo(() => {
    const placed: { x1: number; y1: number; x2: number; y2: number }[] = [];
    const shown = new Set<string>();
    const order = [...mapData.pois].sort(
      (a, b) =>
        Number(b.category === "crime_scene") -
          Number(a.category === "crime_scene") ||
        (a.badgeNumber ?? 999) - (b.badgeNumber ?? 999),
    );
    for (const p of order) {
      if (poiClusters.hiddenBy.has(p.id)) continue;
      const text = p.shortName || p.name;
      const width =
        Math.max(text.length * 6.6, (p.address?.length ?? 0) * 4.8) + 4;
      const box = {
        x1: p.x * zoom - 10,
        y1: p.y * zoom - 30,
        x2: p.x * zoom + 13 + width,
        y2: p.y * zoom + 2,
      };
      if (
        placed.every(
          (o) =>
            box.x2 < o.x1 || box.x1 > o.x2 || box.y2 < o.y1 || box.y1 > o.y2,
        )
      ) {
        placed.push(box);
        shown.add(p.id);
      }
    }
    return shown;
  }, [mapData.pois, zoom, poiClusters]);

  return (
    <div
      ref={containerRef}
      onMouseDown={handleCanvasMouseDown}
      onMouseMove={handleCanvasMouseMove}
      onMouseUp={handleCanvasMouseUp}
      onMouseLeave={handleCanvasMouseUp}
      onDoubleClick={onCanvasDoubleClick}
      className="flex-1 h-full relative overflow-hidden bg-[#0A0F1D]"
      style={{
        contain: "paint layout",
        backgroundColor: mapData.backgroundColor || "#F4F6F8",
        cursor: isDraggingFeature
          ? "grabbing"
          : activeTool === "pan" || isSpacePressed
            ? "grab"
            : `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24'%3E%3Cline x1='12' y1='2' x2='12' y2='22' stroke='white' stroke-width='3' stroke-linecap='round'/%3E%3Cline x1='2' y1='12' x2='22' y2='12' stroke='white' stroke-width='3' stroke-linecap='round'/%3E%3Cline x1='12' y1='2' x2='12' y2='22' stroke='%23222' stroke-width='1.5' stroke-linecap='round'/%3E%3Cline x1='2' y1='12' x2='22' y2='12' stroke='%23222' stroke-width='1.5' stroke-linecap='round'/%3E%3C/svg%3E") 12 12, crosshair`,
      }}
    >
      {/* Loading State Overlay */}
      {isLoading && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#0a0a0d] backdrop-blur-md text-zinc-400 gap-3">
          <div className="relative">
            <div className="size-10 rounded-full border-2 border-emerald-500/20 border-t-emerald-500 animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="size-2 rounded-full bg-emerald-400 animate-ping" />
            </div>
          </div>
          <div className="text-center">
            <p className="font-mono text-xs text-zinc-400 tracking-wider uppercase">
              Đang đồng bộ dữ liệu bản đồ Vector...
            </p>
          </div>
        </div>
      )}

      {/* THE SVG WORLD LAYER (Infinite Canvas) */}
      <svg
        ref={svgRef}
        id="map-canvas-svg"
        className="absolute origin-top-left overflow-visible"
        style={
          {
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0px) scale(${zoom})`,
            willChange: "transform",
            // Read by features that keep a minimum on-screen size (map-features.tsx)
            "--map-zoom": zoom,
          } as React.CSSProperties
        }
      >
        <defs>
          {/* Infinite Studio Grid Pattern */}
          <pattern
            id="infinite-grid-pattern"
            width={gridSize}
            height={gridSize}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M ${gridSize} 0 L 0 0 0 ${gridSize}`}
              fill="none"
              stroke="#94A3B8"
              strokeWidth="0.8"
              strokeOpacity="0.35"
            />
          </pattern>
        </defs>

        {/* Infinite Grid Overlay (Chỉ hiện trong chế độ Admin) */}
        {showGrid && viewMode === "admin" && (
          <rect
            x="-300000"
            y="-300000"
            width="600000"
            height="600000"
            fill="url(#infinite-grid-pattern)"
            pointerEvents="none"
          />
        )}

        {/* ================================================================= */}
        {/* RENDER ALL ORDERED FEATURES (WATER, ZONES, ROADS, RAILS, POIS)    */}
        {/* ================================================================= */}
        <g
          id="map-static-features-group"
          style={{
            pointerEvents:
              activeTool === "select" && !isSpacePressed ? "auto" : "none",
          }}
        >
          {allFeaturesSorted.map((layer) => {
            const { item } = layer;
            if (hiddenFeatureIds[item.id]) return null;
            // Viewport Culling: Loại bỏ các node SVG nằm ngoài khung nhìn để giữ 60-120 FPS
            if (!isFeatureInView(item.id)) return null;

            const isSelected = selectedFeatureId === item.id;

            if (layer.type === "water") {
              return (
                <MemoWaterFeature
                  key={layer.item.id}
                  feature={layer.item}
                  isSelected={isSelected}
                  onSelect={handleSelectFeature}
                  onStartDrag={handleFeatureMouseDown}
                />
              );
            }
            if (layer.type === "zone") {
              return (
                <MemoZoneFeature
                  key={layer.item.id}
                  feature={layer.item}
                  isSelected={isSelected}
                  onSelect={handleSelectFeature}
                  onStartDrag={handleFeatureMouseDown}
                />
              );
            }
            if (layer.type === "building") {
              const d = pointsToSvgPath(layer.item.points, true, false);
              return (
                <path
                  key={layer.item.id}
                  d={d}
                  fill={isSelected ? "#FDE68A" : layer.item.color || "#E2E8F0"}
                  stroke={
                    isSelected ? "#D97706" : layer.item.strokeColor || "#CBD5E1"
                  }
                  strokeWidth={isSelected ? 1.5 : layer.item.strokeWidth || 0.8}
                  opacity={layer.item.opacity ?? 0.85}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelectFeature(layer.item.id);
                  }}
                  className="cursor-pointer transition-colors"
                >
                  {layer.item.name && <title>{layer.item.name}</title>}
                </path>
              );
            }
            if (layer.type === "road") {
              // Pass 1: Render casing border under the surface
              return (
                <RoadCasingItem
                  key={`casing-${layer.item.id}`}
                  feature={layer.item}
                  isSelected={isSelected}
                />
              );
            }
            return null;
          })}

          {/* PASS 2: road surfaces above all casings (clean crossroads), then railways,
              labels and POIs interleaved by zIndex, so rails (z16) sit on streets (z11)
              and under bridges (z17), and pins (z50) stay on top of everything */}
          {allFeaturesSorted.map((layer) => {
            const { item } = layer;
            if (
              layer.type !== "road" &&
              layer.type !== "railway" &&
              layer.type !== "label" &&
              layer.type !== "poi"
            )
              return null;
            if (hiddenFeatureIds[item.id] || !isFeatureInView(item.id))
              return null;
            const isSelected = selectedFeatureId === item.id;

            if (layer.type === "road") {
              return (
                <RoadSurfaceItem
                  key={`surface-${layer.item.id}`}
                  feature={layer.item}
                  isSelected={isSelected}
                  onSelect={handleSelectFeature}
                  onStartDrag={handleFeatureMouseDown}
                  // Labels stay mounted while panning (the SVG moves as one layer);
                  // hidden only when zoomed out too far to read.
                  showLabel={zoom >= 0.6}
                />
              );
            }
            if (layer.type === "railway") {
              return (
                <MemoRailwayFeature
                  key={layer.item.id}
                  feature={layer.item}
                  isSelected={isSelected}
                  onSelect={handleSelectFeature}
                  onStartDrag={handleFeatureMouseDown}
                />
              );
            }
            if (layer.type === "label") {
              return (
                <MemoLabelFeature
                  key={layer.item.id}
                  feature={layer.item}
                  isSelected={isSelected}
                  onSelect={handleSelectFeature}
                  onStartDrag={handleFeatureMouseDown}
                />
              );
            }
            if (layer.type === "poi") {
              if (!isSelected && poiClusters.hiddenBy.has(layer.item.id)) return null;
              return (
                <MemoPoiFeature
                  clusterCount={poiClusters.members.get(layer.item.id)?.length ?? 1}
                  key={layer.item.id}
                  feature={layer.item}
                  isSelected={isSelected}
                  viewMode={viewMode}
                  showLabel={isSelected || poiLabelIds.has(layer.item.id)}
                  onSelect={handleSelectFeature}
                  onStartDrag={handleFeatureMouseDown}
                />
              );
            }
            return null;
          })}
        </g>

        {/* ================================================================= */}
        {/* LIVE DRAWING PREVIEW PATH (IN-PROGRESS)                           */}
        {/* ================================================================= */}
        <ActiveDrawingPreview
          drawingPoints={drawingPoints}
          candidateLineRef={candidateLineRef}
          candidateDotRef={candidateDotRef}
        />

        {/* Freehand stroke preview, updated directly from mouse move */}
        <polyline
          ref={strokePreviewRef}
          points=""
          fill="none"
          stroke={activeTool === "pen" ? "#EA580C" : "#2563EB"}
          strokeWidth={3 / zoom}
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />

        {/* ================================================================= */}
        {/* SELECTED FEATURE EDITABLE VERTEX HANDLES                          */}
        {/* ================================================================= */}
        {viewMode === "admin" && vertexHandles.length > 0 && (
          <g>
            {vertexHandles.map(({ pt, idx }) => (
              <circle
                key={`v-${idx}`}
                cx={pt.x}
                cy={pt.y}
                r={(selectedVertexIndex === idx ? 6 : 4.5) / zoom}
                fill={selectedVertexIndex === idx ? "#EA580C" : "#2563EB"}
                stroke="#FFFFFF"
                strokeWidth={1.5 / zoom}
                className="cursor-move"
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setSelectedVertexIndex(idx);
                  setIsDraggingVertex(true);
                }}
              />
            ))}
          </g>
        )}

        {/* Phone Viewport Simulator Overlay */}
        {showPhoneOverlay && (
          <g pointerEvents="none" opacity="0.9">
            <rect
              x="1450"
              y="200"
              width="500"
              height="888"
              fill="none"
              stroke="#38BDF8"
              strokeWidth="3"
              strokeDasharray="8 6"
              rx="40"
            />
            <rect
              x="1630"
              y="210"
              width="140"
              height="24"
              rx="12"
              fill="#38BDF8"
              opacity="0.35"
            />
            <text
              x="1700"
              y="260"
              fill="#38BDF8"
              fontSize="13"
              fontWeight="bold"
              textAnchor="middle"
              letterSpacing="1"
            >
              MÔ PHỎNG KHUNG NHÌN IPHONE TRONG GAME
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
