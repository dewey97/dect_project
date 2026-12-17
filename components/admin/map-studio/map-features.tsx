"use client";

import React, { useMemo } from "react";
import type {
  Point,
  WaterFeature,
  RoadFeature,
  RailwayFeature,
  ZoneFeature,
  PoiFeature,
  LabelFeature,
  PoiCategory,
} from "@/lib/types/map-vector";
import { pointsToSvgPath, generateRailwayPaths } from "@/lib/maps/vector-utils";
import { cn } from "@/lib/utils";

export const POI_CATEGORY_CONFIG: Record<
  PoiCategory,
  { label: string; color: string; badgeBg: string }
> = {
  crime_scene: {
    label: "Hiện trường vụ án",
    color: "#EA4335",
    badgeBg: "bg-red-500",
  },
  residential: {
    label: "Nhà ở / Nhà trọ",
    color: "#1A73E8",
    badgeBg: "bg-blue-500",
  },
  transit: {
    label: "Giao thông / Bến bãi",
    color: "#0F9D58",
    badgeBg: "bg-emerald-500",
  },
  dock: {
    label: "Cảng biển / Bến đò",
    color: "#0284C7",
    badgeBg: "bg-sky-500",
  },
  warehouse: {
    label: "Kho hàng / Xưởng",
    color: "#F59E0B",
    badgeBg: "bg-amber-500",
  },
  food: {
    label: "Quán ăn / Nhà hàng",
    color: "#EA580C",
    badgeBg: "bg-orange-500",
  },
  secret: {
    label: "Điểm bí mật / Khả nghi",
    color: "#9333EA",
    badgeBg: "bg-purple-500",
  },
  business: {
    label: "Cơ sở kinh doanh / Chợ",
    color: "#16A34A",
    badgeBg: "bg-green-600",
  },
  police: {
    label: "Cơ quan công an",
    color: "#4F46E5",
    badgeBg: "bg-indigo-600",
  },
  entertainment: {
    label: "Giải trí / Billiards",
    color: "#A855F7",
    badgeBg: "bg-purple-500",
  },
  land: {
    label: "Đất tranh chấp",
    color: "#65A30D",
    badgeBg: "bg-lime-600",
  },
  government: {
    label: "Cơ quan tư pháp / Điều tra",
    color: "#475569",
    badgeBg: "bg-slate-600",
  },
  jewelry: {
    label: "Tiệm vàng bạc",
    color: "#CA8A04",
    badgeBg: "bg-yellow-600",
  },
  construction: {
    label: "Công trường xây dựng",
    color: "#D97706",
    badgeBg: "bg-amber-600",
  },
  canal: {
    label: "Kênh / Mương nước",
    color: "#0284C7",
    badgeBg: "bg-sky-600",
  },
};

// Stroke never thinner than minPx on screen, whatever the zoom (--map-zoom is set on the SVG)
const minScreenStroke = (mapWidth: number, minPx: number) =>
  `max(${mapWidth}px, calc(${minPx}px / var(--map-zoom, 1)))`;

const ROAD_MIN_PX: Record<RoadFeature["type"], number> = {
  highway: 3.5,
  avenue: 2,
  bridge: 2,
  street: 1.2,
  alley: 0.8,
};

