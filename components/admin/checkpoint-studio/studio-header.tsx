"use client";

import { type CheckpointStudioDraft } from "@/lib/types/checkpoint-studio";
import { cn } from "@/lib/utils";
import { useBoardEditor } from "./board/use-board-editor";
import { BoardNodeForm } from "./board/board-node-form";
import { Button } from "@/components/ui/button";
import { Save, Plus, Pin, Layers, ChevronDown } from "lucide-react";
import { CheckpointStudioInspector } from "./studio-inspector";

export interface CheckpointStudioHeaderProps {
  hasUnsaved: boolean;
  createRow: () => void;
  handleCreateNewCharacter: () => void;
  draft: CheckpointStudioDraft | null;
  studioMode: "questions" | "board";
  onStudioModeChange: (mode: "questions" | "board") => void;
  handleSaveAllUnified: () => Promise<void>;
  isBusy: boolean;
  isUnifiedSaving: boolean;
  hasAnyUnsaved: boolean;
}

export function CheckpointStudioHeader({
  hasUnsaved,
  createRow,
  handleCreateNewCharacter,
  draft,
  studioMode,
  onStudioModeChange,
  handleSaveAllUnified,
  isBusy,
  isUnifiedSaving,
  hasAnyUnsaved,
}: CheckpointStudioHeaderProps) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-white/10 bg-[#090a0f] px-3 z-30">
      <div className="flex items-center gap-2">
        <Layers className="size-4 text-amber-400" />
        <span className="text-xs font-bold text-zinc-100 tracking-wide uppercase">
          Checkpoint Studio
        </span>
        {hasUnsaved && (
          <span className="flex items-center gap-1 rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-400 border border-amber-500/20">
            <span className="size-1.5 rounded-full bg-amber-400 animate-pulse" />
            Chưa lưu
          </span>
        )}
        <div
          role="tablist"
          aria-label="Chế độ biên tập"
          className="ml-2 flex rounded-md border border-white/10 bg-black/40 p-0.5 text-xs"
        >
          {(
            [
              ["questions", "Câu hỏi"],
              ["board", "Bảng điều tra"],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={studioMode === mode}
              onClick={() => onStudioModeChange(mode)}
              className={cn(
                "flex h-7 items-center gap-1 rounded px-3 font-semibold transition-colors",
                studioMode === mode
                  ? "bg-amber-400/15 text-amber-300"
                  : "text-zinc-400 hover:text-zinc-200",
              )}
            >
              {mode === "board" && <Pin className="size-3.5 rotate-45" />}
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Thanh công cụ phải */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Nút Thêm câu hỏi (chế độ Câu hỏi) */}
        {studioMode === "questions" && (
          <Button
            type="button"
            size="sm"
            onClick={createRow}
            className="gap-1 text-xs bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30 h-7 px-2.5 font-semibold cursor-pointer"
            title="Tạo câu hỏi mới"
          >
            <Plus className="size-3.5" />
            <span>Thêm câu hỏi</span>
          </Button>
        )}

        {/* Nút Thêm Nhân vật (chế độ Bảng điều tra) */}
        {studioMode === "board" && (
          <Button
            type="button"
            size="sm"
            onClick={handleCreateNewCharacter}
            className="gap-1 text-xs bg-purple-500/20 text-purple-300 border border-purple-500/30 hover:bg-purple-500/30 h-7 px-2.5 font-semibold cursor-pointer"
            title="Tạo nhân vật mới"
          >
            <Plus className="size-3.5" />
            <span>Thêm Nhân vật</span>
          </Button>
        )}

        {/* Nút LƯU DUY NHẤT TOÀN STUDIO (Checkpoint, Nhân vật, Bố cục Bảng) */}
        <Button
          type="button"
          size="sm"
          onClick={handleSaveAllUnified}
          disabled={isBusy || isUnifiedSaving}
          className={cn(
            "gap-1.5 text-xs font-bold h-7 px-3.5 shadow-md cursor-pointer transition-all",
            hasAnyUnsaved
              ? "bg-amber-500 text-black hover:bg-amber-400 ring-2 ring-amber-400/50"
              : "bg-white/10 text-zinc-300 hover:bg-white/20",
          )}
          title="Lưu tất cả thay đổi (Ctrl+S)"
        >
          <Save className="size-3.5" />
          <span>{isUnifiedSaving ? "Đang lưu..." : "LƯU TẤT CẢ"}</span>
          {hasAnyUnsaved && (
            <span className="size-1.5 rounded-full bg-amber-950 inline-block animate-ping" />
          )}
        </Button>
      </div>
    </header>
  );
}
