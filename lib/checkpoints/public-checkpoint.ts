import type { DbCaseCheckpoint } from "@/lib/types/database";
import { asString, asStringArray } from "@/lib/utils/text";

/**
 * Lọc row `case_checkpoints` trước khi gửi xuống client gameplay.
 *
 * Allowlist: chỉ giữ dữ liệu hiển thị. Đáp án (`correctAnswer`, `validAnswers`,
 * `validSuspects`, `validMotives`, các mã chứng cứ đúng) và cột `ai_*` ở lại
 * server; chấm điểm qua `/api/checkpoints/verify`.
 */
export type PublicCheckpointRow = Omit<
  DbCaseCheckpoint,
  "answer_config" | "ai_context" | "ai_valid_cases" | "ai_invalid_cases"
> & {
  answer_config: PublicAnswerConfig;
};

export interface PublicAnswerConfig {
  inputType?: string;
  options?: string[];
  photoCodes?: string[];
  unlocksDossier?: string;
  followupOf?: string;
  textMatchInputs?: { id: string; label: string; placeholder: string }[];
  aiInputs?: {
    id: string;
    label: string;
    placeholder: string;
    required: boolean;
  }[];
  placeholder?: string;
  nameLabel?: string;
  evidenceLabel?: string;
  availableEvidences?: unknown[];
  epilogueStories?: unknown[];
  /** Trắc nghiệm có từ 2 đáp án đúng: popup cho chọn nhiều. */
  multiSelect?: boolean;
  /** Câu "Nhiều ô": các ô (không có đáp án). */
  fields?: PublicMultiField[];
  /** Câu kết thúc vụ (Kết luận): giải xong mở Hậu án. */
  endsCase?: boolean;
  /** Giải xong mở khóa điện thoại. */
  unlocksPhone?: boolean;
}

export interface PublicMultiField {
  id: string;
  label: string;
  type: string;
  placeholder?: string;
  options?: string[];
  /** Ô trắc nghiệm có từ 2 đáp án đúng. */
  multiple?: boolean;
}

export function toPublicCheckpointRow(
  row: DbCaseCheckpoint,
): PublicCheckpointRow {
  const {
    answer_config,
    ai_context: _aiContext,
    ai_valid_cases: _aiValid,
    ai_invalid_cases: _aiInvalid,
    ...rest
  } = row;
  const cfg = (answer_config ?? {}) as Record<string, unknown>;

  const textMatchInputs = Array.isArray(cfg.textMatchInputs)
    ? (cfg.textMatchInputs as Record<string, unknown>[]).map((input) => ({
        id: asString(input.id),
        label: asString(input.label) || asString(input.id),
        placeholder: asString(input.placeholder),
      }))
    : undefined;

  const aiInputs = Array.isArray(cfg.aiInputs)
    ? (cfg.aiInputs as Record<string, unknown>[]).map((input, idx) => ({
        id: asString(input.id) || `ai_${idx}`,
        label: asString(input.label) || asString(input.id),
        placeholder: asString(input.placeholder),
        required: input.required !== false,
      }))
    : undefined;

  const fields = Array.isArray(cfg.fields)
    ? (cfg.fields as Record<string, unknown>[])
        .map((f) => ({
          id: asString(f.id),
          label: asString(f.label),
          type: asString(f.type) || "text",
          placeholder: asString(f.placeholder) || undefined,
          options: asStringArray(f.options),
          multiple: asStringArray(f.answers).filter((a) => a.trim()).length > 1,
        }))
        .filter((f) => f.id)
    : undefined;

  const publicConfig: PublicAnswerConfig = {
    inputType:
      asString(cfg.inputType || cfg.input_type || cfg.questionType) ||
      undefined,
    options: asStringArray(cfg.options),
    photoCodes: asStringArray(cfg.photoCodes || cfg.photo_codes),
    unlocksDossier:
      asString(cfg.unlocksDossier || cfg.unlocks_dossier) || undefined,
    followupOf: asString(cfg.followupOf || cfg.followup_of) || undefined,
    textMatchInputs,
    aiInputs,
    placeholder: asString(cfg.placeholder) || undefined,
    nameLabel: asString(cfg.nameLabel) || undefined,
    evidenceLabel: asString(cfg.evidenceLabel) || undefined,
    availableEvidences: Array.isArray(cfg.availableEvidences)
      ? cfg.availableEvidences
      : undefined,
    epilogueStories: Array.isArray(cfg.epilogueStories)
      ? cfg.epilogueStories
      : undefined,
    multiSelect:
      asStringArray(cfg.correctAnswers || cfg.correct_answers).filter((a) =>
        a.trim(),
      ).length > 1,
    fields,
    endsCase: cfg.endsCase === true,
    unlocksPhone: cfg.unlocksPhone === true,
  };

  return { ...rest, narrative: row.narrative, answer_config: publicConfig };
}