export const MemoWaterFeature = React.memo(function WaterFeatureItem({
  feature,
  isSelected,
  onSelect,
  onStartDrag,
}: {
  feature: WaterFeature;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onStartDrag?: (e: React.MouseEvent, id: string) => void;
}) {
  const d = useMemo(
    () => pointsToSvgPath(feature.points, feature.closed, feature.smooth),
    [feature.points, feature.closed, feature.smooth],
  );

  const pathId = `water-path-${feature.id}`;
  const labelD = useMemo(() => {
    const pts = feature.points;
    if (feature.closed || pts.length < 2 || pts[pts.length - 1].x >= pts[0].x)
      return d;
    return pointsToSvgPath([...pts].reverse(), false, feature.smooth);
  }, [d, feature.points, feature.closed, feature.smooth]);

  const { showLabel, labelX, labelY, pathLength } = useMemo(() => {
    if (!feature.name)
      return { showLabel: false, labelX: 0, labelY: 0, pathLength: 0 };
    const pts = feature.points;
    if (feature.closed && pts.length >= 3) {
      let cx = 0,
        cy = 0;
      for (const p of pts) {
        cx += p.x;
        cy += p.y;
      }
      return {
        showLabel: true,
        labelX: cx / pts.length,
        labelY: cy / pts.length,
        pathLength: 0,
      };
    }
    if (pts.length < 2)
      return { showLabel: false, labelX: 0, labelY: 0, pathLength: 0 };
    let len = 0;
    for (let i = 1; i < pts.length; i++)
      len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    return { showLabel: len > 80, labelX: 0, labelY: 0, pathLength: len };
  }, [feature.points, feature.closed, feature.name]);

  return (
    <g
      onMouseDown={(e) => onStartDrag?.(e, feature.id)}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(feature.id);
      }}
      className={cn("cursor-pointer group", isSelected && "cursor-move")}
    >
      {feature.closed ? (
        <path
          d={d}
          fill={feature.color}
          opacity={feature.opacity}
          stroke={isSelected ? "#2563EB" : "#7BB6E8"}
          strokeWidth={isSelected ? 3 : 1}
        />
      ) : (
        <>
          <path
            d={d}
            fill="none"
            stroke={feature.color}
            style={{ strokeWidth: minScreenStroke(feature.width || 80, 1.5) }}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={feature.opacity}
          />
          {showLabel && pathLength > 0 && (
            <defs>
              <path id={pathId} d={labelD} />
            </defs>
          )}
        </>
      )}
      {showLabel && feature.closed && (
        <text
          x={labelX}
          y={labelY}
          textAnchor="middle"
          dominantBaseline="central"
          pointerEvents="none"
          className="select-none"
          style={{
            fontSize: 11,
            fontWeight: 500,
            fill: "#1E5A8A",
            letterSpacing: "0.02em",
          }}
        >
          {feature.name}
        </text>
      )}
      {showLabel && !feature.closed && pathLength > 0 && (
        <text pointerEvents="none" className="select-none">
          <textPath
            href={`#${pathId}`}
            startOffset="50%"
            textAnchor="middle"
            dominantBaseline="middle"
            style={{
              fontSize: 10,
              fontWeight: 500,
              fill: "#1E5A8A",
              letterSpacing: "0.01em",
            }}
          >
            {feature.name}
          </textPath>
        </text>
      )}
    </g>
  );
});

export const MemoZoneFeature = React.memo(function ZoneFeatureItem({
  feature,
  isSelected,
  onSelect,
  onStartDrag,
}: {
  feature: ZoneFeature;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onStartDrag?: (e: React.MouseEvent, id: string) => void;
}) {
  const d = useMemo(
    () => pointsToSvgPath(feature.points, true, false),
    [feature.points],
  );

  const centroid = useMemo(() => {
    if (!feature.name || feature.points.length < 3) return null;
    let cx = 0,
      cy = 0;
    for (const p of feature.points) {
      cx += p.x;
      cy += p.y;
    }
    return { x: cx / feature.points.length, y: cy / feature.points.length };
  }, [feature.points, feature.name]);

  return (
    <g
      onMouseDown={(e) => onStartDrag?.(e, feature.id)}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(feature.id);
      }}
      className={cn("cursor-pointer", isSelected && "cursor-move")}
    >
      <path
        d={d}
        fill={feature.fillColor}
        stroke={isSelected ? "#2563EB" : feature.strokeColor || "#CBD5E1"}
        strokeWidth={isSelected ? 3 : feature.strokeWidth || 1.5}
        opacity={feature.opacity}
      />
      {centroid && (
        <text
          x={centroid.x}
          y={centroid.y}
          textAnchor="middle"
          dominantBaseline="central"
          pointerEvents="none"
          className="select-none"
          style={{
            fontSize: 11,
            fontWeight: 600,
            fill: "#374151",
            letterSpacing: "0.02em",
          }}
        >
          {feature.name}
        </text>
      )}
    </g>
  );
});

