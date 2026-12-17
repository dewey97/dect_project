"use client";

import React from "react";
import { cn } from "@/lib/utils";
import type { LoiKhaiData, LyLichData } from "@/lib/types/dossier";
import { type DbDossierDocument } from "@/lib/actions/dossier-actions";
import type { DbCaseDossier, DbCaseEvidence } from "@/lib/types/database";
import { DossierLoiKhaiSheet } from "./dossier-loi-khai-sheet";
import { DossierLyLichSheet } from "./dossier-ly-lich-sheet";
import { DossierEvidenceCard } from "./dossier-evidence-card";
import { DossierBoardLayoutView } from "./dossier-board-layout-view";
import {
  UserCheck,
  FileText,
  Camera,
  X,
  Upload,
  RefreshCw,
} from "lucide-react";
import { toast } from "@/components/ui/toast";
import { FIXED_HS_PAPER, FIXED_LK_PAPER } from "./paper-presets";

export interface DossierStudioWorkspaceProps {
  viewMode: "by_type" | "by_dossier";
  dossiers: DbCaseDossier[];
  onUpdateDossierItemPosition: (
    dossierKey: string,
    itemKey: string,
    pos: { x: number; y: number },
  ) => void;
  onBatchUpdateDossierLayout: (
    updates: Array<{
      dossierKey: string;
      layoutConfig: Record<string, { x: number; y: number }>;
    }>,
  ) => void;
  canvasContainerRef: React.RefObject<HTMLDivElement | null>;
  handleMouseDown: (e: React.MouseEvent) => void;
  handleMouseMove: (e: React.MouseEvent) => void;
  handleMouseUp: () => void;
  isSpacePressed: boolean;
  pan: { x: number; y: number };
  zoomScale: number;
  isPanningRef: React.RefObject<boolean>;
  activeDossier: DbCaseDossier | null;
  displayedHsDocs: DbDossierDocument[];
  displayedLkDocs: DbDossierDocument[];
  displayedEvidence: DbCaseEvidence[];
  setActiveDossierFilterKey: React.Dispatch<
    React.SetStateAction<string | null>
  >;
  activeSectionType: "ly_lich" | "loi_khai" | "evidence";
  selectedTagCode: string;
  hsData: LyLichData;
  highlightEditable: boolean;
  showSeal: boolean;
  sealAngle: number;
  setSelectedTagCode: React.Dispatch<React.SetStateAction<string>>;
  setActiveSectionType: React.Dispatch<
    React.SetStateAction<"ly_lich" | "loi_khai" | "evidence">
  >;
  setHsData: React.Dispatch<React.SetStateAction<LyLichData>>;
  updateMatrixHsDocument: (
    tagCode: string,
    updater: (prev: LyLichData) => LyLichData,
  ) => void;
  onUploadHsPhoto: (tagCode: string, file: File) => Promise<void>;
  lkData: LoiKhaiData;
  setLkData: React.Dispatch<React.SetStateAction<LoiKhaiData>>;
  updateMatrixLkDocument: (
    tagCode: string,
    updater: (prev: LoiKhaiData) => LoiKhaiData,
  ) => void;
  onBulkImport: (files: FileList) => Promise<void>;
  isBulkImporting: boolean;
  bulkImportProgress: { done: number; total: number } | null;
  selectedEvidenceId: string | null;
  handleSelectEvidence: (item: DbCaseEvidence) => void;
  setLightboxUrl: React.Dispatch<React.SetStateAction<string | null>>;
}

