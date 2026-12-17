"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  MessageSquare,
  Plus,
  Trash2,
  GripVertical,
  ClipboardPaste,
  Upload,
  Type,
  Image as ImageIcon,
  Music,
} from "lucide-react";
import type { DraftMessageItem } from "./messages-editor";
import { effectiveTimestamps } from "@/lib/phone/message-time";
import { normalizeAudioUrl } from "@/lib/utils";

export interface MessagesThreadPanelProps {
  activeThreadKey: string;
  threadName: string;
  setThreadName: React.Dispatch<React.SetStateAction<string>>;
  setHasUnsavedChanges: React.Dispatch<React.SetStateAction<boolean>>;
  threadPhone: string;
  setThreadPhone: React.Dispatch<React.SetStateAction<string>>;
  setIsPasteModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleAddRow: () => void;
  draftMessages: DraftMessageItem[];
  handleMoveRow: (index: number, direction: "up" | "down") => void;
  handleReorderRow: (from: number, to: number) => void;
  handleInsertRow: (at: number) => void;
  handleUpdateRow: (
    index: number,
    field: keyof DraftMessageItem,
    value: unknown,
  ) => void;
  handleUploadAttachment: (
    e: React.ChangeEvent<HTMLInputElement>,
    index: number,
  ) => Promise<void>;
  handleDeleteRow: (index: number) => void;
  handleDeleteThread: () => void;
}

type ContentKind = "text" | "image" | "audio";

const KINDS: { value: ContentKind; label: string; icon: typeof Type }[] = [
  { value: "text", label: "Chữ", icon: Type },
  { value: "image", label: "Ảnh", icon: ImageIcon },
  { value: "audio", label: "Âm thanh", icon: Music },
];

function kindOf(msg: DraftMessageItem): ContentKind {
  if (msg.attachment_type === "audio") return "audio";
  if (msg.attachment_type === "image" || msg.attachment_type === "video")
    return "image";
  return "text";
}

// Borderless field: shows a surface only on hover/focus.
const fieldClass =
  "bg-transparent rounded px-1.5 py-1 text-zinc-100 placeholder:text-zinc-600 hover:bg-zinc-800/60 focus:bg-zinc-800 focus:outline-none focus:ring-1 focus:ring-sky-500/60";

