"use client";

import { useState } from "react";
import {
  Folder,
  Plus,
  Settings2,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { DbCaseDossier } from "@/lib/types/database";
import { cn } from "@/lib/utils";

interface DossierListPanelProps {
  dossiers: DbCaseDossier[];
  caseId: string;
  onEditDossier: (dossier: DbCaseDossier) => void;
  onRenameDossier?: (dossier: DbCaseDossier, title: string) => void;
  onCreateDossier: () => void;
  onDeleteDossier: (dossierKey: string) => void;
  activeDossierKey?: string | null;
  onSelectDossier?: (dossier: DbCaseDossier) => void;
}

/** "Bộ A - Hiện trường" → "A". */
function shortDossierLabel(raw: string): string {
  return (
    raw
      .replace(/^bộ\s+/i, "")
      .replace(/\s*[-–—:].*$/, "")
      .trim() || raw
  );
}

export function DossierListPanel({
  dossiers,
  onEditDossier,
  onRenameDossier,
  onCreateDossier,
  onDeleteDossier,
  activeDossierKey,
  onSelectDossier,
}: DossierListPanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [renamingKey, setRenamingKey] = useState<string | null>(null);

  const commitRename = (d: DbCaseDossier, label: string, value: string) => {
    setRenamingKey(null);
    const next = value.trim();
    if (next && next !== label) onRenameDossier?.(d, next);
  };

  if (isCollapsed) {
    return (
      <aside className="no-print w-9 border-r border-white/10 bg-[#121316] flex flex-col items-center py-2 z-20 shrink-0">
        <button
          type="button"
          onClick={() => setIsCollapsed(false)}
          className="p-1 rounded text-neutral-400 hover:text-amber-400 hover:bg-white/5"
          title="Mở rộng Bộ Hồ Sơ"
        >
          <ChevronRight className="size-4" />
        </button>
      </aside>
    );
  }

  return (
    <aside className="no-print w-44 h-full min-h-0 border-r border-white/10 bg-[#121316] flex flex-col shrink-0 z-20 text-xs">
      <div className="h-9 px-2 border-b border-white/10 flex items-center justify-between gap-1">
        <span className="font-bold text-neutral-300 text-[11px] uppercase tracking-wider">
          Bộ hồ sơ ({dossiers.length})
        </span>
        <div className="flex items-center">
          <button
            type="button"
            onClick={onCreateDossier}
            className="p-1 rounded text-amber-400 hover:bg-amber-500/15"
            title="Thêm bộ hồ sơ"
          >
            <Plus className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsCollapsed(true)}
            className="p-1 rounded text-neutral-400 hover:text-white hover:bg-white/5"
            title="Thu gọn"
          >
            <ChevronLeft className="size-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-1">
        {dossiers.length === 0 ? (
          <button
            type="button"
            onClick={onCreateDossier}
            className="w-full py-4 text-[11px] text-neutral-500 hover:text-amber-400"
          >
            + Tạo bộ hồ sơ
          </button>
        ) : (
          dossiers.map((d) => {
            const isActive = activeDossierKey === d.dossier_key;
            const docCount = d.document_codes?.length || 0;
            const label = shortDossierLabel(d.title || d.dossier_key);

            return (
              <div
                key={d.dossier_key}
                onClick={() => onSelectDossier?.(d)}
                className={cn(
                  "group flex h-8 items-center gap-1.5 rounded px-1.5 cursor-pointer",
                  isActive
                    ? "bg-amber-500/15 text-amber-200"
                    : "text-neutral-300 hover:bg-white/5",
                )}
              >
                <Folder className="size-3.5 text-amber-400/80 shrink-0" />
                {renamingKey === d.dossier_key ? (
                  <input
                    autoFocus
                    defaultValue={label}
                    onClick={(e) => e.stopPropagation()}
                    onFocus={(e) => e.currentTarget.select()}
                    onBlur={(e) =>
                      commitRename(d, label, e.currentTarget.value)
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") setRenamingKey(null);
                    }}
                    aria-label="Tên bộ hồ sơ"
                    className="min-w-0 flex-1 rounded border border-amber-500/60 bg-black/40 px-1 py-0.5 text-xs font-semibold text-neutral-100 outline-none"
                  />
                ) : (
                  <span
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setRenamingKey(d.dossier_key);
                    }}
                    title="Nhấp đúp để đổi tên"
                    className="min-w-0 flex-1 truncate font-semibold"
                  >
                    {label}
                  </span>
                )}
                <span
                  className="font-mono text-[10px] text-neutral-500 group-hover:hidden"
                  title={`${docCount} tài liệu`}
                >
                  {docCount}
                </span>
                <div className="hidden items-center group-hover:flex">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditDossier(d);
                    }}
                    className="p-0.5 rounded text-neutral-400 hover:text-amber-300"
                    title="Chỉnh sửa cấu hình"
                  >
                    <Settings2 className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`Xóa bộ hồ sơ "${d.title}"?`)) {
                        onDeleteDossier(d.dossier_key);
                      }
                    }}
                    className="p-0.5 rounded text-neutral-500 hover:text-red-400"
                    title="Xóa bộ hồ sơ"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
