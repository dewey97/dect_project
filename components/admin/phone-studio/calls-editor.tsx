"use client";

import React, { useState, useEffect, useTransition } from "react";
import {
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  Plus,
  Trash2,
  Upload,
  AlertCircle,
  Music,
  Pencil,
  X,
  Check,
} from "lucide-react";
import {
  CALL_TYPE_DB,
  normalizeCallType,
  type CallKind,
} from "@/lib/phone/call-type";
import type { DbPhoneCall } from "@/lib/types/database";
import {
  upsertPhoneCall,
  deletePhoneCall,
  uploadPhoneAsset,
} from "@/lib/actions/phone-actions";

interface CallsEditorProps {
  caseId: string;
  initialCalls: DbPhoneCall[];
  onCallsChange: (calls: DbPhoneCall[]) => void;
  onBusyChange?: (busy: boolean) => void;
}

type CallType = CallKind;

const inputClass =
  "w-full px-2.5 py-1.5 bg-zinc-900 rounded-lg text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-sky-500/60";

const CALL_TYPES: { value: CallType; label: string }[] = [
  { value: "missed", label: "Nhỡ" },
  { value: "incoming", label: "Đến" },
  { value: "outgoing", label: "Đi" },
];

function CallIcon({ type: raw }: { type: string }) {
  const type = normalizeCallType(raw);
  if (type === "incoming")
    return <PhoneIncoming className="size-4 text-emerald-400" />;
  if (type === "outgoing")
    return <PhoneOutgoing className="size-4 text-sky-400" />;
  return <PhoneMissed className="size-4 text-red-400" />;
}

