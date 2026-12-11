import "server-only";
import { asString, asStringArray, normalizeForMatch } from "@/lib/utils/text";
import { isAdminBypassCode } from "@/lib/cases/admin-bypass";
import {
  checkContradictionValid,
  checkMotiveValid,
  isEvidenceMatching,
} from "@/lib/cases/clues";
import { isVietnameseTextMatch } from "@/lib/checkpoints/name-match";
import {
  gradeNameEvidence,
  gradeNameList,
  matchChoice,
} from "@/lib/checkpoints/grading-rules";
import {
  gradeAiInputsByKeywords,
  gradeAiTextCheckpoint,
  type AiFieldGradeResult,
} from "@/lib/ai/checkpoint-ai-grader";
import type { DbCaseCheckpoint } from "@/lib/types/database";
import {
  parseCheckpointConfig,
  validateCheckpointConfig,
  type CheckpointKind,
  type FollowupConfig,
} from "./kinds";

export interface CheckpointSubmission {
  caseId: string;
  checkpointId: string;
  /** Dùng cho followup, choice, code, time, text */
  answer?: string;
  /** Trắc nghiệm nhiều đáp án đúng: các phương án người chơi chọn. */
  answers?: string[];
  /** Dùng cho indictment (và evidence picker chung) */
  selectedCodes?: string[];
  /** Thẩm tra 2 lớp: chỉ chấm lớp nào được gửi lên */
  motiveCodes?: string[];
  contradictionCodes?: string[];
  /** Dùng cho phone_lookup: key = id ô nhập */
  inputs?: Record<string, string>;
  /** Dùng cho indictment */
  suspect?: string;
  motive?: string;
}

export interface GradeResult {
  correct: boolean;
  feedback?: string;
  unlocksDossier?: string;
  /** Indictment: nghi phạm đúng (để client biết hung thủ khi dùng mã bypass). */
  culprit?: string;
  stageResults?: {
    motive?: boolean;
    contradiction?: boolean;
  };
  /** AiText: kết quả chấm chi tiết cho từng ô. */
  fieldResults?: Record<string, AiFieldGradeResult>;
  usedFallback?: boolean;
}

type AnswerInputType = FollowupConfig["questionType"];

/**
 * Thẩm định bộ mã chứng cứ (AGENTS.md §13):
 * 1. Chứa đủ mã bắt buộc (targetCodes).
 * 2. Không chứa mã nào ngoài [targetCodes, optionalCodes].
 */
function validateEvidenceSelection(
  selected: string[],
  targetCodes: string[],
  optionalCodes: string[] = [],
): boolean {
  const validPool = [...targetCodes, ...optionalCodes];
  const hasAllTargets = targetCodes.every((target) =>
    selected.some((sel) => isEvidenceMatching(sel, [target])),
  );
  if (!hasAllTargets) return false;
  return selected.every((sel) =>
    validPool.some((valid) => isEvidenceMatching(sel, [valid])),
  );
}

function sameTime(user: string, expected: string): boolean {
  const u = user.replace(/\s+/g, "").toLowerCase();
  const e = expected.replace(/\s+/g, "").toLowerCase();
  return u === e || u === e.replace(":", "h") || u === e.replace("h", ":");
}

/** So khớp một câu trả lời đơn theo kiểu ô nhập. Không có đáp án = chấp nhận. */
export function matchAnswer(
  inputType: AnswerInputType,
  user: string,
  expected: string,
  options: string[] = [],
): boolean {
  const userAns = user.trim();
  const correct = expected.trim();
  if (!correct) return true;

  switch (inputType) {
    case "choice": {
      const normCorrect = normalizeForMatch(correct);
      if (normalizeForMatch(userAns) === normCorrect) return true;
      const idx = Number(userAns);
      return (
        userAns !== "" &&
        Number.isInteger(idx) &&
        Boolean(options[idx]) &&
        normalizeForMatch(options[idx]) === normCorrect
      );
    }
    case "time":
      return sameTime(userAns, correct);
    case "code":
      return (
        userAns.replace(/\s+/g, "").toLowerCase() ===
        correct.replace(/\s+/g, "").toLowerCase()
      );
    case "text":
    default: {
      if (correct.includes("|")) {
        const normUser = normalizeForMatch(userAns);
        return correct
          .split("|")
          .map((part) => normalizeForMatch(part))
          .some((part) => part !== "" && part === normUser);
      }
      return (
        normalizeForMatch(userAns) === normalizeForMatch(correct) ||
        (correct.includes(":") && sameTime(userAns, correct))
      );
    }
  }
}

