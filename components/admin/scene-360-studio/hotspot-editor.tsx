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
  const [previewImage, setPreviewImage] = useState<string | null>(null);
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
    <div className="space-y-4">
      {usingFallback && (
        <p className="text-xs text-amber-300">
          Không tải được ảnh 360 ({imageUrl}), đang hiện ảnh panorama.
        </p>
      )}

      {/* Layout: Left sidebar for Hotspot editor, Right/Main area for top-bottom views */}
      <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
        {/* Left column: Hotspot list + Edit form (sticky / independent scroll) */}
        <div className="space-y-4 rounded-lg border border-zinc-800 bg-zinc-900/40 p-3 self-start sticky top-4">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
            <span className="text-xs font-semibold text-zinc-300 uppercase">
              Điểm ({spots.length})
            </span>
            <div className="flex gap-1.5">
              <label className="flex h-7 cursor-pointer items-center gap-1 rounded bg-zinc-800 px-2 text-[11px] text-zinc-200 hover:bg-zinc-700">
                {uploading360 ? (
                  <RefreshCw className="size-3 animate-spin" />
                ) : (
                  <Upload className="size-3" />
                )}
                360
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
                className="flex h-7 items-center gap-1 rounded bg-amber-600/80 px-2 text-[11px] font-medium text-white hover:bg-amber-500"
              >
                <Plus className="size-3" /> Thêm
              </button>
            </div>
          </div>

          <ul className="max-h-[280px] space-y-1 overflow-y-auto pr-1">
            {spots.map((s) => (
              <li key={s.id} className="group flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={cn(
                    "flex flex-1 items-center gap-2 rounded px-2 py-1.5 text-left text-xs",
                    s.id === selectedId
                      ? "bg-amber-500/15 text-amber-200 border border-amber-500/30"
                      : "text-zinc-300 hover:bg-zinc-800/80",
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
            <div className="space-y-3 border-t border-zinc-800 pt-3">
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
                <span>Ảnh hiện ra khi bấm</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      selected.imageUrl && setLightboxUrl(selected.imageUrl)
                    }
                    className="relative size-9 shrink-0 overflow-hidden rounded border border-zinc-700 bg-zinc-900"
                  >
                    {selected.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={selected.imageUrl}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="m-auto mt-2 size-4 text-zinc-600" />
                    )}
                  </button>
                  <label className="flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2 text-[11px] text-zinc-300 hover:bg-zinc-700">
                    <Upload className="size-3" /> Tải
                    <input
                      type="file"
                      className="hidden"
                      accept="image/*"
                      onChange={(e) => handleUploadImage(e, selected.id)}
                    />
                  </label>
                </div>
              </label>

              <button
                type="button"
                onClick={save}
                disabled={saving || !dirty}
                className="w-full flex h-8 items-center justify-center gap-1.5 rounded bg-amber-600 px-3 text-xs font-medium text-white hover:bg-amber-500 disabled:opacity-50 mt-2"
              >
                {saving ? (
                  <RefreshCw className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                {dirty ? "Lưu hotspot" : "Đã lưu"}
              </button>
            </div>
          ) : (
            <div className="space-y-3 border-t border-zinc-800 pt-3">
              <p className="text-[11px] text-zinc-500">
                Chọn một điểm bên trên để cấu hình.
              </p>
              <button
                type="button"
                onClick={save}
                disabled={saving || !dirty}
                className="w-full flex h-8 items-center justify-center gap-1.5 rounded bg-amber-600 px-3 text-xs font-medium text-white hover:bg-amber-500 disabled:opacity-50"
              >
                {saving ? (
                  <RefreshCw className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                {dirty ? "Lưu hotspot" : "Đã lưu"}
              </button>
            </div>
          )}
        </div>

        {/* Right column: Top-bottom stacked views (Flat image top, 360 viewer bottom) */}
        <div className="space-y-4">
          {!flatImage ? (
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-zinc-700 p-10 text-center transition hover:border-amber-500/50 hover:bg-zinc-900/50">
              <Upload className="size-6 text-zinc-500" />
              <span className="text-xs text-zinc-400">
                Tải ảnh 360 để bắt đầu
              </span>
              <input
                type="file"
                className="hidden"
                accept="image/*"
                onChange={handleUpload360}
              />
            </label>
          ) : (
            <div className="flex flex-col gap-4">
              <div>
                <p className="mb-1.5 text-[11px] font-medium text-zinc-400">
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
                    className="pointer-events-none size-full object-contain bg-black"
                  />
                  {spots.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={`Hotspot ${s.num}: ${s.title || ""}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(s.id);
                      }}
                      onPointerDown={(e) => onMarkerDown(e, s.id)}
                      style={{ left: `${s.x}%`, top: `${s.y}%` }}
                      className={cn(
                        "absolute flex size-6 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-full border-2 text-[10px] font-bold shadow-lg active:cursor-grabbing",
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
                <p className="mb-1.5 text-[11px] font-medium text-zinc-400">
                  Xem thử 360
                </p>
                <div className="relative aspect-[2/1] w-full overflow-hidden rounded-lg border border-zinc-800 bg-black">
                  <Scene360Viewer
                    imageUrl={imageUrl || undefined}
                    fallbackImageUrl={fallbackImageUrl || undefined}
                    hotspots={spots}
                    hideControls
                    onSelectSpot={(spot) => {
                      setSelectedId(spot.id);
                      if (spot.imageUrl && spot.imageUrl.trim() !== "") {
                        setLightboxUrl(spot.imageUrl);
                      }
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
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
    </div>
  );
}
