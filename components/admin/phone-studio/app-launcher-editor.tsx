"use client";

import React, { useState, useEffect, useTransition } from "react";
import { Plus, X, Upload, GripVertical } from "lucide-react";
import type { DbCasePhoneApp } from "@/lib/types/database";
import {
  upsertPhoneApp,
  deletePhoneApp,
  reorderPhoneApps,
  uploadPhoneAsset,
} from "@/lib/actions/phone-actions";
import {
  DEFAULT_APP_ICONS,
  resolveAppIcon,
} from "@/components/phone-engine/system/home-screen";

interface AppLauncherEditorProps {
  caseId: string;
  initialApps: DbCasePhoneApp[];
  onAppsChange: (apps: DbCasePhoneApp[]) => void;
  onBusyChange?: (busy: boolean) => void;
}

const KNOWN_APP_TYPES = [
  { type: "photos", label: "Ảnh (Photos)" },
  { type: "camera", label: "Camera" },
  { type: "maps", label: "Bản đồ (Maps)" },
  { type: "notes", label: "Ghi chú (Notes)" },
  { type: "banking", label: "Ngân hàng (Banking)" },
  { type: "flappybird", label: "Flappy Bird" },
  { type: "tetris", label: "Xếp Gạch (Tetris)" },
  { type: "snake", label: "Snake '97" },
  { type: "game2048", label: "2048" },
  { type: "minesweeper", label: "Dò Mìn (Minesweeper)" },
  { type: "settings", label: "Cài đặt (Settings)" },
  { type: "phone", label: "Điện thoại (Phone)" },
  { type: "messages", label: "Tin nhắn (Messages)" },
  { type: "contacts", label: "Danh bạ (Contacts)" },
  { type: "safari", label: "Safari (Browser)" },
];

type DragItem =
  | { kind: "installed"; appId: string }
  | { kind: "tray"; appType: string };

