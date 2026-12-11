"use client";

import React, { useState, useEffect, useTransition } from "react";
import {
  Phone,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  Plus,
  Trash2,
  Upload,
  AlertCircle,
  Music,
} from "lucide-react";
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

type CallType = "incoming" | "outgoing" | "missed";

const inputClass =
  "w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-sky-500";

const CALL_TYPES: { value: CallType; label: string }[] = [
  { value: "missed", label: "Nhỡ" },
  { value: "incoming", label: "Đến" },
  { value: "outgoing", label: "Đi" },
];

function CallIcon({ type }: { type: string }) {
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

  const handleAddCall = () => {
    if (!contactName.trim()) return;

    const nextSlot =
      calls.length > 0 ? Math.max(...calls.map((c) => c.slot_index)) + 1 : 0;

    startTransition(async () => {
      setError(null);
      const res = await upsertPhoneCall({
        case_slug: caseId,
        contact_name: contactName.trim(),
        phone_number: phoneNumber.trim() || null,
        call_type: callType,
        timestamp: timestamp.trim() || null,
        duration: callType === "missed" ? null : duration.trim() || null,
        audio_url: audioUrl.trim() || null,
        is_key_clue: false,
        clue_title: null,
        clue_analysis: null,
        slot_index: nextSlot,
      });

      if (res.success && res.data) {
        const updated = [...calls, res.data];
        setCalls(updated);
        onCallsChange(updated);
        setContactName("");
        setPhoneNumber("");
        setDuration("");
        setAudioUrl("");
      } else {
        setError(res.error || "Không thể thêm cuộc gọi.");
      }
    });
  };

  const handleDeleteCall = (id: string) => {
    if (!confirm("Xóa cuộc gọi này?")) return;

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
      <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
        <Phone className="size-4 text-emerald-400" />
        Calls
      </h2>

      {/* Add form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAddCall();
        }}
        className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3 space-y-2"
      >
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
            className={`${inputClass} font-mono`}
          />
          <div
            role="radiogroup"
            aria-label="Loại cuộc gọi"
            className="flex rounded-lg bg-zinc-950 border border-zinc-700 p-0.5"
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
            placeholder="Giờ (21:14)"
            aria-label="Giờ gọi"
            value={timestamp}
            onChange={(e) => setTimestamp(e.target.value)}
            className={`${inputClass} font-mono`}
          />
          {callType !== "missed" && (
            <input
              type="text"
              placeholder="Thời lượng (1 phút 24 giây)"
              aria-label="Thời lượng"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className={inputClass}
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
        <button
          type="submit"
          disabled={isPending || !contactName.trim()}
          className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-medium text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="size-3.5" /> Thêm cuộc gọi
        </button>
      </form>

      {error && (
        <div className="p-2.5 rounded-lg bg-red-950/60 border border-red-700/60 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* List */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden divide-y divide-zinc-800/80">
        {calls.length === 0 ? (
          <div className="p-6 text-center text-zinc-500 text-xs">
            Chưa có cuộc gọi nào.
          </div>
        ) : (
          calls.map((c) => (
            <div
              key={c.id}
              className="px-3 py-2 flex items-center justify-between gap-3 hover:bg-zinc-800/40 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <CallIcon type={c.call_type} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-semibold truncate ${
                        c.call_type === "missed"
                          ? "text-red-400"
                          : "text-zinc-100"
                      }`}
                    >
                      {c.contact_name}
                    </span>
                    {c.phone_number && (
                      <span className="font-mono text-[11px] text-zinc-500 truncate">
                        {c.phone_number}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-zinc-400 mt-0.5 font-mono">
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

              <button
                type="button"
                onClick={() => handleDeleteCall(c.id)}
                className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-zinc-800 rounded transition-colors cursor-pointer shrink-0"
                aria-label={`Xóa cuộc gọi ${c.contact_name}`}
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
