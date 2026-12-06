"use client";

import type { CheckpointStudioDraft } from "@/lib/types/checkpoint-studio";
import type { AvailableDocumentItem } from "@/lib/actions/dossier-config-actions";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { CodeChipInput } from "../code-chip-input";

interface NameEvidenceConfigFormProps {
  draft: CheckpointStudioDraft;
  availableDocs?: AvailableDocumentItem[];
  onChange: (patch: Partial<CheckpointStudioDraft>) => void;
}

const HINT_CLASS = "text-[10px] text-zinc-500";

export function NameEvidenceConfigForm({
  draft,
  availableDocs = [],
  onChange,
}: NameEvidenceConfigFormProps) {
  const config = draft.answerConfig;
  const suggestions = availableDocs.map((doc) => ({
    code: doc.code,
    title: doc.title,
  }));

  const setConfig = (patch: Partial<typeof config>) => {
    onChange({ answerConfig: { ...config, ...patch } });
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <Field label="Nhãn ô tên">
          <Input
            value={config.nameLabel || ""}
            onChange={(e) => setConfig({ nameLabel: e.target.value })}
            placeholder="Đối tượng"
            className="h-7 border-white/10 bg-black/30 text-xs"
          />
        </Field>
        <Field label="Nhãn ô mã chứng cứ">
          <Input
            value={config.evidenceLabel || ""}
            onChange={(e) => setConfig({ evidenceLabel: e.target.value })}
            placeholder="Mã chứng cứ"
            className="h-7 border-white/10 bg-black/30 text-xs"
          />
        </Field>
      </div>

      <Field label="Tên nhân vật hợp lệ (mọi cách gọi)" required>
        <CodeChipInput
          value={config.validNames || []}
          onChange={(validNames) => setConfig({ validNames })}
          placeholder="VD: Trần Thị Hà, Hà, ha..."
          className="min-h-8 border-white/10 bg-black/40"
        />
      </Field>

      <Field label="Mã chứng cứ bắt buộc" required>
        <CodeChipInput
          value={config.requiredEvidenceIds || []}
          onChange={(requiredEvidenceIds) => setConfig({ requiredEvidenceIds })}
          suggestions={suggestions}
          placeholder="VD: C02, D04..."
          className="min-h-8 border-white/10 bg-black/40"
        />
        <p className={HINT_CLASS}>
          Người chơi phải nhập đủ các mã này. Để trống thì không ai qua được.
        </p>
      </Field>

      <Field label="Mã chứng cứ bổ trợ / chấp nhận thêm">
        <CodeChipInput
          value={config.optionalEvidenceIds || []}
          onChange={(optionalEvidenceIds) => setConfig({ optionalEvidenceIds })}
          suggestions={suggestions}
          placeholder="VD: D01, B03..."
          className="min-h-8 border-white/10 bg-black/40"
        />
        <p className={HINT_CLASS}>
          Nhập thêm mã ngoài hai danh sách này sẽ bị chấm sai.
        </p>
      </Field>
    </div>
  );
}