export function MessagesThreadPanel({
  activeThreadKey,
  threadName,
  setThreadName,
  setHasUnsavedChanges,
  threadPhone,
  setThreadPhone,
  setIsPasteModalOpen,
  handleAddRow,
  draftMessages,
  handleMoveRow,
  handleReorderRow,
  handleInsertRow,
  handleUpdateRow,
  handleUploadAttachment,
  handleDeleteRow,
  handleDeleteThread,
}: MessagesThreadPanelProps) {
  // Drag state: a row only becomes draggable while its grip is pressed,
  // so selecting text inside the textarea still works.
  const [armedRow, setArmedRow] = useState<number | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);

  const resetDrag = () => {
    setArmedRow(null);
    setDragFrom(null);
    setDropAt(null);
  };

  const commitDrop = () => {
    if (dragFrom !== null && dropAt !== null) {
      handleReorderRow(dragFrom, dropAt > dragFrom ? dropAt - 1 : dropAt);
    }
    resetDrag();
  };

  if (!activeThreadKey) {
    return (
      <div className="min-w-0 flex flex-col items-center justify-center text-zinc-500 p-8 text-center">
        <MessageSquare className="size-7 mb-2 opacity-40" />
        <p className="text-xs">Chọn hoặc tạo một hội thoại.</p>
      </div>
    );
  }

  const setKind = (idx: number, kind: ContentKind) => {
    if (kind === "text") {
      handleUpdateRow(idx, "attachment_type", null);
      handleUpdateRow(idx, "attachment_url", null);
      handleUpdateRow(idx, "attachment_duration", null);
      return;
    }
    if (kindOf(draftMessages[idx]) !== kind) {
      handleUpdateRow(idx, "body", "");
      handleUpdateRow(idx, "attachment_type", kind);
      handleUpdateRow(idx, "attachment_url", null);
      handleUpdateRow(idx, "attachment_duration", null);
    }
  };

  // Space between rows: drop target while dragging, "insert row" button otherwise.
  // What a blank time cell resolves to (time of the nearest message above).
  const inheritedTimes = effectiveTimestamps(
    draftMessages.map((m) => m.timestamp),
  );

  const renderGap = (index: number) => {
    const dragging = dragFrom !== null;
    const isDropTarget =
      dragging &&
      dropAt === index &&
      index !== dragFrom &&
      index !== dragFrom + 1;
    return (
      <div
        className="group/gap relative h-2 flex items-center"
        onDragOver={(e) => {
          if (!dragging) return;
          e.preventDefault();
          setDropAt(index);
        }}
        onDrop={(e) => {
          e.preventDefault();
          commitDrop();
        }}
      >
        <div
          className={`h-0.5 w-full rounded-full ${
            isDropTarget
              ? "bg-sky-500"
              : dragging
                ? "bg-transparent"
                : "bg-transparent group-hover/gap:bg-zinc-700/70"
          }`}
        />
        {!dragging && (
          <button
            type="button"
            onClick={() => handleInsertRow(index)}
            aria-label="Chèn dòng ở đây"
            title="Chèn dòng ở đây"
            className="absolute left-1/2 -translate-x-1/2 size-4 rounded-full bg-zinc-800 text-zinc-300 hover:bg-sky-600 hover:text-white flex items-center justify-center opacity-0 group-hover/gap:opacity-100 focus:opacity-100 cursor-pointer"
          >
            <Plus className="size-3" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="min-w-0 flex flex-col h-full min-h-0">
      {/* Thread info + actions */}
      <div className="flex flex-wrap items-center gap-2 pb-2 shrink-0">
        <input
          type="text"
          value={threadName}
          onChange={(e) => {
            setThreadName(e.target.value);
            setHasUnsavedChanges(true);
          }}
          placeholder="Tên"
          aria-label="Tên người trò chuyện"
          size={Math.max(threadName.length, 6)}
          className={`${fieldClass} text-sm font-semibold max-w-[16rem]`}
        />
        <input
          type="text"
          value={threadPhone}
          onChange={(e) => {
            setThreadPhone(e.target.value);
            setHasUnsavedChanges(true);
          }}
          placeholder="Số điện thoại"
          aria-label="Số điện thoại"
          size={Math.max(threadPhone.length, 12)}
          className={`${fieldClass} text-xs font-mono text-zinc-400 max-w-[11rem]`}
        />

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsPasteModalOpen(true)}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 text-xs cursor-pointer"
          >
            <ClipboardPaste className="size-3.5" />
            Dán kịch bản
          </button>
          <button
            type="button"
            onClick={handleAddRow}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-sky-300 hover:bg-sky-950/60 text-xs font-medium cursor-pointer"
          >
            <Plus className="size-3.5" />
            Thêm dòng
          </button>
          <button
            type="button"
            onClick={handleDeleteThread}
            title="Xóa hội thoại"
            aria-label="Xóa hội thoại"
            className="p-1.5 rounded-md text-zinc-500 hover:text-red-400 hover:bg-red-950/40 cursor-pointer"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div
        data-undo-scope
        className="flex-1 min-h-0 overflow-y-auto -mx-1 px-1"
      >
        {draftMessages.length === 0 ? (
          <p className="py-8 text-center text-zinc-500 text-xs">
            Chưa có tin nhắn. Bấm &quot;Thêm dòng&quot; hoặc &quot;Dán kịch
            bản&quot;.
          </p>
        ) : (
          draftMessages.map((msg, idx) => {
            const isSent = msg.role === "sent";
            const kind = kindOf(msg);

            return (
              <React.Fragment key={msg.clientKey || idx}>
                {renderGap(idx)}
                <div
                  draggable={armedRow === idx}
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", String(idx));
                    setDragFrom(idx);
                  }}
                  onDragOver={(e) => {
                    if (dragFrom === null) return;
                    e.preventDefault();
                    const rect = e.currentTarget.getBoundingClientRect();
                    const lowerHalf = e.clientY > rect.top + rect.height / 2;
                    setDropAt(lowerHalf ? idx + 1 : idx);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    commitDrop();
                  }}
                  onDragEnd={resetDrag}
                  className={`group grid grid-cols-[14px_7.5rem_auto_minmax(0,1fr)_auto_auto] items-start gap-1.5 py-1 rounded-md hover:bg-zinc-900/60 ${
                    dragFrom === idx ? "opacity-40" : ""
                  }`}
                >
                  {/* Drag handle (arrow keys also move the row) */}
                  <button
                    type="button"
                    onPointerDown={() => setArmedRow(idx)}
                    onPointerUp={() => setArmedRow(null)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowUp" && idx > 0) {
                        e.preventDefault();
                        handleMoveRow(idx, "up");
                      } else if (
                        e.key === "ArrowDown" &&
                        idx < draftMessages.length - 1
                      ) {
                        e.preventDefault();
                        handleMoveRow(idx, "down");
                      }
                    }}
                    aria-label="Kéo để đổi thứ tự (hoặc phím mũi tên lên/xuống)"
                    title="Kéo để đổi thứ tự"
                    className="mt-1 text-zinc-600 hover:text-zinc-300 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 focus:opacity-100"
                  >
                    <GripVertical className="size-3.5" />
                  </button>

                  {/* Time */}
                  <input
                    type="text"
                    value={msg.timestamp || ""}
                    onChange={(e) =>
                      handleUpdateRow(idx, "timestamp", e.target.value)
                    }
                    placeholder={
                      idx > 0 && inheritedTimes[idx - 1]
                        ? `↳ ${inheritedTimes[idx - 1]}`
                        : "Thiếu giờ"
                    }
                    title="Để trống = cùng giờ tin phía trên; giờ chung hiện dưới tin cuối của cụm"
                    aria-label="Giờ"
                    className={`${fieldClass} w-full text-[11px] font-mono text-zinc-400 ${
                      !msg.timestamp?.trim() &&
                      !(idx > 0 && inheritedTimes[idx - 1])
                        ? "placeholder:text-amber-500/80"
                        : ""
                    }`}
                  />

                  {/* Role */}
                  <div className="flex rounded-md bg-zinc-800/70 p-0.5 mt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        handleUpdateRow(idx, "role", "sent");
                        handleUpdateRow(idx, "sender", "Nạn nhân");
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                        isSent
                          ? "bg-blue-600 text-white"
                          : "text-zinc-500 hover:text-zinc-200"
                      }`}
                    >
                      Gửi
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleUpdateRow(idx, "role", "received");
                        if (!msg.sender || msg.sender === "Nạn nhân") {
                          handleUpdateRow(idx, "sender", threadName);
                        }
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                        !isSent
                          ? "bg-emerald-600 text-white"
                          : "text-zinc-500 hover:text-zinc-200"
                      }`}
                    >
                      Nhận
                    </button>
                  </div>

                  {/* Content: text or upload */}
                  <div className="min-w-0">
                    {kind === "text" ? (
                      <AutoResizeTextarea
                        value={msg.body || ""}
                        onChange={(val) => handleUpdateRow(idx, "body", val)}
                        placeholder="Nội dung..."
                        aria-label="Nội dung tin nhắn"
                        className={`${fieldClass} block w-full text-xs leading-relaxed resize-none overflow-hidden`}
                      />
                    ) : (
                      <div className="flex items-center gap-2 px-1.5 py-1 text-xs">
                        <label className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer shrink-0">
                          <Upload className="size-3.5 text-sky-400" />
                          {msg.attachment_url ? "Đổi file" : "Tải lên"}
                          <input
                            type="file"
                            className="hidden"
                            accept={kind === "audio" ? "audio/*" : "image/*"}
                            onChange={(e) => handleUploadAttachment(e, idx)}
                          />
                        </label>
                        {kind === "image" && msg.attachment_url && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={msg.attachment_url}
                            alt=""
                            className="h-9 w-9 shrink-0 rounded object-cover bg-zinc-800"
                          />
                        )}
                        {kind === "audio" && (
                          <AudioDurationScanner
                            url={msg.attachment_url}
                            duration={msg.attachment_duration}
                            onDetected={(dur) =>
                              handleUpdateRow(idx, "attachment_duration", dur)
                            }
                          />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Content type */}
                  <div
                    role="radiogroup"
                    aria-label="Loại nội dung"
                    className="flex items-center rounded-md bg-zinc-800/50 p-0.5 mt-0.5"
                  >
                    {KINDS.map(({ value, label, icon: Icon }) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={kind === value}
                        aria-label={label}
                        title={label}
                        onClick={() => setKind(idx, value)}
                        className={`p-1 rounded cursor-pointer ${
                          kind === value
                            ? "bg-zinc-700 text-sky-300"
                            : "text-zinc-600 hover:text-zinc-300"
                        }`}
                      >
                        <Icon className="size-3.5" />
                      </button>
                    ))}
                  </div>

                  {/* Delete */}
                  <button
                    type="button"
                    onClick={() => handleDeleteRow(idx)}
                    className="mt-0.5 p-1 rounded text-zinc-500 hover:text-red-400 hover:bg-zinc-800 cursor-pointer opacity-0 group-hover:opacity-100 focus:opacity-100"
                    aria-label="Xóa dòng"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </React.Fragment>
            );
          })
        )}
        {draftMessages.length > 0 && renderGap(draftMessages.length)}
      </div>
    </div>
  );
}

