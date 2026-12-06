"use client";

import React, { useState } from "react";
import { ArrowRight } from "lucide-react";
import { detectiveAudio } from "@/lib/investigation/investigation-audio";
import { CheckpointHintSection } from "@/components/investigation/checkpoint-hint-section";
import type { Checkpoint } from "@/lib/types/case";
import {
  verifyCheckpointOnServer,
  VERIFY_UNAVAILABLE_MESSAGE,
  type VerifyCheckpointResult,
} from "@/lib/checkpoints/client-verify";
import {
  buildSubmission,
  getQuestionFields,
  isComplete,
} from "@/lib/progress/question-fields";

interface FollowupMultiFieldFormProps {
  caseId: string;
  normalizedCaseId: string;
  checkpoint: Checkpoint;
  onSuccess: () => void;
  onClose: () => void;
}

export function FollowupMultiFieldForm({
  caseId,
  normalizedCaseId,
  checkpoint,
  onSuccess,
  onClose,
}: FollowupMultiFieldFormProps) {
  const fields = getQuestionFields(checkpoint);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState("");
  const [fieldResults, setFieldResults] = useState<
    VerifyCheckpointResult["fieldResults"] | null
  >(null);
  const [busy, setBusy] = useState(false);

  const setValue = (id: string, value: string) => {
    setValues((prev) => ({ ...prev, [id]: value }));
    setErrorMsg("");
    setFieldResults((prev) => {
      if (!prev || !(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!isComplete(fields, values)) {
      detectiveAudio.playGlassSound();
      setErrorMsg("Vui lòng điền đủ các ô bắt buộc.");
      return;
    }

    setBusy(true);
    const result = await verifyCheckpointOnServer(
      buildSubmission(checkpoint, normalizedCaseId, values),
    );
    setBusy(false);

    if (!result.success) {
      detectiveAudio.playGlassSound();
      setErrorMsg(
        !result.offline && result.feedback
          ? result.feedback
          : VERIFY_UNAVAILABLE_MESSAGE,
      );
      return;
    }

    if (!result.correct) {
      detectiveAudio.playGlassSound();
      setFieldResults(result.fieldResults || null);
      setErrorMsg(result.feedback || "Đáp án chưa chính xác.");
      return;
    }

    detectiveAudio.playStampSound();
    onSuccess();
    onClose();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-4 bg-[#f6f1e5] paper-scrollbar"
    >
      {errorMsg && (
        <div className="p-3 bg-red-100 border-2 border-red-800 text-red-900 font-mono text-xs font-bold">
          ⚠️ {errorMsg}
        </div>
      )}

      {checkpoint.dossier && (
        <div className="p-3 bg-[#ebdcc4] border-2 border-[#8c1d1d] rounded-none shadow-sm flex items-center justify-between">
          <span className="font-mono text-xs font-bold text-[#8c1d1d] uppercase tracking-wider">
            {checkpoint.dossier.startsWith("📂")
              ? checkpoint.dossier
              : `📂 ${checkpoint.dossier}`}
          </span>
        </div>
      )}

      <div className="p-4 bg-[#f4ebd9] border-2 border-[#a88c6f] rounded-none">
        <span className="font-mono text-[11px] font-bold text-[#6b4e2e] uppercase block mb-1">
          YÊU CẦU ĐIỀU TRA:
        </span>
        <p className="text-xs sm:text-sm font-bold text-[#1a120b] leading-relaxed whitespace-pre-line">
          {checkpoint.question || checkpoint.title}
        </p>
      </div>

      <div className="space-y-3">
        {fields.map((field) => {
          const fResult = fieldResults?.[field.id];
          const isFieldWrong = fResult ? !fResult.correct : false;
          return (
            <div key={field.id} className="space-y-1">
              {field.label && (
                <label
                  htmlFor={`classic-q-${field.id}`}
                  className="block font-mono text-xs font-bold text-[#4a3520] uppercase tracking-wider"
                >
                  {field.label}
                  {field.required === false && (
                    <span className="ml-1.5 font-normal text-[#7a6248] normal-case">
                      (Tùy chọn)
                    </span>
                  )}
                </label>
              )}
              {field.multiline ? (
                <textarea
                  id={`classic-q-${field.id}`}
                  rows={3}
                  value={values[field.id] || ""}
                  onChange={(e) => setValue(field.id, e.target.value)}
                  placeholder={field.placeholder}
                  className={`w-full p-2.5 bg-white border-2 text-xs sm:text-sm text-[#1a120b] focus:outline-none ${
                    isFieldWrong
                      ? "border-red-700"
                      : fResult?.correct
                        ? "border-emerald-700"
                        : "border-[#5c4026] focus:border-[#8c1d1d]"
                  }`}
                />
              ) : (
                <input
                  id={`classic-q-${field.id}`}
                  value={values[field.id] || ""}
                  onChange={(e) => setValue(field.id, e.target.value)}
                  placeholder={field.placeholder}
                  autoComplete="off"
                  className={`w-full p-2.5 bg-white border-2 text-xs sm:text-sm text-[#1a120b] focus:outline-none ${
                    isFieldWrong
                      ? "border-red-700"
                      : "border-[#5c4026] focus:border-[#8c1d1d]"
                  }`}
                />
              )}
              {fResult && !fResult.correct && (
                <div className="text-xs text-red-800 space-y-0.5">
                  {fResult.feedback && <p>{fResult.feedback}</p>}
                  {fResult.missingPoints && fResult.missingPoints.length > 0 && (
                    <ul className="list-disc pl-4">
                      {fResult.missingPoints.map((pt, i) => (
                        <li key={i}>Còn thiếu: {pt}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <CheckpointHintSection
        caseId={caseId}
        checkpointId={checkpoint.id}
      />

      <div className="pt-2 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 border-2 border-[#5c4026] text-xs font-mono font-bold text-[#5c4026] hover:bg-[#ebdcc4] cursor-pointer"
        >
          ĐÓNG
        </button>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#8c1d1d] hover:bg-[#6e1515] text-white text-xs font-mono font-bold uppercase cursor-pointer disabled:opacity-60"
        >
          <span>{busy ? "Đang kiểm tra..." : "Xác nhận"}</span>
          <ArrowRight className="size-3.5" />
        </button>
      </div>
    </form>
  );
}
