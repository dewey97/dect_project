"use client";

import React from "react";
import {
  Undo2,
  Redo2,
  Wrench,
  Eye,
  RefreshCw,
  Check,
  AlertCircle,
  Save,
  MousePointer,
  Spline,
  Pentagon,
  MapPin,
  Type,
  PenLine,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { MapStudioTool, PoiCategory, Point } from "@/lib/types/map-vector";
import { POI_CATEGORY_CONFIG } from "./map-features";

// =============================================================================
// 1. TOOL BUTTON (Bottom Bar Style — Figma-like)
// =============================================================================
export function ToolButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={cn(
        "size-9 rounded-lg flex items-center justify-center transition-all cursor-pointer relative group",
        active
          ? "bg-blue-600 text-white shadow-lg shadow-blue-500/30"
          : "text-zinc-400 hover:text-white hover:bg-white/10 active:scale-95",
      )}
    >
      {icon}
      {/* Tooltip above */}
      <span className="absolute bottom-full mb-2 px-2 py-1 bg-zinc-900 border border-white/10 text-white text-[11px] font-medium rounded-md whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 shadow-xl">
        {label}
      </span>
    </button>
  );
}

// =============================================================================
// 2. MAP STUDIO TOP HEADER TOOLBAR
// =============================================================================
export interface MapStudioHeaderProps {
  handleUndo: () => void;
  handleRedo: () => void;
  historyIndex: number;
  historyLength: number;
  showGrid: boolean;
  setShowGrid: (val: boolean) => void;
  viewMode: "admin" | "player";
  setViewMode: (val: "admin" | "player") => void;
  showPhoneOverlay: boolean;
  setShowPhoneOverlay: (val: boolean) => void;
  drawingPoints: Point[];
  finishDrawing: () => void;
  setDrawingPoints: (pts: Point[]) => void;
  handleSave: () => void;
  isSaving: boolean;
  saveStatus: "idle" | "success" | "error";
  setSelectedFeatureId: (id: string | null) => void;
  setSelectedVertexIndex: (idx: number | null) => void;
}

