"use client";

import type {
  DbCaseCharacter,
  DbCaseDossier,
  DbCaseCheckpoint,
} from "@/lib/types/database";
import type { CheckpointStudioDraft } from "@/lib/types/checkpoint-studio";
import { Field } from "@/components/ui/field";
import { AutoGrowTextarea } from "@/components/ui/auto-grow-textarea";
import { DependsOnPicker } from "./depends-on-picker";

interface CheckpointIdentityFormProps {
  draft: CheckpointStudioDraft;
  dossiers?: DbCaseDossier[];
  characters?: DbCaseCharacter[];
  checkpoints?: DbCaseCheckpoint[];
  onChange: (patch: Partial<CheckpointStudioDraft>) => void;
}

const KIND_OPTIONS = [
  { value: "code", label: "So khớp" },
  { value: "choice", label: "Trắc nghiệm" },
  { value: "text", label: "Tự do" },
  { value: "ai_text", label: "Tự do (AI chấm)" },
  { value: "multi", label: "Nhiều ô" },
];

/** Loại cũ đã gộp vào Nhiều ô: chỉ hiện khi câu đang mở còn dùng (trước migration 60). */
const LEGACY_KIND_OPTIONS = [
  { value: "name_evidence", label: "Tên + Mã chứng cứ (cũ)" },
  { value: "phone_lookup", label: "Tra cứu (cũ)" },
];

export function CheckpointIdentityForm({
  draft,
  dossiers = [],
  checkpoints = [],
  onChange,
}: CheckpointIdentityFormProps) {
  const isEpilogue =
    draft.kind === "epilogue" ||
    draft.type === "epilogue" ||
    draft.checkpointId.includes("epilogue");
  const isIndictment =
    draft.kind === "indictment" || draft.type === "indictment";
  if (isEpilogue || isIndictment) return null;

  const rawKind = draft.kind || draft.type || "text";
  // Câu cũ loại `time`/`followup` hiện là So khớp; Danh sách tên là Tự do có bật "Nhiều tên".
  const currentKind =
    rawKind === "time" || rawKind === "followup"
      ? "code"
      : rawKind === "name_list"
        ? "text"
        : rawKind;

  const handleKindChange = (nextKind: string) => {
    let legacyType = nextKind;
    if (
      nextKind === "phone_lookup" ||
      nextKind === "name_list" ||
      nextKind === "multi" ||
      nextKind === "ai_text"
    ) {
      legacyType = "text";
    } else if (nextKind === "name_evidence") {
      legacyType = "evidence_picker";
    }

    onChange({
      kind: nextKind,
      type: legacyType,
      questionType: nextKind,
    });
  };

  return (
    <div className="space-y-2.5">
      {/* 1. Nhóm cấu hình Checkpoint, Mở khóa hồ sơ & Phụ thuộc */}
      <div className="rounded-md border border-white/5 bg-[#121216] divide-y divide-white/5">
        {/* Dropdown Checkpoint */}
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
          <span className="text-xs font-medium text-zinc-300 shrink-0">
            Loại câu hỏi
          </span>
          <select
            value={currentKind}
            onChange={(e) => handleKindChange(e.target.value)}
            className="h-7 w-auto min-w-[170px] max-w-[210px] rounded border border-white/10 bg-black/50 px-2 text-xs font-medium text-amber-300 outline-none focus:border-amber-400 cursor-pointer"
          >
            {[
              ...KIND_OPTIONS,
              ...LEGACY_KIND_OPTIONS.filter((o) => o.value === currentKind),
            ].map((item) => (
              <option
                key={item.value}
                value={item.value}
                className="bg-[#121216] text-zinc-200"
              >
                {item.label}
              </option>
            ))}
          </select>
        </div>

        {/* Mở khóa hồ sơ */}
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
          <span className="text-xs font-medium text-zinc-300 shrink-0">
            Mở khóa hồ sơ
          </span>
          <select
            value={draft.unlocksDossier || ""}
            onChange={(event) =>
              onChange({ unlocksDossier: event.target.value })
            }
            className="h-7 w-auto min-w-[170px] max-w-[210px] rounded border border-white/10 bg-black/50 px-2 text-xs font-medium text-purple-200 outline-none focus:border-purple-400 cursor-pointer"
          >
            <option value="" className="text-zinc-500 bg-[#101014]">
              -- Không mở khóa --
            </option>
            {dossiers.map((d) => (
              <option
                key={d.dossier_key}
                value={d.title || d.dossier_key}
                className="text-purple-200 bg-[#161220]"
              >
                {d.title || d.dossier_key}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 2. Câu hỏi */}
      <Field label="Câu hỏi">
        <AutoGrowTextarea
          value={draft.question}
          onChange={(event) => onChange({ question: event.target.value })}
          minRows={1}
          className="min-h-8"
        />
      </Field>
    </div>
  );
}
