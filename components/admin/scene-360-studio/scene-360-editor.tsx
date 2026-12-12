"use client";

import React, { useState, useEffect } from "react";
import { Upload, RefreshCw, Save, ImageIcon } from "lucide-react";
import { updateCase360Config } from "@/lib/actions/evidence-actions";
import { toast } from "@/components/ui/toast";

interface Scene360EditorProps {
  caseId: string;
  initialConfig: {
    panorama_url?: string | null;
    scene_360_url?: string | null;
  } | null;
  onSave?: (config: {
    panorama_url?: string | null;
    scene_360_url?: string | null;
  }) => void;
}

export function Scene360Editor({
  caseId,
  initialConfig,
  onSave,
}: Scene360EditorProps) {
  const [scene360Url, setScene360Url] = useState(
    initialConfig?.scene_360_url || "",
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    setScene360Url(initialConfig?.scene_360_url || "");
  }, [initialConfig]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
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
        setScene360Url(res.url);
        toast.success(`Tải lên ${file.name}`);
      } else {
        toast.error(res.error || "Tải lên thất bại");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Lỗi tải tệp");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await updateCase360Config(caseId, {
        scene_360_url: scene360Url.trim() || null,
      });
      if (res.success) {
        toast.success("Đã lưu ảnh 360");
        onSave?.({ scene_360_url: scene360Url.trim() || null });
      } else {
        toast.error(res.error || "Lưu thất bại");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Lỗi hệ thống");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3">
      {/* Thumbnail preview */}
      <label className="group relative flex size-12 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded border border-zinc-700 bg-zinc-900 transition hover:border-amber-500/50">
        {scene360Url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={scene360Url}
            alt="Ảnh 360"
            className="size-full object-cover"
          />
        ) : (
          <ImageIcon className="size-5 text-zinc-600" />
        )}
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition group-hover:opacity-100">
          {isUploading ? (
            <RefreshCw className="size-4 animate-spin text-white" />
          ) : (
            <Upload className="size-4 text-white" />
          )}
        </div>
        <input
          type="file"
          onChange={handleUpload}
          className="hidden"
          accept="image/*"
        />
      </label>

      <span className="text-xs font-medium text-zinc-300">Ảnh 360</span>

      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="flex h-8 items-center gap-1.5 rounded bg-amber-600 px-3 text-xs font-medium text-white hover:bg-amber-500 disabled:opacity-50 transition-colors"
        >
          {isSaving ? (
            <RefreshCw className="size-3.5 animate-spin" />
          ) : (
            <Save className="size-3.5" />
          )}
          Lưu
        </button>
      </div>
    </div>
  );
}
