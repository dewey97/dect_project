/**
 * Client-side helper để gửi bài giải tới `/api/checkpoints/verify`.
 *
 * Chấm điểm chỉ diễn ra ở server; client không giữ đáp án.
 * Khi mất mạng hoặc lỗi server, trả về `success: false` để modal báo thử lại.
 * Chấm đúng và checkpoint có `unlocksDossier` thì mở bộ hồ sơ đó ngay tại đây,
 * để mọi modal dùng chung một đường mở khóa.
 */

import { unlockDossiers } from "@/lib/progress/case-progress";
import type { DbCaseCheckpoint } from "@/lib/types/database";

export const VERIFY_UNAVAILABLE_MESSAGE =
  "Không kết nối được máy chủ chấm điểm. Vui lòng thử lại sau giây lát.";

export interface VerifyCheckpointPayload {
  caseId: string;
  checkpointId: string;
  answer?: string;
  selectedCodes?: string[];
  motiveCodes?: string[];
  contradictionCodes?: string[];
  inputs?: Record<string, string>;
  /** Trắc nghiệm nhiều đáp án đúng. */
  answers?: string[];
  suspect?: string;
  motive?: string;
  /**
   * Chỉ Studio gửi: checkpoint đang sửa (kể cả chưa Lưu). Server chỉ dùng khi
   * người gọi là admin, để chơi thử phản ánh bản nháp mà không ghi DB.
   */
  draftCheckpoint?: DbCaseCheckpoint;
}

export interface VerifyCheckpointResult {
  success: boolean;
  correct: boolean;
  feedback?: string;
  culprit?: string;
  unlocksDossier?: string;
  /** Lời dẫn hiện sau khi giải đúng (server trả từ checkpoint hoặc bản nháp Studio). */
  narrative?: string;
  stageResults?: {
    motive?: boolean;
    contradiction?: boolean;
  };
  fieldResults?: Record<
    string,
    { correct: boolean; missingPoints?: string[]; feedback?: string }
  >;
  error?: string;
  offline?: boolean;
}

export async function verifyCheckpointOnServer(
  payload: VerifyCheckpointPayload,
): Promise<VerifyCheckpointResult> {
  try {
    const res = await fetch("/api/checkpoints/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      return {
        success: false,
        correct: false,
        error: errJson?.error || `HTTP ${res.status}`,
        feedback: errJson?.error,
        offline: res.status >= 500,
      };
    }

    const json = await res.json();
    if (json.correct && json.unlocksDossier) {
      unlockDossiers(payload.caseId, [json.unlocksDossier]);
    }
    return {
      success: true,
      correct: Boolean(json.correct),
      feedback: json.feedback,
      culprit: json.culprit,
      unlocksDossier: json.unlocksDossier,
      narrative: typeof json.narrative === "string" ? json.narrative : undefined,
      stageResults: json.stageResults,
      fieldResults: json.fieldResults,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      correct: false,
      error: msg,
      offline: true,
    };
  }
}
