"use client";

import React, { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  Crosshair,
  ImageIcon,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import {
  saveReinvestigationHotspots,
  type ReinvestigateHotspotConfig,
} from "@/lib/actions/board-actions";
import { updateCase360Config } from "@/lib/actions/evidence-actions";
import type { DbCaseEvidence } from "@/lib/types/database";
import { Scene360Viewer } from "@/components/investigation/scene-360-viewer";
import { toast } from "@/components/ui/toast";
import { cn, normalizeImageUrl } from "@/lib/utils";

type Spot = ReinvestigateHotspotConfig;

const DEFAULT_SOUND = "sat_soat.mp3";
const inputCls =
  "h-8 w-full rounded border border-zinc-800 bg-zinc-950 px-2.5 text-xs text-zinc-200 focus:border-amber-500 focus:outline-none";
const labelCls = "space-y-1 text-[11px] font-medium text-zinc-400";

const clamp = (v: number) =>
  Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
const renumber = (list: Spot[]) => list.map((s, i) => ({ ...s, num: i + 1 }));

export function HotspotEditor({
  caseId,
  imageUrl,
  fallbackImageUrl,
  initialHotspots,
  evidence,
  onConfigSaved,
}: {
  caseId: string;
  imageUrl: string | null;
  fallbackImageUrl: string | null;
  initialHotspots: Spot[];
  evidence: DbCaseEvidence[];
  onConfigSaved?: () => void;
}) {
  const [spots, setSpots] = useState<Spot[]>(initialHotspots);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialHotspots[0]?.id ?? null,
  );
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading360, setUploading360] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingSound, setUploadingSound] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const dragIdRef = useRef<string | null>(null);
  const movedRef = useRef(false);

  const [flatImage, setFlatImage] = useState(imageUrl || fallbackImageUrl);
  const usingFallback = Boolean(imageUrl && flatImage !== imageUrl);
  const imgRef = useRef<HTMLImageElement>(null);
  const useFallback = () => {
    if (fallbackImageUrl && flatImage !== fallbackImageUrl)
      setFlatImage(fallbackImageUrl);
  };
  useEffect(() => {
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth === 0) useFallback();
  });
  const photos = evidence.filter(
    (e) => e.file_url && (e.kind === "photo" || e.kind === "image"),
  );

  const change = (next: Spot[]) => {
    setSpots(next);
    setDirty(true);
  };
  const update = (id: string, patch: Partial<Spot>) =>
    change(spots.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  const pointToPercent = (e: { clientX: number; clientY: number }) => {
    const rect = surfaceRef.current!.getBoundingClientRect();
    return {
      x: clamp(((e.clientX - rect.left) / rect.width) * 100),
      y: clamp(((e.clientY - rect.top) / rect.height) * 100),
    };
  };

  const addAt = (x: number, y: number) => {
    const spot: Spot = {
      id: `spot-${Date.now().toString(36)}`,
      num: spots.length + 1,
      title: `Điểm #${spots.length + 1}`,
      x,
      y,
      imageUrl: "",
      soundFile: DEFAULT_SOUND,
      soundCaption: "*Sột soạt...*",
    };
    change([...spots, spot]);
    setSelectedId(spot.id);
  };

  const remove = (id: string) => {
    change(renumber(spots.filter((s) => s.id !== id)));
    if (selectedId === id) setSelectedId(null);
  };

  const onSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (movedRef.current) {
      movedRef.current = false;
      return;
    }
    const { x, y } = pointToPercent(e);
    addAt(x, y);
  };
  const onMarkerDown = (e: PointerEvent, id: string) => {
    e.stopPropagation();
    dragIdRef.current = id;
    movedRef.current = false;
    setSelectedId(id);
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const onSurfaceMove = (e: PointerEvent) => {
    if (!dragIdRef.current) return;
    movedRef.current = true;
    update(dragIdRef.current, pointToPercent(e));
  };
  const onSurfaceUp = () => {
    dragIdRef.current = null;
    movedRef.current = false;
  };

  const pickEvidence = (id: string, code: string) => {
    const ev = photos.find((p) => p.code === code);
    if (!ev) {
      update(id, { photoId: undefined });
      return;
    }
    update(id, {
      photoId: ev.code,
      imageUrl: normalizeImageUrl(ev.file_url || ""),
      driveUrl: ev.file_url?.includes("drive.google.com")
        ? ev.file_url
        : undefined,
      title: ev.title || undefined,
    });
  };

  const handleUpload360 = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading360(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("caseId", caseId);
      formData.append("subfolder", "scene360");
      const resp = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const res = await resp.json();
      if (res.success && res.url) {
        const saveRes = await updateCase360Config(caseId, {
          scene_360_url: res.url,
        });
        if (saveRes.success) {
          setFlatImage(res.url);
          toast.success(`Tải lên ${file.name}`);
          onConfigSaved?.();
        } else {
          toast.error(saveRes.error || "Lưu cấu hình thất bại");
        }
      } else {
        toast.error(res.error || "Tải lên thất bại");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Lỗi tải tệp");
    } finally {
      setUploading360(false);
    }
  };

  const handleUploadImage = async (
    e: React.ChangeEvent<HTMLInputElement>,
    spotId: string,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("caseId", caseId);
      formData.append("subfolder", "hotspots");
      const resp = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const res = await resp.json();
      if (res.success && res.url) {
        update(spotId, { imageUrl: res.url });
        toast.success(`Tải ảnh ${file.name}`);
      } else {
        toast.error(res.error || "Tải ảnh thất bại");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Lỗi tải ảnh");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleUploadSound = async (
    e: React.ChangeEvent<HTMLInputElement>,
    spotId: string,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSound(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("caseId", caseId);
      formData.append("subfolder", "audio");
      const resp = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const res = await resp.json();
      if (res.success && res.url) {
        update(spotId, { soundFile: res.url });
        toast.success(`Tải âm thanh ${file.name}`);
      } else {
        toast.error(res.error || "Tải âm thanh thất bại");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Lỗi tải âm thanh");
    } finally {
      setUploadingSound(false);
    }
  };

  const save = async () => {
    setSaving(true);
    const res = await saveReinvestigationHotspots(caseId, renumber(spots));
    setSaving(false);
    if (res.success) {
      setDirty(false);
      toast.success("Đã lưu hotspot khám xét");
    } else {
      toast.error(res.error || "Lưu hotspot thất bại");
    }
  };

  const selected = spots.find((s) => s.id === selectedId) ?? null;

  return (
    <section className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-950 p-5">
      {/* Header: title + all action buttons in one row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <Crosshair className="size-4 text-amber-400" />
          Hotspot ({spots.length})
        </h2>
        <div className="flex gap-2">
          <label className="flex h-9 cursor-pointer items-center gap-1.5 rounded border border-zinc-700 bg-zinc-800 px-3 text-xs text-zinc-200 transition hover:bg-zinc-700">
            {uploading360 ? (
              <RefreshCw className="size-3.5 animate-spin" />
            ) : (
              <Upload className="size-3.5" />
            )}
            Ảnh 360
            <input
              type="file"
              className="hidden"
              accept="image/*"
              onChange={handleUpload360}
            />
          </label>
          <button
            type="button"
            onClick={() => addAt(50, 50)}
            className="flex h-9 items-center gap-1.5 rounded border border-zinc-700 bg-zinc-800 px-3 text-xs text-zinc-200 hover:bg-zinc-700"
          >
            <Plus className="size-3.5" /> Thêm điểm
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving || !dirty}
            className="flex h-9 items-center gap-1.5 rounded bg-amber-600 px-3 text-xs font-medium text-white hover:bg-amber-500 disabled:opacity-50"
          >
            {saving ? (
              <RefreshCw className="size-3.5 animate-spin" />
            ) : (
              <Save className="size-3.5" />
            )}
            {dirty ? "Lưu hotspot" : "Đã lưu"}
          </button>
        </div>
      </div>

      {usingFallback && (
        <p className="text-xs text-amber-300">
          Không tải được ảnh 360 ({imageUrl}), đang hiện ảnh panorama.
        </p>
      )}

      {/* Two columns: flat image + 360 preview */}
      {!flatImage ? (
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-zinc-700 p-10 text-center transition hover:border-amber-500/50 hover:bg-zinc-900/50">
          <Upload className="size-6 text-zinc-500" />
          <span className="text-xs text-zinc-400">Tải ảnh 360 để bắt đầu</span>
          <input
            type="file"
            className="hidden"
            accept="image/*"
            onChange={handleUpload360}
          />
        </label>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <p className="mb-1.5 text-[11px] font-medium text-zinc-500">
              Ảnh phẳng — bấm để đặt điểm
            </p>
            <div
              ref={surfaceRef}
              onClick={onSurfaceClick}
              onPointerMove={onSurfaceMove}
              onPointerUp={onSurfaceUp}
              className="relative aspect-[2/1] w-full cursor-crosshair touch-none select-none overflow-hidden rounded-lg border border-zinc-800 bg-black"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={flatImage}
                alt="Ảnh hiện trường trải phẳng"
                draggable={false}
                ref={imgRef}
                onError={useFallback}
                className="pointer-events-none size-full object-fill"
              />
              {spots.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Hotspot ${s.num}: ${s.title || ""}`}
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => onMarkerDown(e, s.id)}
                  style={{ left: `${s.x}%`, top: `${s.y}%` }}
                  className={cn(
                    "absolute flex size-7 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-full border-2 text-[11px] font-bold shadow-lg active:cursor-grabbing",
                    s.id === selectedId
                      ? "border-white bg-amber-500 text-zinc-950"
                      : "border-amber-300/80 bg-black/70 text-amber-200",
                  )}
                >
                  {s.num}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-medium text-zinc-500">
              Xem thử 360
            </p>
            <div className="relative aspect-[2/1] w-full overflow-hidden rounded-lg border border-zinc-800 bg-black">
              <Scene360Viewer
                imageUrl={imageUrl || undefined}
                fallbackImageUrl={fallbackImageUrl || undefined}
                hotspots={spots}
                hideControls
                onSelectSpot={(spot) => {
                  if (spot.imageUrl) setLightboxUrl(spot.imageUrl);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Spot list + detail */}
      {spots.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-[12rem_1fr]">
          <ul className="space-y-1">
            {spots.map((s) => (
              <li key={s.id} className="group flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={cn(
                    "flex flex-1 items-center gap-2 rounded px-2 py-1.5 text-left text-xs",
                    s.id === selectedId
                      ? "bg-amber-500/15 text-amber-200"
                      : "text-zinc-300 hover:bg-zinc-800",
                  )}
                >
                  <span className="font-mono text-zinc-500">#{s.num}</span>
                  <span className="truncate">{s.title || "Chưa đặt tên"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => remove(s.id)}
                  className="shrink-0 rounded p-1 text-zinc-600 opacity-0 transition hover:bg-red-950/40 hover:text-red-400 group-hover:opacity-100"
                  aria-label={`Xóa ${s.title}`}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>

          {selected ? (
            <div className="grid gap-3 rounded-lg border border-zinc-800 bg-zinc-900/60 p-4 sm:grid-cols-2">
              <label className={labelCls}>
                <span>Tên điểm</span>
                <input
                  className={inputCls}
                  value={selected.title || ""}
                  onChange={(e) =>
                    update(selected.id, { title: e.target.value })
                  }
                />
              </label>
              <label className={labelCls}>
                <span>Vật chứng (lấy ảnh và tên)</span>
                <select
                  className={inputCls}
                  value={selected.photoId || ""}
                  onChange={(e) => pickEvidence(selected.id, e.target.value)}
                >
                  <option value="">Không gắn vật chứng</option>
                  {selected.photoId &&
                    !photos.some((p) => p.code === selected.photoId) && (
                      <option value={selected.photoId}>
                        {selected.photoId} (không có trong vật chứng)
                      </option>
                    )}
                  {photos.map((p) => (
                    <option key={p.id} value={p.code}>
                      {p.code} · {p.title}
                    </option>
                  ))}
                </select>
              </label>

              <div className={`${labelCls} sm:col-span-2`}>
                <span>Ảnh hiện ra khi bấm</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      selected.imageUrl && setLightboxUrl(selected.imageUrl)
                    }
                    className="relative size-10 shrink-0 overflow-hidden rounded border border-zinc-700 bg-zinc-900 transition hover:border-amber-500/50"
                  >
                    {selected.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={selected.imageUrl}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="m-auto mt-2 size-5 text-zinc-600" />
                    )}
                  </button>
                  <label className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded border border-zinc-700 bg-zinc-800 px-2.5 text-xs text-zinc-300 transition hover:bg-zinc-700">
                    {uploadingImage ? (
                      <RefreshCw className="size-3.5 animate-spin" />
                    ) : (
                      <Upload className="size-3.5" />
                    )}
                    Tải ảnh
                    <input
                      type="file"
                      className="hidden"
                      accept="image/*"
                      onChange={(e) => handleUploadImage(e, selected.id)}
                    />
                  </label>
                  <input
                    className={`${inputCls} flex-1`}
                    placeholder="hoặc dán URL..."
                    value={selected.imageUrl}
                    onChange={(e) =>
                      update(selected.id, { imageUrl: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className={labelCls}>
                <span>Âm thanh</span>
                <div className="flex items-center gap-2">
                  {selected.soundFile && (
                    <Volume2 className="size-3.5 shrink-0 text-zinc-500" />
                  )}
                  <label className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded border border-zinc-700 bg-zinc-800 px-2.5 text-xs text-zinc-300 transition hover:bg-zinc-700">
                    {uploadingSound ? (
                      <RefreshCw className="size-3.5 animate-spin" />
                    ) : (
                      <Upload className="size-3.5" />
                    )}
                    Tải âm thanh
                    <input
                      type="file"
                      className="hidden"
                      accept="audio/*"
                      onChange={(e) => handleUploadSound(e, selected.id)}
                    />
                  </label>
                  <span className="truncate text-[10px] text-zinc-500">
                    {selected.soundFile || "Chưa có"}
                  </span>
                </div>
              </div>
              <label className={labelCls}>
                <span>Chú thích âm thanh</span>
                <input
                  className={inputCls}
                  value={selected.soundCaption}
                  onChange={(e) =>
                    update(selected.id, { soundCaption: e.target.value })
                  }
                />
              </label>
            </div>
          ) : (
            <p className="text-xs text-zinc-500">Chọn một điểm để sửa.</p>
          )}
        </div>
      )}
      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 rounded-full bg-black/60 p-2 text-white hover:bg-black/80"
          >
            <X className="size-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxUrl}
            alt=""
            className="max-h-[85vh] max-w-[90vw] rounded-lg object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </section>
  );
}