export function DossierStudioWorkspace({
  viewMode,
  dossiers,
  onUpdateDossierItemPosition,
  onBatchUpdateDossierLayout,
  canvasContainerRef,
  handleMouseDown,
  handleMouseMove,
  handleMouseUp,
  isSpacePressed,
  pan,
  zoomScale,
  isPanningRef,
  activeDossier,
  displayedHsDocs,
  displayedLkDocs,
  displayedEvidence,
  setActiveDossierFilterKey,
  activeSectionType,
  selectedTagCode,
  hsData,
  highlightEditable,
  showSeal,
  sealAngle,
  setSelectedTagCode,
  setActiveSectionType,
  setHsData,
  updateMatrixHsDocument,
  onUploadHsPhoto,
  lkData,
  setLkData,
  updateMatrixLkDocument,
  onBulkImport,
  isBulkImporting,
  bulkImportProgress,
  selectedEvidenceId,
  handleSelectEvidence,
  setLightboxUrl,
}: DossierStudioWorkspaceProps) {
  const missingFileCount = displayedEvidence.filter(
    (e) => !e.file_url && !e.thumb_url,
  ).length;

  return (
    <main
      ref={canvasContainerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      className={cn(
        "flex-1 h-full min-h-0 overflow-hidden bg-[#0a0c0e] relative select-none",
        isSpacePressed
          ? "cursor-grab active:cursor-grabbing"
          : "cursor-default",
      )}
    >
      {/* Infinite Vector Surface Transform Layer */}
      <div
        style={{
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0px) scale(${zoomScale})`,
          transformOrigin: "0 0",
          willChange: "transform",
          transition: isPanningRef.current
            ? "none"
            : "transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        className="absolute top-0 left-0 min-w-fit min-h-fit p-10 flex flex-col gap-16 select-text"
      >
        {/* Thanh thông báo đang lọc theo bộ hồ sơ (nếu có) */}
        {activeDossier && (
          <div className="sticky left-0 top-0 z-20 flex items-center gap-2.5 bg-amber-950/80 border border-amber-500/50 text-amber-200 px-4 py-2 rounded-xl backdrop-blur-md text-xs font-semibold w-fit shadow-lg">
            <span>
              Đang xem bộ hồ sơ:{" "}
              <strong className="text-white text-sm">
                {activeDossier.title || activeDossier.dossier_key}
              </strong>{" "}
              (
              {displayedHsDocs.length +
                displayedLkDocs.length +
                displayedEvidence.length}{" "}
              tài liệu & vật chứng)
            </span>
            <button
              type="button"
              onClick={() => setActiveDossierFilterKey(null)}
              className="ml-2 px-2 py-0.5 rounded bg-black/50 hover:bg-black/80 text-amber-300 hover:text-white text-[11px] font-bold transition-all border border-amber-400/30"
            >
              ✕ Xem tất cả
            </button>
          </div>
        )}

        {viewMode === "by_dossier" ? (
          <DossierBoardLayoutView
            dossiers={dossiers}
            activeDossier={activeDossier}
            hsDocs={displayedHsDocs}
            lkDocs={displayedLkDocs}
            evidenceList={displayedEvidence}
            zoomScale={zoomScale}
            activeSectionType={activeSectionType}
            selectedTagCode={selectedTagCode}
            selectedEvidenceId={selectedEvidenceId}
            hsData={hsData}
            lkData={lkData}
            highlightEditable={highlightEditable}
            showSeal={showSeal}
            sealAngle={sealAngle}
            onSelectHs={(docItem) => {
              setSelectedTagCode(docItem.tag_code);
              setActiveSectionType("ly_lich");
              setHsData(docItem.content as LyLichData);
            }}
            onSelectLk={(docItem) => {
              setSelectedTagCode(docItem.tag_code);
              setActiveSectionType("loi_khai");
              setLkData(docItem.content as LoiKhaiData);
            }}
            onSelectEvidence={handleSelectEvidence}
            updateMatrixHsDocument={updateMatrixHsDocument}
            onUploadHsPhoto={onUploadHsPhoto}
            updateMatrixLkDocument={updateMatrixLkDocument}
            setLightboxUrl={setLightboxUrl}
            onUpdateDossierItemPosition={onUpdateDossierItemPosition}
            onBatchUpdateDossierLayout={onBatchUpdateDossierLayout}
          />
        ) : (
          <>
        {/* PHÂN KHU 1: HỒ SƠ LÝ LỊCH (A4 NGANG) */}
        <div id="canvas-ly-lich-section" className="flex flex-col gap-4">
          <div className="sticky left-0 z-10 flex items-center gap-2.5 bg-[#141618]/90 border border-white/10 px-3.5 py-1.5 rounded-lg w-fit backdrop-blur-md shadow-sm">
            <UserCheck className="size-4 text-amber-400" />
            <span className="font-bold text-xs uppercase tracking-wider text-neutral-200">
              Hồ Sơ Lý Lịch ({displayedHsDocs.length})
            </span>
            <span className="text-[10px] text-neutral-400 font-mono border-l border-white/10 pl-2">
              A4 Ngang
            </span>
          </div>
          <div className="flex flex-row items-start gap-12">
            {displayedHsDocs.map((docItem) => {
              const isSelected =
                activeSectionType === "ly_lich" &&
                selectedTagCode === docItem.tag_code;
              const docData = (
                isSelected ? hsData : docItem.content
              ) as LyLichData;

              return (
                <DossierLyLichSheet
                  key={docItem.id}
                  docItem={docItem}
                  docData={docData}
                  docPaper={FIXED_HS_PAPER}
                  isSelected={isSelected}
                  highlightEditable={highlightEditable}
                  showSeal={showSeal}
                  sealAngle={sealAngle}
                  onSelect={() => {
                    setSelectedTagCode(docItem.tag_code);
                    setActiveSectionType("ly_lich");
                    setHsData(docItem.content as LyLichData);
                  }}
                  onUpdateDoc={updateMatrixHsDocument}
                  onUploadPhoto={(file) =>
                    onUploadHsPhoto(docItem.tag_code, file)
                  }
                />
              );
            })}
          </div>
        </div>

        {/* PHÂN KHU 2: BIÊN BẢN GHI LỜI KHAI (A4 DỌC) */}
        <div id="canvas-loi-khai-section" className="flex flex-col gap-4">
          <div className="sticky left-0 z-10 flex items-center gap-2.5 bg-[#141618]/90 border border-white/10 px-3.5 py-1.5 rounded-lg w-fit backdrop-blur-md shadow-sm">
            <FileText className="size-4 text-amber-400" />
            <span className="font-bold text-xs uppercase tracking-wider text-neutral-200">
              Biên Bản Ghi Lời Khai ({displayedLkDocs.length})
            </span>
            <span className="text-[10px] text-neutral-400 font-mono border-l border-white/10 pl-2">
              A4 Dọc
            </span>
          </div>
          <div className="flex flex-row items-start gap-12">
            {displayedLkDocs.map((docItem) => {
              const isSelected =
                activeSectionType === "loi_khai" &&
                selectedTagCode === docItem.tag_code;
              const docData = (
                isSelected ? lkData : docItem.content
              ) as LoiKhaiData;

              return (
                <DossierLoiKhaiSheet
                  key={docItem.id}
                  docItem={docItem}
                  docData={docData}
                  docPaper={FIXED_LK_PAPER}
                  isSelected={isSelected}
                  highlightEditable={highlightEditable}
                  onSelect={() => {
                    setSelectedTagCode(docItem.tag_code);
                    setActiveSectionType("loi_khai");
                    setLkData(docItem.content as LoiKhaiData);
                  }}
                  onUpdateDoc={updateMatrixLkDocument}
                />
              );
            })}
          </div>
        </div>

        {/* PHÂN KHU 3: VẬT CHỨNG & ẢNH HIỆN TRƯỜNG */}
        <div id="canvas-evidence-section" className="flex flex-col gap-4">
          <div className="sticky left-0 z-10 flex items-center justify-between bg-[#141618]/90 border border-white/10 px-3.5 py-1.5 rounded-lg w-fit backdrop-blur-md shadow-sm gap-4">
            <div className="flex items-center gap-2">
              <Camera className="size-4 text-amber-400" />
              <span className="font-bold text-xs uppercase tracking-wider text-neutral-200">
                Vật Chứng & Ảnh Hiện Trường ({displayedEvidence.length})
              </span>
              <span className="text-[10px] text-neutral-400 font-mono border-l border-white/10 pl-2">
                Ảnh / PDF
              </span>
              {missingFileCount > 0 && (
                <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                  {missingFileCount} chưa có tệp
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 ml-2">
              <label
                className={cn(
                  "flex items-center gap-1 text-[11px] font-bold cursor-pointer transition-colors",
                  isBulkImporting
                    ? "text-emerald-300 pointer-events-none"
                    : "text-emerald-400 hover:text-emerald-300",
                )}
              >
                {isBulkImporting ? (
                  <RefreshCw className="size-3 animate-spin" />
                ) : (
                  <Upload className="size-3" />
                )}
                <span>
                  {isBulkImporting && bulkImportProgress
                    ? `${bulkImportProgress.done}/${bulkImportProgress.total}`
                    : "Import"}
                </span>
                <input
                  type="file"
                  multiple
                  accept="image/*,.pdf"
                  className="hidden"
                  disabled={isBulkImporting}
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      onBulkImport(e.target.files);
                      e.target.value = "";
                    }
                  }}
                />
              </label>
            </div>
          </div>

          <div className="flex flex-row items-start gap-8">
            {displayedEvidence.map((item) => {
              const isSelected =
                activeSectionType === "evidence" &&
                (selectedEvidenceId === item.id ||
                  selectedTagCode === item.code);

              return (
                <DossierEvidenceCard
                  key={item.id}
                  item={item}
                  isSelected={isSelected}
                  onSelect={() => handleSelectEvidence(item)}
                  onViewImage={(url) => setLightboxUrl(url)}
                />
              );
            })}
          </div>
        </div>
          </>
        )}
      </div>
    </main>
  );
}
