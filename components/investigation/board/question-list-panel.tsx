"use client";

import { useMemo, useState } from "react";
import type { Checkpoint } from "@/lib/types";
import type { VerifyCheckpointResult } from "@/lib/checkpoints/client-verify";
import {
  getQuestionNumbers,
  questionLabel,
} from "@/lib/progress/question-flow";
import { caseStorageKey } from "@/lib/cases/case-id";
import { setStorageItem } from "@/lib/investigation/storage";
import { QuestionSheet } from "@/components/investigation/physical/question-sheet";
import type { useInvestigationState } from "./canvas/use-investigation-state";

type InvestigationState = ReturnType<typeof useInvestigationState>;

/**
 * UI cũ: câu hỏi không còn là ghim trên bảng. Nút "Câu hỏi (n)" mở danh sách
 * câu đang mở theo `depends_on`, bấm một câu để trả lời bằng popup chung với UI 2.x.
 */
export function QuestionListPanel({
  caseId,
  state,
}: {
  caseId: string;
  state: InvestigationState;
}) {
  const { checkpoints, openCheckpointIds, solvedCheckpointIds } = state;
  const [listOpen, setListOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  const numbers = useMemo(
    () =>
      getQuestionNumbers(
        checkpoints.map((cp) => ({
          id: cp.id,
          kind: cp.kind,
          dependsOn: cp.dependsOn,
        })),
      ),
    [checkpoints],
  );
  const open = useMemo(
    () =>
      checkpoints
        .filter(
          (cp) =>
            cp.kind !== "epilogue" &&
            openCheckpointIds.has(cp.id) &&
            !solvedCheckpointIds.includes(cp.id) &&
            cp.boardConfig?.hidden !== true,
        )
        .sort((a, b) =>
          (numbers.get(a.id) || "~").localeCompare(
            numbers.get(b.id) || "~",
            undefined,
            { numeric: true },
          ),
        ),
    [checkpoints, openCheckpointIds, solvedCheckpointIds, numbers],
  );
  const active = checkpoints.find((cp) => cp.id === activeId) || null;

  const handleSolved = (cp: Checkpoint, result: VerifyCheckpointResult) => {
    setActiveId(null);
    if (cp.kind === "indictment") {
      state.handleSubmitIndictment({
        culprit: result.culprit || "",
        suspectName: result.culprit || "",
        motive: "",
        selectedClueIds: [],
        reasoning: "",
      });
      return;
    }
    if (cp.kind === "phone_lookup") {
      setStorageItem(caseStorageKey(caseId, "phone_solved"), "true");
    }
    state.markCheckpointSolved(cp.id, "đã giải xong một câu hỏi điều tra");
  };

  return (
    <>
      <div className="fixed bottom-4 left-4 z-40 flex flex-col items-start gap-2 font-sans">
        {listOpen && (
          <ul
            id="question-list"
            className="w-72 max-w-[calc(100vw-2rem)] rounded-md border border-white/15 bg-[#111113]/95 p-1.5 shadow-xl"
          >
            {open.length === 0 && (
              <li className="px-3 py-2 text-xs text-zinc-400">
                Chưa có câu hỏi nào đang mở.
              </li>
            )}
            {open.map((cp) => (
              <li key={cp.id}>
                <button
                  type="button"
                  onClick={() => {
                    setListOpen(false);
                    setActiveId(cp.id);
                  }}
                  className="flex min-h-11 w-full flex-col justify-center rounded px-3 py-1.5 text-left hover:bg-white/5"
                >
                  <span className="text-[11px] font-semibold text-amber-400">
                    {questionLabel(numbers, cp.id)}
                  </span>
                  <span className="line-clamp-2 text-sm text-zinc-100">
                    {cp.question || cp.title}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={() => setListOpen((v) => !v)}
          aria-expanded={listOpen}
          aria-controls="question-list"
          className="min-h-11 rounded-md border border-amber-500/60 bg-[#111113]/90 px-4 text-sm font-semibold text-amber-400 shadow-lg"
        >
          Câu hỏi ({open.length})
        </button>
      </div>

      {active && (
        <QuestionSheet
          key={active.id}
          caseId={caseId}
          checkpoint={active}
          number={numbers.get(active.id)}
          onClose={() => setActiveId(null)}
          onSolved={(result) => handleSolved(active, result)}
        />
      )}
    </>
  );
}
