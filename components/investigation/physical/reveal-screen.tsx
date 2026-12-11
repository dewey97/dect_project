"use client";

import { useEffect, useState } from "react";
import type { Checkpoint } from "@/lib/types";
import type { VerifyCheckpointResult } from "@/lib/checkpoints/client-verify";

export interface Reveal {
  title: string;
  text: string;
  /** true khi tiêu đề là "Mở túi hồ sơ X"; false khi tiêu đề chỉ là tên câu hỏi. */
  opensDossier?: boolean;
}

/**
 * Lời dẫn sau khi giải đúng: ưu tiên `narrative` server trả (Studio chơi thử
 * bản nháp), rồi tới lời dẫn của checkpoint. Không có lời dẫn và không mở hồ sơ
 * thì trả null.
 */
export function buildReveal(
  cp: Checkpoint,
  result: VerifyCheckpointResult,
): Reveal | null {
  const dossier = result.unlocksDossier || cp.unlocksDossier;
  const text = result.narrative || cp.storyConfig?.monologue || "";
  if (!dossier && !text) return null;
  return {
    title: dossier
      ? `Mở túi hồ sơ ${dossier.replace(/^bộ\s*/i, "")}`
      : cp.title,
    text,
    opensDossier: Boolean(dossier),
  };
}

/** Màn "Mở túi hồ sơ X": chữ hiện dần như lời thoại, chạm để hiện hết rồi đóng. */
export function RevealScreen({
  reveal,
  onClose,
  boxed = false,
}: {
  reveal: Reveal;
  onClose: () => void;
  /** Studio: lời dẫn nằm trong một hộp giữa màn hình thay vì phủ toàn màn. */
  boxed?: boolean;
}) {
  const [shown, setShown] = useState(0);
  const done = shown >= reveal.text.length;

  useEffect(() => {
    if (done) return;
    const timer = window.setTimeout(() => setShown((n) => n + 2), 30);
    return () => window.clearTimeout(timer);
  }, [shown, done]);

  const advance = () => (done ? onClose() : setShown(reveal.text.length));

  if (boxed) {
    return (
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4"
        onClick={advance}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={reveal.opensDossier ? reveal.title : "Lời dẫn"}
          className="flex max-h-[80vh] w-full max-w-lg flex-col rounded-xl border border-amber-500/30 bg-[#14141c] shadow-2xl"
        >
          {reveal.opensDossier && (
            <h2 className="shrink-0 border-b border-white/10 px-5 py-3 text-base font-bold text-amber-300">
              {reveal.title}
            </h2>
          )}
          <p className="min-h-24 flex-1 overflow-y-auto whitespace-pre-line px-5 py-4 text-sm leading-6 text-zinc-200">
            {reveal.text.slice(0, shown)}
          </p>
          <div className="flex shrink-0 justify-end border-t border-white/10 px-5 py-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                advance();
              }}
              className="min-h-9 rounded-md bg-amber-500 px-4 text-xs font-bold text-black hover:bg-amber-400"
            >
              {done ? "Đóng" : "Hiện hết"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={advance}
      className="fixed inset-0 z-[70] flex flex-col items-center bg-black/85 px-8 pt-12 text-left"
      aria-label={done ? "Đóng" : "Hiện toàn bộ"}
    >
      <h2 className="text-center text-[22px] font-bold leading-[26px] text-(--px-accent)">
        {reveal.title}
      </h2>
      <p className="mt-2 w-full whitespace-pre-line text-base leading-6 text-(--px-text)">
        {reveal.text.slice(0, shown)}
      </p>
      {done && (
        <span className="mt-auto pb-10 text-xs text-(--px-cream)/60">
          Chạm để tiếp tục
        </span>
      )}
    </button>
  );
}