function submittedValues(sub: CheckpointSubmission): string[] {
  return [
    sub.answer,
    sub.suspect,
    sub.motive,
    ...(sub.selectedCodes || []),
    ...(sub.motiveCodes || []),
    ...(sub.contradictionCodes || []),
    ...Object.values(sub.inputs || {}),
  ].filter((v): v is string => typeof v === "string");
}

/** Submission có chứa mã bypass admin (`000`, `admin`...) ở bất kỳ ô nào. */
export function hasBypassCode(sub: CheckpointSubmission): boolean {
  return submittedValues(sub).some((value) => isAdminBypassCode(value));
}

function inferCheckpointKind(checkpoint: DbCaseCheckpoint): CheckpointKind {
  return (checkpoint.kind || checkpoint.type || "text") as CheckpointKind;
}

/**
 * Chấm điểm tập trung server-side cho một submission.
 * `allowBypass`: route chỉ bật khi không phải production hoặc người gửi là admin.
 */
export function gradeCheckpoint(
  checkpoint: DbCaseCheckpoint,
  sub: CheckpointSubmission,
  { allowBypass = false }: { allowBypass?: boolean } = {},
): GradeResult {
  const rawConfig = (checkpoint.answer_config ?? {}) as Record<string, unknown>;
  const config = parseCheckpointConfig(inferCheckpointKind(checkpoint), rawConfig);
  const unlocksDossier =
    asString(rawConfig.unlocksDossier || rawConfig.unlocks_dossier) ||
    undefined;
  const base = { unlocksDossier };

  if (allowBypass && hasBypassCode(sub)) {
    const culprit =
      config.kind === "indictment" ? config.validSuspects[0] : undefined;
    return {
      correct: true,
      feedback: "Admin bypass accepted",
      culprit,
      ...base,
    };
  }

  // Thiếu đáp án thì chặn, không cho qua (fail-closed). Studio linter báo cùng lỗi.
  if (
    (config.kind === "phone_lookup" ||
      config.kind === "indictment" ||
      config.kind === "name_list" ||
      config.kind === "name_evidence" ||
      config.kind === "ai_text") &&
    validateCheckpointConfig(config).length > 0
  ) {
    return {
      correct: false,
      feedback: "Câu hỏi này chưa được cấu hình đáp án. Vui lòng báo quản trò.",
    };
  }

  switch (config.kind) {
    case "phone_lookup": {
      const userInputs = sub.inputs || {};
      const allMatch = config.textMatchInputs.every((inp) =>
        inp.validAnswers.some((ans) =>
          isVietnameseTextMatch(userInputs[inp.id] || "", ans),
        ),
      );
      return allMatch
        ? {
            correct: true,
            feedback: "Xác thực danh tính chủ thể thành công",
            ...base,
          }
        : {
            correct: false,
            feedback:
              "Danh tính chủ thể chưa chính xác. Vui lòng đối chiếu lại tài liệu điều tra.",
          };
    }

    case "suspect_interrogation": {
      // Chỉ chấm lớp được gửi lên; lớp không có mã yêu cầu thì đạt.
      const stageResults: NonNullable<GradeResult["stageResults"]> = {};
      if (sub.motiveCodes) {
        stageResults.motive =
          config.motiveEvidenceIds.length === 0 ||
          checkMotiveValid(
            config.motiveEvidenceIds,
            sub.motiveCodes,
            config.optionalMotiveIds,
          );
      }
      if (sub.contradictionCodes) {
        stageResults.contradiction =
          config.contradictionEvidenceIds.length === 0 ||
          checkContradictionValid(
            config.contradictionEvidenceIds,
            sub.contradictionCodes,
            config.optionalContradictionIds,
          );
      }
      const graded = Object.values(stageResults);
      const correct = graded.length > 0 && graded.every(Boolean);
      return {
        correct,
        stageResults,
        feedback: correct
          ? "Thẩm tra thành công"
          : "Chứng cứ thẩm tra chưa chính xác",
        ...base,
      };
    }

    case "indictment": {
      const userSuspect = normalizeForMatch(sub.suspect || "").trim();
      const culprit = config.validSuspects.find(
        (target) => normalizeForMatch(target).trim() === userSuspect,
      );
      if (!culprit) {
        return {
          correct: false,
          feedback:
            "Kết luận đối tượng chưa chính xác. Vui lòng đối chiếu lại toàn bộ chứng cứ.",
        };
      }

      const userMotive = normalizeForMatch(sub.motive || "");
      const motiveOk =
        config.validMotives.length === 0 ||
        config.validMotives.some((m) => {
          const target = normalizeForMatch(m);
          return target === userMotive || userMotive.includes(target);
        });
      if (!motiveOk) {
        return { correct: false, feedback: "Động cơ gây án chưa chính xác." };
      }

      const evidenceOk = validateEvidenceSelection(
        sub.selectedCodes || [],
        config.requiredEvidenceIds,
        config.optionalEvidenceIds,
      );
      if (!evidenceOk) {
        return {
          correct: false,
          feedback:
            "Bộ tài liệu chứng cứ chứng minh hành vi phạm tội chưa đầy đủ hoặc có mã sai.",
        };
      }

      return {
        correct: true,
        feedback: "Cáo trạng đã được phê chuẩn! Vụ án khép lại.",
        culprit: culprit || config.validSuspects[0],
        ...base,
      };
    }

    case "epilogue":
      return { correct: true, ...base };

    case "name_list": {
      const outcome = gradeNameList(sub.answer || "", config);
      return outcome.correct
        ? { ...outcome, ...base }
        : { correct: false, feedback: outcome.feedback };
    }

    case "name_evidence": {
      const outcome = gradeNameEvidence(
        {
          name: sub.suspect ?? sub.answer ?? "",
          selectedCodes: sub.selectedCodes || [],
          validNames: config.validNames,
          requiredEvidenceIds: config.requiredEvidenceIds,
          optionalEvidenceIds: config.optionalEvidenceIds,
        },
        isEvidenceMatching,
      );
      return outcome.correct
        ? { ...outcome, ...base }
        : { correct: false, feedback: outcome.feedback };
    }

    case "ai_text": {
      const fallback = gradeAiInputsByKeywords(
        config.aiInputs,
        sub.inputs || {},
      );
      return fallback.correct
        ? { ...fallback, ...base }
        : {
            correct: false,
            feedback: fallback.feedback,
            fieldResults: fallback.fieldResults,
            usedFallback: fallback.usedFallback,
          };
    }

    case "choice": {
      const picked = sub.answers ?? (sub.answer ? [sub.answer] : []);
      const correct = matchChoice(picked, config.correctAnswers, config.options);
      return {
        correct,
        feedback: correct
          ? "Câu trả lời chính xác"
          : config.correctAnswers.length > 1
            ? "Chưa đúng: cần chọn đủ mọi đáp án đúng và không chọn thừa"
            : "Câu trả lời chưa chính xác",
        ...base,
      };
    }

    case "followup":
    case "code":
    case "time":
    case "text": {
      const inputType: AnswerInputType =
        config.kind === "followup" ? config.questionType : config.kind;
      const options = "options" in config ? config.options || [] : [];
      const correct = matchAnswer(
        inputType,
        sub.answer || "",
        config.correctAnswer || "",
        options,
      );
      return {
        correct,
        feedback: correct
          ? "Câu trả lời chính xác"
          : "Câu trả lời chưa chính xác",
        ...base,
      };
    }
  }
}

