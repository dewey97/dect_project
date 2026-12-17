"use client";

import React, { useMemo, useState, useRef, useEffect } from "react";
import { GripHorizontal, LayoutList, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LoiKhaiData, LyLichData } from "@/lib/types/dossier";
import type { DbDossierDocument } from "@/lib/actions/dossier-actions";
import type { DbCaseDossier, DbCaseEvidence } from "@/lib/types/database";
import { DossierLyLichSheet } from "./dossier-ly-lich-sheet";
import { DossierLoiKhaiSheet } from "./dossier-loi-khai-sheet";
import { DossierEvidenceCard } from "./dossier-evidence-card";
import { FIXED_HS_PAPER, FIXED_LK_PAPER } from "./paper-presets";

type BoardEntry =
  | {
      kind: "hs";
      itemKey: string;
      dossier: DbCaseDossier;
      doc: DbDossierDocument;
    }
  | {
      kind: "lk";
      itemKey: string;
      dossier: DbCaseDossier;
      doc: DbDossierDocument;
    }
  | {
      kind: "ev";
      itemKey: string;
      dossier: DbCaseDossier;
      ev: DbCaseEvidence;
    };

export interface DossierBoardLayoutViewProps {
  dossiers: DbCaseDossier[];
  activeDossier: DbCaseDossier | null;
  hsDocs: DbDossierDocument[];
  lkDocs: DbDossierDocument[];
  evidenceList: DbCaseEvidence[];
  zoomScale: number;
  activeSectionType: "ly_lich" | "loi_khai" | "evidence";
  selectedTagCode: string;
  selectedEvidenceId: string | null;
  hsData: LyLichData;
  lkData: LoiKhaiData;
  highlightEditable: boolean;
  showSeal: boolean;
  sealAngle: number;
  onSelectHs: (doc: DbDossierDocument) => void;
  onSelectLk: (doc: DbDossierDocument) => void;
  onSelectEvidence: (item: DbCaseEvidence) => void;
  updateMatrixHsDocument: (
    tagCode: string,
    updater: (prev: LyLichData) => LyLichData,
  ) => void;
  onUploadHsPhoto: (tagCode: string, file: File) => Promise<void>;
  updateMatrixLkDocument: (
    tagCode: string,
    updater: (prev: LoiKhaiData) => LoiKhaiData,
  ) => void;
  setLightboxUrl: React.Dispatch<React.SetStateAction<string | null>>;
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
}

