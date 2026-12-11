import { isVietnameseTextMatch } from "./name-match.ts";
import { normalizeForMatch } from "../utils/text.ts";

export interface SimpleGradeOutcome {
  correct: boolean;
  feedback: string;
}

/** Tách danh sách tên người chơi nhập (ngăn cách bằng dấu phẩy, chấm phẩy, xuống dòng, hoặc "và"). */
export function parseNameListAnswer(raw: string): string[] {
  return raw
    .split(/(?:\s*[,;\n&]+\s*|\s+(?:và|va)\s+)/i)
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * So khớp tên người chơi nhập với một mục đáp án.
 * Hỗ trợ nhiều cách viết cho cùng một người bằng dấu `|` (VD: "Cô Mai|Nguyễn Ngọc Mai").
 */
export function matchesPersonSpec(entered: string, spec: string): boolean {
  const aliases = spec
    .split("|")
    .map((alias) => alias.trim())
    .filter(Boolean);
  return aliases.some((alias) => isVietnameseTextMatch(entered, alias));
}

/**
 * Chấm câu hỏi danh sách tên (`name_list`):
 * 1. Đáp án bắt buộc phải có cấu hình (fail-closed).
 * 2. Mọi tên người chơi nhập đều phải nằm trong `[requiredNames, optionalNames]`.
 * 3. Phải đủ tất cả tên trong `requiredNames`.
 */
export function gradeNameList(
  answer: string,
  config: { requiredNames: string[]; optionalNames?: string[] },
): SimpleGradeOutcome {
  const required = config.requiredNames.map((n) => n.trim()).filter(Boolean);
  const optional = (config.optionalNames || [])
    .map((n) => n.trim())
    .filter(Boolean);

  if (required.length === 0) {
    return {
      correct: false,
      feedback: "Câu hỏi này chưa được cấu hình đáp án. Vui lòng báo quản trò.",
    };
  }

  const entered = parseNameListAnswer(answer);
  if (entered.length === 0) {
    return {
      correct: false,
      feedback: "Vui lòng nhập tên các nhân vật liên quan.",
    };
  }

  const validPool = [...required, ...optional];
  const hasInvalidName = entered.some(
    (token) => !validPool.some((target) => matchesPersonSpec(token, target)),
  );
  if (hasInvalidName) {
    return {
      correct: false,
      feedback:
        "Có nhân vật không thuộc nhóm liên quan. Vui lòng đối chiếu lại tài liệu.",
    };
  }

  const hasAllRequired = required.every((target) =>
    entered.some((token) => matchesPersonSpec(token, target)),
  );
  if (!hasAllRequired) {
    return {
      correct: false,
      feedback: "Chưa đủ các nhân vật liên quan. Vui lòng kiểm tra lại.",
    };
  }

  return {
    correct: true,
    feedback: "Xác nhận danh sách nhân vật chính xác.",
  };
}

export type EvidenceCodeMatcher = (
  selectedCode: string,
  targetCodes: string[],
) => boolean;

/**
 * Chấm câu hỏi gộp Tên + Mã chứng cứ (`name_evidence`):
 * 1. Tên phải khớp `validNames`.
 * 2. Mã chứng cứ phải đủ `requiredEvidenceIds` và không chứa mã ngoài `[requiredEvidenceIds, optionalEvidenceIds]`.
 */
export function gradeNameEvidence(
  params: {
    name: string;
    selectedCodes: string[];
    validNames: string[];
    requiredEvidenceIds: string[];
    optionalEvidenceIds?: string[];
  },
  isCodeMatching: EvidenceCodeMatcher,
): SimpleGradeOutcome {
  const validNames = params.validNames.map((n) => n.trim()).filter(Boolean);
  const required = params.requiredEvidenceIds
    .map((c) => c.trim())
    .filter(Boolean);
  const optional = (params.optionalEvidenceIds || [])
    .map((c) => c.trim())
    .filter(Boolean);

  if (validNames.length === 0 || required.length === 0) {
    return {
      correct: false,
      feedback: "Câu hỏi này chưa được cấu hình đáp án. Vui lòng báo quản trò.",
    };
  }

  const nameOk = validNames.some((target) =>
    matchesPersonSpec(params.name, target),
  );
  if (!nameOk) {
    return {
      correct: false,
      feedback:
        "Tên đối tượng chưa chính xác. Vui lòng đối chiếu lại tài liệu điều tra.",
    };
  }

  const selected = params.selectedCodes.map((c) => c.trim()).filter(Boolean);
  const validPool = [...required, ...optional];
  const hasAllTargets = required.every((target) =>
    selected.some((sel) => isCodeMatching(sel, [target])),
  );
  const noExtraCodes = selected.every((sel) =>
    validPool.some((valid) => isCodeMatching(sel, [valid])),
  );

  if (!hasAllTargets || !noExtraCodes) {
    return {
      correct: false,
      feedback:
        "Mã chứng cứ chứng minh chưa đầy đủ hoặc có mã không liên quan.",
    };
  }

  return {
    correct: true,
    feedback: "Xác nhận đối tượng và chứng cứ chính xác.",
  };
}

/**
 * Chấm trắc nghiệm (một hoặc nhiều đáp án đúng). Tập phương án người chơi chọn
 * phải trùng đúng tập đáp án: đủ mọi đáp án đúng và không chọn thừa phương án
 * sai. Chấp nhận chỉ số phương án ("0", "1") như bản cũ. Không có đáp án = chấp nhận.
 */
export function matchChoice(
  picked: string[],
  correctAnswers: string[],
  options: string[] = [],
): boolean {
  const expected = new Set(
    correctAnswers.map(normalizeForMatch).filter(Boolean),
  );
  if (expected.size === 0) return true;
  const chosen = new Set(
    picked
      .map((raw) => {
        const value = raw.trim();
        const idx = Number(value);
        if (value !== "" && Number.isInteger(idx) && options[idx]) {
          return normalizeForMatch(options[idx]);
        }
        return normalizeForMatch(value);
      })
      .filter(Boolean),
  );
  if (chosen.size !== expected.size) return false;
  for (const item of chosen) if (!expected.has(item)) return false;
  return true;
}
