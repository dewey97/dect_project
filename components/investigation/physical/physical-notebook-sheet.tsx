"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Users } from "lucide-react";
import { useRoomSync } from "@/components/investigation/room/room-sync-context";
import { getStorageItem, setStorageItem } from "@/lib/investigation/storage";

/**
 * Sổ tay chung (đồng bộ theo phòng qua `teamNotes`, hoặc lưu máy khi chơi một mình).
 * Không tự focus khi mở (AGENTS.md §3, bàn phím di động).
 */
export function PhysicalNotebookSheet({
  caseId,
  onClose,
}: {
  caseId: string;
  onClose: () => void;
}) {
  const { roomCode, roomState, syncUpdate } = useRoomSync();
  const storageKey = `detective_notebook_${caseId}`;

  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const isTypingRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRef = useRef("");

  useEffect(() => {
    if (roomCode) {
      if (!isTypingRef.current) {
        const next = roomState.teamNotes || "";
        setContent(next);
        latestRef.current = next;
      }
    } else {
      const saved = getStorageItem(storageKey) || "";
      setContent(saved);
      latestRef.current = saved;
    }
  }, [roomCode, roomState.teamNotes, storageKey]);

  const flushNote = (text: string) => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    setStorageItem(storageKey, text);
    if (roomCode) {
      void syncUpdate({ teamNotes: text }, "đã cập nhật sổ tay");
    }
    isTypingRef.current = false;
    setSaving(false);
  };

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        flushNote(latestRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (nextVal: string) => {
    setContent(nextVal);
    latestRef.current = nextVal;
    isTypingRef.current = true;
    setSaving(true);

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      flushNote(nextVal);
    }, 500);
  };

  const handleClose = () => {
    if (saveTimerRef.current || isTypingRef.current) {
      flushNote(latestRef.current);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-[11px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="physical-notebook-title"
    >
      <div className="relative w-full max-w-[380px] pb-[18px]">
        <div className="flex max-h-[calc(100dvh-80px)] flex-col rounded-(--px-r-panel) border-[3px] border-(--px-sheet-line) bg-(--px-sheet) px-5 pb-10 pt-5 text-(--px-sheet-ink)">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-(--px-accent)" />
              <h2
                id="physical-notebook-title"
                className="text-lg font-bold leading-6"
              >
                Sổ tay chung
              </h2>
            </div>

            {roomCode ? (
              <span className="inline-flex items-center gap-1 rounded-(--px-r-xs) border border-(--px-accent)/50 bg-(--px-hint-bg) px-2 py-0.5 text-[11px] font-semibold text-(--px-accent)">
                <Users className="h-3 w-3" />
                {saving ? "Đang đồng bộ..." : `Phòng ${roomCode}`}
              </span>
            ) : (
              <span className="text-[11px] text-(--px-sheet-ink)/60">
                {saving ? "Đang lưu..." : "Lưu trên máy"}
              </span>
            )}
          </div>

          <p className="mt-1.5 text-[11px] text-(--px-sheet-ink)/70">
            {roomCode
              ? "Ghi chú ở đây được đồng bộ realtime cho mọi thành viên trong phòng."
              : "Ghi chép manh mối và suy luận của bạn trong vụ án."}
          </p>

          <textarea
            value={content}
            onChange={(e) => handleChange(e.target.value)}
            onBlur={() => flushNote(latestRef.current)}
            rows={10}
            placeholder="Ghi chú manh mối, mốc thời gian, nghi vấn..."
            autoComplete="off"
            className="mt-3 min-h-[220px] w-full flex-1 resize-y rounded-(--px-r) border border-(--px-field-line) bg-(--px-field) px-3.5 py-2.5 text-[13px] leading-[22px] text-(--px-field-ink) outline-none placeholder:text-(--px-field-muted) focus-visible:ring-2 focus-visible:ring-(--px-accent)"
          />
        </div>

        <button
          type="button"
          onClick={handleClose}
          className="absolute bottom-0 left-1/2 min-h-11 -translate-x-1/2 rounded-(--px-r) border-2 border-(--px-close-line) bg-(--px-close-bg) px-5 py-2 text-sm font-semibold text-(--px-cream)"
        >
          Đóng
        </button>
      </div>
    </div>
  );
}
