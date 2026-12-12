"use client";

import React from "react";
import { cn } from "@/lib/utils";
import type { DossierMode, LoiKhaiData, LyLichData } from "@/lib/types/dossier";
import type { DbDossierDocument } from "@/lib/actions/dossier-actions";
import type { DbCaseEvidence } from "@/lib/types/database";
import {
  UserCheck,
  FileText,
  Plus,
  Image as ImageIcon,
  Volume2,
  Package,
  Sparkles,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FolderArchive,
  Trash2,
} from "lucide-react";
import { EvidenceForm } from "@/components/admin/dossier-studio/evidence/evidence-form";

interface DossierStudioSidebarProps {
  caseId: string;
  activeSectionType: "ly_lich" | "loi_khai" | "evidence";
  hsDocuments: DbDossierDocument[];
  lkDocuments: DbDossierDocument[];
  evidenceList: DbCaseEvidence[];
  selectedTagCode: string;
  selectedEvidence: DbCaseEvidence | null;
  onSelectDossier: (tagCode: string) => void;
  onSelectEvidence: (item: DbCaseEvidence) => void;
  onCreateNewDocument?: (type: DossierMode) => void;
  onEvidenceChange?: (updated: Partial<DbCaseEvidence>) => void;
  onSaveEvidence?: (saved: DbCaseEvidence) => void;
  onDeleteEvidence?: (id: string) => void;
  onDeleteDocument?: (doc: DbDossierDocument) => void;
  onReorderDocuments?: (
    mode: DossierMode,
    sourceIndex: number,
    targetIndex: number,
  ) => void;
  // LK Form States
  lkData: LoiKhaiData;
  setLkData: React.Dispatch<React.SetStateAction<LoiKhaiData>>;
  addLkQuestion?: (index?: number) => void;
  lkPageCount?: number;
  // HS Form States
  hsData: LyLichData;
  setHsData: React.Dispatch<React.SetStateAction<LyLichData>>;
  showSeal?: boolean;
  setShowSeal?: React.Dispatch<React.SetStateAction<boolean>>;
  sealAngle?: number;
  setSealAngle?: React.Dispatch<React.SetStateAction<number>>;
}