export const RoadCasingItem = React.memo(function RoadCasingItem({
  feature,
  isSelected,
}: {
  feature: RoadFeature;
  isSelected: boolean;
}) {
  const d = useMemo(
    () => pointsToSvgPath(feature.points, false, feature.smooth),
    [feature.points, feature.smooth],
  );

  // Apple Maps-style: casing chỉ dày hơn surface 1px mỗi bên, đồng tông xanh xám mờ
  // Không còn viền cứng xám tương phản cao — giao lộ hòa vào nhau hoàn toàn
  const casingColor = isSelected
    ? "#2563EB"
    : feature.casingColor && feature.casingColor !== "#CBD5E1"
      ? feature.casingColor
      : "#B8CBD8"; // soft slate-blue casing thay thế #CBD5E1

  return (
    <g>
      {/* Bridge Drop Shadow */}
      {feature.isBridge && (
        <path
          d={d}
          fill="none"
          stroke="#000000"
          strokeWidth={feature.width + (feature.casingWidth || 2) * 2 + 6}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.20"
        />
      )}
      {/* Road Casing — thin soft border, same-family tone as surface */}
      <path
        d={d}
        fill="none"
        stroke={casingColor}
        style={{
          strokeWidth: minScreenStroke(
            feature.width + (feature.casingWidth || 1) * 2,
            ROAD_MIN_PX[feature.type] + 1,
          ),
        }}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={isSelected ? 1 : 0.75}
      />
    </g>
  );
});

export const RoadSurfaceItem = React.memo(function RoadSurfaceItem({
  feature,
  isSelected,
  onSelect,
  onStartDrag,
  showLabel = true,
}: {
  feature: RoadFeature;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onStartDrag?: (e: React.MouseEvent, id: string) => void;
  showLabel?: boolean;
}) {
  const d = useMemo(
    () => pointsToSvgPath(feature.points, false, feature.smooth),
    [feature.points, feature.smooth],
  );

  // Compute total path length to decide if label fits
  const pathLength = useMemo(() => {
    const pts = feature.points;
    if (pts.length < 2) return 0;
    return pts.reduce((sum, pt, i) => {
      if (i === 0) return sum;
      const dx = pt.x - pts[i - 1].x;
      const dy = pt.y - pts[i - 1].y;
      return sum + Math.hypot(dx, dy);
    }, 0);
  }, [feature.points]);

  const pathId = `road-path-${feature.id}`;
  const shouldShowLabel = showLabel && !!feature.name && pathLength > 80;

  // Text follows path direction: run the label path left-to-right so names never read upside down
  const labelD = useMemo(() => {
    const pts = feature.points;
    if (pts.length < 2 || pts[pts.length - 1].x >= pts[0].x) return d;
    return pointsToSvgPath([...pts].reverse(), false, feature.smooth);
  }, [d, feature.points, feature.smooth]);

  // Label font size scales with road width: big roads get bigger labels
  const labelFontSize = Math.max(8, Math.min(13, feature.width * 0.65));

  return (
    <g>
      {/* Invisible path definition for textPath reference */}
      {shouldShowLabel && (
        <defs>
          <path id={pathId} d={labelD} />
        </defs>
      )}

      {/* Road Surface */}
      <path
        d={d}
        fill="none"
        stroke={feature.color || "#CFDDE8"}
        style={{
          strokeWidth: minScreenStroke(
            feature.width,
            ROAD_MIN_PX[feature.type],
          ),
        }}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={feature.dashed ? "8 6" : undefined}
        onMouseDown={(e) => onStartDrag?.(e, feature.id)}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(feature.id);
        }}
        className={cn("cursor-pointer", isSelected && "cursor-move")}
      />

      {/* Road Name Label — bám theo tim đường (Apple/Google Maps style) */}
      {shouldShowLabel && (
        <text pointerEvents="none" className="select-none">
          <textPath
            href={`#${pathId}`}
            startOffset="50%"
            textAnchor="middle"
            dominantBaseline="middle"
            style={{
              fontSize: labelFontSize,
              fontWeight: feature.width >= 14 ? "600" : "400",
              fill: feature.width >= 14 ? "#334155" : "#64748B",
              letterSpacing: "0.01em",
              paintOrder: "stroke fill",
            }}
          >
            {feature.name}
          </textPath>
        </text>
      )}
    </g>
  );
});

