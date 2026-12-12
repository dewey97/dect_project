"use client";

import { useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const MAX_EDGE = 1920;
const WEBP_QUALITY = 0.85;
/** Ảnh nhỏ hơn mức này và đã vừa khung thì giữ nguyên, không nén lại. */
const SKIP_BELOW_BYTES = 300 * 1024;

/**
 * Nén ảnh trong trình duyệt: thu cạnh dài về tối đa 1920px, đổi sang WebP.
 * GIF/SVG giữ nguyên (mất hoạt ảnh / vector nếu vẽ lại). Nén lỗi thì gửi file gốc.
 */
async function compressImage(file: File): Promise<File> {
  if (file.type === "image/gif" || file.type === "image/svg+xml") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < SKIP_BELOW_BYTES) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas
      .getContext("2d")
      ?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", WEBP_QUALITY),
    );
    if (!blob || blob.size >= file.size) return file;
    const base = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${base}.webp`, { type: "image/webp" });
  } catch {
    return file;
  }
}

interface ImageUploadButtonProps {
  caseId: string;
  /** Thư mục con trong `cases/<case>/` của bucket `evidence-assets`. */
  subfolder: string;
  onUploaded: (url: string) => void;
  className?: string;
}

/** Nút tải ảnh lên Supabase Storage, trả về public URL. */
export function ImageUploadButton({
  caseId,
  subfolder,
  onUploaded,
  className,
}: ImageUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (file: File) => {
    setUploading(true);
    try {
      const compressed = await compressImage(file);
      const formData = new FormData();
      formData.append("file", compressed);
      formData.append("caseId", caseId);
      formData.append("subfolder", subfolder);
      const resp = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const res = (await resp.json()) as {
        success?: boolean;
        url?: string;
        error?: string;
      };
      if (!res.success || !res.url) {
        toast.error(res.error || "Tải ảnh thất bại");
        return;
      }
      onUploaded(res.url);
      toast.success(
        `Đã tải ảnh lên (${Math.round(compressed.size / 1024)} KB)`,
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Lỗi tải ảnh");
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void handleFile(file);
        }}
      />
      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        title="Tải ảnh lên (tự nén WebP)"
        aria-label="Tải ảnh lên"
        className={cn(
          "flex shrink-0 items-center gap-1 rounded border border-white/10 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 transition-colors hover:border-amber-400/60 hover:text-amber-200 disabled:cursor-wait disabled:opacity-60 cursor-pointer",
          className,
        )}
      >
        {uploading ? (
          <Loader2 className="size-3 animate-spin" />
        ) : (
          <Upload className="size-3" />
        )}
        <span>{uploading ? "Đang tải" : "Tải lên"}</span>
      </button>
    </>
  );
}
