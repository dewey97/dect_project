"use client";

import { useState } from "react";
import type { Checkpoint } from "@/lib/types";
import type { DbCaseCheckpoint } from "@/lib/types/database";
import {
  verifyCheckpointOnServer,
  VERIFY_UNAVAILABLE_MESSAGE,
  type VerifyCheckpointResult,
} from "@/lib/checkpoints/client-verify";
import {
  buildSubmission,
  getQuestionFields,
  isComplete,
  splitMultiple,
} from "@/lib/progress/question-fields";

/**
 * Popup "Câu hỏi điều tra" / "Bản kết luận điều tra" theo Figma XPLORE › UIUX New.
 * Một popup cho mọi kiểu câu; ô nhập lấy từ `getQuestionFields`.
 * Không tự focus ô nhập khi mở (AGENTS.md §3, bàn phím di động).
 */
export function QuestionSheet({
  caseId,
  checkpoint,
  number,
  draftCheckpoint,
  onClose,
  onSolved,
}: {
  caseId: string;
  checkpoint: Checkpoint;
  /** Số câu ("2.1") từ `getQuestionNumbers`; tiêu đề thành "Câu hỏi 2.1". */
  number?: string;
  /** Studio chơi thử: bản nháp chưa Lưu để server chấm thay bản trong DB. */
  draftCheckpoint?: DbCaseCheckpoint;
  onClose: () => void;
  onSolved: (result: VerifyCheckpointResult) => void;
}) {
  const fields = getQuestionFields(checkpoint);
  const isConclusion = checkpoint.kind === "indictment";
  const hints = checkpoint.hintsList || [];
  const [values, setValues] = useState<Record<string, string>>({});
  const [shownHints, setShownHints] = useState(0);
  const [wrong, setWrong] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldResults, setFieldResults] = useState<
    VerifyCheckpointResult["fieldResults"] | null
  >(null);
  const [busy, setBusy] = useState(false);

  const setValue = (id: string, value: string) => {
    setValues((prev) => ({ ...prev, [id]: value }));
    setWrong(false);
    setError(null);
    setFieldResults((prev) => {
      if (!prev || !(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const submit = async () => {
    if (busy) return;
    if (!isComplete(fields, values)) {
      setError("Vui lòng điền đủ các ô bắt buộc.");
      return;
    }
    setBusy(true);
    const result = await verifyCheckpointOnServer({
      ...buildSubmission(checkpoint, caseId, values),
      ...(draftCheckpoint ? { draftCheckpoint } : {}),
    });
    setBusy(false);
    if (!result.success) {
      setError(
        !result.offline && result.feedback
          ? result.feedback
          : VERIFY_UNAVAILABLE_MESSAGE,
      );
      return;
    }
    if (!result.correct) {
      setWrong(true);
      setFieldResults(result.fieldResults || null);
      setError(result.feedback || null);
      return;
    }
    onSolved(result);
  };

  const primaryLabel = isConclusion
    ? "Đề nghị truy tố"
    : checkpoint.kind === "phone_lookup"
      ? "Liên lạc lấy thông tin"
      : "Xác nhận";
  const hintLabel =
    shownHints === 0 || hints.length === 0
      ? "Gợi ý"
      : `Gợi ý (${shownHints}/${hints.length})`;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 px-[11px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="question-sheet-title"
    >
      <div className="relative w-full max-w-[380px] pb-[18px]">
        <div className="max-h-[calc(100dvh-80px)] overflow-y-auto rounded-(--px-r-panel) border-[3px] border-(--px-sheet-line) bg-(--px-sheet) px-5 pb-10 pt-5 text-(--px-sheet-ink)">
          <h2
            id="question-sheet-title"
            className="text-center text-xl font-bold leading-6"
          >
            {isConclusion
              ? "Bản kết luận điều tra"
              : number
                ? `Câu hỏi ${number}`
                : "Câu hỏi điều tra"}
          </h2>

          {!isConclusion && (
            <p className="mt-5 flex items-start gap-2.5 text-sm font-semibold leading-[17px]">
              <img
                src="/images/ui/physical/icon-question.svg"
                alt=""
                className="h-[25px] w-[17px] shrink-0"
              />
              <span className="pt-1">
                {checkpoint.question || checkpoint.title}
              </span>
            </p>
          )}

          <div className="mt-3 flex flex-col gap-3">
            {fields.map((field, index) => {
              const fResult = fieldResults?.[field.id];
              const isFieldWrong = fResult ? !fResult.correct : wrong;
              return (
                <div key={field.id} className="flex flex-col gap-1.5">
                  {field.label && (
                    <label
                      htmlFor={`q-${field.id}`}
                      className={
                        isConclusion
                          ? "text-sm font-semibold"
                          : "px-2.5 text-[13px] font-medium"
                      }
                    >
                      {isConclusion && index !== 1
                        ? `${index === 0 ? "1." : "2."} `
                        : ""}
                      {field.label}
                      {isConclusion && (
                        <span className="text-(--px-danger)"> *</span>
                      )}
                      {!isConclusion && field.required === false && (
                        <span className="ml-1.5 text-[11px] font-normal text-(--px-field-muted)">
                          (Tùy chọn)
                        </span>
                      )}
                    </label>
                  )}
                  {field.options ? (
                    <div
                      role={field.multiple ? "group" : "radiogroup"}
                      aria-label={field.label}
                      className="flex flex-col gap-2.5"
                    >
                      {field.options.map((option) => {
                        const picked = splitMultiple(values[field.id] || "");
                        const selected = field.multiple
                          ? picked.includes(option)
                          : values[field.id] === option;
                        const toggle = () => {
                          if (!field.multiple) {
                            setValue(field.id, option);
                            return;
                          }
                          const next = selected
                            ? picked.filter((item) => item !== option)
                            : [...picked, option];
                          setValue(field.id, next.join("\n"));
                        };
                        return (
                          <button
                            key={option}
                            type="button"
                            role={field.multiple ? "checkbox" : "radio"}
                            aria-checked={selected}
                            onClick={toggle}
                            className={`flex min-h-11 items-center gap-2.5 rounded-(--px-r) border px-4 py-2.5 text-left text-[13px] leading-[18px] ${
                              selected
                                ? "border-(--px-field-line) bg-(--px-accent)/25 text-(--px-sheet-ink)"
                                : "border-(--px-field-line) bg-(--px-field) text-(--px-field-muted)"
                            }`}
                          >
                            <span
                              className={`h-3.5 w-3.5 shrink-0 border ${
                                field.multiple ? "rounded-[3px]" : "rounded-full"
                              } ${
                                selected
                                  ? "border-(--px-sheet-ink) bg-(--px-sheet-ink)"
                                  : "border-(--px-field-muted)"
                              }`}
                            />
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  ) : field.multiline ? (
                    <textarea
                      id={`q-${field.id}`}
                      rows={3}
                      value={values[field.id] || ""}
                      onChange={(e) => setValue(field.id, e.target.value)}
                      placeholder={field.placeholder}
                      autoComplete="off"
                      aria-invalid={isFieldWrong}
                      className={`w-full resize-y rounded-(--px-r) border bg-(--px-field) px-[15px] py-2.5 text-[13px] leading-[18px] outline-none placeholder:text-(--px-field-muted) focus-visible:ring-2 focus-visible:ring-(--px-accent) ${
                        isFieldWrong
                          ? "border-(--px-danger) text-(--px-danger)"
                          : fResult?.correct
                            ? "border-emerald-600 text-(--px-field-ink)"
                            : "border-(--px-field-line) text-(--px-field-ink)"
                      }`}
                    />
                  ) : (
                    <input
                      id={`q-${field.id}`}
                      value={values[field.id] || ""}
                      onChange={(e) => setValue(field.id, e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && submit()}
                      placeholder={field.placeholder}
                      autoComplete="off"
                      aria-invalid={isFieldWrong}
                      className={`h-[38px] w-full rounded-(--px-r) border bg-(--px-field) px-[15px] text-[13px] outline-none placeholder:text-(--px-field-muted) focus-visible:ring-2 focus-visible:ring-(--px-accent) ${
                        isFieldWrong
                          ? "border-(--px-danger) font-medium text-(--px-danger)"
                          : "border-(--px-field-line) text-(--px-field-ink)"
                      }`}
                    />
                  )}
                  {fResult && !fResult.correct && (
                    <div className="px-2.5 text-[11px] leading-[15px] text-(--px-danger)">
                      {fResult.feedback && <p>{fResult.feedback}</p>}
                      {fResult.missingPoints &&
                        fResult.missingPoints.length > 0 && (
                          <ul className="mt-0.5 list-disc pl-4">
                            {fResult.missingPoints.map((pt, pIdx) => (
                              <li key={pIdx}>Còn thiếu: {pt}</li>
                            ))}
                          </ul>
                        )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {error && (
            <p
              role="alert"
              className="mt-2 px-2.5 text-xs font-medium text-(--px-danger)"
            >
              {error}
            </p>
          )}

          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={submit}
              disabled={busy}
              className="h-11 rounded-(--px-r) bg-(--px-accent) text-sm font-semibold text-(--px-on-accent) disabled:opacity-60"
            >
              {busy ? "Đang kiểm tra..." : primaryLabel}
            </button>
            {hints.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setShownHints((n) => Math.min(n + 1, hints.length))
                }
                disabled={shownHints >= hints.length}
                className="h-11 rounded-(--px-r) bg-(--px-hint-bg) text-sm font-semibold text-(--px-accent) disabled:cursor-default"
              >
                {hintLabel}
              </button>
            )}
            {shownHints > 0 && (
              <ol className="flex flex-col gap-[15px] rounded-(--px-r) border-[1.5px] border-(--px-sheet-line) p-3">
                {hints.slice(0, shownHints).map((hint, i) => (
                  <li
                    key={i}
                    className="flex gap-2.5 text-[13px] leading-[18px]"
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-(--px-r-xs) border border-(--px-accent) bg-(--px-hint-bg) text-xs font-medium text-(--px-accent)">
                      {i + 1}
                    </span>
                    {hint}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="absolute bottom-0 left-1/2 min-h-11 -translate-x-1/2 rounded-(--px-r) border-2 border-(--px-close-line) bg-(--px-close-bg) px-5 py-2 text-sm font-semibold text-(--px-cream)"
        >
          Đóng
        </button>
      </div>
    </div>
  );
}
