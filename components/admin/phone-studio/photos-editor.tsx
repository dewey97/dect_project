"use client";

import React, { useState, useEffect, useTransition } from "react";
import {
  Image as ImageIcon,
  Trash2,
  Pencil,
  Check,
  X,
  Upload,
  Key,
  Calendar,
  CheckCircle,
  AlertCircle,
} from "lucide-react";
import type { DbPhonePhoto } from "@/lib/types/database";
import {
  upsertPhonePhoto,
  deletePhonePhoto,
  uploadPhoneAsset,
} from "@/lib/actions/phone-actions";

interface PhotosEditorProps {
  caseId: string;
  initialPhotos: DbPhonePhoto[];
  onPhotosChange: (photos: DbPhonePhoto[]) => void;
  onBusyChange?: (busy: boolean) => void;
}

export function PhotosEditor({
  caseId,
  initialPhotos,
  onPhotosChange,
  onBusyChange,
}: PhotosEditorProps) {
  const [photos, setPhotos] = useState<DbPhonePhoto[]>(initialPhotos);
  const [isPending, startTransition] = useTransition();
  const [statusMsg, setStatusMsg] = useState<{
    type: "idle" | "success" | "error";
    text?: string;
  }>({ type: "idle" });

  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    onBusyChange?.(isPending || isUploading);
  }, [isPending, isUploading, onBusyChange]);

  // New photo manual form
  const [newUrl, setNewUrl] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newDate, setNewDate] = useState("2023-07-23 18:30");
  const [newLocation, setNewLocation] = useState("");
  const [newIsEvidence, setNewIsEvidence] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setNewUrl("");
    setNewLabel("");
    setNewCode("");
    setNewDesc("");
    setNewLocation("");
    setNewIsEvidence(false);
  };

  const handleEditPhoto = (p: DbPhonePhoto) => {
    setEditingId(p.id);
    setNewUrl(p.image_url || "");
    setNewLabel(p.label || "");
    setNewCode(p.photo_code || "");
    setNewDesc(p.description || "");
    setNewDate(p.taken_at || "");
    const loc = p.exif_json?.location;
    setNewLocation(typeof loc === "string" ? loc : "");
    setNewIsEvidence(Boolean(p.is_evidence));
    document
      .getElementById("photo-edit-form")
      ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const [isReplacing, setIsReplacing] = useState(false);
  const handleReplaceImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsReplacing(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "photos");
      formData.append("caseSlug", caseId);
      const res = await uploadPhoneAsset(formData);
      if (res.success && res.data?.url) setNewUrl(res.data.url);
      else
        setStatusMsg({ type: "error", text: res.error || "Lỗi tải ảnh lên." });
    } finally {
      setIsReplacing(false);
      e.target.value = "";
    }
  };

  const handleBatchUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsUploading(true);
    let successCount = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("folder", "photos");
        formData.append("caseSlug", caseId);

        const res = await uploadPhoneAsset(formData);
        if (res.success && res.data?.url) {
          const nextSlot =
            photos.length + successCount > 0
              ? Math.max(...photos.map((p) => p.slot_index), 0) +
                successCount +
                1
              : successCount;

          const baseName = file.name.replace(/\.[^/.]+$/, "");
          const saveRes = await upsertPhonePhoto({
            case_slug: caseId,
            image_url: res.data.url,
            label: baseName,
            photo_code: `p-${Date.now().toString(36).slice(-4)}-${i + 1}`,
            taken_at: new Date().toISOString().replace("T", " ").slice(0, 16),
            slot_index: nextSlot,
          });

          if (saveRes.success && saveRes.data) {
            setPhotos((prev) => [...prev, saveRes.data!]);
            successCount++;
          }
        }
      } catch (err) {
        console.error("Lỗi upload ảnh:", err);
      }
    }

    setIsUploading(false);
    setStatusMsg({
      type: "success",
      text: `Đã tải lên thành công ${successCount}/${files.length} ảnh.`,
    });
    setTimeout(() => setStatusMsg({ type: "idle" }), 4000);
  };

  const handleAddManualPhoto = () => {
    if (!editingId || !newUrl.trim()) return;

    const editing = editingId
      ? photos.find((p) => p.id === editingId)
      : undefined;
    const nextSlot = editing
      ? editing.slot_index
      : photos.length > 0
        ? Math.max(...photos.map((p) => p.slot_index)) + 1
        : 0;

    startTransition(async () => {
      const res = await upsertPhonePhoto({
        ...(editing ? { id: editing.id } : {}),
        case_slug: caseId,
        image_url: newUrl.trim(),
        label: newLabel.trim() || "Ảnh hiện trường",
        photo_code: newCode.trim() || null,
        description: newDesc.trim() || null,
        taken_at: newDate.trim() || null,
        exif_json: newLocation.trim()
          ? { ...(editing?.exif_json || {}), location: newLocation.trim() }
          : editing?.exif_json
            ? Object.fromEntries(
                Object.entries(editing.exif_json).filter(
                  ([k]) => k !== "location",
                ),
              )
            : null,
        is_evidence: newIsEvidence,
        slot_index: nextSlot,
      });

      if (res.success && res.data) {
        const saved = res.data;
        const updated = editing
          ? photos.map((p) => (p.id === editing.id ? saved : p))
          : [...photos, saved];
        setPhotos(updated);
        onPhotosChange(updated);
        resetForm();
        setStatusMsg({
          type: "success",
          text: editing ? "Đã lưu ảnh." : "Đã thêm ảnh vào bộ sưu tập.",
        });
        setTimeout(() => setStatusMsg({ type: "idle" }), 3000);
      } else {
        setStatusMsg({
          type: "error",
          text: res.error || "Không thể thêm ảnh.",
        });
      }
    });
  };

  const handleDeletePhoto = (id: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa ảnh này khỏi bộ sưu tập?")) return;

    const filtered = photos.filter((p) => p.id !== id);
    setPhotos(filtered);
    onPhotosChange(filtered);

    startTransition(async () => {
      const res = await deletePhonePhoto(id);
      if (!res.success) {
        setStatusMsg({ type: "error", text: res.error || "Lỗi xóa ảnh." });
      }
    });
  };

  const handleToggleEvidence = (p: DbPhonePhoto) => {
    const updated = { ...p, is_evidence: !p.is_evidence };
    const nextList = photos.map((item) => (item.id === p.id ? updated : item));
    setPhotos(nextList);
    onPhotosChange(nextList);

    startTransition(async () => {
      const res = await upsertPhonePhoto({
        id: p.id,
        case_slug: caseId,
        label: p.label,
        image_url: p.image_url,
        is_evidence: !p.is_evidence,
      });
      if (!res.success) {
        setStatusMsg({ type: "error", text: res.error || "Lỗi cập nhật ảnh." });
      }
    });
  };

  return (
    <div className="space-y-4 text-sm">
      {/* Header */}
      <div className="sticky -top-4 z-10 -mx-4 px-4 py-2 -mt-2 bg-zinc-950/95 backdrop-blur-sm border-b border-zinc-800/70 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
            <ImageIcon className="size-4 text-sky-400" />
            Photos
          </h2>
        </div>

        {/* Batch Upload Button */}
        <label className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium text-xs transition-colors cursor-pointer">
          <Upload className="size-3.5" />
          {isUploading ? "Đang nhập ảnh..." : "Nhập ảnh vào điện thoại"}
          <input
            type="file"
            multiple
            accept="image/*"
            className="hidden"
            onChange={handleBatchUpload}
            disabled={isUploading}
          />
        </label>
      </div>

      {statusMsg.type === "success" && (
        <div className="text-emerald-400 text-xs flex items-center gap-1.5">
          <CheckCircle className="size-4 shrink-0" />
          <span>{statusMsg.text}</span>
        </div>
      )}
      {statusMsg.type === "error" && (
        <div className="text-red-400 text-xs flex items-center gap-1.5">
          <AlertCircle className="size-4 shrink-0" />
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Gallery Grid */}
      <div className="space-y-3 pb-5 border-b border-zinc-800/70">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Bộ sưu tập ({photos.length} ảnh)
          </h3>
        </div>

        {photos.length === 0 ? (
          <div className="p-10 text-center text-zinc-500 text-xs rounded-xl bg-zinc-900/40">
            Chưa có ảnh nào trong máy. Bấm "Nhập ảnh vào điện thoại" để thêm.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {photos.map((p) => (
              <div
                key={p.id}
                className={`group relative rounded-lg overflow-hidden bg-zinc-900 transition-all ${
                  p.is_evidence ? "ring-2 ring-amber-500/50" : ""
                }`}
              >
                {/* Photo Image Aspect 4:3 */}
                <div className="aspect-4/3 w-full bg-black relative overflow-hidden">
                  <img
                    src={p.image_url}
                    alt={p.label || "Photo"}
                    className="w-full h-full object-cover transition-transform group-hover:scale-105 duration-200"
                  />

                  {/* Evidence Badge */}
                  {p.is_evidence && (
                    <div className="absolute top-1.5 left-1.5 bg-amber-500/90 text-black text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5 shadow-sm">
                      <Key className="size-2.5" /> CHỨNG CỨ
                    </div>
                  )}

                  {/* Actions Overlay */}
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleEvidence(p)}
                      className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                        p.is_evidence
                          ? "bg-amber-500 text-black"
                          : "bg-white/20 text-white hover:bg-white/40"
                      }`}
                      title={
                        p.is_evidence
                          ? "Bỏ đánh dấu chứng cứ"
                          : "Gắn thẻ Chứng cứ phá án"
                      }
                    >
                      <Key className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditPhoto(p)}
                      className="p-1.5 rounded-full bg-white/20 text-white hover:bg-white/40 cursor-pointer transition-colors"
                      title="Sửa ảnh"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePhoto(p.id)}
                      className="p-1.5 rounded-full bg-red-600/80 text-white hover:bg-red-500 cursor-pointer transition-colors"
                      title="Xóa ảnh"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>

                {/* Caption Footer */}
                <div className="p-2 space-y-0.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-zinc-200 truncate">
                    <span>{p.label || "Không có tên"}</span>
                  </div>
                  {p.photo_code && (
                    <span className="tabular-nums text-[10px] text-zinc-500">
                      [{p.photo_code}]
                    </span>
                  )}
                  {p.taken_at && (
                    <div className="flex items-center gap-1 text-[10px] text-zinc-500 tabular-nums">
                      <Calendar className="size-2.5" />
                      <span>{p.taken_at}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Manual Add Photo Box */}
      {editingId && (
        <div
          id="photo-edit-form"
          className="space-y-3 pb-5 border-b border-zinc-800/70"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-zinc-300">Sửa ảnh</h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                <X className="size-3.5" /> Hủy sửa
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <span className="block text-[11px] text-zinc-500 mb-1">Ảnh</span>
              <div className="flex items-center gap-2">
                {newUrl && (
                  <img
                    src={newUrl}
                    alt=""
                    className="size-9 rounded object-cover bg-black"
                  />
                )}
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs cursor-pointer">
                  <Upload className="size-3.5" />
                  {isReplacing ? "Đang tải..." : "Đổi ảnh"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={isReplacing}
                    onChange={handleReplaceImage}
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-zinc-500 mb-1">
                Tiêu đề ảnh (Label)
              </label>
              <input
                type="text"
                placeholder="VD: Chụp tại quán cà phê..."
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-zinc-900 rounded-lg text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-sky-500/60"
              />
            </div>

            <div>
              <label className="block text-[11px] text-zinc-500 mb-1">
                Mã ảnh (Photo Code)
              </label>
              <input
                type="text"
                placeholder="VD: c0-p01..."
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-zinc-900 rounded-lg text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-sky-500/60 tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-[11px] text-zinc-500 mb-1">
                Thời điểm chụp (Date Taken)
              </label>
              <input
                type="text"
                placeholder="2023-07-23 18:30"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-zinc-900 rounded-lg text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-sky-500/60 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] text-zinc-500 mb-1">
                Địa điểm chụp (Location)
              </label>
              <input
                type="text"
                placeholder="VD: Cảng Bạch Đằng..."
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-zinc-900 rounded-lg text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-sky-500/60"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-xs text-amber-300 cursor-pointer">
              <input
                type="checkbox"
                checked={newIsEvidence}
                onChange={(e) => setNewIsEvidence(e.target.checked)}
                className="accent-amber-400 rounded"
              />
              <Key className="size-3.5 text-amber-400" />
              Đánh dấu là Chứng cứ phá án
            </label>

            <button
              type="button"
              onClick={handleAddManualPhoto}
              disabled={isPending || !newUrl.trim()}
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-medium text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="size-4" /> Lưu ảnh
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