export const MemoRailwayFeature = React.memo(function RailwayFeatureItem({
  feature,
  isSelected,
  onSelect,
  onStartDrag,
}: {
  feature: RailwayFeature;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onStartDrag?: (e: React.MouseEvent, id: string) => void;
}) {
  const { railsPath, sleepersPath } = useMemo(
    () =>
      generateRailwayPaths(
        feature.points,
        feature.width,
        feature.sleeperSpacing,
      ),
    [feature.points, feature.width, feature.sleeperSpacing],
  );

  return (
    <g
      onMouseDown={(e) => onStartDrag?.(e, feature.id)}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(feature.id);
      }}
      className={cn("cursor-pointer", isSelected && "cursor-move")}
    >
      {/* Sleepers */}
      <path
        d={sleepersPath}
        stroke="#1E293B"
        strokeWidth="2.5"
        strokeLinecap="butt"
      />
      {/* Steel Rails */}
      <path
        d={railsPath}
        stroke={feature.color || "#475569"}
        style={{ strokeWidth: minScreenStroke(1.8, 1.5) }}
        fill="none"
      />
    </g>
  );
});

// CSS transform keeps a group at constant screen size: scaled by 1/zoom around its anchor
const screenFixed = (x: number, y: number): React.CSSProperties => ({
  transform: `translate(${x}px, ${y}px) scale(calc(1 / var(--map-zoom, 1)))`,
});

export const MemoLabelFeature = React.memo(function LabelFeatureItem({
  feature,
  isSelected,
  onSelect,
  onStartDrag,
}: {
  feature: LabelFeature;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onStartDrag?: (e: React.MouseEvent, id: string) => void;
}) {
  const handlers = {
    onMouseDown: (e: React.MouseEvent) => onStartDrag?.(e, feature.id),
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      onSelect(feature.id);
    },
  };
  const textProps = {
    fill: feature.color,
    fontSize: feature.fontSize,
    letterSpacing: feature.letterSpacing
      ? `${feature.letterSpacing}px`
      : undefined,
    fontWeight: feature.fontWeight || "bold",
    textAnchor: "middle" as const,
    dominantBaseline: "middle" as const,
    stroke: "#F4F6F8",
    strokeWidth: feature.screenSize ? 3 : undefined,
    strokeLinejoin: "round" as const,
    paintOrder: "stroke fill",
    className: cn(
      "cursor-pointer select-none font-sans",
      isSelected && "cursor-move",
    ),
  };

  if (feature.screenSize) {
    return (
      <g style={screenFixed(feature.x, feature.y)} {...handlers}>
        <text
          {...textProps}
          transform={`rotate(${feature.rotation || 0})`}
          textDecoration={isSelected ? "underline" : undefined}
        >
          {feature.text}
        </text>
      </g>
    );
  }

  return (
    <text
      x={feature.x}
      y={feature.y}
      {...textProps}
      stroke={undefined}
      transform={`rotate(${feature.rotation || 0}, ${feature.x}, ${feature.y})`}
      {...handlers}
    >
      {feature.text}
    </text>
  );
});

// Google Maps-style pin: tip on the point, coloured head with badge number, label to the right
const PIN_PATH =
  "M0 0 C -2 -6 -9 -10 -9 -17 A 9 9 0 1 1 9 -17 C 9 -10 2 -6 0 0 Z";

