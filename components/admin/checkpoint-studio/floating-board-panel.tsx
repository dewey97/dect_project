"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  RotateCcw,
  RotateCw,
  Minus,
  Plus,
  ArrowDown,
  ArrowUp,
} from "lucide-react";
import {
  HeroInteractive,
  type CaseConnection,
  type PinPoint,
} from "@/components/investigation/board/renderer/hero-interactive";
import { BOARD_ASPECT } from "@/components/investigation/board/renderer/constants";
import { cn } from "@/lib/utils";

interface FloatingBoardPanelProps {
  caseId: string;
  displayPins: PinPoint[];
  activeConnections: CaseConnection[];
  selectedNodeId: string | null;
  selectedNode: any;
  isOpen: boolean;
  /** Phủ kín vùng chứa (chế độ Bảng điều tra), bỏ kéo/resize cửa sổ nổi. */
  fullscreen?: boolean;
  onClose?: () => void;
  onSelectPin: (pinId: string | null) => void;
  onPinPositionChange: (pinId: string, newX: number, newY: number) => void;
  onConnectPins: (fromId: string, toId: string) => void;
  onDeleteConnection: (connId: string) => void;
  onAdjustNodeTransform: (nodeId: string, deltaRot: number, deltaScale: number) => void;
  onAdjustNodeZIndex?: (nodeId: string, deltaZ: number) => void;
}

const STORAGE_KEY = "xplore_checkpoint_studio_floating_board";

// Giới hạn kích thước chiều rộng
const MIN_WIDTH = 220;
const MAX_WIDTH = 800;

/** Tính chiều cao từ chiều rộng chuẩn 100% theo tỷ lệ BOARD_ASPECT của bảng điều tra */
function calcHeight(w: number): number {
  return Math.round(w / BOARD_ASPECT);
}

