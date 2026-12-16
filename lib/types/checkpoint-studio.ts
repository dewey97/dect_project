import type { DbCaseCheckpoint, BoardConfig } from "./database";
import { slugifyVietnamese, asStringArray, cleanList } from "@/lib/utils/text";
import type { MultiField } from "@/lib/checkpoints/grading-rules";
import { parseMultiFields } from "@/lib/checkpoints/kinds";

/**
 * Checkpoint Studio (Admin) — model biên tập có cấu trúc.
 *
 * Lưu ý: đây là model biên tập của Studio trên bảng `case_checkpoints`.
 * Runtime gameplay đọc cùng bảng qua `/api/checkpoints` và
 * `lib/checkpoints/runtime.ts`. Toàn bộ dữ liệu vụ án nằm trong database.
 */

/**
 * Loại checkpoint đọc từ dữ liệu gốc. Studio V1 chỉ biên tập được
 * `evidence_picker`; các loại khác được giữ nguyên và hiển thị read-only.
 */
export type CheckpointStudioType = string;

export type CheckpointHintGroup = "general" | "motive" | "contradiction";

export interface CheckpointHint {
  group: CheckpointHintGroup;
  text: string;
}

/** Vị trí node trên Flow view, lưu trong `case_checkpoints.flow_position`. */
export interface CheckpointFlowPosition {
  x: number;
  y: number;
}

export interface CheckpointPositionUpdate {
  checkpointId: string;
  position: CheckpointFlowPosition;
}

export interface EpilogueStoryItem {
  id: string;
  title: string;
  monologue: string;
}

/** Cấu hình đáp án cho checkpoint thẩm tra nghi phạm (2 lớp: Động cơ & Mâu thuẫn) hoặc Hậu án. */
export interface EvidencePickerConfig {
  validSuspects: string[];
  validMotives: string[];
  requiredEvidenceIds: string[];
  optionalEvidenceIds: string[];
  motiveEvidenceIds: string[];
  optionalMotiveIds: string[];
  motiveContext?: string;
  /** Ví dụ đạt / trượt riêng cho lập luận Động cơ (AI chấm). */
  motiveValidCases?: string[];
  motiveInvalidCases?: string[];
  contradictionEvidenceIds: string[];
  optionalContradictionIds: string[];
  contradictionContext?: string;
  /** Ví dụ đạt / trượt riêng cho lập luận Mâu thuẫn lời khai (AI chấm). */
  contradictionValidCases?: string[];
  contradictionInvalidCases?: string[];
  correctAnswer?: string;
  correctAnswers?: string[];
  options?: string[];
  unlocksDossier?: string;
  epilogueStories?: EpilogueStoryItem[];
  textMatchInputs?: {
    id: string;
    label: string;
    placeholder: string;
    validAnswers: string[];
  }[];
  photoCodes?: string[];
  requiredNames?: string[];
  optionalNames?: string[];
  placeholder?: string;
  aiInputs?: {
    id: string;
    label: string;
    placeholder: string;
    required: boolean;
    keyPoints: string[];
    fallbackKeywords: string[];
  }[];
  validNames?: string[];
  nameLabel?: string;
  evidenceLabel?: string;
  /** Câu "Nhiều ô" (`kind = multi`). */
  fields?: MultiField[];
  /** Câu kết thúc vụ (Kết luận): giải xong mở Hậu án. */
  endsCase?: boolean;
  /** Giải xong mở khóa điện thoại (thay loại Tra cứu). */
  unlocksPhone?: boolean;
}

export interface CheckpointStudioDraft {
  id?: string;
  caseId: string;
  checkpointId: string;
  nodeId: string;
  dossier: string;
  unlocksDossier: string;
  title: string;
  question: string;
  type: CheckpointStudioType;
  /** Loại checkpoint theo gameplay (migration 26). */
  kind: string;
  /** Khóa nhân vật liên quan (`case_characters.key` cùng vụ). */
  subjectKey: string;
  questionType: string;
  followupOf: string;
  /** checkpoint_id của các checkpoint phải hoàn thành trước (graph Studio). */
  dependsOn: string[];
  answerConfig: EvidencePickerConfig;
  hints: CheckpointHint[];
  narrative: string;
  aiContext: string;
  aiValidCases: string[];
  aiInvalidCases: string[];
  boardConfig?: BoardConfig;
}

/** Batch cập nhật cạnh phụ thuộc do Flow view gửi lên. */
export interface CheckpointDependencyUpdate {
  checkpointId: string;
  dependsOn: string[];
}

