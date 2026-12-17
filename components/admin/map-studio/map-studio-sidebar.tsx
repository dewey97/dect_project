"use client";

import React from "react";
import { Sliders, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import type {
  AnyMapFeature,
  MapVectorData,
  WaterFeature,
  ZoneFeature,
  BuildingFeature,
  RoadFeature,
  RailwayFeature,
  LabelFeature,
  PoiFeature,
  PoiCategory,
  Point,
} from "@/lib/types/map-vector";
import { POI_CATEGORY_CONFIG } from "./map-features";

export type FeatureLayerItem =
  | { type: "water"; item: WaterFeature }
  | { type: "zone"; item: ZoneFeature }
  | { type: "building"; item: BuildingFeature }
  | { type: "road"; item: RoadFeature }
  | { type: "railway"; item: RailwayFeature }
  | { type: "label"; item: LabelFeature }
  | { type: "poi"; item: PoiFeature };

type FeatureKind = "road" | "water" | "railway" | "zone";

function detectKind(
  feat: AnyMapFeature,
  mapData: MapVectorData,
): FeatureKind | null {
  if (mapData.roads.some((r) => r.id === feat.id)) return "road";
  if (mapData.water.some((w) => w.id === feat.id)) return "water";
  if (mapData.railways.some((rw) => rw.id === feat.id)) return "railway";
  if (mapData.zones.some((z) => z.id === feat.id)) return "zone";
  return null;
}

const LINE_KINDS: { value: FeatureKind; label: string }[] = [
  { value: "road", label: "Đường" },
  { value: "water", label: "Sông / Nước" },
  { value: "railway", label: "Đường sắt" },
];
const SHAPE_KINDS: { value: FeatureKind; label: string }[] = [
  { value: "zone", label: "Khu vực" },
  { value: "water", label: "Hồ / Nước" },
];

export interface MapStudioSidebarProps {
  selectedFeature: AnyMapFeature;
  mapData: MapVectorData;
  onClose: () => void;
  handleDeleteSelected: () => void;
  handleReorder: (direction: "up" | "down") => void;
  setMapData: React.Dispatch<React.SetStateAction<MapVectorData>>;
}

// Inspector only: opened by double-clicking a feature on the canvas.
export const MapStudioSidebar = React.memo(function MapStudioSidebarComponent({
  selectedFeature,
  mapData,
  onClose,
  handleDeleteSelected,
  handleReorder,
  setMapData,
}: MapStudioSidebarProps) {
  const convertFeature = (toKind: FeatureKind) => {
    const id = selectedFeature.id;
    const name =
      "name" in selectedFeature
        ? (selectedFeature as { name: string }).name
        : "";
    const pts: Point[] =
      "points" in selectedFeature
        ? (selectedFeature as { points: Point[] }).points
        : [];
    const smooth =
      "smooth" in selectedFeature
        ? Boolean((selectedFeature as { smooth?: boolean }).smooth)
        : true;
    const zIndex =
      "zIndex" in selectedFeature
        ? (selectedFeature as { zIndex: number }).zIndex
        : 10;

    setMapData((prev) => {
      const without = {
        ...prev,
        water: prev.water.filter((w) => w.id !== id),
        roads: prev.roads.filter((r) => r.id !== id),
        railways: prev.railways.filter((rw) => rw.id !== id),
        zones: prev.zones.filter((z) => z.id !== id),
      };
      if (toKind === "road") {
        const road: RoadFeature = {
          id,
          name,
          type: "avenue",
          points: pts,
          width: 10,
          color: "#FFFFFF",
          casingColor: "#B8CBD8",
          casingWidth: 2,
          smooth,
          zIndex,
        };
        return { ...without, roads: [...without.roads, road] };
      }
      if (toKind === "railway") {
        const rw: RailwayFeature = {
          id,
          name,
          points: pts,
          width: 8,
          color: "#334155",
          sleeperSpacing: 12,
          smooth,
          zIndex,
        };
        return { ...without, railways: [...without.railways, rw] };
      }
      if (toKind === "water") {
        const closed =
          prev.zones.some((z) => z.id === id) ||
          ("closed" in selectedFeature &&
            (selectedFeature as WaterFeature).closed);
        const w: WaterFeature = {
          id,
          name,
          type: closed ? "lake" : "river",
          points: pts,
          closed: Boolean(closed),
          width: closed ? undefined : 80,
          color: "#76C3E8",
          opacity: 1,
          smooth,
          zIndex,
        };
        return { ...without, water: [...without.water, w] };
      }
      if (toKind === "zone") {
        const z: ZoneFeature = {
          id,
          name,
          category: "residential",
          points: pts,
          fillColor: "#E2E8F0",
          strokeColor: "#CBD5E1",
          strokeWidth: 1.5,
          opacity: 0.85,
          zIndex,
        };
        return { ...without, zones: [...without.zones, z] };
      }
      return prev;
    });
  };
  return (
    <aside className="w-80 bg-zinc-950 border-l border-white/10 flex flex-col shrink-0 z-20 shadow-xl overflow-hidden">
      <div className="bg-zinc-950 flex flex-col flex-1 min-h-0 overflow-hidden">
        {/* Inspector Panel Header */}
        <div className="px-3.5 py-2 bg-zinc-900/70 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Sliders className="size-3.5 text-amber-400" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">
              Inspector
            </span>
            {selectedFeature && (
              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                {selectedFeature.id.split("-")[0]}
              </span>
            )}
          </div>
          {selectedFeature && (
            <button
              onClick={onClose}
              className="text-zinc-400 hover:text-white text-[11px] px-2 py-0.5 rounded hover:bg-white/10 transition-colors cursor-pointer"
              title="Đóng inspector"
            >
              Đóng
            </button>
          )}
        </div>

        {/* Inspector Panel Body */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 text-xs">
          {selectedFeature ? (
            <div className="space-y-3.5 text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="font-mono text-zinc-400 text-[10px] truncate max-w-[180px]">
                  ID: {selectedFeature.id}
                </span>
                <button
                  onClick={handleDeleteSelected}
                  className="px-2 py-1 bg-red-950/80 hover:bg-red-900 border border-red-700/60 text-red-300 rounded flex items-center gap-1 cursor-pointer transition-colors"
                  title="Xóa đối tượng này (Delete)"
                >
                  <Trash2 className="size-3" />
                  <span>Xóa</span>
                </button>
              </div>

              {/* Name field */}
              {"name" in selectedFeature && (
                <div className="space-y-1">
                  <label className="text-slate-400 font-semibold block">
                    Tên hiển thị:
                  </label>
                  <input
                    type="text"
                    value={selectedFeature.name || ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMapData((prev) => ({
                        ...prev,
                        water: prev.water.map((w) =>
                          w.id === selectedFeature.id ? { ...w, name: val } : w,
                        ),
                        zones: prev.zones.map((z) =>
                          z.id === selectedFeature.id ? { ...z, name: val } : z,
                        ),
                        roads: prev.roads.map((r) =>
                          r.id === selectedFeature.id ? { ...r, name: val } : r,
                        ),
                        railways: prev.railways.map((rw) =>
                          rw.id === selectedFeature.id
                            ? { ...rw, name: val }
                            : rw,
                        ),
                        pois: prev.pois.map((p) =>
                          p.id === selectedFeature.id ? { ...p, name: val } : p,
                        ),
                      }));
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-blue-500"
                  />
                </div>
              )}

              {/* Feature Kind Conversion */}
              {(() => {
                const kind = detectKind(selectedFeature, mapData);
                if (!kind || !("points" in selectedFeature)) return null;
                const isClosed =
                  kind === "zone" ||
                  ("closed" in selectedFeature &&
                    (selectedFeature as WaterFeature).closed);
                const options = isClosed ? SHAPE_KINDS : LINE_KINDS;
                return (
                  <div className="space-y-1">
                    <label className="text-slate-400 font-semibold block">
                      Loại:
                    </label>
                    <select
                      value={kind}
                      onChange={(e) =>
                        convertFeature(e.target.value as FeatureKind)
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white outline-none"
                    >
                      {options.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })()}

              {/* Zone Category */}
              {mapData.zones.some((z) => z.id === selectedFeature.id) && (
                <div className="space-y-1">
                  <label className="text-slate-400 font-semibold block">
                    Phân khu:
                  </label>
                  <select
                    value={(selectedFeature as ZoneFeature).category}
                    onChange={(e) => {
                      const cat = e.target.value as ZoneFeature["category"];
                      setMapData((prev) => ({
                        ...prev,
                        zones: prev.zones.map((z) =>
                          z.id === selectedFeature.id
                            ? { ...z, category: cat }
                            : z,
                        ),
                      }));
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white outline-none"
                  >
                    <option value="residential">Dân cư</option>
                    <option value="commercial">Thương mại</option>
                    <option value="industrial">Công nghiệp</option>
                    <option value="park">Công viên</option>
                    <option value="port">Cảng</option>
                    <option value="military">Quân sự</option>
                    <option value="custom">Tùy chỉnh</option>
                  </select>
                </div>
              )}

              {/* Water Closed Toggle */}
              {mapData.water.some((w) => w.id === selectedFeature.id) && (
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-300">Khép kín (hồ):</span>
                  <input
                    type="checkbox"
                    checked={Boolean((selectedFeature as WaterFeature).closed)}
                    onChange={(e) => {
                      const cl = e.target.checked;
                      setMapData((prev) => ({
                        ...prev,
                        water: prev.water.map((w) =>
                          w.id === selectedFeature.id
                            ? { ...w, closed: cl, type: cl ? "lake" : "river" }
                            : w,
                        ),
                      }));
                    }}
                    className="size-4 rounded accent-blue-600"
                  />
                </div>
              )}

              {/* Opacity slider */}
              {"opacity" in selectedFeature && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-slate-400">
                    <span>Độ trong suốt:</span>
                    <span className="font-mono">
                      {Math.round((selectedFeature.opacity as number) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={Math.round(
                      (selectedFeature.opacity as number) * 100,
                    )}
                    onChange={(e) => {
                      const op = Number(e.target.value) / 100;
                      setMapData((prev) => ({
                        ...prev,
                        water: prev.water.map((w) =>
                          w.id === selectedFeature.id
                            ? { ...w, opacity: op }
                            : w,
                        ),
                        zones: prev.zones.map((z) =>
                          z.id === selectedFeature.id
                            ? { ...z, opacity: op }
                            : z,
                        ),
                      }));
                    }}
                    className="w-full accent-blue-500"
                  />
                </div>
              )}

              {/* Label Text field */}
              {"text" in selectedFeature && (
                <div className="space-y-1">
                  <label className="text-slate-400 font-semibold block">
                    Nội dung chữ:
                  </label>
                  <input
                    type="text"
                    value={selectedFeature.text || ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMapData((prev) => ({
                        ...prev,
                        labels: prev.labels.map((l) =>
                          l.id === selectedFeature.id ? { ...l, text: val } : l,
                        ),
                      }));
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white outline-none focus:border-blue-500"
                  />
                </div>
              )}

              {/* POI Specific Fields */}
              {"category" in selectedFeature && "phone" in selectedFeature && (
                <div className="space-y-3 pt-2 border-t border-slate-800">
                  <div className="space-y-1">
                    <label className="text-slate-400 font-semibold block">
                      Phân loại:
                    </label>
                    <select
                      value={(selectedFeature as PoiFeature).category}
                      onChange={(e) => {
                        const cat = e.target.value as PoiCategory;
                        setMapData((prev) => ({
                          ...prev,
                          pois: prev.pois.map((p) =>
                            p.id === selectedFeature.id
                              ? { ...p, category: cat }
                              : p,
                          ),
                        }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white outline-none"
                    >
                      {Object.entries(POI_CATEGORY_CONFIG).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400 font-semibold block">
                      Số điện thoại liên hệ:
                    </label>
                    <input
                      type="text"
                      value={(selectedFeature as PoiFeature).phone || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        setMapData((prev) => ({
                          ...prev,
                          pois: prev.pois.map((p) =>
                            p.id === selectedFeature.id
                              ? { ...p, phone: val }
                              : p,
                          ),
                        }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400 font-semibold block">
                      Địa chỉ:
                    </label>
                    <input
                      type="text"
                      value={(selectedFeature as PoiFeature).address || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        setMapData((prev) => ({
                          ...prev,
                          pois: prev.pois.map((p) =>
                            p.id === selectedFeature.id
                              ? { ...p, address: val }
                              : p,
                          ),
                        }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400 font-semibold block">
                      Ghi chú điều tra / Manh mối:
                    </label>
                    <textarea
                      rows={3}
                      value={(selectedFeature as PoiFeature).clueNotes || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        setMapData((prev) => ({
                          ...prev,
                          pois: prev.pois.map((p) =>
                            p.id === selectedFeature.id
                              ? { ...p, clueNotes: val }
                              : p,
                          ),
                        }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-white outline-none resize-none"
                    />
                  </div>
                </div>
              )}

              {/* Width slider (for rivers & roads) */}
              {"width" in selectedFeature && (
                <div className="space-y-1.5 pt-2 border-t border-slate-800">
                  <div className="flex justify-between text-slate-400">
                    <span>Độ rộng nét:</span>
                    <span className="font-mono">{selectedFeature.width}px</span>
                  </div>
                  <input
                    type="range"
                    min="2"
                    max="200"
                    value={selectedFeature.width || 10}
                    onChange={(e) => {
                      const w = Number(e.target.value);
                      setMapData((prev) => ({
                        ...prev,
                        water: prev.water.map((item) =>
                          item.id === selectedFeature.id
                            ? { ...item, width: w }
                            : item,
                        ),
                        roads: prev.roads.map((item) =>
                          item.id === selectedFeature.id
                            ? { ...item, width: w }
                            : item,
                        ),
                      }));
                    }}
                    className="w-full accent-blue-500"
                  />
                </div>
              )}

              {/* Color fields */}
              {(() => {
                const kind = detectKind(selectedFeature, mapData);
                if (!kind) return null;
                const colorField = (
                  label: string,
                  key: string,
                  value: string,
                  arrayKey: "water" | "roads" | "railways" | "zones",
                ) => (
                  <div className="flex items-center justify-between" key={key}>
                    <span className="text-slate-400">{label}:</span>
                    <input
                      type="color"
                      value={value}
                      onChange={(e) => {
                        const c = e.target.value;
                        setMapData((prev) => ({
                          ...prev,
                          [arrayKey]: (prev[arrayKey] as { id: string }[]).map(
                            (item) =>
                              item.id === selectedFeature.id
                                ? { ...item, [key]: c }
                                : item,
                          ),
                        }));
                      }}
                      className="size-7 rounded border border-slate-600 bg-transparent cursor-pointer"
                    />
                  </div>
                );
                if (kind === "water")
                  return (
                    <div className="space-y-2 pt-2 border-t border-slate-800">
                      {colorField(
                        "Màu nước",
                        "color",
                        (selectedFeature as WaterFeature).color,
                        "water",
                      )}
                    </div>
                  );
                if (kind === "road")
                  return (
                    <div className="space-y-2 pt-2 border-t border-slate-800">
                      {colorField(
                        "Màu đường",
                        "color",
                        (selectedFeature as RoadFeature).color,
                        "roads",
                      )}
                      {colorField(
                        "Viền",
                        "casingColor",
                        (selectedFeature as RoadFeature).casingColor,
                        "roads",
                      )}
                    </div>
                  );
                if (kind === "railway")
                  return (
                    <div className="space-y-2 pt-2 border-t border-slate-800">
                      {colorField(
                        "Màu ray",
                        "color",
                        (selectedFeature as RailwayFeature).color,
                        "railways",
                      )}
                    </div>
                  );
                if (kind === "zone")
                  return (
                    <div className="space-y-2 pt-2 border-t border-slate-800">
                      {colorField(
                        "Màu nền",
                        "fillColor",
                        (selectedFeature as ZoneFeature).fillColor,
                        "zones",
                      )}
                      {colorField(
                        "Viền",
                        "strokeColor",
                        (selectedFeature as ZoneFeature).strokeColor ||
                          "#CBD5E1",
                        "zones",
                      )}
                    </div>
                  );
                return null;
              })()}

              {/* Curve Smoothing Toggle */}
              {"smooth" in selectedFeature && (
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-300">Uốn lượn mềm mại:</span>
                  <input
                    type="checkbox"
                    checked={Boolean(selectedFeature.smooth)}
                    onChange={(e) => {
                      const sm = e.target.checked;
                      setMapData((prev) => ({
                        ...prev,
                        water: prev.water.map((item) =>
                          item.id === selectedFeature.id
                            ? { ...item, smooth: sm }
                            : item,
                        ),
                        roads: prev.roads.map((item) =>
                          item.id === selectedFeature.id
                            ? { ...item, smooth: sm }
                            : item,
                        ),
                        railways: prev.railways.map((item) =>
                          item.id === selectedFeature.id
                            ? { ...item, smooth: sm }
                            : item,
                        ),
                      }));
                    }}
                    className="size-4 rounded accent-blue-600"
                  />
                </div>
              )}

              {/* Bridge Toggle */}
              {"isBridge" in selectedFeature && (
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-300">
                    Là cầu vượt sông (có bóng):
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean((selectedFeature as RoadFeature).isBridge)}
                    onChange={(e) => {
                      const br = e.target.checked;
                      setMapData((prev) => ({
                        ...prev,
                        roads: prev.roads.map((item) =>
                          item.id === selectedFeature.id
                            ? { ...item, isBridge: br, zIndex: br ? 16 : 10 }
                            : item,
                        ),
                      }));
                    }}
                    className="size-4 rounded accent-blue-600"
                  />
                </div>
              )}

              {/* Layer Z-Order Controls */}
              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <span className="text-slate-400 font-semibold block">
                  Thứ tự đè lớp (Z-Order):
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleReorder("up")}
                    className="py-1.5 px-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 flex items-center justify-center gap-1 font-semibold cursor-pointer transition-colors"
                  >
                    <ArrowUp className="size-3.5" />
                    <span>Nổi lên trên</span>
                  </button>
                  <button
                    onClick={() => handleReorder("down")}
                    className="py-1.5 px-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 flex items-center justify-center gap-1 font-semibold cursor-pointer transition-colors"
                  >
                    <ArrowDown className="size-3.5" />
                    <span>Chìm xuống dưới</span>
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </aside>
  );
});