export function FloatingBoardPanel({
  caseId,
  displayPins,
  activeConnections,
  selectedNodeId,
  selectedNode,
  isOpen,
  fullscreen = false,
  onSelectPin,
  onPinPositionChange,
  onConnectPins,
  onDeleteConnection,
  onAdjustNodeTransform,
  onAdjustNodeZIndex,
}: FloatingBoardPanelProps) {
  // Mặc định rộng 380px -> cao 509px chuẩn 100% tỷ lệ bảng
  const defaultW = 380;
  const defaultH = calcHeight(defaultW);

  const [size, setSize] = useState<{ width: number; height: number }>({
    width: defaultW,
    height: defaultH,
  });
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 30, y: 30 });

  // Ref lưu giá trị mới nhất liên tục để tránh stale closure khi mouseup/pointerup
  const currentPosRef = useRef(pos);
  currentPosRef.current = pos;
  const currentSizeRef = useRef(size);
  currentSizeRef.current = size;

  // Đọc cấu hình vị trí/kích thước đã lưu từ localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.width) {
          const w = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, parsed.width));
          setSize({ width: w, height: calcHeight(w) });
        }
        if (parsed.x !== undefined && parsed.y !== undefined) {
          const x = Math.max(10, Math.min(window.innerWidth - 100, parsed.x));
          const y = Math.max(10, Math.min(window.innerHeight - 100, parsed.y));
          setPos({ x, y });
        }
      } else {
        // Mặc định đặt ở góc dưới-phải màn hình
        const w = defaultW;
        const h = defaultH;
        setPos({
          x: Math.max(20, window.innerWidth - w - 440),
          y: Math.max(20, window.innerHeight - h - 50),
        });
      }
    } catch {
      // ignore
    }
  }, [defaultW, defaultH]);

  const saveLayout = (p: { x: number; y: number }, s: { width: number; height: number }) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...p, ...s }));
    } catch {
      // ignore
    }
  };

  // ── 1. Kéo di chuyển tấm bảng (Drag bằng tay nắm di chuyển ở mép trên) ──
  const handleDragPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;

    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = currentPosRef.current.x;
    const origY = currentPosRef.current.y;

    const onPointerMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      const newX = Math.max(10, Math.min(window.innerWidth - 100, origX + dx));
      const newY = Math.max(10, Math.min(window.innerHeight - 60, origY + dy));
      setPos({ x: newX, y: newY });
    };

    const onPointerUp = () => {
      saveLayout(currentPosRef.current, currentSizeRef.current);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  };

  // ── 2. Kéo co giãn kích thước ở góc (Resize ở góc dưới-phải SE chuẩn 100% tỷ lệ) ──
  const handleCornerResizePointerDown = (e: React.PointerEvent, corner: "se" | "sw" | "ne" | "nw") => {
    e.preventDefault();
    e.stopPropagation();

    const startX = e.clientX;
    const origX = currentPosRef.current.x;
    const origY = currentPosRef.current.y;
    const origW = currentSizeRef.current.width;
    const origH = currentSizeRef.current.height;

    const onPointerMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX;

      let newW = origW;
      let newH = origH;
      let newX = origX;
      let newY = origY;

      if (corner === "se") {
        newW = Math.max(MIN_WIDTH, Math.min(window.innerWidth - origX - 20, origW + dx));
        newH = calcHeight(newW);
      } else if (corner === "sw") {
        newW = Math.max(MIN_WIDTH, Math.min(origX + origW - 20, origW - dx));
        newH = calcHeight(newW);
        newX = origX + origW - newW;
      } else if (corner === "ne") {
        newW = Math.max(MIN_WIDTH, Math.min(window.innerWidth - origX - 20, origW + dx));
        newH = calcHeight(newW);
        newY = origY + origH - newH;
      } else if (corner === "nw") {
        newW = Math.max(MIN_WIDTH, Math.min(origX + origW - 20, origW - dx));
        newH = calcHeight(newW);
        newX = origX + origW - newW;
        newY = origY + origH - newH;
      }

      setSize({ width: newW, height: newH });
      setPos({ x: newX, y: newY });
    };

    const onPointerUp = () => {
      saveLayout(currentPosRef.current, currentSizeRef.current);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  };

  if (!isOpen) return null;

  return (
    <div
      style={
        fullscreen
          ? undefined
          : {
              left: `${pos.x}px`,
              top: `${pos.y}px`,
              width: `${size.width}px`,
              height: `${size.height}px`,
            }
      }
      className={cn(
        "absolute flex flex-col overflow-hidden select-none group",
        fullscreen
          ? "inset-0 z-10"
          : "z-40 rounded-xl shadow-[0_20px_60px_rgba(0,0,0,0.9)]",
      )}
    >
      {/* ── Vùng kéo di chuyển cửa sổ ở mép trên (Kéo trực tiếp không cần hover) ── */}
      {!fullscreen && (
        <div
          onPointerDown={handleDragPointerDown}
          className="absolute top-0 left-0 right-14 h-7 z-20 cursor-move"
          title="Kéo để di chuyển bảng điều tra"
        />
      )}

      {/* ── Canvas Bảng điều tra HeroInteractive (Phủ kín 100%, không viền, không phần đen) ── */}
      <div className="flex-1 w-full h-full relative bg-[#1c140d] overflow-hidden">
        {/* Quick Transform Toolbar cho node đang chọn */}
        {selectedNode && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 px-2 py-1 bg-[#16120e]/95 backdrop-blur-md rounded-lg border border-amber-500/50 shadow-2xl font-mono text-[11px] select-none">
            <button
              type="button"
              onClick={() => onAdjustNodeTransform(selectedNode.id, -2, 0)}
              className="p-1 rounded bg-white/5 hover:bg-amber-500/20 text-zinc-300 hover:text-amber-200 border border-white/10 transition-colors"
              title="Xoay nghiêng trái (-2°)"
            >
              <RotateCcw className="size-3" />
            </button>

            <button
              type="button"
              onClick={() => onAdjustNodeTransform(selectedNode.id, 2, 0)}
              className="p-1 rounded bg-white/5 hover:bg-amber-500/20 text-zinc-300 hover:text-amber-200 border border-white/10 transition-colors"
              title="Xoay nghiêng phải (+2°)"
            >
              <RotateCw className="size-3" />
            </button>

            <div className="h-3.5 w-px bg-white/15 mx-0.5" />

            <button
              type="button"
              onClick={() => onAdjustNodeTransform(selectedNode.id, 0, -0.1)}
              className="p-1 rounded bg-white/5 hover:bg-amber-500/20 text-zinc-300 hover:text-amber-200 border border-white/10 transition-colors"
              title="Thu nhỏ (-0.1x)"
            >
              <Minus className="size-3" />
            </button>

            <button
              type="button"
              onClick={() => onAdjustNodeTransform(selectedNode.id, 0, 0.1)}
              className="p-1 rounded bg-white/5 hover:bg-amber-500/20 text-zinc-300 hover:text-amber-200 border border-white/10 transition-colors"
              title="Phóng to (+0.1x)"
            >
              <Plus className="size-3" />
            </button>

            {onAdjustNodeZIndex && (
              <>
                <div className="h-3.5 w-px bg-white/15 mx-0.5" />

                <button
                  type="button"
                  onClick={() => onAdjustNodeZIndex(selectedNode.id, -1)}
                  className="p-1 rounded bg-white/5 hover:bg-amber-500/20 text-zinc-300 hover:text-amber-200 border border-white/10 transition-colors cursor-pointer"
                  title="Xuống 1 lớp (Lớp sau)"
                >
                  <ArrowDown className="size-3" />
                </button>

                <button
                  type="button"
                  onClick={() => onAdjustNodeZIndex(selectedNode.id, 1)}
                  className="p-1 rounded bg-white/5 hover:bg-amber-500/20 text-zinc-300 hover:text-amber-200 border border-white/10 transition-colors cursor-pointer"
                  title="Lên 1 lớp (Lớp trước)"
                >
                  <ArrowUp className="size-3" />
                </button>
              </>
            )}
          </div>
        )}

        <HeroInteractive
          className="w-full h-full bg-[#1c140d]"
          controlledCaseId={caseId}
          customPins={displayPins}
          customConnections={activeConnections}
          isEditMode
          selectedPinId={selectedNodeId}
          onSelectPin={onSelectPin}
          onPinClick={onSelectPin}
          onPinPositionChange={onPinPositionChange}
          onConnectPins={onConnectPins}
          onDeleteConnection={onDeleteConnection}
        />
      </div>

      {/* ── Tay cầm Resize ở góc dưới phải (SE) tinh tế, đúng tỉ lệ ── */}
      {!fullscreen && (
      <>
      <div
        onPointerDown={(e) => handleCornerResizePointerDown(e, "se")}
        className="absolute bottom-0 right-0 size-6 z-30 cursor-nwse-resize flex items-end justify-end p-1 hover:bg-amber-500/20 transition-colors rounded-tl"
        title="Kéo để thay đổi kích thước bảng (tự động khóa chuẩn tỉ lệ)"
      >
        <div className="size-3 border-r-2 border-b-2 border-amber-400/80 drop-shadow-md" />
      </div>

      {/* Tay cầm Resize ở góc dưới trái (SW) hỗ trợ thêm */}
      <div
        onPointerDown={(e) => handleCornerResizePointerDown(e, "sw")}
        className="absolute bottom-0 left-0 size-6 z-30 cursor-nesw-resize flex items-end justify-start p-1 hover:bg-amber-500/20 transition-colors rounded-tr"
        title="Kéo để thay đổi kích thước bảng (tự động khóa chuẩn tỉ lệ)"
      >
        <div className="size-3 border-l-2 border-b-2 border-amber-400/80 drop-shadow-md" />
      </div>
      </>
      )}

    </div>
  );
}