export function DossierStudioSidebar({
  caseId,
  activeSectionType,
  hsDocuments = [],
  lkDocuments = [],
  evidenceList = [],
  selectedTagCode,
  selectedEvidence,
  onSelectDossier,
  onSelectEvidence,
  onCreateNewDocument,
  onEvidenceChange,
  onSaveEvidence,
  onDeleteEvidence,
  onDeleteDocument,
  onReorderDocuments,
  lkData,
  setLkData,
  hsData,
  setHsData,
  showSeal,
  setShowSeal,
  sealAngle,
  setSealAngle,
}: DossierStudioSidebarProps) {
  const [draggedMode, setDraggedMode] = React.useState<DossierMode | null>(
    null,
  );
  const [draggedIndex, setDraggedIndex] = React.useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = React.useState<number | null>(null);

  const [isCollapsed, setIsCollapsed] = React.useState(false);
  const [openGroup, setOpenGroup] = React.useState<string | null>(null);
  const collapsedGroups = {
    ly_lich: openGroup !== "ly_lich",
    loi_khai: openGroup !== "loi_khai",
    evidence: openGroup !== "evidence",
  };

  const toggleGroup = (key: string) => {
    setOpenGroup((prev) => (prev === key ? null : key));
  };

  const renderDeleteButton = (label: string, onDelete: () => void) => (
    <button
      type="button"
      draggable={false}
      onClick={(e) => {
        e.stopPropagation();
        if (confirm(`Xóa ${label.trim()}? Không khôi phục được.`)) onDelete();
      }}
      className="hidden group-hover/row:flex shrink-0 p-0.5 rounded text-neutral-500 hover:text-red-400 hover:bg-red-500/10"
      title="Xóa"
    >
      <Trash2 className="size-3.5" />
    </button>
  );

  const renderDocList = (docs: DbDossierDocument[], listMode: DossierMode) => {
    return (
      <div className="border border-white/10 rounded-md overflow-hidden bg-black/20 divide-y divide-white/[0.06] max-h-56 overflow-y-auto">
        {docs.map((d, index) => {
          const isSelected =
            activeSectionType !== "evidence" && selectedTagCode === d.tag_code;
          const isDragging = draggedMode === listMode && draggedIndex === index;
          const isDragOver =
            draggedMode === listMode && dragOverIndex === index;

          return (
            <div
              key={d.id}
              draggable
              onDragStart={(e) => {
                setDraggedMode(listMode);
                setDraggedIndex(index);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", String(index));
              }}
              onDragOver={(e) => {
                if (draggedMode !== listMode) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (dragOverIndex !== index) {
                  setDragOverIndex(index);
                }
              }}
              onDragLeave={() => {
                if (dragOverIndex === index) {
                  setDragOverIndex(null);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (draggedMode !== listMode) return;
                const sourceIdxStr = e.dataTransfer.getData("text/plain");
                const sourceIdx = sourceIdxStr
                  ? parseInt(sourceIdxStr, 10)
                  : draggedIndex;
                if (
                  sourceIdx !== null &&
                  sourceIdx !== undefined &&
                  sourceIdx !== index
                ) {
                  onReorderDocuments?.(listMode, sourceIdx, index);
                }
                setDraggedMode(null);
                setDraggedIndex(null);
                setDragOverIndex(null);
              }}
              onDragEnd={() => {
                setDraggedMode(null);
                setDraggedIndex(null);
                setDragOverIndex(null);
              }}
              onClick={() => onSelectDossier(d.tag_code)}
              className={cn(
                "group/row w-full text-left px-2.5 py-1.5 transition-colors flex items-center justify-between text-xs cursor-grab active:cursor-grabbing select-none border-l-2",
                isDragging && "opacity-40 bg-amber-500/10",
                isDragOver &&
                  !isDragging &&
                  "bg-amber-500/20 ring-1 ring-inset ring-amber-400/50",
                isSelected
                  ? "bg-amber-500/15 border-l-amber-400 text-amber-300 font-medium"
                  : "border-l-transparent text-neutral-300 hover:bg-white/[0.04] hover:text-white",
              )}
            >
              <div className="flex items-center gap-1.5 min-w-0 pr-2">
                <span className="text-neutral-500 cursor-grab hover:text-neutral-300 text-[10px] select-none shrink-0">
                  ⋮⋮
                </span>
                <span className="truncate">
                  {d.subject_name || "Chưa đặt tên"}
                </span>
              </div>
              <span
                className={cn(
                  "font-mono text-[10px] px-1.5 py-0.5 rounded flex-shrink-0 transition-colors group-hover/row:hidden",
                  isSelected
                    ? "bg-amber-400/20 text-amber-300 font-bold"
                    : "bg-white/5 text-neutral-400",
                )}
              >
                {d.tag_code}
              </span>
              {renderDeleteButton(`${d.tag_code} ${d.subject_name || ""}`, () =>
                onDeleteDocument?.(d),
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderEvidenceKindIcon = (kind: string) => {
    switch (kind) {
      case "image":
      case "photo":
        return <ImageIcon className="size-3 text-amber-400 shrink-0" />;
      case "pdf":
        return <FileText className="size-3 text-rose-400 shrink-0" />;
      case "audio":
        return <Volume2 className="size-3 text-emerald-400 shrink-0" />;
      case "object":
        return <Package className="size-3 text-blue-400 shrink-0" />;
      default:
        return <Sparkles className="size-3 text-amber-400 shrink-0" />;
    }
  };

  if (isCollapsed) {
    return (
      <aside className="no-print w-9 h-full border-l border-white/10 bg-[#141618] flex flex-col items-center py-2 z-20 shrink-0">
        <button
          type="button"
          onClick={() => setIsCollapsed(false)}
          className="p-1 rounded text-neutral-400 hover:text-amber-400 hover:bg-white/5"
          title="Mở rộng danh sách tài liệu"
        >
          <ChevronLeft className="size-4" />
        </button>
      </aside>
    );
  }

  return (
    <aside className="no-print w-80 h-full min-h-0 border-l border-white/10 bg-[#141618] flex flex-col flex-shrink-0 z-20 p-4 space-y-4 text-xs overflow-y-auto">
      {/* Top Header & Create Buttons */}
      <div className="flex items-center justify-between pb-1 gap-1">
        <button
          type="button"
          onClick={() => setIsCollapsed(true)}
          className="-ml-1 p-1 rounded text-neutral-400 hover:text-white hover:bg-white/5 shrink-0"
          title="Thu gọn"
        >
          <ChevronRight className="size-3.5" />
        </button>
        <span className="flex-1 min-w-0 font-semibold text-neutral-300 uppercase tracking-wider text-[11px] truncate">
          Tài liệu
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {onCreateNewDocument && (
            <>
              <button
                type="button"
                onClick={() => onCreateNewDocument("ly_lich")}
                className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/5 hover:bg-amber-500/20 hover:text-amber-300 text-neutral-300 border border-white/10 font-medium text-[10px] transition-all active:scale-95"
                title="Tạo hồ sơ Lý Lịch mới"
              >
                <Plus className="size-3" />
                <span>Lý Lịch</span>
              </button>
              <button
                type="button"
                onClick={() => onCreateNewDocument("loi_khai")}
                className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/5 hover:bg-amber-500/20 hover:text-amber-300 text-neutral-300 border border-white/10 font-medium text-[10px] transition-all active:scale-95"
                title="Tạo biên bản Lời Khai mới"
              >
                <Plus className="size-3" />
                <span>Lời Khai</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Danh sách Hồ sơ & Vật chứng */}
      <div className="space-y-3">
        {/* Nhóm Hồ sơ Lý Lịch */}
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => toggleGroup("ly_lich")}
            className="w-full flex items-center justify-between text-neutral-400 hover:text-neutral-200 transition-colors py-1 group select-none"
          >
            <div className="text-amber-400/90 group-hover:text-amber-400 font-semibold flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
              <ChevronDown
                className={cn(
                  "size-3.5 transition-transform duration-200 text-neutral-500 group-hover:text-amber-400",
                  collapsedGroups.ly_lich && "-rotate-90",
                )}
              />
              <UserCheck className="size-3.5" />
              <span>Lý Lịch</span>
              <span className="font-mono text-[10px] text-neutral-500 font-normal">
                ({hsDocuments.length})
              </span>
            </div>
          </button>
          {!collapsedGroups.ly_lich &&
            (hsDocuments.length === 0 ? (
              <p className="text-[11px] text-neutral-500 italic px-2 py-1">
                Chưa có hồ sơ lý lịch
              </p>
            ) : (
              renderDocList(hsDocuments, "ly_lich")
            ))}
        </div>

        {/* Nhóm Biên Bản Lời Khai */}
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => toggleGroup("loi_khai")}
            className="w-full flex items-center justify-between text-neutral-400 hover:text-neutral-200 transition-colors py-1 group select-none"
          >
            <div className="text-amber-400/90 group-hover:text-amber-400 font-semibold flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
              <ChevronDown
                className={cn(
                  "size-3.5 transition-transform duration-200 text-neutral-500 group-hover:text-amber-400",
                  collapsedGroups.loi_khai && "-rotate-90",
                )}
              />
              <FileText className="size-3.5" />
              <span>Lời Khai</span>
              <span className="font-mono text-[10px] text-neutral-500 font-normal">
                ({lkDocuments.length})
              </span>
            </div>
          </button>
          {!collapsedGroups.loi_khai &&
            (lkDocuments.length === 0 ? (
              <p className="text-[11px] text-neutral-500 italic px-2 py-1">
                Chưa có biên bản lời khai
              </p>
            ) : (
              renderDocList(lkDocuments, "loi_khai")
            ))}
        </div>

        {/* Nhóm Khác */}
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => toggleGroup("evidence")}
            className="w-full flex items-center justify-between text-neutral-400 hover:text-neutral-200 transition-colors py-1 group select-none"
          >
            <div className="text-amber-400/90 group-hover:text-amber-400 font-semibold flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
              <ChevronDown
                className={cn(
                  "size-3.5 transition-transform duration-200 text-neutral-500 group-hover:text-amber-400",
                  collapsedGroups.evidence && "-rotate-90",
                )}
              />
              <FolderArchive className="size-3.5" />
              <span>Khác</span>
              <span className="font-mono text-[10px] text-neutral-500 font-normal">
                ({evidenceList.length})
              </span>
            </div>
          </button>
          {!collapsedGroups.evidence &&
            (evidenceList.length === 0 ? (
              <p className="text-[11px] text-neutral-500 italic px-2 py-1">
                Chưa có mục nào
              </p>
            ) : (
              <div className="border border-white/10 rounded-md overflow-hidden bg-black/20 divide-y divide-white/[0.06] max-h-52 overflow-y-auto">
                {evidenceList.map((item) => {
                  const isSelected =
                    activeSectionType === "evidence" &&
                    (selectedEvidence?.id === item.id ||
                      selectedTagCode === item.code);
                  return (
                    <div
                      key={item.id}
                      onClick={() => onSelectEvidence(item)}
                      className={cn(
                        "group/row w-full text-left px-2.5 py-1.5 transition-colors flex items-center justify-between text-xs cursor-pointer select-none border-l-2",
                        isSelected
                          ? "bg-amber-500/15 border-l-amber-400 text-amber-300 font-medium"
                          : "border-l-transparent text-neutral-300 hover:bg-white/[0.04] hover:text-white",
                      )}
                    >
                      <div className="flex items-center gap-1.5 min-w-0 pr-2">
                        {renderEvidenceKindIcon(item.kind)}
                        <span className="truncate">
                          {item.title || item.code}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "font-mono text-[10px] px-1.5 py-0.5 rounded shrink-0 transition-colors group-hover/row:hidden",
                          isSelected
                            ? "bg-amber-400/20 text-amber-300 font-bold"
                            : "bg-white/5 text-neutral-400",
                        )}
                      >
                        {item.code}
                      </span>
                      {renderDeleteButton(
                        `${item.code} ${item.title || ""}`,
                        () => onDeleteEvidence?.(item.id),
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
        </div>
      </div>

      {/* Chi tiết biểu mẫu theo đối tượng được chọn */}
      <div className="pt-2 border-t border-white/10 space-y-3">
        <div className="flex items-center justify-between text-[11px] text-neutral-400 font-semibold uppercase tracking-wider">
          <span>
            {activeSectionType === "evidence"
              ? `Khác: ${selectedEvidence?.code || selectedTagCode || "Mới"}`
              : `Chi Tiết: ${selectedTagCode || "..."}`}
          </span>
          <span className="font-mono text-amber-400/90 text-[10px]">
            {activeSectionType === "evidence"
              ? "Tang vật"
              : activeSectionType === "ly_lich"
                ? "A4 Ngang"
                : "A4 Dọc"}
          </span>
        </div>

        {/* Form Vật Chứng / Khác */}
        {activeSectionType === "evidence" ? (
          <div className="rounded-lg bg-black/30 border border-white/5 p-2.5">
            <EvidenceForm
              caseId={caseId}
              evidence={selectedEvidence}
              onChange={onEvidenceChange}
              onDelete={onDeleteEvidence}
            />
          </div>
        ) : activeSectionType === "loi_khai" ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <label className="text-neutral-400 whitespace-nowrap">
                Mã Tag chứng cứ:
              </label>
              <input
                type="text"
                value={lkData.tagCode}
                onChange={(e) =>
                  setLkData((prev) => ({ ...prev, tagCode: e.target.value }))
                }
                className="flex-1 min-w-0 bg-black/40 border border-white/10 rounded px-2.5 py-1 font-mono text-amber-400 font-bold focus:outline-none focus:border-amber-500 text-right"
              />
            </div>

            <div>
              <label className="text-neutral-400 mb-1 block">
                Tên người được lấy lời khai
              </label>
              <input
                type="text"
                value={lkData.subjectName}
                onChange={(e) =>
                  setLkData((prev) => ({
                    ...prev,
                    subjectName: e.target.value,
                  }))
                }
                className="w-full bg-black/40 border border-white/10 rounded px-2.5 py-1.5 text-white font-semibold focus:outline-none focus:border-amber-500"
              />
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <label className="text-neutral-400 whitespace-nowrap">
                Mã Tag chứng cứ:
              </label>
              <input
                type="text"
                value={hsData.tagCode}
                onChange={(e) =>
                  setHsData((prev) => ({ ...prev, tagCode: e.target.value }))
                }
                className="flex-1 min-w-0 bg-black/40 border border-white/10 rounded px-2.5 py-1 font-mono text-amber-400 font-bold focus:outline-none focus:border-amber-500 text-right"
              />
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
