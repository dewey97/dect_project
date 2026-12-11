"use client";

import type { DbCaseCheckpoint } from "@/lib/types/database";
import type { CheckpointStudioDraft } from "@/lib/types/checkpoint-studio";
import { getQuestionNumbers } from "@/lib/progress/question-flow";
import { cn } from "@/lib/utils";

/**
 * Chọn câu tiền đề ("Mở sau câu"). Chọn nhiều câu = phải giải hết mới mở (cổng AND).
 * Nhãn "Câu 2.1" lấy từ `getQuestionNumbers`, cùng số với dot trên màn chơi.
 */
export function DependsOnPicker({
  draft,
  checkpoints,
  onChange,
  className,
}: {
  draft: CheckpointStudioDraft;
  checkpoints: DbCaseCheckpoint[];
  onChange: (patch: Partial<CheckpointStudioDraft>) => void;
  className?: string;
}) {
  const numbers = getQuestionNumbers(
    checkpoints.map((c) => ({
      id: c.checkpoint_id,
      kind: c.kind || c.type,
      dependsOn: c.depends_on || [],
    })),
  );
  const deps = draft.dependsOn || [];
  const options = checkpoints
    .filter(
      (c) =>
        c.checkpoint_id !== draft.checkpointId &&
        (c.kind || c.type) !== "epilogue",
    )
    .sort((a, b) =>
      (numbers.get(a.checkpoint_id) || "~").localeCompare(
        numbers.get(b.checkpoint_id) || "~",
        undefined,
        { numeric: true },
      ),
    );
  const toggle = (id: string) =>
    onChange({
      dependsOn: deps.includes(id)
        ? deps.filter((d) => d !== id)
        : [...deps, id],
    });

  return (
    <fieldset className={cn(className)}>
      <legend className="text-xs font-medium text-zinc-300">Mở sau câu</legend>
      <p className="mt-0.5 text-[10px] text-zinc-500">
        {deps.length === 0
          ? "Không chọn: câu mở ngay khi bắt đầu game."
          : deps.length > 1
            ? "Phải giải hết các câu đã chọn mới mở câu này."
            : "Mở khi giải xong câu đã chọn."}
      </p>
      <div className="mt-1.5 flex max-h-48 flex-col gap-0.5 overflow-y-auto">
        {options.map((c) => (
          <label
            key={c.checkpoint_id}
            className="flex min-h-7 cursor-pointer items-center gap-2 rounded px-1 text-xs text-zinc-200 hover:bg-white/5"
          >
            <input
              type="checkbox"
              checked={deps.includes(c.checkpoint_id)}
              onChange={() => toggle(c.checkpoint_id)}
              className="accent-amber-400"
            />
            <span className="w-12 shrink-0 font-mono text-[10px] text-amber-300">
              {numbers.has(c.checkpoint_id)
                ? `Câu ${numbers.get(c.checkpoint_id)}`
                : "—"}
            </span>
            <span className="truncate">{c.title || "Câu không tên"}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
