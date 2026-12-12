"use client";

import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  FolderOpen,
  GripVertical,
  Play,
  Plus,
} from "lucide-react";
import type { DbCaseCheckpoint } from "@/lib/types/database";
import { getQuestionNumbers, isConclusion } from "@/lib/progress/question-flow";
import { cn } from "@/lib/utils";
import {
  checkpointKindColor,
  checkpointKindLabel,
  toFlowCheckpoint,
} from "./checkpoint-flow-view";

/**
 * Danh sách câu hỏi theo thứ tự chơi: "Câu hỏi 1, 2, 2.1, 2.2...".
 * Số suy ra từ `depends_on` (`getQuestionNumbers`), mỗi số là một dot trên màn chơi.
 * Kéo thả (hoặc nút ↑ ↓) để đổi thứ tự: `onReorder` nhận thứ tự mới và nối lại
 * `depends_on` thành đường thẳng. Kết luận luôn đứng cuối, không kéo được.
 */
export function QuestionListView({
  rows,
  selectedId,
  onSelectCheckpoint,
  onCreateCheckpoint,
  onPlaytest,
  onReorder,
}: {
  rows: DbCaseCheckpoint[];
  selectedId: string | null;
  onSelectCheckpoint: (row: DbCaseCheckpoint) => void;
  onCreateCheckpoint?: () => void;
  onPlaytest?: (row: DbCaseCheckpoint) => void;
  /** Thứ tự mới của các câu (checkpoint_id, không gồm Kết luận và Hậu án). */
  onReorder?: (orderedIds: string[]) => void;
}) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const numbers = useMemo(
    () => getQuestionNumbers(rows.map(toFlowCheckpoint)),
    [rows],
  );

  const { ordered, epilogues, broken } = useMemo(() => {
    const level = (n: string) => n.split(".").map(Number);
    const numbered = rows
      .filter((r) => numbers.has(r.checkpoint_id))
      .sort((a, b) => {
        const [la, sa = 0] = level(numbers.get(a.checkpoint_id)!);
        const [lb, sb = 0] = level(numbers.get(b.checkpoint_id)!);
        return la - lb || sa - sb;
      });
    const isEpilogue = (r: DbCaseCheckpoint) =>
      (r.kind || r.type) === "epilogue";
    return {
      ordered: numbered,
      epilogues: rows.filter(isEpilogue),
      broken: rows.filter(
        (r) => !numbers.has(r.checkpoint_id) && !isEpilogue(r),
      ),
    };
  }, [rows, numbers]);

  // Câu kéo được: mọi câu có số trừ Kết luận (luôn đứng cuối).
  const movable = ordered
    .filter((r) => !isConclusion(toFlowCheckpoint(r)))
    .map((r) => r.checkpoint_id);

  const move = (id: string, toIndex: number) => {
    const from = movable.indexOf(id);
    if (from < 0 || toIndex < 0 || toIndex >= movable.length || from === toIndex)
      return;
    const next = [...movable];
    next.splice(from, 1);
    next.splice(toIndex, 0, id);
    onReorder?.(next);
  };

  const nameOf = (id: string) => {
    const n = numbers.get(id);
    if (n) return n;
    return rows.find((r) => r.checkpoint_id === id)?.title || id;
  };

  const renderRow = (row: DbCaseCheckpoint, label: string) => {
    const kind = row.kind || row.type;
    const active = selectedId === row.id || selectedId === row.checkpoint_id;
    const deps = (row.depends_on || []).filter((d) =>
      rows.some((r) => r.checkpoint_id === d),
    );
    const dossier = (row.answer_config as { unlocksDossier?: unknown } | null)
      ?.unlocksDossier;
    const index = movable.indexOf(row.checkpoint_id);
    const canMove = Boolean(onReorder) && index >= 0;

    return (
      <li
        key={row.checkpoint_id}
        onDragOver={
          canMove && dragId
            ? (e) => {
                e.preventDefault();
                setOverId(row.checkpoint_id);
              }
            : undefined
        }
        onDrop={
          canMove && dragId
            ? (e) => {
                e.preventDefault();
                move(dragId, index);
                setDragId(null);
                setOverId(null);
              }
            : undefined
        }
        className={cn(
          "flex items-stretch gap-2 rounded-md",
          dragId === row.checkpoint_id && "opacity-40",
          overId === row.checkpoint_id &&
            dragId !== row.checkpoint_id &&
            "ring-2 ring-amber-400/60",
        )}
      >
        {onReorder && (
          <div className="flex w-7 shrink-0 flex-col items-center justify-center">
            {canMove ? (
              <>
                <button
                  type="button"
                  onClick={() => move(row.checkpoint_id, index - 1)}
                  disabled={index === 0}
                  aria-label={`Đưa ${label} lên trên`}
                  className="flex h-5 w-7 items-center justify-center text-zinc-500 hover:text-zinc-200 disabled:opacity-20"
                >
                  <ChevronUp className="size-3.5" />
                </button>
                <span
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    setDragId(row.checkpoint_id);
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setOverId(null);
                  }}
                  title="Kéo để đổi thứ tự"
                  className="cursor-grab text-zinc-500 hover:text-zinc-200 active:cursor-grabbing"
                >
                  <GripVertical className="size-4" />
                </span>
                <button
                  type="button"
                  onClick={() => move(row.checkpoint_id, index + 1)}
                  disabled={index === movable.length - 1}
                  aria-label={`Đưa ${label} xuống dưới`}
                  className="flex h-5 w-7 items-center justify-center text-zinc-500 hover:text-zinc-200 disabled:opacity-20"
                >
                  <ChevronDown className="size-3.5" />
                </button>
              </>
            ) : null}
          </div>
        )}
        <button
          type="button"
          onClick={() => onSelectCheckpoint(row)}
          className={cn(
            "flex min-h-11 flex-1 items-center gap-3 rounded-md border px-3 py-2 text-left transition-colors",
            active
              ? "border-amber-400/70 bg-amber-400/10"
              : "border-white/10 bg-[#101016] hover:border-white/25",
          )}
        >
          <span className="w-16 shrink-0 font-mono text-xs font-semibold text-amber-300">
            {label}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  "rounded border px-1 py-0.5 font-mono text-[9px] font-semibold uppercase",
                  checkpointKindColor(kind),
                )}
              >
                {checkpointKindLabel(kind)}
              </span>
              {typeof dossier === "string" && dossier.trim() && (
                <span className="flex items-center gap-1 rounded border border-purple-500/40 bg-purple-500/20 px-1 py-0.5 font-mono text-[9px] font-semibold text-purple-300">
                  <FolderOpen className="size-2.5" />
                  {dossier.trim()}
                </span>
              )}
            </span>
            <span className="mt-1 block truncate text-sm font-semibold text-zinc-100">
              {row.title || "Chưa đặt tiêu đề"}
            </span>
          </span>
        </button>
        {onPlaytest && (
          <button
            type="button"
            onClick={() => onPlaytest(row)}
            title="Chơi thử câu này (dùng bản đang sửa, không cần Lưu)"
            aria-label={`Chơi thử ${row.title || row.checkpoint_id}`}
            className="flex min-h-11 w-11 shrink-0 items-center justify-center rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 transition-colors hover:bg-emerald-500/20"
          >
            <Play className="size-4" />
          </button>
        )}
      </li>
    );
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-[#0d0d12] p-4">
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <ol className="flex flex-col gap-2">
          {ordered.map((row) =>
            renderRow(row, numbers.get(row.checkpoint_id) ?? ""),
          )}
          {epilogues.map((row) => renderRow(row, "Hậu án"))}
        </ol>

        {broken.length > 0 && (
          <section>
            <h3 className="mb-2 text-xs font-semibold text-rose-300">
              Câu nằm trong vòng lặp tiền đề (không bao giờ mở được)
            </h3>
            <ol className="flex flex-col gap-2">
              {broken.map((row) => renderRow(row, "Lỗi"))}
            </ol>
          </section>
        )}

        {onCreateCheckpoint && (
          <button
            type="button"
            onClick={onCreateCheckpoint}
            className="flex min-h-11 items-center justify-center gap-2 rounded-md border border-dashed border-white/20 text-sm text-zinc-300 hover:border-amber-400/60 hover:text-amber-300"
          >
            <Plus className="size-4" />
            Thêm câu hỏi
          </button>
        )}
      </div>
    </div>
  );
}