export const EMPTY_EVIDENCE_CONFIG: EvidencePickerConfig = {
  validSuspects: [],
  validMotives: [],
  requiredEvidenceIds: [],
  optionalEvidenceIds: [],
  motiveEvidenceIds: [],
  optionalMotiveIds: [],
  contradictionEvidenceIds: [],
  optionalContradictionIds: [],
  correctAnswer: "",
  options: [],
  unlocksDossier: "",
};

/** Tạo ID kỹ thuật ngầm trong background (Game Master không cần nhập ID). */
export function generateCheckpointKey(title?: string): string {
  const base = slugifyVietnamese(title || "").slice(0, 24);
  const suffix = Math.random().toString(36).slice(2, 7);
  return base
    ? `cp_${base}_${suffix}`
    : `cp_${Date.now().toString(36)}_${suffix}`;
}

export function createEmptyDraft(caseId: string): CheckpointStudioDraft {
  const generated = generateCheckpointKey();
  return {
    caseId,
    checkpointId: generated,
    nodeId: generated,
    dossier: "",
    unlocksDossier: "",
    title: "",
    question: "",
    type: "evidence_picker",
    kind: "text",
    subjectKey: "",
    questionType: "evidence_picker",
    followupOf: "",
    dependsOn: [],
    answerConfig: { ...EMPTY_EVIDENCE_CONFIG },
    hints: [],
    narrative: "",
    aiContext: "",
    aiValidCases: [],
    aiInvalidCases: [],
    boardConfig: {},
  };
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function normalizeHintGroup(value: unknown): CheckpointHintGroup {
  return value === "motive" || value === "contradiction" || value === "general"
    ? value
    : "general";
}

/** Chỉ ghi các danh sách có nội dung, tránh rác `[]` trong `answer_config`. */
function nonEmptyLists(
  lists: Record<string, string[] | undefined>,
): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(lists)) {
    const cleaned = cleanList(value ?? []);
    if (cleaned.length > 0) out[key] = cleaned;
  }
  return out;
}

function parseConfig(
  raw: Record<string, unknown> | null,
): EvidencePickerConfig {
  const source = raw ?? {};
  return {
    ...(Array.isArray(source.fields)
      ? { fields: parseMultiFields(source.fields) }
      : {}),
    ...(source.endsCase === true ? { endsCase: true } : {}),
    ...(source.unlocksPhone === true ? { unlocksPhone: true } : {}),
    validSuspects: asStringArray(source.validSuspects),
    validMotives: asStringArray(source.validMotives),
    requiredEvidenceIds: asStringArray(source.requiredEvidenceIds),
    optionalEvidenceIds: asStringArray(source.optionalEvidenceIds),
    motiveEvidenceIds: asStringArray(source.motiveEvidenceIds),
    optionalMotiveIds: asStringArray(source.optionalMotiveIds),
    motiveContext: asString(source.motiveContext || source.motive_context),
    motiveValidCases: asStringArray(source.motiveValidCases),
    motiveInvalidCases: asStringArray(source.motiveInvalidCases),
    contradictionEvidenceIds: asStringArray(source.contradictionEvidenceIds),
    optionalContradictionIds: asStringArray(source.optionalContradictionIds),
    contradictionContext: asString(
      source.contradictionContext || source.contradiction_context,
    ),
    contradictionValidCases: asStringArray(source.contradictionValidCases),
    contradictionInvalidCases: asStringArray(source.contradictionInvalidCases),
    correctAnswer:
      asString(source.correctAnswer) || asString(source.correct_answer),
    correctAnswers: asStringArray(
      source.correctAnswers || source.correct_answers,
    ),
    options: asStringArray(source.options),
    unlocksDossier:
      asString(source.unlocksDossier) || asString(source.unlocks_dossier),
    epilogueStories: Array.isArray(source.epilogueStories)
      ? (source.epilogueStories as Array<Record<string, unknown>>).map((s) => ({
          id: asString(s?.id),
          title: asString(s?.title),
          monologue: asString(s?.monologue || s?.text),
        }))
      : undefined,
    textMatchInputs: Array.isArray(source.textMatchInputs)
      ? (source.textMatchInputs as Array<Record<string, unknown>>).map(
          (inp, idx) => ({
            id: asString(inp?.id) || `input_${idx}`,
            label: asString(inp?.label),
            placeholder: asString(inp?.placeholder),
            validAnswers: asStringArray(
              inp?.validAnswers || inp?.valid_answers,
            ),
          }),
        )
      : undefined,
    photoCodes: asStringArray(source.photoCodes || source.photo_codes),
    requiredNames: asStringArray(source.requiredNames || source.required_names),
    optionalNames: asStringArray(source.optionalNames || source.optional_names),
    placeholder: asString(source.placeholder) || undefined,
    aiInputs: Array.isArray(source.aiInputs)
      ? (source.aiInputs as Array<Record<string, unknown>>).map((inp, idx) => ({
          id: asString(inp?.id) || `ai_${idx}`,
          label: asString(inp?.label),
          placeholder: asString(inp?.placeholder),
          required: inp?.required !== false,
          keyPoints: asStringArray(inp?.keyPoints || inp?.key_points),
          fallbackKeywords: asStringArray(
            inp?.fallbackKeywords || inp?.fallback_keywords,
          ),
        }))
      : undefined,
    validNames: asStringArray(source.validNames || source.valid_names),
    nameLabel: asString(source.nameLabel) || undefined,
    evidenceLabel: asString(source.evidenceLabel) || undefined,
  };
}

