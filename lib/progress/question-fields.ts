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

export const MOTIVE_OPTIONS = [
  "Mâu thuẫn tài chính (ra tay do lợi ích kinh tế)",
  "Mâu thuẫn tình cảm (thuần túy do cảm xúc)",
  "Báo thù (ra tay do một mâu thuẫn từ quá khứ)",
  "Diệt khẩu (ra tay do bí mật bị nắm giữ)",
  "Tự vệ (xuất phát từ sự sợ hãi & phản kháng)",
  "Tâm thần (xuất phát từ vấn đề tâm lý của hung thủ)",
];

const ANSWER: QuestionField = { id: "answer", placeholder: "Nhập đáp án" };

export function getQuestionFields(cp: Checkpoint): QuestionField[] {
  switch (cp.kind) {
    case "phone_lookup":
      return (cp.textMatchConfig?.inputs || []).map((input) => ({
        id: input.id,
        label: input.label,
        placeholder: input.placeholder || "Nhập đáp án",
      }));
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
    case "name_evidence":
      return [
        {
          id: "suspect",
          label: cp.nameEvidenceConfig?.nameLabel || "Đối tượng",
          placeholder: "Nhập tên nhân vật",
        },
        {
          id: "selectedCodes",
          label: cp.nameEvidenceConfig?.evidenceLabel || "Mã chứng cứ",
          placeholder: "Nhập mã chứng cứ (Ví dụ: D06, D05, ...)",
        },
      ];
    case "suspect_interrogation": {
      const fields: QuestionField[] = [];
      if (cp.pickerConfig?.hasMotive)
        fields.push({
          id: "motiveCodes",
          label: "Mã chứng cứ động cơ",
          placeholder: "Ví dụ: B03, A12",
        });
      if (cp.pickerConfig?.hasContradiction)
        fields.push({
          id: "contradictionCodes",
          label: "Mã chứng cứ mâu thuẫn lời khai",
          placeholder: "Ví dụ: C01",
        });
      return fields.length > 0 ? fields : [ANSWER];
    }
    case "indictment":
      return [
        {
          id: "suspect",
          label: "Bị can bị đề nghị truy tố",
          placeholder: "Nhập đáp án",
        },
        {
          id: "motive",
          label: "Động cơ gây án chính",
          placeholder: "",
          options: MOTIVE_OPTIONS,
        },
        {
          id: "selectedCodes",
          label: "Căn cứ chứng minh bị can để lại hoặc mang theo dấu vết vụ án",
          placeholder: "Nhập mã chứng cứ (Ví dụ: D06, D05, ...)",
        },
      ];
    default:
      return cp.options && cp.options.length > 0 && cp.questionType === "choice"
        ? [{ ...ANSWER, options: cp.options, multiple: Boolean(cp.multiSelect) }]
        : [ANSWER];
  }
}

/** Tách chuỗi mã chứng cứ "D06, d05 A1" thành ["D06", "D05", "A1"]. */
export function parseCodes(raw: string): string[] {
  return raw
    .split(/[\s,;]+/)
    .map((code) => code.trim().toUpperCase())
    .filter(Boolean);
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
    case "phone_lookup":
    case "ai_text":
      return {
        ...base,
        inputs: Object.fromEntries(
          getQuestionFields(cp).map((f) => [f.id, get(f.id)]),
        ),
      };
    case "name_evidence":
      return {
        ...base,
        suspect: get("suspect"),
        selectedCodes: parseCodes(get("selectedCodes")),
      };
    case "suspect_interrogation":
      if (cp.pickerConfig?.hasMotive || cp.pickerConfig?.hasContradiction)
        return {
          ...base,
          ...(cp.pickerConfig.hasMotive
            ? { motiveCodes: parseCodes(get("motiveCodes")) }
            : {}),
          ...(cp.pickerConfig.hasContradiction
            ? { contradictionCodes: parseCodes(get("contradictionCodes")) }
            : {}),
        };
      return { ...base, answer: get("answer") };
    case "indictment":
      return {
        ...base,
        suspect: get("suspect"),
        motive: get("motive"),
        selectedCodes: parseCodes(get("selectedCodes")),
      };
    default:
      return cp.multiSelect
        ? { ...base, answers: splitMultiple(values.answer || "") }
        : { ...base, answer: get("answer") };
  }
}
