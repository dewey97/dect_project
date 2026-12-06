"use client";

import type { CheckpointStudioDraft } from "@/lib/types/checkpoint-studio";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { CodeChipInput } from "../code-chip-input";

interface NameListConfigFormProps {
  draft: CheckpointStudioDraft;
  onChange: (patch: Partial<CheckpointStudioDraft>) => void;
}

const HINT_CLASS = "text-[10px] text-zinc-500";

export function NameListConfigForm({
  draft,
  onChange,
}: NameListConfigFormProps) {
  const config = draft.answerConfig;

  const setConfig = (patch: Partial<typeof config>) => {
    onChange({ answerConfig: { ...config, ...patch } });
  };

  return (
    <div className="space-y-3">
      <Field label="Tên nhân vật bắt buộc" required>
        <CodeChipInput
          value={config.requiredNames || []}
          onChange={(requiredNames) => setConfig({ requiredNames })}
          placeholder="VD: Lê Thanh Tùng, Trần Gia Huy, Hoàng Khang..."
          className="min-h-8 border-white/10 bg-black/40"
        />
        <p className={HINT_CLASS}>
          Người chơi phải nhập đủ mọi nhân vật trong nhóm này. Hỗ trợ viết có
          hoặc không dấu, tên ngắn hoặc họ tên đầy đủ; có thể gộp nhiều biệt
          danh bằng dấu <code>|</code>.
        </p>
      </Field>

      <Field label="Tên chấp nhận thêm (tùy chọn)">
        <CodeChipInput
          value={config.optionalNames || []}
          onChange={(optionalNames) => setConfig({ optionalNames })}
          placeholder="VD: Mai, Cô Mai|Nguyễn Ngọc Mai..."
          className="min-h-8 border-white/10 bg-black/40"
        />
        <p className={HINT_CLASS}>
          Người chơi nhập thêm tên ở đây vẫn đúng. Nhập tên ngoài hai danh sách
          sẽ bị chấm sai.
        </p>
      </Field>

      <Field label="Gợi ý nhập ô (placeholder)">
        <Input
          value={config.placeholder || ""}
          onChange={(e) => setConfig({ placeholder: e.target.value })}
          placeholder="Ví dụ: Tùng, Huy, Khang"
          className="h-7 border-white/10 bg-black/30 text-xs"
        />
      </Field>
    </div>
  );
}
