export type CallKind = "incoming" | "outgoing" | "missed";

/** Giá trị lưu trong DB `phone_calls.call_type` (khớp dữ liệu nhập từ Sheets). */
export const CALL_TYPE_DB: Record<CallKind, string> = {
  incoming: "INCOMING",
  outgoing: "OUTGOING",
  missed: "INCOMING_MISSED",
};

/**
 * Đọc `call_type` bất kể cách viết: INCOMING / incoming / INCOMING_ACCEPTED,
 * OUTGOING / outgoing, INCOMING_MISSED / missed, hoặc tiếng Việt (đến/đi/nhỡ).
 */
export function normalizeCallType(raw: unknown): CallKind {
  const v = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (v.includes("miss") || v.includes("nhỡ") || v.includes("nho"))
    return "missed";
  if (v.startsWith("out") || v === "đi" || v.includes("gọi đi"))
    return "outgoing";
  return "incoming";
}
