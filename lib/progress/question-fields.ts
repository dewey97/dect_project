import type { Checkpoint } from "@/lib/types";
import type { VerifyCheckpointPayload } from "@/lib/checkpoints/client-verify";

/**
 * Ô nhập của popup "Câu hỏi điều tra" (bản chơi kết hợp vật lý).
 *
 * Mọi kiểu câu dùng chung một popup; danh sách ô suy ra từ `kind` và cấu hình
 * công khai của checkpoint. Người chơi đọc tài liệu giấy nên chứng cứ được
 * nhập bằng mã in trên giấy, không chọn thẻ trong app.
 */
export interface QuestionField {
  id: string;
  label?: string;
  placeholder: string;
  /** Mặc định true; false = ô tùy chọn (có thể để trống). */
  required?: boolean;
  /** true = hiển thị textarea nhiều dòng cho viết tự do. */
  multiline?: boolean;
  /** Có giá trị: hiện danh sách lựa chọn thay vì ô chữ. */
  options?: string[];
  /** Chọn nhiều lựa chọn; giá trị lưu các lựa chọn nối bằng `\n`. */
  multiple?: boolean;
}

/** Tách giá trị ô chọn nhiều (nối bằng `\n`) thành danh sách. */
export function splitMultiple(raw: string): string[] {
  return raw.split("\n").filter((item) => item.trim() !== "");
}

const ANSWER: QuestionField = { id: "answer", placeholder: "Nhập đáp án" };

export function getQuestionFields(cp: Checkpoint): QuestionField[] {
  switch (cp.kind) {
    case "name_list":
      return [
        {
          id: "answer",
          placeholder:
            cp.inputPlaceholder ||
            "Nhập các tên, cách nhau bởi dấu phẩy (VD: Tùng, Huy, Khang)",
        },
      ];
    case "ai_text":
      return (cp.aiInputsConfig?.inputs || []).map((input) => ({
        id: input.id,
        label: input.label,
        placeholder: input.placeholder || "Nhập phân tích...",
        required: input.required,
        multiline: true,
      }));
    case "multi":
      return (cp.multiFields || []).map((f) => ({
        id: f.id,
        label: f.label,
        placeholder:
          f.placeholder ||
          (f.type === "evidence"
            ? "Nhập mã chứng cứ (Ví dụ: D06, D05, ...)"
            : f.type === "names"
              ? "Nhập các tên, cách nhau bởi dấu phẩy"
              : "Nhập đáp án"),
        // Ô chữ có phương án = chọn một trong danh sách (VD: động cơ của Kết luận).
        options:
          (f.type === "choice" || f.type === "text") && f.options?.length
            ? f.options
            : undefined,
        multiple: f.type === "choice" ? Boolean(f.multiple) : undefined,
      }));
    default:
      return cp.options && cp.options.length > 0 && cp.questionType === "choice"
        ? [{ ...ANSWER, options: cp.options, multiple: Boolean(cp.multiSelect) }]
        : [ANSWER];
  }
}

/** Mọi ô bắt buộc đã có giá trị (ô lựa chọn, ô chữ và ô viết tự do). */
export function isComplete(
  fields: QuestionField[],
  values: Record<string, string>,
): boolean {
  return fields.every(
    (field) =>
      field.required === false || (values[field.id] || "").trim() !== "",
  );
}

/** Dựng payload gửi `/api/checkpoints/verify` từ giá trị các ô. */
export function buildSubmission(
  cp: Checkpoint,
  caseId: string,
  values: Record<string, string>,
): VerifyCheckpointPayload {
  const base = { caseId, checkpointId: cp.id };
  const get = (id: string) => (values[id] || "").trim();
  switch (cp.kind) {
    case "ai_text":
    case "multi":
      return {
        ...base,
        inputs: Object.fromEntries(
          getQuestionFields(cp).map((f) => [f.id, get(f.id)]),
        ),
      };
    default:
      return cp.multiSelect
        ? { ...base, answers: splitMultiple(values.answer || "") }
        : { ...base, answer: get("answer") };
  }
}