function parseHints(raw: unknown): CheckpointHint[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item): CheckpointHint | null => {
      if (!item || typeof item !== "object") return null;
      const hint = item as Record<string, unknown>;
      const text = asString(hint.text);
      if (!text) return null;
      return { group: normalizeHintGroup(hint.group), text };
    })
    .filter((item): item is CheckpointHint => item !== null);
}

/** Chuyển row Supabase thành draft phẳng cho form. */
export function toDraft(row: DbCaseCheckpoint): CheckpointStudioDraft {
  const config = parseConfig(row.answer_config);
  const unlocksDossier =
    config.unlocksDossier ||
    asString(
      (row.answer_config as Record<string, unknown> | null)?.unlocksDossier,
    ) ||
    "";

  return {
    id: row.id,
    caseId: row.case_id,
    checkpointId: asString(row.checkpoint_id),
    nodeId: asString(row.node_id),
    dossier: asString(row.dossier),
    unlocksDossier,
    title: asString(row.title),
    question: asString(row.question),
    type: asString(row.type) || "evidence_picker",
    kind: asString(row.kind) || "text",
    subjectKey: asString(row.subject_key),
    questionType: asString(row.question_type) || "evidence_picker",
    followupOf: asString(row.followup_of),
    dependsOn: asStringArray(row.depends_on),
    answerConfig: config,
    hints: parseHints(row.hints),
    narrative: asString(row.narrative),
    aiContext: asString(row.ai_context),
    aiValidCases: asStringArray(row.ai_valid_cases),
    aiInvalidCases: asStringArray(row.ai_invalid_cases),
    boardConfig: {
      ...((row.board_config as BoardConfig) || {}),
      pin_title:
        (row.board_config as BoardConfig)?.pin_title !== undefined
          ? (row.board_config as BoardConfig).pin_title
          : asString(row.title),
    },
  };
}

/**
 * Payload form không ghi `depends_on`: quan hệ đồ thị do
 * `updateCheckpointDependencies()` quản lý để tránh ghi đè khi lưu form.
 */
export type CaseCheckpointPayload = Omit<
  DbCaseCheckpoint,
  "id" | "created_at" | "updated_at" | "depends_on" | "flow_position"
>;