export function CallsEditor({
  caseId,
  initialCalls,
  onCallsChange,
  onBusyChange,
}: CallsEditorProps) {
  const [calls, setCalls] = useState<DbPhoneCall[]>(initialCalls);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onBusyChange?.(isPending);
  }, [isPending, onBusyChange]);

  const [contactName, setContactName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [callType, setCallType] = useState<CallType>("missed");
  const [timestamp, setTimestamp] = useState("21:14");
  const [duration, setDuration] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setContactName("");
    setPhoneNumber("");
    setDuration("");
    setAudioUrl("");
  };

  const handleEditCall = (c: DbPhoneCall) => {
    setEditingId(c.id);
    setContactName(c.contact_name || "");
    setPhoneNumber(c.phone_number || "");
    setCallType(normalizeCallType(c.call_type));
    setTimestamp(c.timestamp || "");
    setDuration(c.duration || "");
    setAudioUrl(c.audio_url || "");
  };

  const handleAddCall = () => {
    if (!contactName.trim()) return;

    const editing = editingId ? calls.find((c) => c.id === editingId) : null;
    const nextSlot = editing
      ? editing.slot_index
      : calls.length > 0
        ? Math.max(...calls.map((c) => c.slot_index)) + 1
        : 0;

    startTransition(async () => {
      setError(null);
      const res = await upsertPhoneCall({
        ...(editing ? { id: editing.id } : {}),
        case_slug: caseId,
        contact_name: contactName.trim(),
        phone_number: phoneNumber.trim() || null,
        call_type: CALL_TYPE_DB[callType],
        timestamp: timestamp.trim() || null,
        duration: callType === "missed" ? null : duration.trim() || null,
        audio_url: audioUrl.trim() || null,
        slot_index: nextSlot,
      });

      if (res.success && res.data) {
        const saved = res.data;
        const updated = editing
          ? calls.map((c) => (c.id === editing.id ? saved : c))
          : [...calls, saved];
        setCalls(updated);
        onCallsChange(updated);
        resetForm();
      } else {
        setError(res.error || "Không lưu được cuộc gọi.");
      }
    });
  };

  const handleDeleteCall = (id: string) => {
    if (!confirm("Xóa cuộc gọi này?")) return;
    if (editingId === id) resetForm();

    const filtered = calls.filter((c) => c.id !== id);
    setCalls(filtered);
    onCallsChange(filtered);

    startTransition(async () => {
      const res = await deletePhoneCall(id);
      if (!res.success) setError(res.error || "Lỗi xóa cuộc gọi.");
    });
  };

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "audio");
      formData.append("caseSlug", caseId);

      const res = await uploadPhoneAsset(formData);
      if (res.success && res.data?.url) {
        setAudioUrl(res.data.url);
      } else {
        setError(res.error || "Lỗi tải file ghi âm.");
      }
    } catch (err: unknown) {
      setError(
        "Lỗi tải lên: " + (err instanceof Error ? err.message : String(err)),
      );
    }
  };

  return (
    <div className="space-y-3 text-sm">
      {/* Add form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAddCall();
        }}
        className="sticky -top-4 z-10 -mx-4 -mt-4 px-4 pt-4 pb-3 bg-zinc-950/95 backdrop-blur-sm space-y-2 border-b border-zinc-800/70"
      >
        <div className="flex items-center justify-end gap-2">
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-2 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 flex items-center gap-1 cursor-pointer"
            >
              <X className="size-3.5" /> Hủy sửa
            </button>
          )}
          <button
            type="submit"
            disabled={isPending || !contactName.trim()}
            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-medium text-xs flex items-center gap-1.5 cursor-pointer"
          >
            {editingId ? (
              <>
                <Check className="size-3.5" /> Lưu cuộc gọi
              </>
            ) : (
              <>
                <Plus className="size-3.5" /> Thêm cuộc gọi
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input
            type="text"
            placeholder="Tên liên hệ"
            aria-label="Tên liên hệ"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            className={inputClass}
          />
          <input
            type="text"
            placeholder="Số điện thoại"
            aria-label="Số điện thoại"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
          <div
            role="radiogroup"
            aria-label="Loại cuộc gọi"
            className="flex rounded-lg bg-zinc-900 p-0.5"
          >
            {CALL_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={callType === t.value}
                onClick={() => setCallType(t.value)}
                className={`flex-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                  callType === t.value
                    ? "bg-zinc-700 text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder="Thời điểm (24/07/2016 21:14)"
            aria-label="Giờ gọi"
            value={timestamp}
            onChange={(e) => setTimestamp(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
          {callType !== "missed" && (
            <input
              type="text"
              placeholder="Thời lượng (01:24)"
              aria-label="Thời lượng"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          )}
          <label className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs flex items-center justify-center gap-1.5 cursor-pointer">
            <Upload className="size-3.5" />
            {audioUrl ? "Đã có ghi âm" : "Ghi âm (tùy chọn)"}
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={handleAudioUpload}
            />
          </label>
        </div>
      </form>

      {error && (
        <div className="text-red-400 text-xs flex items-center gap-1.5">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* List */}
      <div className="divide-y divide-zinc-800/60">
        {calls.length === 0 ? (
          <div className="p-6 text-center text-zinc-500 text-xs">
            Chưa có cuộc gọi nào.
          </div>
        ) : (
          calls.map((c) => (
            <div
              key={c.id}
              className={`group px-3 py-2 flex items-center justify-between gap-3 hover:bg-zinc-800/40 transition-colors ${
                editingId === c.id ? "bg-sky-950/30" : ""
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <CallIcon type={c.call_type} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-semibold truncate ${
                        normalizeCallType(c.call_type) === "missed"
                          ? "text-red-400"
                          : "text-zinc-100"
                      }`}
                    >
                      {c.contact_name}
                    </span>
                    {c.phone_number && (
                      <span className="text-[11px] tabular-nums text-zinc-500 truncate">
                        {c.phone_number}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] tabular-nums text-zinc-400 mt-0.5">
                    <span>{c.timestamp || "—"}</span>
                    {c.duration && <span>· {c.duration}</span>}
                    {c.audio_url && (
                      <span className="flex items-center gap-0.5 text-sky-400">
                        <Music className="size-3" /> Ghi âm
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => handleEditCall(c)}
                  className="p-1.5 text-zinc-500 hover:text-sky-400 hover:bg-zinc-800 rounded transition-colors cursor-pointer"
                  aria-label={`Sửa cuộc gọi ${c.contact_name}`}
                >
                  <Pencil className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteCall(c.id)}
                  className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-zinc-800 rounded transition-colors cursor-pointer"
                  aria-label={`Xóa cuộc gọi ${c.contact_name}`}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
