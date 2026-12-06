"use client";

import { Plus, Trash2 } from "lucide-react";
import type { CheckpointStudioDraft } from "@/lib/types/checkpoint-studio";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AutoGrowTextarea } from "@/components/ui/auto-grow-textarea";
import { CodeChipInput } from "../code-chip-input";
import { cn } from "@/lib/utils";

interface AiTextConfigFormProps {
  draft: CheckpointStudioDraft;
  onChange: (patch: Partial<CheckpointStudioDraft>) => void;
}

type AiInputItem = NonNullable<
  CheckpointStudioDraft["answerConfig"]["aiInputs"]
>[number];

const INPUT_CLASS =
  "h-7 border-white/10 bg-black/40 text-xs text-zinc-100 rounded-md";

export function AiTextConfigForm({ draft, onChange }: AiTextConfigFormProps) {
  const config = draft.answerConfig;
  const aiInputs: AiInputItem[] = Array.isArray(config.aiInputs)
    ? config.aiInputs
    : [];

  const updateInputs = (next: AiInputItem[]) => {
    onChange({ answerConfig: { ...config, aiInputs: next } });
  };

  const addInput = () => {
    const nextId = `item_${Date.now().toString(36)}`;
    updateInputs([
      ...aiInputs,
      {
        id: nextId,
        label: `Nhân vật #${aiInputs.length + 1}`,
        placeholder: "Nhập nội dung liên quan...",
        required: true,
        keyPoints: [],
        fallbackKeywords: [],
      },
    ]);
  };

  const updateItem = (index: number, patch: Partial<AiInputItem>) => {
    const next = [...aiInputs];
    next[index] = { ...next[index], ...patch };
    updateInputs(next);
  };

  const removeItem = (index: number) => {
    updateInputs(aiInputs.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-zinc-300">
          Các ô trả lời (mỗi nhân vật một ô):
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={addInput}
          className="h-6 text-[10px] gap-1 px-2 border-white/10 bg-white/5 hover:bg-white/10 text-amber-300 cursor-pointer"
        >
          <Plus className="size-3" />
          <span>Thêm ô</span>
        </Button>
      </div>

      {aiInputs.length === 0 ? (
        <div className="rounded-md border border-dashed border-white/10 p-4 text-center text-xs text-zinc-500">
          Chưa có ô nào. Bấm &quot;Thêm ô&quot; để tạo ô nhập cho từng nhân vật.
        </div>
      ) : (
        <div className="space-y-2.5">
          {aiInputs.map((item, index) => {
            const keyPoints = (item.keyPoints || []).filter((p) => p.trim());
            return (
              <div
                key={item.id || index}
                className="rounded-md border border-white/10 bg-black/30 p-2.5 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <Input
                    value={item.label}
                    onChange={(e) =>
                      updateItem(index, { label: e.target.value })
                    }
                    placeholder="Tên nhân vật / mục (VD: Lê Thanh Tùng)"
                    className={cn(INPUT_CLASS, "flex-1")}
                  />
                  <label className="flex items-center gap-1.5 text-[11px] text-zinc-300 shrink-0 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={item.required !== false}
                      onChange={(e) =>
                        updateItem(index, { required: e.target.checked })
                      }
                      className="size-3.5 accent-amber-500"
                    />
                    Bắt buộc
                  </label>
                  <button
                    type="button"
                    onClick={() => removeItem(index)}
                    className="h-7 w-7 shrink-0 flex items-center justify-center rounded border border-white/10 bg-white/5 text-zinc-400 hover:text-rose-400 hover:bg-rose-950/20 hover:border-rose-500/30 transition-colors cursor-pointer"
                    title="Xóa ô này"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>

                <Input
                  value={item.placeholder}
                  onChange={(e) =>
                    updateItem(index, { placeholder: e.target.value })
                  }
                  placeholder="Placeholder gợi ý cho người chơi..."
                  className={INPUT_CLASS}
                />

                <div className="space-y-1">
                  <span className="text-[10px] font-medium text-zinc-400">
                    Ý chính bắt buộc (mỗi dòng 1 ý — AI dựa vào đây để chấm & báo ý còn thiếu)
                  </span>
                  <AutoGrowTextarea
                    value={(item.keyPoints || []).join("\n")}
                    onChange={(e) =>
                      updateItem(index, {
                        keyPoints: e.target.value.split("\n"),
                      })
                    }
                    placeholder="VD:&#10;Gây gổ với Khang vì chuyện tiền bạc&#10;Bị đuổi khỏi chuyến đi"
                    minRows={2}
                    className={cn(
                      "min-h-12 text-xs",
                      keyPoints.length === 0 && "border-rose-500/40",
                    )}
                  />
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-medium text-zinc-400">
                    Từ khóa dự phòng khi AI lỗi (tùy chọn, dùng <code>|</code> cho từ đồng nghĩa)
                  </span>
                  <CodeChipInput
                    value={item.fallbackKeywords || []}
                    onChange={(fallbackKeywords) =>
                      updateItem(index, { fallbackKeywords })
                    }
                    placeholder="VD: cãi nhau|xô xát, cuống vé|vé..."
                    className="min-h-8 border-white/10 bg-black/40"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