function AutoResizeTextarea({
  value,
  onChange,
  placeholder,
  className,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className={className}
    />
  );
}

function formatAudioSeconds(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

function AudioDurationScanner({
  url,
  duration,
  onDetected,
}: {
  url: string | null | undefined;
  duration: string | null | undefined;
  onDetected: (formatted: string) => void;
}) {
  const [scanning, setScanning] = useState(false);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;

  useEffect(() => {
    const trimmed = url?.trim();
    if (!trimmed) {
      setScanning(false);
      return;
    }

    const src = normalizeAudioUrl(trimmed);
    if (!src) return;

    let cancelled = false;
    setScanning(true);

    const audio = new Audio();
    audio.preload = "metadata";

    const handleLoaded = () => {
      if (cancelled) return;
      setScanning(false);
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        const formatted = formatAudioSeconds(audio.duration);
        if (formatted !== duration) {
          onDetectedRef.current(formatted);
        }
      }
    };

    const handleError = () => {
      if (!cancelled) setScanning(false);
    };

    audio.addEventListener("loadedmetadata", handleLoaded);
    audio.addEventListener("error", handleError);
    audio.src = src;

    return () => {
      cancelled = true;
      audio.removeEventListener("loadedmetadata", handleLoaded);
      audio.removeEventListener("error", handleError);
      audio.src = "";
    };
  }, [url, duration]);

  return (
    <span
      title="Thời lượng quét thực tế từ file âm thanh"
      className="shrink-0 rounded bg-zinc-800/70 px-1.5 py-0.5 text-[11px] font-mono text-zinc-400"
    >
      {scanning ? "Đang quét..." : duration || "--:--"}
    </span>
  );
}