export const MapStudioHeader = React.memo(function MapStudioHeaderComponent({
  handleUndo,
  handleRedo,
  historyIndex,
  historyLength,
  showGrid,
  setShowGrid,
  viewMode,
  setViewMode,
  showPhoneOverlay,
  setShowPhoneOverlay,
  drawingPoints,
  finishDrawing,
  setDrawingPoints,
  handleSave,
  isSaving,
  saveStatus,
  setSelectedFeatureId,
  setSelectedVertexIndex,
}: MapStudioHeaderProps) {
  return (
    <header className="h-14 bg-zinc-950/90 border-b border-white/10 px-4 flex items-center justify-between shrink-0 z-30 shadow-md backdrop-blur-md">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="size-3 rounded-full bg-emerald-500 animate-pulse" />
          <h1 className="text-sm font-bold tracking-wider uppercase text-white font-mono flex items-center gap-2">
            <span>MAP STUDIO</span>
          </h1>
        </div>

        <div className="h-4 w-[1px] bg-slate-800 mx-1" />

        {/* History Controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={handleUndo}
            disabled={historyIndex <= 0}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            title="Hoàn tác (Ctrl+Z)"
          >
            <Undo2 className="size-4" />
          </button>
          <button
            onClick={handleRedo}
            disabled={historyIndex >= historyLength - 1}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            title="Làm lại (Ctrl+Y)"
          >
            <Redo2 className="size-4" />
          </button>
        </div>

        <div className="h-4 w-[1px] bg-slate-800 mx-1" />

        {/* Grid Controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowGrid(!showGrid)}
            className={cn(
              "px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors border",
              showGrid
                ? "bg-slate-800 text-slate-200 border-slate-700"
                : "text-slate-500 border-slate-800 hover:bg-slate-800",
            )}
          >
            <span>{showGrid ? "Ẩn lưới" : "Hiện lưới"}</span>
          </button>
        </div>

        <div className="h-4 w-[1px] bg-slate-800 mx-1" />

        {/* View Mode Toggle: Admin Edit vs Player Clean Preview */}
        <div className="flex items-center rounded-lg bg-slate-900 border border-slate-700/80 p-0.5 shadow-inner">
          <button
            onClick={() => setViewMode("admin")}
            className={cn(
              "px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer",
              viewMode === "admin"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200",
            )}
            title="Chế độ Admin: Hiển thị đầy đủ mốc án, số thứ tự, ghim POI và công cụ biên tập"
          >
            <Wrench className="size-3.5" />
            <span>Admin</span>
          </button>
          <button
            onClick={() => {
              setViewMode("player");
              setSelectedFeatureId(null);
              setSelectedVertexIndex(null);
            }}
            className={cn(
              "px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer",
              viewMode === "player"
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200",
            )}
            title="Chế độ Người chơi: Xem bản đồ dân sự sạch sẽ như trong game, ẩn toàn bộ số mốc và ghim án"
          >
            <Eye className="size-3.5" />
            <span>User</span>
          </button>
        </div>

        <div className="h-4 w-[1px] bg-slate-800 mx-1" />

        <button
          onClick={() => setShowPhoneOverlay(!showPhoneOverlay)}
          className={cn(
            "px-2 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors border",
            showPhoneOverlay
              ? "bg-sky-600/30 text-sky-400 border-sky-500/50"
              : "text-slate-400 border-slate-800 hover:bg-slate-800",
          )}
          title="Bật/Tắt khung mô phỏng màn hình iPhone trong Game"
        >
          <span>📱 Khung iPhone</span>
        </button>
      </div>

      {/* Center: Quick Action Status or In-drawing alert */}
      <div className="flex items-center gap-2">
        {drawingPoints.length > 0 && (
          <div className="flex items-center gap-2 px-3 py-1 bg-amber-950/80 border border-amber-600/60 rounded-full text-amber-300 text-xs font-medium animate-pulse">
            <span>
              Đang vẽ ({drawingPoints.length} điểm) — Bấm đúp hoặc Enter để chốt
            </span>
            <button
              onClick={finishDrawing}
              className="ml-1 px-2 py-0.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-[11px]"
            >
              Hoàn tất
            </button>
            <button
              onClick={() => setDrawingPoints([])}
              className="px-1 text-amber-400 hover:text-white"
              title="Hủy vẽ"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* Right actions: Save */}
      <div className="flex items-center gap-2">
        {/* Save Button */}
        <button
          onClick={handleSave}
          disabled={isSaving}
          className={cn(
            "px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-lg active:scale-95",
            saveStatus === "success"
              ? "bg-emerald-600 text-white"
              : saveStatus === "error"
                ? "bg-red-600 text-white"
                : "bg-blue-600 hover:bg-blue-500 text-white",
          )}
        >
          {isSaving ? (
            <>
              <RefreshCw className="size-3.5 animate-spin" />
              <span>Đang lưu...</span>
            </>
          ) : saveStatus === "success" ? (
            <>
              <Check className="size-3.5" />
              <span>Đã lưu thành công!</span>
            </>
          ) : saveStatus === "error" ? (
            <>
              <AlertCircle className="size-3.5" />
              <span>Lỗi khi lưu!</span>
            </>
          ) : (
            <>
              <Save className="size-3.5" />
              <span>LƯU</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
});

// =============================================================================
// 3. MAP STUDIO TOOLS PALETTE (Left Floating Island + Active Options Strip)
// =============================================================================
export interface MapStudioToolsPaletteProps {
  activeTool: MapStudioTool;
  setActiveTool: (tool: MapStudioTool) => void;
  setDrawingPoints: (pts: Point[]) => void;
  poiCategory: PoiCategory;
  setPoiCategory: (cat: PoiCategory) => void;
  coordRef: React.RefObject<HTMLSpanElement | null>;
}

export const MapStudioToolsPalette = React.memo(
  function MapStudioToolsPaletteComponent({
    activeTool,
    setActiveTool,
    setDrawingPoints,
    poiCategory,
    setPoiCategory,
    coordRef,
  }: MapStudioToolsPaletteProps) {
    return (
      <>
        {/* FLOATING BOTTOM-CENTER TOOLBAR (Figma-style) */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-0.5 p-1 rounded-xl bg-zinc-950/85 backdrop-blur-xl border border-white/10 shadow-2xl shadow-black/80 ring-1 ring-white/5">
          <ToolButton
            active={activeTool === "select"}
            onClick={() => setActiveTool("select")}
            icon={<MousePointer className="size-4" />}
            label="Chọn (V)"
          />

          <div className="w-px h-6 bg-white/10 mx-0.5" />

          <ToolButton
            active={activeTool === "line"}
            onClick={() => {
              setActiveTool("line");
              setDrawingPoints([]);
            }}
            icon={<Spline className="size-4" />}
            label="Nét (L)"
          />
          <ToolButton
            active={activeTool === "shape"}
            onClick={() => {
              setActiveTool("shape");
              setDrawingPoints([]);
            }}
            icon={<Pentagon className="size-4" />}
            label="Vùng (S)"
          />
          <ToolButton
            active={activeTool === "pen"}
            onClick={() => setActiveTool("pen")}
            icon={<PenLine className="size-4" />}
            label="Bút sửa (B)"
          />

          <div className="w-px h-6 bg-white/10 mx-0.5" />

          <ToolButton
            active={activeTool === "poi"}
            onClick={() => setActiveTool("poi")}
            icon={<MapPin className="size-4" />}
            label="Địa Danh (P)"
          />
          <ToolButton
            active={activeTool === "label"}
            onClick={() => setActiveTool("label")}
            icon={<Type className="size-4" />}
            label="Nhãn (N)"
          />
        </div>

        {/* ACTIVE TOOL OPTIONS (floating above toolbar) — only POI needs a preset picker */}
        {activeTool === "poi" && (
          <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-10 bg-zinc-950/85 backdrop-blur-xl border border-white/10 px-3 py-1.5 rounded-xl shadow-2xl flex items-center gap-2 text-xs ring-1 ring-white/5">
            <div className="flex items-center gap-2">
              <span className="text-red-400 font-semibold">Địa danh:</span>
              <select
                value={poiCategory}
                onChange={(e) => setPoiCategory(e.target.value as PoiCategory)}
                className="bg-slate-800 text-slate-200 border border-slate-700 rounded px-2 py-0.5 outline-none cursor-pointer"
              >
                {Object.entries(POI_CATEGORY_CONFIG).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Coordinate readout — bottom-right */}
        <div className="absolute bottom-4 right-4 z-10 bg-zinc-950/70 backdrop-blur-sm border border-white/10 px-2.5 py-1 rounded-lg">
          <span ref={coordRef} className="font-mono text-[11px] text-slate-400">
            X: 0 Y: 0
          </span>
        </div>
      </>
    );
  },
);
