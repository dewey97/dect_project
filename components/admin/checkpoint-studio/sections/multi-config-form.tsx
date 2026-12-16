"use client";

import { Plus, Trash2 } from "lucide-react";
import type { CheckpointStudioDraft } from "@/lib/types/checkpoint-studio";
import type {
  MultiField,
  MultiFieldType,
} from "@/lib/checkpoints/grading-rules";
import { Input } from "@/components/ui/input";
import { CodeChipInput } from "../code-chip-input";

interface MultiConfigFormProps {
  draft: CheckpointStudioDraft;
  onChange: (patch: Partial<CheckpointStudioDraft>) => void;
}

const TYPE_OPTIONS: { value: MultiFieldType; label: string }[] = [
  { value: "name", label: "Một tên" },
  { value: "names", label: "Nhiều tên" },
  { value: "text", label: "Chữ / mã" },
  { value: "evidence", label: "Mã chứng cứ" },
  { value: "choice", label: "Trắc nghiệm" },
];

const ANSWER_LABEL: Record<MultiFieldType, string> = {
  name: "Tên đúng (gộp bí danh bằng |)",
  names: "Tên bắt buộc",
  text: "Đáp án đúng (gộp cách viết bằng |)",
  evidence: "Mã bắt buộc",
  choice: "Phương án đúng",
};

const CHIP_CLASS = "min-h-8 border-white/10 bg-black/40";
const LABEL_CLASS = "text-[10px] font-medium text-zinc-400";

function nextFieldId(fields: MultiField[]): string {
  let n = fields.length + 1;
  while (fields.some((f) => f.id === `f${n}`)) n += 1;
  return `f${n}`;
}

/** Form câu "Nhiều ô": danh sách ô, mỗi ô một kiểu chấm; công tắc Câu kết thúc vụ. */
export function MultiConfigForm({ draft, onChange }: MultiConfigFormProps) {
  const config = draft.answerConfig;
  const fields = config.fields || [];

  const setConfig = (patch: Partial<typeof config>) =>
    onChange({ answerConfig: { ...config, ...patch } });
  const setFields = (next: MultiField[]) => setConfig({ fields: next });
  const updateField = (id: string, patch: Partial<MultiField>) =>
    setFields(fields.map((f) => (f.id === id ? { ...f, ...patch } : f)));

  return (
    <div className="space-y-2.5">
      <label className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-rose-500/20 bg-rose-500/5 px-2.5 py-2 text-xs text-zinc-200">
        <span>
          Câu kết thúc vụ (Kết luận)
          <span className="block text-[10px] text-zinc-500">
            Luôn đứng cuối; giải xong mở Hậu án.
          </span>
        </span>
        <input
          type="checkbox"
          checked={Boolean(config.endsCase)}
          onChange={(e) => setConfig({ endsCase: e.target.checked })}
          className="size-4 cursor-pointer accent-rose-500"
        />
      </label>

      <label className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-cyan-500/20 bg-cyan-500/5 px-2.5 py-2 text-xs text-zinc-200">
        <span>
          Mở khóa điện thoại (Tra cứu)
          <span className="block text-[10px] text-zinc-500">
            Giải xong mở điện thoại nạn nhân; trên bảng mở bằng ghim Tra cứu.
          </span>
        </span>
        <input
          type="checkbox"
          checked={Boolean(config.unlocksPhone)}
          onChange={(e) => setConfig({ unlocksPhone: e.target.checked })}
          className="size-4 cursor-pointer accent-cyan-500"
        />
      </label>

      {fields.map((field, idx) => (
        <div
          key={field.id}
          className="space-y-2 rounded-md border border-white/10 bg-[#121216] p-2.5"
        >
          <div className="flex items-center gap-1.5">
            <span className="w-5 shrink-0 text-center text-[11px] font-bold text-amber-400">
              {idx + 1}
            </span>
            <Input
              value={field.label}
              onChange={(e) => updateField(field.id, { label: e.target.value })}
              placeholder="Tên ô (VD: Bị can)"
              className="h-7 flex-1 border-white/10 bg-black/30 text-xs"
            />
            <select
              value={field.type}
              onChange={(e) =>
                updateField(field.id, {
                  type: e.target.value as MultiFieldType,
                })
              }
              aria-label="Kiểu chấm của ô"
              className="h-7 shrink-0 cursor-pointer rounded border border-white/10 bg-black/50 px-1.5 text-xs text-amber-300 outline-none"
            >
              {TYPE_OPTIONS.map((t) => (
                <option key={t.value} value={t.value} className="bg-[#121216]">
                  {t.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setFields(fields.filter((f) => f.id !== field.id))}
              aria-label={`Xóa ô ${idx + 1}`}
              className="shrink-0 cursor-pointer p-1 text-zinc-500 hover:text-rose-400"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>

          {(field.type === "choice" || field.type === "text") && (
            <div className="space-y-1">
              <span className={LABEL_CLASS}>
                {field.type === "choice"
                  ? "Các phương án"
                  : "Phương án để chọn (để trống = ô gõ chữ)"}
              </span>
              <CodeChipInput
                value={field.options || []}
                onChange={(options) => updateField(field.id, { options })}
                placeholder="Nhập phương án rồi Enter"
                className={CHIP_CLASS}
              />
            </div>
          )}

          <div className="space-y-1">
            <span className={LABEL_CLASS}>{ANSWER_LABEL[field.type]}</span>
            <CodeChipInput
              value={field.answers}
              onChange={(answers) => updateField(field.id, { answers })}
              placeholder="Nhập rồi Enter"
              className={CHIP_CLASS}
            />
          </div>

          {(field.type === "names" || field.type === "evidence") && (
            <div className="space-y-1">
              <span className={LABEL_CLASS}>
                {field.type === "names"
                  ? "Tên tùy chọn (ghi thêm vẫn đúng)"
                  : "Mã tùy chọn (ghi thêm vẫn đúng)"}
              </span>
              <CodeChipInput
                value={field.optional || []}
                onChange={(optional) => updateField(field.id, { optional })}
                placeholder="Nhập rồi Enter"
                className={CHIP_CLASS}
              />
            </div>
          )}

          {field.type === "text" && (
            <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-400">
              <input
                type="checkbox"
                checked={field.matchMode === "contains"}
                onChange={(e) =>
                  updateField(field.id, {
                    matchMode: e.target.checked ? "contains" : "exact",
                  })
                }
                className="cursor-pointer accent-amber-500"
              />
              Đúng khi câu trả lời chứa một đáp án
            </label>
          )}

          {field.type === "name" && config.endsCase && (
            <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-400">
              <input
                type="radio"
                name={`culprit-${draft.checkpointId}`}
                checked={Boolean(field.isCulprit)}
                onChange={() =>
                  setFields(
                    fields.map((f) => ({ ...f, isCulprit: f.id === field.id })),
                  )
                }
                className="cursor-pointer accent-rose-500"
              />
              Ô này là tên hung thủ (Hậu án đọc theo tên này)
            </label>
          )}
        </div>
      ))}

      <button
        type="button"
        onClick={() =>
          setFields([
            ...fields,
            { id: nextFieldId(fields), label: "", type: "text", answers: [] },
          ])
        }
        className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed border-white/15 py-1.5 text-xs text-zinc-400 hover:border-amber-400/50 hover:text-amber-300"
      >
        <Plus className="size-3.5" />
        Thêm ô
      </button>
    </div>
  );
}