export function AppLauncherEditor({
  caseId,
  initialApps,
  onAppsChange,
  onBusyChange,
}: AppLauncherEditorProps) {
  const [apps, setApps] = useState<DbCasePhoneApp[]>(initialApps);
  const [isPending, startTransition] = useTransition();
  const [dragItem, setDragItem] = useState<DragItem | null>(null);
  const [dropZone, setDropZone] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    type: "idle" | "error";
    text?: string;
  }>({ type: "idle" });

  useEffect(() => {
    onBusyChange?.(isPending);
  }, [isPending, onBusyChange]);

  const gridApps = apps
    .filter((a) => !a.is_dock)
    .sort((a, b) => a.slot_index - b.slot_index);
  const dockApps = apps
    .filter((a) => a.is_dock)
    .sort((a, b) => a.slot_index - b.slot_index);

  const available = KNOWN_APP_TYPES.filter(
    (k) => !apps.some((a) => a.app_type === k.type),
  );

  const handleUpdateApp = (id: string, updates: Partial<DbCasePhoneApp>) => {
    const updated = apps.map((a) => (a.id === id ? { ...a, ...updates } : a));
    setApps(updated);
    onAppsChange(updated);

    const target = updated.find((a) => a.id === id);
    if (!target) return;

    startTransition(async () => {
      const res = await upsertPhoneApp({
        id: target.id,
        case_slug: caseId,
        app_type: target.app_type,
        display_name: target.display_name,
        icon_url: target.icon_url,
        slot_index: target.slot_index,
        is_dock: target.is_dock,
        is_locked: target.is_locked,
        unlock_checkpoint_id: target.unlock_checkpoint_id,
        config: target.config,
      });
      if (!res.success) {
        setStatusMsg({
          type: "error",
          text: res.error || "Không thể cập nhật ứng dụng.",
        });
      }
    });
  };

  const handleRemoveToTray = (id: string) => {
    const filtered = apps.filter((a) => a.id !== id);
    setApps(filtered);
    onAppsChange(filtered);

    startTransition(async () => {
      const res = await deletePhoneApp(id);
      if (!res.success) {
        setStatusMsg({ type: "error", text: res.error || "Lỗi gỡ ứng dụng." });
      }
    });
  };

  const moveInstalledApp = (
    appId: string,
    targetDock: boolean,
    targetIndex?: number,
  ) => {
    const moving = apps.find((a) => a.id === appId);
    if (!moving) return;

    const nextGrid = gridApps.filter((a) => a.id !== appId);
    const nextDock = dockApps.filter((a) => a.id !== appId);

    const destList = targetDock ? nextDock : nextGrid;
    const insertAt =
      targetIndex !== undefined
        ? Math.max(0, Math.min(targetIndex, destList.length))
        : destList.length;

    destList.splice(insertAt, 0, { ...moving, is_dock: targetDock });

    const reindexedGrid = nextGrid.map((item, idx) => ({
      ...item,
      is_dock: false,
      slot_index: idx,
    }));
    const reindexedDock = nextDock.map((item, idx) => ({
      ...item,
      is_dock: true,
      slot_index: idx,
    }));

    const newApps = [...reindexedGrid, ...reindexedDock];
    setApps(newApps);
    onAppsChange(newApps);

    startTransition(async () => {
      const payload = newApps.map((item) => ({
        id: item.id,
        slot_index: item.slot_index,
        is_dock: item.is_dock,
      }));
      const res = await reorderPhoneApps(caseId, payload);
      if (!res.success) {
        setStatusMsg({
          type: "error",
          text: res.error || "Không lưu được vị trí ứng dụng.",
        });
      }
    });
  };

  const addTrayApp = (
    appType: string,
    targetDock: boolean,
    targetIndex?: number,
  ) => {
    const known = KNOWN_APP_TYPES.find((k) => k.type === appType);
    const displayName =
      known?.label.replace(/\s*\(.*\)\s*$/, "") || appType;

    const destGroup = targetDock ? [...dockApps] : [...gridApps];
    const insertAt =
      targetIndex !== undefined
        ? Math.max(0, Math.min(targetIndex, destGroup.length))
        : destGroup.length;

    startTransition(async () => {
      const res = await upsertPhoneApp({
        case_slug: caseId,
        app_type: appType,
        display_name: displayName,
        icon_url: DEFAULT_APP_ICONS[appType] || null,
        slot_index: insertAt,
        is_dock: targetDock,
        is_locked: false,
        unlock_checkpoint_id: null,
      });

      if (!res.success || !res.data) {
        setStatusMsg({
          type: "error",
          text: res.error || "Không thể thêm app.",
        });
        return;
      }

      const created = res.data;
      destGroup.splice(insertAt, 0, created);
      const reindexedDest = destGroup.map((item, idx) => ({
        ...item,
        is_dock: targetDock,
        slot_index: idx,
      }));

      const otherGroup = targetDock ? gridApps : dockApps;
      const newApps = [...otherGroup, ...reindexedDest];
      setApps(newApps);
      onAppsChange(newApps);

      if (insertAt < destGroup.length - 1) {
        await reorderPhoneApps(
          caseId,
          reindexedDest.map((item) => ({
            id: item.id,
            slot_index: item.slot_index,
            is_dock: item.is_dock,
          })),
        );
      }
    });
  };

  const handleDropOnTile = (
    e: React.DragEvent,
    targetDock: boolean,
    targetIndex: number,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setDropZone(null);
    if (!dragItem) return;

    if (dragItem.kind === "installed") {
      moveInstalledApp(dragItem.appId, targetDock, targetIndex);
    } else {
      addTrayApp(dragItem.appType, targetDock, targetIndex);
    }
    setDragItem(null);
  };

  const handleDropOnContainer = (e: React.DragEvent, targetDock: boolean) => {
    e.preventDefault();
    e.stopPropagation();
    setDropZone(null);
    if (!dragItem) return;

    if (dragItem.kind === "installed") {
      moveInstalledApp(dragItem.appId, targetDock);
    } else {
      addTrayApp(dragItem.appType, targetDock);
    }
    setDragItem(null);
  };

  const handleDropOnTray = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDropZone(null);
    if (dragItem?.kind === "installed") {
      handleRemoveToTray(dragItem.appId);
    }
    setDragItem(null);
  };

  const handleIconUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    appId: string,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "icons");
      formData.append("caseSlug", caseId);

      const res = await uploadPhoneAsset(formData);
      if (res.success && res.data?.url) {
        handleUpdateApp(appId, { icon_url: res.data.url });
      } else {
        alert(res.error || "Lỗi tải ảnh icon.");
      }
    } catch (err: unknown) {
      alert(
        "Lỗi upload: " + (err instanceof Error ? err.message : String(err)),
      );
    }
  };

  const renderAppTile = (
    app: DbCasePhoneApp,
    idx: number,
    isDock: boolean,
  ) => {
    const iconSrc = resolveAppIcon(app.icon_url, app.app_type);
    const tileKey = `tile:${app.id}`;
    const isDragging =
      dragItem?.kind === "installed" && dragItem.appId === app.id;
    const isOver = dropZone === tileKey && !isDragging;

    return (
      <div
        key={app.id}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", app.id);
          setDragItem({ kind: "installed", appId: app.id });
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!isDragging) setDropZone(tileKey);
        }}
        onDragLeave={() => {
          if (dropZone === tileKey) setDropZone(null);
        }}
        onDrop={(e) => handleDropOnTile(e, isDock, idx)}
        onDragEnd={() => {
          setDragItem(null);
          setDropZone(null);
        }}
        className={`group relative flex flex-col items-center gap-1 rounded-xl p-1 transition select-none cursor-grab active:cursor-grabbing ${
          isDragging ? "opacity-40" : ""
        } ${isOver ? "ring-2 ring-sky-400/80 bg-sky-500/15" : "hover:bg-zinc-800/50"}`}
      >
        <div className="relative size-10 shrink-0">
          <label
            className="block size-full cursor-pointer overflow-hidden rounded-[10px] bg-black shadow-sm"
            title="Nhấn để đổi icon"
          >
            <img
              src={iconSrc}
              alt={app.display_name}
              draggable={false}
              className="size-full object-cover"
            />
            <span className="absolute inset-0 flex items-center justify-center rounded-[10px] bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
              <Upload className="size-3.5 text-white" />
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleIconUpload(e, app.id)}
            />
          </label>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleRemoveToTray(app.id);
            }}
            aria-label={`Gỡ ${app.display_name} ra khay`}
            title="Gỡ ra khay"
            className="absolute -top-1.5 -right-1.5 hidden size-4 items-center justify-center rounded-full border border-zinc-600 bg-zinc-800 text-zinc-300 shadow group-hover:flex hover:border-red-500 hover:bg-red-500 hover:text-white cursor-pointer"
          >
            <X className="size-2.5" />
          </button>
        </div>

        <input
          type="text"
          value={app.display_name}
          onChange={(e) =>
            handleUpdateApp(app.id, { display_name: e.target.value })
          }
          onClick={(e) => e.stopPropagation()}
          aria-label="Tên app"
          className="w-full rounded bg-transparent px-0.5 text-center text-[10px] leading-tight text-zinc-200 outline-none hover:bg-zinc-800/70 focus:bg-zinc-800"
        />
      </div>
    );
  };

  return (
    <div className="space-y-2.5 text-xs text-zinc-300">
      <div className="flex items-center gap-2 border-t border-zinc-800 pt-4">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Ứng dụng
        </h3>
        <span className="text-[11px] text-zinc-500">
          Kéo thả để sắp xếp, đưa vào Dock hoặc kéo ra khay để gỡ
        </span>
        {statusMsg.type === "error" && (
          <span className="ml-auto text-red-400">{statusMsg.text}</span>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-[260px_1fr] items-start">
        {/* Khung màn hình điện thoại */}
        <div className="flex flex-col justify-between rounded-[28px] border border-zinc-700/80 bg-zinc-900/90 p-3 shadow-inner min-h-[340px]">
          <div>
            <div className="mx-auto mb-3 h-2 w-14 rounded-full bg-zinc-800" />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDropZone("grid");
              }}
              onDragLeave={() => {
                if (dropZone === "grid") setDropZone(null);
              }}
              onDrop={(e) => handleDropOnContainer(e, false)}
              className={`grid grid-cols-4 gap-x-1.5 gap-y-2.5 content-start rounded-xl p-1 min-h-[210px] transition ${
                dropZone === "grid" ? "bg-sky-500/10 ring-1 ring-sky-500/40" : ""
              }`}
            >
              {gridApps.length === 0 ? (
                <div className="col-span-4 flex h-44 items-center justify-center text-center text-[11px] text-zinc-600">
                  Kéo app từ khay vào đây
                </div>
              ) : (
                gridApps.map((app, idx) => renderAppTile(app, idx, false))
              )}
            </div>
          </div>

          {/* Dock */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDropZone("dock");
            }}
            onDragLeave={() => {
              if (dropZone === "dock") setDropZone(null);
            }}
            onDrop={(e) => handleDropOnContainer(e, true)}
            className={`mt-3 grid grid-cols-4 gap-1.5 rounded-2xl border p-2 min-h-[72px] transition ${
              dropZone === "dock"
                ? "border-sky-400/70 bg-sky-500/10"
                : "border-zinc-700/50 bg-zinc-800/60"
            }`}
          >
            {dockApps.length === 0 ? (
              <div className="col-span-4 flex items-center justify-center text-[11px] text-zinc-500">
                Dock — kéo app vào đây
              </div>
            ) : (
              dockApps.map((app, idx) => renderAppTile(app, idx, true))
            )}
          </div>
        </div>

        {/* Khay ứng dụng ngoài màn hình */}
        <div
          onDragOver={(e) => {
            if (dragItem?.kind === "installed") {
              e.preventDefault();
              setDropZone("tray");
            }
          }}
          onDragLeave={() => {
            if (dropZone === "tray") setDropZone(null);
          }}
          onDrop={handleDropOnTray}
          className={`rounded-xl border p-3 transition min-h-[160px] ${
            dropZone === "tray"
              ? "border-red-400/70 bg-red-950/20"
              : "border-zinc-800 bg-zinc-900/40"
          }`}
        >
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[11px] font-medium text-zinc-400">
              Khay ứng dụng · {available.length}
            </span>
            {dragItem?.kind === "installed" && (
              <span className="text-[11px] text-red-400">
                Thả vào đây để gỡ khỏi máy
              </span>
            )}
          </div>

          {available.length === 0 ? (
            <p className="py-6 text-center text-[11px] text-zinc-600">
              Tất cả ứng dụng đã nằm trên màn hình điện thoại. Kéo app từ máy
              ra đây nếu muốn gỡ.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {available.map((item) => {
                const iconSrc =
                  DEFAULT_APP_ICONS[item.type] || DEFAULT_APP_ICONS.settings;
                const shortLabel = item.label.replace(/\s*\(.*\)\s*$/, "");
                return (
                  <div
                    key={item.type}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "copyMove";
                      e.dataTransfer.setData("text/plain", item.type);
                      setDragItem({ kind: "tray", appType: item.type });
                    }}
                    onDragEnd={() => {
                      setDragItem(null);
                      setDropZone(null);
                    }}
                    className="group flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/80 px-2 py-1.5 hover:border-zinc-700 hover:bg-zinc-800/80 cursor-grab active:cursor-grabbing select-none"
                  >
                    <GripVertical className="size-3 text-zinc-600 group-hover:text-zinc-400" />
                    <img
                      src={iconSrc}
                      alt={shortLabel}
                      draggable={false}
                      className="size-6 rounded-md object-cover bg-black"
                    />
                    <span className="text-xs text-zinc-200">{shortLabel}</span>
                    <button
                      type="button"
                      onClick={() => addTrayApp(item.type, false)}
                      disabled={isPending}
                      title="Thêm nhanh vào màn hình"
                      aria-label={`Thêm ${shortLabel}`}
                      className="ml-0.5 rounded p-0.5 text-zinc-500 hover:bg-zinc-700 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <Plus className="size-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