export function DossierBoardLayoutView({
  dossiers,
  activeDossier,
  hsDocs,
  lkDocs,
  evidenceList,
  zoomScale,
  activeSectionType,
  selectedTagCode,
  selectedEvidenceId,
  hsData,
  lkData,
  highlightEditable,
  showSeal,
  sealAngle,
  onSelectHs,
  onSelectLk,
  onSelectEvidence,
  updateMatrixHsDocument,
  onUploadHsPhoto,
  updateMatrixLkDocument,
  setLightboxUrl,
  onUpdateDossierItemPosition,
  onBatchUpdateDossierLayout,
}: DossierBoardLayoutViewProps) {
  const visibleDossiers = useMemo(
    () => (activeDossier ? [activeDossier] : dossiers),
    [activeDossier, dossiers],
  );

  // Build entries mapped to each visible dossier
  const entries = useMemo(() => {
    const list: BoardEntry[] = [];
    const hsByCode = new Map(
      hsDocs.map((d) => [d.tag_code.trim().toUpperCase(), d]),
    );
    const lkByCode = new Map(
      lkDocs.map((d) => [d.tag_code.trim().toUpperCase(), d]),
    );
    const evByCode = new Map(
      evidenceList.map((e) => [e.code.trim().toUpperCase(), e]),
    );

    const seenKeys = new Set<string>();

    for (const dossier of visibleDossiers) {
      const codes = dossier.document_codes || [];
      for (const rawCode of codes) {
        const norm = rawCode.trim().toUpperCase();
        if (!norm) continue;

        const lk = lkByCode.get(norm);
        if (lk) {
          const itemKey = `lk_${lk.tag_code}`;
          if (!seenKeys.has(itemKey)) {
            seenKeys.add(itemKey);
            list.push({ kind: "lk", itemKey, dossier, doc: lk });
          }
          continue;
        }

        const hs = hsByCode.get(norm);
        if (hs) {
          const itemKey = `hs_${hs.tag_code}`;
          if (!seenKeys.has(itemKey)) {
            seenKeys.add(itemKey);
            list.push({ kind: "hs", itemKey, dossier, doc: hs });
          }
          continue;
        }

        const ev = evByCode.get(norm);
        if (ev) {
          const prefix = ev.kind === "pdf" ? "pdf" : "ev";
          const itemKey = `${prefix}_${ev.code}`;
          if (!seenKeys.has(itemKey)) {
            seenKeys.add(itemKey);
            list.push({ kind: "ev", itemKey, dossier, ev });
          }
        }
      }
    }
    return list;
  }, [visibleDossiers, hsDocs, lkDocs, evidenceList]);

  // Fallback default positions matching DossierCanvasBoard
  const fallbackPositions = useMemo(() => {
    const map: Record<string, { x: number; y: number }> = {};
    let lkIdx = 0;
    let hsIdx = 0;
    let pdfIdx = 0;
    let evIdx = 0;

    for (const entry of entries) {
      if (entry.kind === "lk") {
        map[entry.itemKey] = { x: 80 + lkIdx * 920, y: 80 };
        lkIdx++;
      } else if (entry.kind === "hs") {
        map[entry.itemKey] = { x: 80 + hsIdx * 1180, y: 1380 };
        hsIdx++;
      } else if (entry.ev.kind === "pdf") {
        map[entry.itemKey] = { x: 80 + pdfIdx * 920, y: 2350 };
        pdfIdx++;
      } else {
        map[entry.itemKey] = { x: 80 + evIdx * 360, y: 3300 };
        evIdx++;
      }
    }
    return map;
  }, [entries]);

  const getEntryPosition = (entry: BoardEntry): { x: number; y: number } => {
    const cfg = entry.dossier.layout_config;
    if (cfg && typeof cfg === "object") {
      const exact = cfg[entry.itemKey];
      if (exact && typeof exact.x === "number" && typeof exact.y === "number") {
        return exact;
      }
      const upperKey = entry.itemKey.toUpperCase();
      for (const [k, v] of Object.entries(cfg)) {
        if (
          k.toUpperCase() === upperKey &&
          v &&
          typeof v.x === "number" &&
          typeof v.y === "number"
        ) {
          return v;
        }
      }
    }
    return fallbackPositions[entry.itemKey] || { x: 80, y: 80 };
  };

  // Dragging state
  const [dragging, setDragging] = useState<{
    itemKey: string;
    dossierKey: string;
    x: number;
    y: number;
  } | null>(null);
  const dragSessionRef = useRef<{
    itemKey: string;
    dossierKey: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const zoomScaleRef = useRef(zoomScale);
  zoomScaleRef.current = zoomScale;

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session) return;
      const scale = zoomScaleRef.current || 1;
      const dx = Math.round((e.clientX - session.startClientX) / scale);
      const dy = Math.round((e.clientY - session.startClientY) / scale);
      setDragging({
        itemKey: session.itemKey,
        dossierKey: session.dossierKey,
        x: Math.max(0, session.origX + dx),
        y: Math.max(0, session.origY + dy),
      });
    };

    const handlePointerUp = () => {
      const session = dragSessionRef.current;
      if (!session) return;
      dragSessionRef.current = null;
      setDragging((current) => {
        if (current && current.itemKey === session.itemKey) {
          onUpdateDossierItemPosition(current.dossierKey, current.itemKey, {
            x: current.x,
            y: current.y,
          });
        }
        return null;
      });
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [onUpdateDossierItemPosition]);

  const startDrag = (
    e: React.PointerEvent,
    entry: BoardEntry,
    pos: { x: number; y: number },
  ) => {
    e.stopPropagation();
    e.preventDefault();
    dragSessionRef.current = {
      itemKey: entry.itemKey,
      dossierKey: entry.dossier.dossier_key,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
    setDragging({
      itemKey: entry.itemKey,
      dossierKey: entry.dossier.dossier_key,
      x: pos.x,
      y: pos.y,
    });
  };

  const handleAutoArrange = () => {
    const updatesMap = new Map<string, Record<string, { x: number; y: number }>>();
    const grouped = new Map<string, BoardEntry[]>();
    for (const entry of entries) {
      const k = entry.dossier.dossier_key;
      const arr = grouped.get(k) || [];
      arr.push(entry);
      grouped.set(k, arr);
    }

    let currentY = 80;
    for (const dossier of visibleDossiers) {
      const group = grouped.get(dossier.dossier_key) || [];
      if (group.length === 0) continue;
      const layoutConfig: Record<string, { x: number; y: number }> = {
        ...(dossier.layout_config || {}),
      };
      let cursorX = 80;
      let maxRowHeight = 0;

      for (const entry of group) {
        layoutConfig[entry.itemKey] = { x: cursorX, y: currentY };
        const width =
          entry.kind === "hs" ? 1120 : entry.kind === "lk" ? 860 : 380;
        const height =
          entry.kind === "hs" ? 820 : entry.kind === "lk" ? 1220 : 480;
        cursorX += width;
        maxRowHeight = Math.max(maxRowHeight, height);
      }

      updatesMap.set(dossier.dossier_key, layoutConfig);
      currentY += maxRowHeight + 160;
    }

    onBatchUpdateDossierLayout(
      Array.from(updatesMap.entries()).map(([dossierKey, layoutConfig]) => ({
        dossierKey,
        layoutConfig,
      })),
    );
  };

  return (
    <div
      className="relative w-[8000px] h-[5000px] select-text"
      style={{
        backgroundImage:
          "radial-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px)",
        backgroundSize: "32px 32px",
      }}
    >
      {/* Thanh điều khiển nhanh cho View theo Bộ hồ sơ */}
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="sticky left-6 top-6 z-30 w-fit flex items-center gap-3 bg-[#14161a]/95 border border-amber-500/40 px-4 py-2 rounded-xl backdrop-blur-md shadow-xl text-xs"
      >
        <LayoutList className="size-4 text-amber-400 shrink-0" />
        <span className="text-zinc-200 font-medium">
          Kéo thanh tiêu đề trên từng tài liệu để xếp vị trí đồng bộ sang{" "}
          <strong className="text-amber-300">Gameplay Online</strong>
          {activeDossier ? ` (${activeDossier.title})` : " (Tất cả bộ hồ sơ)"}
        </span>
        <button
          type="button"
          onClick={handleAutoArrange}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-semibold transition-all"
          title="Tự động xếp gọn các tài liệu theo từng hàng bộ hồ sơ (nhớ bấm Lưu sau khi xếp)"
        >
          <Sparkles className="size-3.5" />
          <span>Xếp gọn theo bộ</span>
        </button>
      </div>

      {/* Các tài liệu & vật chứng trên mặt bàn 2D */}
      {entries.map((entry) => {
        const basePos = getEntryPosition(entry);
        const isDraggingThis = dragging?.itemKey === entry.itemKey;
        const pos = isDraggingThis
          ? { x: dragging.x, y: dragging.y }
          : basePos;

        return (
          <div
            key={`${entry.dossier.dossier_key}_${entry.itemKey}`}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              position: "absolute",
              left: `${pos.x}px`,
              top: `${pos.y}px`,
              zIndex: isDraggingThis ? 50 : 10,
            }}
            className={cn(
              "flex flex-col items-stretch transition-shadow",
              isDraggingThis && "shadow-[0_25px_60px_rgba(0,0,0,0.85)]",
            )}
          >
            {/* Thanh kéo vị trí + nhãn bộ hồ sơ */}
            <div
              onPointerDown={(e) => startDrag(e, entry, pos)}
              className="flex items-center justify-between gap-3 px-3 py-1.5 mb-1.5 rounded-lg bg-[#181a20] border border-white/15 hover:border-amber-500/60 cursor-grab active:cursor-grabbing select-none text-[11px] font-mono shadow-md"
              title="Nhấn giữ và kéo để đổi vị trí hiển thị trên bàn chơi"
            >
              <div className="flex items-center gap-2 min-w-0">
                <GripHorizontal className="size-4 text-zinc-400 shrink-0" />
                <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold truncate max-w-[160px]">
                  {entry.dossier.title || entry.dossier.dossier_key}
                </span>
              </div>
              <span className="text-zinc-400 shrink-0">
                x:{pos.x} · y:{pos.y}
              </span>
            </div>

            {entry.kind === "hs" && (
              <DossierLyLichSheet
                docItem={entry.doc}
                docData={
                  (activeSectionType === "ly_lich" &&
                  selectedTagCode === entry.doc.tag_code
                    ? hsData
                    : entry.doc.content) as LyLichData
                }
                docPaper={FIXED_HS_PAPER}
                isSelected={
                  activeSectionType === "ly_lich" &&
                  selectedTagCode === entry.doc.tag_code
                }
                highlightEditable={highlightEditable}
                showSeal={showSeal}
                sealAngle={sealAngle}
                onSelect={() => onSelectHs(entry.doc)}
                onUpdateDoc={updateMatrixHsDocument}
                onUploadPhoto={(file) =>
                  onUploadHsPhoto(entry.doc.tag_code, file)
                }
              />
            )}

            {entry.kind === "lk" && (
              <DossierLoiKhaiSheet
                docItem={entry.doc}
                docData={
                  (activeSectionType === "loi_khai" &&
                  selectedTagCode === entry.doc.tag_code
                    ? lkData
                    : entry.doc.content) as LoiKhaiData
                }
                docPaper={FIXED_LK_PAPER}
                isSelected={
                  activeSectionType === "loi_khai" &&
                  selectedTagCode === entry.doc.tag_code
                }
                highlightEditable={highlightEditable}
                onSelect={() => onSelectLk(entry.doc)}
                onUpdateDoc={updateMatrixLkDocument}
              />
            )}

            {entry.kind === "ev" && (
              <DossierEvidenceCard
                item={entry.ev}
                isSelected={
                  activeSectionType === "evidence" &&
                  (selectedEvidenceId === entry.ev.id ||
                    selectedTagCode === entry.ev.code)
                }
                onSelect={() => onSelectEvidence(entry.ev)}
                onViewImage={(url) => setLightboxUrl(url)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