export const MemoPoiFeature = React.memo(function PoiFeatureItem({
  feature,
  isSelected,
  viewMode,
  onSelect,
  onStartDrag,
  showLabel = true,
  clusterCount = 1,
}: {
  feature: PoiFeature;
  isSelected: boolean;
  viewMode: "admin" | "player";
  showLabel?: boolean;
  /** places folded into this pin when zoomed out (this one included) */
  clusterCount?: number;
  onSelect: (id: string) => void;
  onStartDrag?: (e: React.MouseEvent, id: string) => void;
}) {
  if (viewMode === "player") return null;
  const color =
    feature.iconColor ||
    POI_CATEGORY_CONFIG[feature.category]?.color ||
    "#475569";

  return (
    <g
      style={screenFixed(feature.x, feature.y)}
      onMouseDown={(e) => onStartDrag?.(e, feature.id)}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(feature.id);
      }}
      className={cn("cursor-pointer group", isSelected && "cursor-move")}
    >
      {isSelected && (
        <circle
          cy="-17"
          r="15"
          fill="none"
          stroke="#2563EB"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
      )}
      <path
        d={PIN_PATH}
        fill={color}
        stroke="#FFFFFF"
        strokeWidth="1.5"
        style={{ filter: "drop-shadow(0 1px 1.5px rgb(0 0 0 / 0.35))" }}
      />
      {feature.badgeNumber !== undefined ? (
        <text
          y="-16.5"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="9.5"
          fontWeight="700"
          fill="#FFFFFF"
          className="select-none"
        >
          {feature.badgeNumber}
        </text>
      ) : (
        <circle cy="-17" r="3.2" fill="#FFFFFF" />
      )}
      {clusterCount > 1 && (
        <g transform="translate(8 -27)">
          <circle r="7" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.5" />
          <text
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="8"
            fontWeight="700"
            fill="#FFFFFF"
            className="select-none"
          >
            +{clusterCount - 1}
          </text>
        </g>
      )}
      {showLabel && (
      <text
        x="13"
        y={feature.address ? -21 : -16}
        dominantBaseline="central"
        fontSize="11.5"
        fontWeight="600"
        fill="#1E293B"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinejoin="round"
        paintOrder="stroke fill"
        className="select-none"
      >
        {feature.shortName || feature.name}
      </text>
      )}
      {showLabel && feature.address && (
        <text
          x="13"
          y="-8"
          dominantBaseline="central"
          fontSize="9"
          fill="#64748B"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinejoin="round"
          paintOrder="stroke fill"
          className="select-none"
        >
          {feature.address}
        </text>
      )}
    </g>
  );
});

export const ActiveDrawingPreview = React.memo(
  function ActiveDrawingPreviewComponent({
    drawingPoints,
    cursorPos,
    candidateLineRef,
    candidateDotRef,
  }: {
    drawingPoints: Point[];
    cursorPos?: Point;
    candidateLineRef?: React.RefObject<SVGLineElement | null>;
    candidateDotRef?: React.RefObject<SVGCircleElement | null>;
  }) {
    if (drawingPoints.length === 0) return null;
    const lastPt = drawingPoints[drawingPoints.length - 1];
    const curX = cursorPos?.x ?? lastPt.x;
    const curY = cursorPos?.y ?? lastPt.y;

    return (
      <g pointerEvents="none">
        {/* Points joined so far */}
        <path
          d={pointsToSvgPath(drawingPoints, false, false)}
          fill="none"
          stroke="#2563EB"
          strokeWidth="3"
          strokeDasharray="6 4"
        />

        {/* Candidate line from last point to current mouse position */}
        {drawingPoints.length > 0 && (
          <line
            ref={candidateLineRef}
            x1={lastPt.x}
            y1={lastPt.y}
            x2={curX}
            y2={curY}
            stroke="#2563EB"
            strokeWidth="2"
            strokeDasharray="4 4"
          />
        )}

        {/* Drawn vertex dots */}
        {drawingPoints.map((pt, i) => (
          <circle
            key={`dp-${i}`}
            cx={pt.x}
            cy={pt.y}
            r="5"
            fill="#2563EB"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
        ))}

        {/* Current cursor target dot */}
        <circle
          ref={candidateDotRef}
          cx={curX}
          cy={curY}
          r="6"
          fill="#EA580C"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
      </g>
    );
  },
);