/** Chuyển draft thành payload insert/update. */
export function toRowPayload(
  draft: CheckpointStudioDraft,
): CaseCheckpointPayload {
  // ID kỹ thuật được quản lý ngầm trong background. Nếu draft chưa có thì sinh tự động từ tiêu đề.
  const checkpointId =
    draft.checkpointId.trim() ||
    draft.nodeId.trim() ||
    generateCheckpointKey(draft.title);
  const nodeId = draft.nodeId.trim() || checkpointId;

  return {
    case_id: draft.caseId.trim() || "case_000",
    checkpoint_id: checkpointId,
    node_id: nodeId,
    dossier: draft.dossier.trim() || null,
    title: draft.title.trim(),
    question: draft.question.trim(),
    type: draft.type.trim() || "evidence_picker",
    kind: draft.kind.trim() || "text",
    subject_key: draft.subjectKey.trim() || null,
    question_type: draft.questionType.trim() || draft.type.trim() || null,
    followup_of:
      draft.followupOf.trim() ||
      (draft.kind === "followup" ? draft.dependsOn[0] || null : null),
    answer_config: {
      validSuspects: cleanList(draft.answerConfig.validSuspects),
      validMotives: cleanList(draft.answerConfig.validMotives),
      requiredEvidenceIds: cleanList(draft.answerConfig.requiredEvidenceIds),
      optionalEvidenceIds: cleanList(draft.answerConfig.optionalEvidenceIds),
      motiveEvidenceIds: cleanList(draft.answerConfig.motiveEvidenceIds),
      optionalMotiveIds: cleanList(draft.answerConfig.optionalMotiveIds),
      ...(draft.answerConfig.motiveContext?.trim()
        ? { motiveContext: draft.answerConfig.motiveContext.trim() }
        : {}),
      ...nonEmptyLists({
        motiveValidCases: draft.answerConfig.motiveValidCases,
        motiveInvalidCases: draft.answerConfig.motiveInvalidCases,
        contradictionValidCases: draft.answerConfig.contradictionValidCases,
        contradictionInvalidCases: draft.answerConfig.contradictionInvalidCases,
      }),
      contradictionEvidenceIds: cleanList(
        draft.answerConfig.contradictionEvidenceIds,
      ),
      optionalContradictionIds: cleanList(
        draft.answerConfig.optionalContradictionIds,
      ),
      ...(draft.answerConfig.contradictionContext?.trim()
        ? {
            contradictionContext:
              draft.answerConfig.contradictionContext.trim(),
          }
        : {}),
      ...(draft.answerConfig.correctAnswer?.trim()
        ? { correctAnswer: draft.answerConfig.correctAnswer.trim() }
        : {}),
      ...(draft.answerConfig.correctAnswers &&
      draft.answerConfig.correctAnswers.length > 0
        ? { correctAnswers: cleanList(draft.answerConfig.correctAnswers) }
        : {}),
      ...(draft.answerConfig.options && draft.answerConfig.options.length > 0
        ? { options: cleanList(draft.answerConfig.options) }
        : {}),
      ...(draft.unlocksDossier?.trim()
        ? { unlocksDossier: draft.unlocksDossier.trim() }
        : {}),
      ...(Array.isArray(draft.answerConfig.epilogueStories)
        ? { epilogueStories: draft.answerConfig.epilogueStories }
        : {}),
      ...(Array.isArray(draft.answerConfig.textMatchInputs)
        ? {
            textMatchInputs: draft.answerConfig.textMatchInputs.map((inp) => ({
              id: inp.id.trim(),
              label: inp.label.trim(),
              placeholder: inp.placeholder.trim(),
              validAnswers: cleanList(inp.validAnswers),
            })),
          }
        : {}),
      ...(draft.answerConfig.photoCodes &&
      draft.answerConfig.photoCodes.length > 0
        ? { photoCodes: cleanList(draft.answerConfig.photoCodes) }
        : {}),
      ...nonEmptyLists({
        requiredNames: draft.answerConfig.requiredNames,
        optionalNames: draft.answerConfig.optionalNames,
        validNames: draft.answerConfig.validNames,
      }),
      ...(draft.answerConfig.placeholder?.trim()
        ? { placeholder: draft.answerConfig.placeholder.trim() }
        : {}),
      ...(draft.answerConfig.nameLabel?.trim()
        ? { nameLabel: draft.answerConfig.nameLabel.trim() }
        : {}),
      ...(draft.answerConfig.evidenceLabel?.trim()
        ? { evidenceLabel: draft.answerConfig.evidenceLabel.trim() }
        : {}),
      ...(Array.isArray(draft.answerConfig.fields) &&
      draft.answerConfig.fields.length > 0
        ? {
            fields: draft.answerConfig.fields.map((f) => ({
              ...f,
              id: f.id.trim(),
              label: f.label.trim(),
              answers: cleanList(f.answers),
              optional: cleanList(f.optional || []),
              options: cleanList(f.options || []),
            })),
          }
        : {}),
      ...(draft.answerConfig.endsCase ? { endsCase: true } : {}),
      ...(draft.answerConfig.unlocksPhone ? { unlocksPhone: true } : {}),
      ...(Array.isArray(draft.answerConfig.aiInputs) &&
      draft.answerConfig.aiInputs.length > 0
        ? {
            aiInputs: draft.answerConfig.aiInputs.map((inp) => ({
              id: inp.id.trim(),
              label: inp.label.trim(),
              placeholder: inp.placeholder.trim(),
              required: inp.required !== false,
              keyPoints: cleanList(inp.keyPoints),
              fallbackKeywords: cleanList(inp.fallbackKeywords),
            })),
          }
        : {}),
    },
    hints: draft.hints
      .map((hint) => ({ group: hint.group, text: hint.text.trim() }))
      .filter((hint) => hint.text),
    narrative: draft.narrative.trim() || null,
    ai_context: draft.aiContext.trim() || null,
    ai_valid_cases: cleanList(draft.aiValidCases),
    ai_invalid_cases: cleanList(draft.aiInvalidCases),
    board_config: draft.boardConfig || {},
  };
}