/**
 * Bản async của `gradeCheckpoint`, hỗ trợ gọi Gemini API cho `ai_text`.
 */
export async function gradeCheckpointAsync(
  checkpoint: DbCaseCheckpoint,
  sub: CheckpointSubmission,
  { allowBypass = false }: { allowBypass?: boolean } = {},
): Promise<GradeResult> {
  const rawConfig = (checkpoint.answer_config ?? {}) as Record<string, unknown>;
  const config = parseCheckpointConfig(inferCheckpointKind(checkpoint), rawConfig);
  if (config.kind !== "ai_text") {
    return gradeCheckpoint(checkpoint, sub, { allowBypass });
  }

  const unlocksDossier =
    asString(rawConfig.unlocksDossier || rawConfig.unlocks_dossier) ||
    undefined;
  const base = { unlocksDossier };

  if (allowBypass && hasBypassCode(sub)) {
    return {
      correct: true,
      feedback: "Admin bypass accepted",
      ...base,
    };
  }

  if (validateCheckpointConfig(config).length > 0) {
    return {
      correct: false,
      feedback: "Câu hỏi này chưa được cấu hình đáp án. Vui lòng báo quản trò.",
    };
  }

  const aiResult = await gradeAiTextCheckpoint(
    {
      title: checkpoint.title || undefined,
      question: checkpoint.question || undefined,
      aiContext: checkpoint.ai_context || undefined,
      aiValidCases: asStringArray(checkpoint.ai_valid_cases),
      aiInvalidCases: asStringArray(checkpoint.ai_invalid_cases),
      aiInputs: config.aiInputs,
    },
    sub.inputs || {},
  );

  return aiResult.correct
    ? {
        correct: true,
        feedback: aiResult.feedback,
        fieldResults: aiResult.fieldResults,
        usedFallback: aiResult.usedFallback,
        ...base,
      }
    : {
        correct: false,
        feedback: aiResult.feedback,
        fieldResults: aiResult.fieldResults,
        usedFallback: aiResult.usedFallback,
      };
}
