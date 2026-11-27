"use client";

import { isAnswerKind } from "@/lib/checkpoints/kinds";
import type {
  CaseConnection,
  PinPoint,
} from "@/components/investigation/board/renderer/hero-interactive";
import { getCanonicalSuspectKey } from "@/lib/cases/characters";
import { normalizeForMatch } from "@/lib/utils/text";
import { normalizeImageUrl } from "@/lib/utils";
import { normalizeCaseId } from "@/lib/cases/case-id";
import type { DbCaseBoardNode, DbCaseCharacter } from "@/lib/types/database";
import type { Checkpoint } from "@/lib/types";
import type { SuspectItem } from "./use-investigation-state";

/**
 * Tính vị trí lưới xác định (lưới theo slot_index) khi thiếu tọa độ tùy chỉnh.
 * Phân bố đều trong khoảng an toàn [0.1, 0.9] của bàn điều tra.
 */
export function computeDeterministicGridPosition(
  slotIndex: number,
  isMobile = false,
): { x: number; y: number } {
  const cols = isMobile ? 3 : 4;
  const col = slotIndex % cols;
  const row = Math.floor(slotIndex / cols);

  const startX = isMobile ? 0.2 : 0.24;
  const stepX = isMobile ? 0.28 : 0.2;
  const startY = isMobile ? 0.24 : 0.28;
  const stepY = isMobile ? 0.22 : 0.22;

  const x = Number(
    Math.min(Math.max(startX + col * stepX, 0.12), 0.88).toFixed(3),
  );
  const y = Number(
    Math.min(Math.max(startY + row * stepY, 0.14), 0.88).toFixed(3),
  );

  return { x, y };
}

export type SheetPinnedItem = {
  code?: string | null;
  photo_code?: string | null;
  label?: string | null;
  title?: string | null;
  drive_url?: string | null;
  direct_cdn_url?: string | null;
  url?: string | null;
  description?: string | null;
  category?: string | null;
  board_x?: string | number | null;
  board_y?: string | number | null;
};

export type PinBuilderInput = {
  isStudioMode?: boolean;
  isMobile: boolean;
  caseId?: string;
  caseSlug?: string;
  characters?: DbCaseCharacter[];
  checkpoints?: Checkpoint[];
  boardNodes?: DbCaseBoardNode[];
  evidence?: SheetPinnedItem[];
  positions?: Record<string, { x: number; y: number }>;

  // Tương thích ngược với các caller hiện tại (main-investigation-canvas):
  effectiveSuspects?: SuspectItem[];
  sheetPhotoMap?: Record<string, string>;
  sheetPinnedItems?: SheetPinnedItem[];
  followupCulpritIds?: string[];
  effectiveReinvestigateUnlocked?: boolean;
  effectivePhoneSolved?: boolean;
  effectiveIndictmentSolved?: boolean;
  isReinvestigateBlinking?: boolean;
  caseCheckpoints?:
    | Checkpoint[]
    | Array<{
        id: string;
        title?: string;
        question?: string;
        [key: string]: unknown;
      }>;
  victimName?: string;
  /**
   * Flow câu hỏi: chỉ giữ ghim checkpoint đang mở (đủ tiền đề `depends_on`).
   * Bỏ trống (Studio) = hiện mọi ghim.
   */
  openCheckpointIds?: ReadonlySet<string>;
  /** Checkpoint đã giải: ghim hiện trạng thái đã xong. */
  solvedCheckpointIds?: ReadonlySet<string>;
};

/**
 * Trợ giúp lấy vị trí theo thứ tự ưu tiên:
 * 1. positions (boardgame_pins / kéo tay)
 * 2. config.position (desktop / mobile)
 * 3. Lưới tự tính theo slotIndex
 */
function resolveNodePosition(
  primaryId: string,
  configPosition:
    | { desktop?: { x: number; y: number }; mobile?: { x: number; y: number } }
    | undefined,
  slotIndex: number,
  isMobile: boolean,
  positions: Record<string, { x: number; y: number }> | undefined,
  hardcodedDefault?: { x: number; y: number },
  pinHint?: Partial<PinPoint>,
): { x: number; y: number } {
  if (positions) {
    if (positions[primaryId]) return positions[primaryId];
    if (pinHint) {
      const matched = findMatchingOverride(
        { id: primaryId, ...pinHint } as PinPoint,
        positions,
      );
      if (matched) return matched;
    }
  }

  const explicit = isMobile ? configPosition?.mobile : configPosition?.desktop;
  if (
    explicit &&
    typeof explicit.x === "number" &&
    typeof explicit.y === "number"
  ) {
    return { x: explicit.x, y: explicit.y };
  }

  if (hardcodedDefault) {
    return hardcodedDefault;
  }

  return computeDeterministicGridPosition(slotIndex, isMobile);
}

/**
 * Dựng danh sách toàn bộ các node (PinPoint) trên bảng điều tra từ dữ liệu.
 */
export function buildCustomPins(input: PinBuilderInput): PinPoint[] {
  const caseSlug = normalizeCaseId(
    input.caseSlug || input.caseId || "case_000",
  );
  const isMobile = input.isMobile;
  const positions = input.positions;

  const characters = input.characters || [];
  const pins: PinPoint[] = [];

  // ============================================================================
  // CHECKPOINTS REFERENCE (Định nghĩa trước để tránh lỗi TDZ ReferenceError)
  // ============================================================================
  const allCheckpoints = (input.checkpoints ||
    input.caseCheckpoints ||
    []) as Array<{
    id: string;
    kind?: string;
    title?: string;
    subjectKey?: string;
    subject_key?: string;
    boardConfig?: {
      pin_title?: string;
      position?: {
        desktop?: { x: number; y: number };
        mobile?: { x: number; y: number };
      };
    };
    board_config?: {
      pin_title?: string;
      position?: {
        desktop?: { x: number; y: number };
        mobile?: { x: number; y: number };
      };
    };
    [key: string]: unknown;
  }>;

  // ============================================================================
  // 1. BOARD NODES (Node hệ thống & Ghim cố định)
  // ============================================================================
  const hasDbBoardNodes = Boolean(
    input.boardNodes && input.boardNodes.length > 0,
  );

  if (hasDbBoardNodes && input.boardNodes) {
    const victimName = input.victimName || "Nạn nhân";

    input.boardNodes.forEach((node) => {
      const cfg = (node.config as any) || {};
      if (cfg.hidden === true) return;
      if (node.node_kind === "evidence_hub") return;

      if (node.checkpoint_id) {
        const linkedCp = allCheckpoints.find(
          (c) =>
            c.id === node.checkpoint_id ||
            (c as any).checkpoint_id === node.checkpoint_id,
        );
        const cpBoardCfg = (linkedCp?.boardConfig ||
          linkedCp?.board_config) as any;
        if (cpBoardCfg?.hidden === true) return;
      }

      const pos = resolveNodePosition(
        node.id,
        cfg.position,
        node.slot_index,
        isMobile,
        positions,
      );

      let detail = node.title ? `Vật chứng / Khu vực: ${node.title}` : "";
      let photoUrl =
        cfg.photo_url ||
        (cfg.display_mode === "photo"
          ? "/images/avatar_placeholder.svg"
          : undefined);
      let scale =
        typeof cfg.scale === "number" && cfg.scale > 0 ? cfg.scale : 1.0;
      const rotation = typeof cfg.rotation === "number" ? cfg.rotation : 0;
      let color = (cfg.note_style as PinPoint["color"]) || "yellow";
      let pinColor: PinPoint["pinColor"] = "yellow";
      let noteColor: PinPoint["noteColor"] =
        (cfg.note_color as PinPoint["noteColor"]) ||
        (cfg.note_style ? "white" : undefined);
      let pulseBorder: boolean | undefined = undefined;

      if (node.node_kind === "victim_phone") {
        detail = `Vật chứng: Điện thoại thu giữ của nạn nhân ${victimName}`;
        if (!photoUrl) photoUrl = "/phone.png";
        if (typeof cfg.scale !== "number") scale = 0.85;
      } else if (node.node_kind === "reinvestigate") {
        detail = "Mở biên bản và rà soát toàn cảnh 360 hiện trường vụ án";
        if (!photoUrl) photoUrl = `/images/cases/${caseSlug}/crime_scene.png`;
        if (typeof cfg.scale !== "number") scale = 0.95;
        if (!noteColor) noteColor = "white";
        pulseBorder = input.isReinvestigateBlinking;
      } else if (node.node_kind === "suspects_hub") {
        detail = "Thêm và xem danh sách nghi phạm vụ án";
        color = cfg.pin_color || (isMobile ? "yellow" : "red");
        pinColor = cfg.pin_color || (isMobile ? "yellow" : "red");
        if (!noteColor) noteColor = "yellow";
      } else if (node.node_kind === "victim") {
        const vChar =
          (node.subject_key &&
            characters.find((c) => c.key === node.subject_key)) ||
          characters.find((c) => c.role === "victim");
        detail = `Hồ sơ nạn nhân: ${vChar?.name || node.title || victimName}`;
        const charAvatar =
          vChar?.avatar_url ||
          (vChar as unknown as { avatarUrl?: string })?.avatarUrl ||
          (vChar?.key ? input.sheetPhotoMap?.[vChar.key] : undefined) ||
          input.sheetPhotoMap?.["victim"] ||
          (vChar?.key
            ? input.sheetPhotoMap?.[`avatar_${vChar.key}`]
            : undefined);
        if (charAvatar) {
          photoUrl = charAvatar;
        } else if (!photoUrl) {
          photoUrl = "/images/avatar_placeholder.svg";
        }
        if (!noteColor) noteColor = "white";
      }

      const victimChar =
        node.node_kind === "victim"
          ? (node.subject_key &&
              characters.find((c) => c.key === node.subject_key)) ||
            characters.find((c) => c.role === "victim")
          : undefined;

      pins.push({
        id: node.id,
        nodeKind: node.node_kind,
        subjectKey:
          node.subject_key ||
          (node.node_kind === "victim" ? victimChar?.key : undefined),
        checkpointId: node.checkpoint_id || undefined,
        x: pos.x,
        y: pos.y,
        label:
          cfg.pin_title || victimChar?.name || node.title || node.node_kind,
        detail,
        photoUrl,
        noteTextureUrl: undefined,
        isAvatar: node.node_kind === "victim",
        color: pinColor,
        pinColor,
        noteColor,
        displayMode: cfg.display_mode || (photoUrl ? "photo" : "note"),
        hasPin: Boolean(
          cfg.has_pin ?? (cfg.display_mode === "photo" || Boolean(photoUrl)),
        ),
        isPolaroid: cfg.is_polaroid !== false,
        textScale:
          typeof cfg.text_scale === "number" && cfg.text_scale > 0
            ? cfg.text_scale
            : 1.0,
        scale,
        rotation,
        zIndex:
          typeof (cfg as any)?.z_index === "number" ? (cfg as any).z_index : 0,
        pulseBorder,
        actionType: "info",
      });
    });
  }

  // ============================================================================
  // 2. CHECKPOINTS (phone_lookup, indictment, followup)
  // ============================================================================
  const processedCpIds = new Set<string>();

  // 2.1. Checkpoint: phone_lookup
  const phoneCp = allCheckpoints.find(
    (cp) =>
      cp.kind === "phone_lookup" ||
      cp.id.includes("phone") ||
      cp.id.includes("-0"),
  );
  if (phoneCp) {
    const phoneCpId = phoneCp.id;
    processedCpIds.add(phoneCp.id);
    if ((phoneCp as any).checkpoint_id)
      processedCpIds.add((phoneCp as any).checkpoint_id);

    const phoneNodeId = `${caseSlug}:phone_lookup:${phoneCpId || "system"}`;
    const phoneBoardCfg = (phoneCp.boardConfig || phoneCp.board_config) as any;
    const isPhoneHidden = phoneBoardCfg?.hidden === true;

    if (!isPhoneHidden) {
      const phonePos = resolveNodePosition(
        phoneNodeId,
        phoneBoardCfg?.position,
        0,
        isMobile,
        positions,
        { x: 0.42, y: 0.27 },
      );
      const victimName = input.victimName || "Nạn nhân";
      const phoneDetail = input.effectivePhoneSolved
        ? "Đã xác minh danh tính SĐT thành công"
        : `Tra cứu SĐT & khai thác dữ liệu điện thoại nạn nhân ${victimName}`;

      pins.push({
        id: phoneNodeId,
        nodeKind: "phone_lookup",
        checkpointId: phoneCpId,
        legacyId: undefined,
        x: phonePos.x,
        y: phonePos.y,
        label: phoneBoardCfg?.pin_title || "Mở rộng điều tra",
        detail: phoneDetail,
        color: input.effectivePhoneSolved ? "cyan" : "yellow",
        pinColor:
          phoneBoardCfg?.pin_color ||
          (input.effectivePhoneSolved ? "cyan" : "yellow"),
        noteColor: phoneBoardCfg?.note_color || "white",
        displayMode: phoneBoardCfg?.display_mode || "note",
        hasPin: Boolean(phoneBoardCfg?.has_pin),
        zIndex:
          typeof phoneBoardCfg?.z_index === "number"
            ? phoneBoardCfg.z_index
            : 0,
        isSolved: input.effectivePhoneSolved,
        actionType: phoneCpId ? "sheet_checkpoint" : "info",
        rotation:
          typeof phoneBoardCfg?.rotation === "number"
            ? phoneBoardCfg.rotation
            : 0,
        scale:
          typeof phoneBoardCfg?.scale === "number" && phoneBoardCfg.scale > 0
            ? phoneBoardCfg.scale
            : 1.0,
        hasExplicitScale:
          typeof phoneBoardCfg?.scale === "number" && phoneBoardCfg.scale > 0,
        hasExplicitRotation:
          typeof phoneBoardCfg?.rotation === "number" &&
          phoneBoardCfg.rotation !== 0,
      });
    }
  }

  // 2.2. Checkpoint: indictment
  const indictmentCp = allCheckpoints.find(
    (cp) =>
      cp.kind === "indictment" ||
      cp.id.includes("indictment") ||
      cp.id.includes("-2b"),
  );
  if (indictmentCp) {
    const indictmentCpId = indictmentCp.id;
    processedCpIds.add(indictmentCp.id);
    if ((indictmentCp as any).checkpoint_id)
      processedCpIds.add((indictmentCp as any).checkpoint_id);

    const indictmentNodeId = `${caseSlug}:indictment:${indictmentCpId || "verdict"}`;
    const indictmentBoardCfg = (indictmentCp.boardConfig ||
      indictmentCp.board_config) as any;
    const isIndictmentHidden = indictmentBoardCfg?.hidden === true;

    if (!isIndictmentHidden) {
      const indictmentPos = resolveNodePosition(
        indictmentNodeId,
        indictmentBoardCfg?.position,
        4,
        isMobile,
        positions,
        { x: 0.22, y: 0.8 },
      );
      pins.push({
        id: indictmentNodeId,
        nodeKind: "indictment",
        checkpointId: indictmentCpId,
        legacyId: undefined,
        x: indictmentPos.x,
        y: indictmentPos.y,
        label: indictmentBoardCfg?.pin_title || "Bản kết luận điều tra",
        detail: input.effectiveIndictmentSolved
          ? "Bản cáo trạng đã được Viện Kiểm sát phê chuẩn!"
          : "Lập bản cáo trạng gửi Viện Kiểm sát",
        color: "red",
        pinColor: indictmentBoardCfg?.pin_color || "red",
        noteColor: indictmentBoardCfg?.note_color || "white",
        displayMode: indictmentBoardCfg?.display_mode || "note",
        hasPin: Boolean(indictmentBoardCfg?.has_pin ?? true),
        zIndex:
          typeof indictmentBoardCfg?.z_index === "number"
            ? indictmentBoardCfg.z_index
            : 0,
        isSolved: input.effectiveIndictmentSolved,
        actionType: indictmentCpId ? "sheet_checkpoint" : "info",
        rotation:
          typeof indictmentBoardCfg?.rotation === "number"
            ? indictmentBoardCfg.rotation
            : 0,
        scale:
          typeof indictmentBoardCfg?.scale === "number" &&
          indictmentBoardCfg.scale > 0
            ? indictmentBoardCfg.scale
            : 1.0,
        hasExplicitScale:
          typeof indictmentBoardCfg?.scale === "number" &&
          indictmentBoardCfg.scale > 0,
        hasExplicitRotation:
          typeof indictmentBoardCfg?.rotation === "number" &&
          indictmentBoardCfg.rotation !== 0,
      });
    }
  }

  // ============================================================================
  // 3. SUSPECTS (Nhân vật nghi phạm)
  // ============================================================================
  const effectiveSuspects = input.effectiveSuspects || [];

  // Gom danh sách nghi phạm hợp nhất (ưu tiên characters context có avatar_url)
  const suspectsList = effectiveSuspects.map((s, idx) => {
    const { canonicalId, canonicalName, photoUrl, slotIndex } =
      getCanonicalSuspectKey(s);
    const char = characters.find(
      (c) =>
        c.key === canonicalId ||
        (s.id && c.key === s.id.toLowerCase()) ||
        normalizeForMatch(c.name || "") === normalizeForMatch(s.name || ""),
    );

    return {
      key: canonicalId,
      name: canonicalName || char?.name || s.name,
      avatarUrl:
        char?.avatar_url ||
        (char as unknown as { avatarUrl?: string })?.avatarUrl ||
        photoUrl,
      slotIndex: typeof slotIndex === "number" ? slotIndex : idx,
      clueCount: s.clueIds ? s.clueIds.length : 0,
      originalSuspect: s,
    };
  });

  // Tọa độ chuẩn 3 nghi phạm chính của case_000 nếu chưa kéo tay
  const c0DefaultSuspectCoords: Record<string, { x: number; y: number }> = {
    vu: { x: 0.44, y: 0.58 },
    tung: { x: 0.6, y: 0.54 },
    ha: { x: 0.76, y: 0.62 },
  };

  suspectsList.forEach((s) => {
    const primaryId = `${caseSlug}:suspect:${s.key}`;

    // Tìm checkpoint thẩm tra tương ứng (ưu tiên kind === suspect_interrogation)
    let matchCp = allCheckpoints.find((cp) => {
      if (cp.kind !== "suspect_interrogation") return false;

      // 1. Khớp dứt khoát theo subject_key / subjectKey nếu có
      const sKey = (cp.subjectKey || cp.subject_key || "").trim().toLowerCase();
      if (sKey) {
        return sKey === s.key;
      }

      // 2. Khớp theo checkpoint ID định danh
      const cpIdLower = (
        cp.id ||
        (cp as any).checkpoint_id ||
        ""
      ).toLowerCase();
      if (
        cpIdLower.endsWith(`:${s.key}`) ||
        cpIdLower.endsWith(`-${s.key}`) ||
        cpIdLower.includes(`:${s.key}:`) ||
        cpIdLower.includes(`-${s.key}-`)
      ) {
        return true;
      }

      // 3. Fallback chỉ khi hoàn toàn không có subject_key: khớp theo tên đầy đủ không dấu hoặc từ nguyên vẹn
      const titleClean = normalizeForMatch(cp.title || "").toLowerCase();
      const sNameClean = normalizeForMatch(s.name || "").toLowerCase();
      if (sNameClean && titleClean.includes(sNameClean)) return true;

      const titleWords = titleClean.split(/[^a-z0-9_]+/);
      return titleWords.includes(s.key);
    });
    if (!matchCp) {
      matchCp = allCheckpoints.find((cp) => {
        const sKey = (cp.subjectKey || cp.subject_key || "")
          .trim()
          .toLowerCase();
        return sKey && sKey === s.key;
      });
    }
    if (matchCp) {
      processedCpIds.add(matchCp.id);
      if ((matchCp as any).checkpoint_id)
        processedCpIds.add((matchCp as any).checkpoint_id);
    }

    const cpBoardCfg = (matchCp?.boardConfig || matchCp?.board_config) as any;
    if (cpBoardCfg?.hidden === true) return;

    const fallbackCoord = c0DefaultSuspectCoords[s.key]
      ? c0DefaultSuspectCoords[s.key]
      : undefined;

    const pos = resolveNodePosition(
      primaryId,
      undefined,
      s.slotIndex,
      isMobile,
      positions,
      fallbackCoord,
    );

    const displayMode = cpBoardCfg?.display_mode || "photo";
    const photoUrl =
      displayMode === "photo"
        ? cpBoardCfg?.photo_url ||
          s.avatarUrl ||
          input.sheetPhotoMap?.[s.key] ||
          "/images/avatar_placeholder.svg"
        : undefined;
    const noteTemplate =
      cpBoardCfg?.note_template ||
      (displayMode === "note" ? "custom" : undefined);
    const noteColor = cpBoardCfg?.note_color || "yellow";
    const pinColor =
      cpBoardCfg?.pin_color || (displayMode === "photo" ? "blue" : "yellow");
    const label = cpBoardCfg?.pin_title || s.name;
    const pulseBorder = Boolean(cpBoardCfg?.pulse);

    pins.push({
      id: primaryId,
      nodeKind:
        displayMode === "photo"
          ? "suspect"
          : displayMode === "badge"
            ? "badge"
            : "note",
      subjectKey: s.key,
      checkpointId: matchCp?.id,
      x: pos.x,
      y: pos.y,
      label,
      detail: `Nghi phạm: ${s.name} (${s.clueCount} manh mối liên quan)`,
      color: pinColor,
      pinColor,
      noteColor,
      displayMode,
      noteTemplate,
      photoUrl,
      isAvatar: displayMode === "photo",
      hasPin: Boolean(cpBoardCfg?.has_pin ?? displayMode === "photo"),
      isPolaroid: cpBoardCfg?.is_polaroid !== false,
      textScale:
        typeof cpBoardCfg?.text_scale === "number" && cpBoardCfg.text_scale > 0
          ? cpBoardCfg.text_scale
          : 1.0,
      zIndex: typeof cpBoardCfg?.z_index === "number" ? cpBoardCfg.z_index : 0,
      pulseBorder,
      actionType: matchCp?.id ? "sheet_checkpoint" : "info",
      rotation:
        typeof cpBoardCfg?.rotation === "number" ? cpBoardCfg.rotation : 0,
      scale:
        typeof cpBoardCfg?.scale === "number" && cpBoardCfg.scale > 0
          ? cpBoardCfg.scale
          : 1.0,
      hasExplicitScale:
        typeof cpBoardCfg?.scale === "number" && cpBoardCfg.scale > 0,
      hasExplicitRotation:
        typeof cpBoardCfg?.rotation === "number" && cpBoardCfg.rotation !== 0,
    });
  });

  // ============================================================================
  // 4. FOLLOWUP PINS (Ghim Nghi vấn mở rộng)
  // ============================================================================
  const activeFollowupSet = new Set<string>(input.followupCulpritIds || []);

  suspectsList.forEach((s) => {
    // Flow câu hỏi: ghim câu phụ lên bảng khi checkpoint mở (lọc cuối hàm).
    if (
      !input.isStudioMode &&
      !input.openCheckpointIds &&
      !activeFollowupSet.has(s.key)
    )
      return;

    // Tìm checkpoint followup khớp chính xác với nghi phạm s
    const matchCp = allCheckpoints.find((cp) => {
      if (
        processedCpIds.has(cp.id) ||
        ((cp as any).checkpoint_id &&
          processedCpIds.has((cp as any).checkpoint_id))
      ) {
        return false;
      }

      const isFollowup =
        isAnswerKind(cp.kind) ||
        cp.id.toLowerCase().includes("followup") ||
        Boolean(cp.followupOf);
      if (!isFollowup) return false;

      // 1. Khớp ưu tiên: subjectKey / subject_key
      const sKey = (cp.subjectKey || cp.subject_key || "").trim().toLowerCase();
      if (sKey) {
        return sKey === s.key;
      }

      // 2. Khớp qua followupOf với ranh giới từ dứt khoát
      if (cp.followupOf) {
        const fOf = String(cp.followupOf).toLowerCase().trim();
        if (
          fOf === s.key ||
          fOf.endsWith(`-${s.key}`) ||
          fOf.endsWith(`:${s.key}`) ||
          fOf.includes(`-${s.key}-`) ||
          fOf.includes(`:${s.key}:`)
        ) {
          return true;
        }
      }

      // 3. Khớp qua checkpoint id định danh với ranh giới rõ ràng
      const cpIdLower = (
        cp.id ||
        (cp as any).checkpoint_id ||
        ""
      ).toLowerCase();
      if (
        cpIdLower.endsWith(`-${s.key}`) ||
        cpIdLower.endsWith(`:${s.key}`) ||
        cpIdLower.includes(`followup-${s.key}`) ||
        cpIdLower.includes(`:${s.key}:`) ||
        cpIdLower.includes(`-${s.key}-`)
      ) {
        return true;
      }

      // 4. Khớp qua tên đầy đủ hoặc từ nguyên vẹn trong title (tránh substring như "thanh" chứa "ha")
      const titleClean = normalizeForMatch(cp.title || "").toLowerCase();
      const sNameClean = normalizeForMatch(s.name || "").toLowerCase();
      if (sNameClean && titleClean.includes(sNameClean)) return true;

      const titleWords = titleClean.split(/[^a-z0-9_]+/);
      return titleWords.includes(s.key);
    });

    if (!matchCp) return;
    processedCpIds.add(matchCp.id);
    if ((matchCp as any).checkpoint_id)
      processedCpIds.add((matchCp as any).checkpoint_id);

    const boardCfg = (matchCp.boardConfig || matchCp.board_config) as any;
    if (boardCfg?.hidden === true) return;

    const primaryId = `${caseSlug}:followup:${s.key}`;

    const suspectPin = pins.find(
      (p) => p.nodeKind === "suspect" && p.subjectKey === s.key,
    );
    // Chưa có vị trí lưu: đặt ngay dưới ghim nghi phạm tương ứng.
    const fallbackCoord = suspectPin
      ? { x: suspectPin.x, y: Math.min(suspectPin.y + 0.22, 0.88) }
      : undefined;

    const pos = resolveNodePosition(
      primaryId,
      boardCfg?.position,
      s.slotIndex + 8,
      isMobile,
      positions,
      fallbackCoord,
    );

    const displayMode =
      boardCfg?.display_mode || (boardCfg?.photo_url ? "photo" : "note");
    const photoUrl =
      displayMode === "photo"
        ? boardCfg?.photo_url || "/images/avatar_placeholder.svg"
        : boardCfg?.photo_url || undefined;
    const noteTemplate =
      boardCfg?.note_template ||
      (displayMode === "note" ? "custom" : undefined);
    const noteColor = boardCfg?.note_color || "yellow";
    const pinColor = boardCfg?.pin_color || boardCfg?.color || "yellow";
    const pulseBorder = Boolean(
      boardCfg?.pulse ||
      (input.isReinvestigateBlinking && s.key === "reinvestigate"),
    );
    const label = boardCfg?.pin_title || matchCp.title || "Nghi vấn";

    pins.push({
      id: primaryId,
      nodeKind:
        displayMode === "photo"
          ? "photo"
          : displayMode === "badge"
            ? "badge"
            : "followup",
      subjectKey: s.key,
      checkpointId: matchCp.id,
      x: pos.x,
      y: pos.y,
      label,
      detail: `Nghi vấn suy luận mở rộng đối tượng ${s.name}`,
      color: pinColor,
      pinColor,
      noteColor,
      displayMode,
      noteTemplate,
      photoUrl,
      hasPin: Boolean(boardCfg?.has_pin),
      isPolaroid: boardCfg?.is_polaroid !== false,
      textScale:
        typeof boardCfg?.text_scale === "number" && boardCfg.text_scale > 0
          ? boardCfg.text_scale
          : 1.0,
      zIndex: typeof boardCfg?.z_index === "number" ? boardCfg.z_index : 0,
      pulseBorder,
      actionType: "sheet_checkpoint",
      rotation: typeof boardCfg?.rotation === "number" ? boardCfg.rotation : 0,
      scale:
        typeof boardCfg?.scale === "number" && boardCfg.scale > 0
          ? boardCfg.scale
          : 1.0,
      hasExplicitScale:
        typeof boardCfg?.scale === "number" && boardCfg.scale > 0,
      hasExplicitRotation:
        typeof boardCfg?.rotation === "number" && boardCfg.rotation !== 0,
    });
  });

  // 4.2. STANDALONE CHECKPOINT PINS (Checkpoints tự do đưa lên bảng)
  allCheckpoints.forEach((cp, idx) => {
    if (
      processedCpIds.has(cp.id) ||
      ((cp as any).checkpoint_id &&
        processedCpIds.has((cp as any).checkpoint_id))
    )
      return;
    if (cp.kind === "epilogue" || cp.kind === "suspect_interrogation") return;

    const boardCfg = (cp.boardConfig || cp.board_config) as any;
    // Flow câu hỏi: mọi checkpoint là câu hỏi trên bảng trừ khi ẩn rõ ràng.
    // Studio giữ quy ước cũ: chỉ hiện khi `hidden === false`.
    if (input.openCheckpointIds) {
      if (boardCfg?.hidden === true) return;
    } else if (!boardCfg || boardCfg.hidden !== false) {
      return;
    }

    processedCpIds.add(cp.id);
    if ((cp as any).checkpoint_id)
      processedCpIds.add((cp as any).checkpoint_id);
    const cpKey = (cp.subjectKey || cp.subject_key || cp.id).toLowerCase();
    const primaryId = `${caseSlug}:checkpoint:${cp.id || (cp as any).checkpoint_id || idx}`;

    const pos = resolveNodePosition(
      primaryId,
      boardCfg?.position,
      idx + 14,
      isMobile,
      positions,
      { x: 0.5, y: 0.5 },
    );

    const displayMode =
      boardCfg?.display_mode || (boardCfg?.photo_url ? "photo" : "note");
    const photoUrl =
      displayMode === "photo"
        ? boardCfg?.photo_url || "/images/avatar_placeholder.svg"
        : boardCfg?.photo_url || undefined;
    const noteTemplate =
      boardCfg?.note_template ||
      (displayMode === "note" ? "custom" : undefined);
    const noteColor = boardCfg?.note_color || "yellow";
    const pinColor = boardCfg?.pin_color || boardCfg?.color || "yellow";
    const pulseBorder = Boolean(boardCfg?.pulse);
    const label = boardCfg?.pin_title || cp.title || "Nghi vấn";

    pins.push({
      id: primaryId,
      nodeKind:
        displayMode === "photo"
          ? "photo"
          : displayMode === "badge"
            ? "badge"
            : "followup",
      subjectKey: cpKey,
      checkpointId: cp.id,
      x: pos.x,
      y: pos.y,
      label,
      detail: cp.title || "Nghi vấn điều tra",
      color: pinColor,
      pinColor,
      noteColor,
      displayMode,
      noteTemplate,
      photoUrl,
      hasPin: Boolean(boardCfg?.has_pin),
      isPolaroid: boardCfg?.is_polaroid !== false,
      textScale:
        typeof boardCfg?.text_scale === "number" && boardCfg.text_scale > 0
          ? boardCfg.text_scale
          : 1.0,
      zIndex: typeof boardCfg?.z_index === "number" ? boardCfg.z_index : 0,
      pulseBorder,
      actionType: "sheet_checkpoint",
      rotation: typeof boardCfg?.rotation === "number" ? boardCfg.rotation : 0,
      scale:
        typeof boardCfg?.scale === "number" && boardCfg.scale > 0
          ? boardCfg.scale
          : 1.0,
      hasExplicitScale:
        typeof boardCfg?.scale === "number" && boardCfg.scale > 0,
      hasExplicitRotation:
        typeof boardCfg?.rotation === "number" && boardCfg.rotation !== 0,
    });
  });

  // ============================================================================
  // 5. EVIDENCE & PHOTO PINS (Vật chứng / Ảnh động)
  // ============================================================================
  const pinnedItems = input.evidence || input.sheetPinnedItems || [];
  pinnedItems.forEach((item, idx) => {
    const rawCode = (item.code || item.photo_code || `ev_${idx}`).trim();
    const codeLower = rawCode.toLowerCase();
    const primaryId = `${caseSlug}:evidence:${codeLower}`;

    const rawX =
      typeof item.board_x === "number"
        ? item.board_x
        : parseFloat(String(item.board_x || ""));
    const rawY =
      typeof item.board_y === "number"
        ? item.board_y
        : parseFloat(String(item.board_y || ""));
    const hasCustomCoords =
      !isNaN(rawX) && !isNaN(rawY) && rawX > 0 && rawY > 0;

    let posX = rawX;
    let posY = rawY;
    if (!hasCustomCoords) {
      const grid = computeDeterministicGridPosition(idx + 8, isMobile);
      posX = grid.x;
      posY = grid.y;
    }

    if (positions) {
      if (positions[primaryId]) {
        posX = positions[primaryId].x;
        posY = positions[primaryId].y;
      }
    }

    const rawUrl = item.drive_url || item.direct_cdn_url || item.url || "";
    const fallbackPhoto =
      input.sheetPhotoMap?.[codeLower.replace(/^avatar_/, "")] ||
      input.sheetPhotoMap?.[codeLower];
    const photoUrl = rawUrl
      ? normalizeImageUrl(rawUrl)
      : fallbackPhoto || "/images/avatar_placeholder.svg";

    const rawCategory = String(item.category || "")
      .toUpperCase()
      .trim();
    const rawLabel = String(item.label || item.title || "")
      .toLowerCase()
      .trim();
    const isAvatar =
      rawCategory === "AVATAR" ||
      codeLower.startsWith("avatar_") ||
      rawLabel.includes("ảnh chân dung") ||
      rawLabel.includes("chân dung");

    pins.push({
      id: primaryId,
      nodeKind: isAvatar ? "photo" : "photo",
      x: posX,
      y: posY,
      label: item.label || item.title || rawCode || "Vật chứng",
      detail: item.description || `Vật chứng vụ án: ${item.label || rawCode}`,
      color: "yellow",
      photoUrl,
      isAvatar,
      actionType: "info",
    });
  });

  const open = input.openCheckpointIds;
  const solved = input.solvedCheckpointIds;
  if (!open) return pins;
  return pins
    .filter((pin) => !pin.checkpointId || open.has(pin.checkpointId))
    .map((pin) =>
      pin.checkpointId && solved?.has(pin.checkpointId)
        ? { ...pin, isSolved: true }
        : pin,
    );
}

/**
 * Nối các đường chỉ đỏ tự động giữa các node:
 * - Hub nghi phạm -> các nghi phạm
 * - Nghi phạm -> ghim Nghi vấn của nghi phạm đó
 */
export function buildCustomConnections(opts: {
  effectiveSuspects: SuspectItem[];
  followupCulpritIds?: string[];
  vuSuspect?: SuspectItem;
  tungSuspect?: SuspectItem;
  haSuspect?: SuspectItem;
  activePins?: PinPoint[];
  adminConnections: CaseConnection[];
}): CaseConnection[] {
  const activeFollowupSet = new Set<string>(opts.followupCulpritIds || []);

  const conns: CaseConnection[] = [];

  const findPin = (predicate: (p: PinPoint) => boolean) => {
    return opts.activePins?.find(predicate);
  };

  // Xác định node suspects_hub
  const hubPin = findPin(
    (p) => p.nodeKind === "suspects_hub" || p.id.includes("suspects"),
  );

  opts.effectiveSuspects.forEach((suspect) => {
    const { canonicalId } = getCanonicalSuspectKey(suspect);

    // Tìm suspect pin theo nodeKind + subjectKey hoặc ID
    const sPin = findPin(
      (p) =>
        (p.nodeKind === "suspect" && p.subjectKey === canonicalId) ||
        p.id === `node-suspect-${canonicalId}` ||
        p.id === `node-suspect-${canonicalId}`,
    );

    if (hubPin && sPin) {
      conns.push({
        id: `conn-hub-to-${canonicalId}`,
        fromPinId: hubPin.id,
        toPinId: sPin.id,
      });
    }

    // Nối từ suspect pin sang followup pin nếu có
    if (activeFollowupSet.has(canonicalId) && sPin) {
      const fPin = findPin(
        (p) =>
          (p.nodeKind === "followup" && p.subjectKey === canonicalId) ||
          p.id.includes(`followup-${canonicalId}`),
      );
      if (fPin) {
        conns.push({
          id: `conn-followup-${canonicalId}`,
          fromPinId: sPin.id,
          toPinId: fPin.id,
        });
      }
    }
  });

  const seenPair = new Set<string>();
  const finalConns: CaseConnection[] = [];

  for (const c of [...conns, ...opts.adminConnections]) {
    const key1 = `${c.fromPinId}->${c.toPinId}`;
    const key2 = `${c.toPinId}->${c.fromPinId}`;
    if (!seenPair.has(key1) && !seenPair.has(key2)) {
      seenPair.add(key1);
      finalConns.push(c);
    }
  }

  return finalConns;
}

/**
 * Áp dụng các thay đổi vị trí kéo thả và transform (xoay, tỉ lệ)
 */
function findMatchingOverride<T>(
  pin: PinPoint,
  dict?: Record<string, T>,
): T | undefined {
  if (!dict) return undefined;
  // 1. Khớp chính xác ID tuyệt đối
  if (dict[pin.id] !== undefined) return dict[pin.id];
  // 2. Khớp theo legacyId nếu có
  if (pin.legacyId && dict[pin.legacyId] !== undefined)
    return dict[pin.legacyId];
  // 3. Khớp theo checkpointId nếu có
  if (pin.checkpointId && dict[pin.checkpointId] !== undefined)
    return dict[pin.checkpointId];

  // 3. Khớp tương quan theo chủng loại node (canonical alias matching)
  if (pin.nodeKind === "phone_lookup") {
    for (const [key, val] of Object.entries(dict)) {
      if (
        key.includes(":phone_lookup:") ||
        key === "c0-pin-phone" ||
        key.endsWith(":phone")
      ) {
        return val;
      }
    }
  }

  if (pin.nodeKind === "indictment") {
    for (const [key, val] of Object.entries(dict)) {
      if (
        key.includes(":indictment:") ||
        key === "c0-pin-indictment" ||
        key.endsWith(":indictment")
      ) {
        return val;
      }
    }
  }

  if (pin.subjectKey) {
    const sKey = pin.subjectKey.toLowerCase();
    if (pin.nodeKind === "suspect" || pin.id.includes(":suspect:")) {
      for (const [key, val] of Object.entries(dict)) {
        const k = key.toLowerCase();
        if (
          k.endsWith(`:suspect:${sKey}`) ||
          k === `node-suspect-${sKey}` ||
          k === `c0-pin-suspect-${sKey}` ||
          k === `suspect-${sKey}`
        ) {
          return val;
        }
      }
    } else if (pin.nodeKind === "followup" || pin.id.includes(":followup:")) {
      for (const [key, val] of Object.entries(dict)) {
        const k = key.toLowerCase();
        if (
          k.endsWith(`:followup:${sKey}`) ||
          k === `node-followup-${sKey}` ||
          k === `c0-pin-followup-${sKey}` ||
          k === `followup-${sKey}`
        ) {
          return val;
        }
      }
    }
  }

  if (pin.nodeKind === "victim") {
    for (const [key, val] of Object.entries(dict)) {
      if (
        key.includes(":victim:") ||
        key === "c0-pin-victim" ||
        key.endsWith(":victim")
      ) {
        return val;
      }
    }
  }
  if (pin.nodeKind === "victim_phone") {
    for (const [key, val] of Object.entries(dict)) {
      if (key.includes(":victim_phone:") || key === "c0-pin-victim-phone")
        return val;
    }
  }
  if (pin.nodeKind === "reinvestigate") {
    for (const [key, val] of Object.entries(dict)) {
      if (key.includes(":reinvestigate:") || key === "c0-pin-reinvestigate")
        return val;
    }
  }
  if (pin.nodeKind === "suspects_hub") {
    for (const [key, val] of Object.entries(dict)) {
      if (key.includes(":suspects_hub:") || key === "c0-pin-suspects")
        return val;
    }
  }

  return undefined;
}

/**
 * Áp dụng các thay đổi vị trí kéo thả và transform (xoay, tỉ lệ)
 */
export function applyLayoutOverrides(
  customPins: PinPoint[],
  adminCustomPins: PinPoint[],
  customPinPositions: Record<string, { x: number; y: number }>,
  pinTransforms: Record<string, { rotation: number; scale: number }>,
): PinPoint[] {
  // Khử trùng lặp ID giữa basePins và adminCustomPins
  const seenIds = new Set<string>();
  const allPins: PinPoint[] = [];

  for (const pin of [...customPins, ...adminCustomPins]) {
    if (!seenIds.has(pin.id)) {
      seenIds.add(pin.id);
      allPins.push(pin);
    }
  }

  return allPins.map((pin) => {
    const override = findMatchingOverride(pin, customPinPositions);
    const tf = findMatchingOverride(pin, pinTransforms);

    // Nếu pin có scale hoặc rotation do người dùng chỉ định rõ ràng trong board_config,
    // ưu tiên giá trị đó để thanh trượt Inspector phản ánh trực tiếp lên Canvas.
    // Nếu không, dùng tf từ boardgame_pins hoặc fallback về mặc định.
    const hasExplicitScale = Boolean(pin.hasExplicitScale);
    const hasExplicitRot = Boolean(pin.hasExplicitRotation);

    const finalRot = hasExplicitRot
      ? (pin.rotation ?? 0)
      : typeof tf?.rotation === "number"
        ? tf.rotation
        : typeof pin.rotation === "number"
          ? pin.rotation
          : 0;
    const finalScale = hasExplicitScale
      ? (pin.scale ?? 1.0)
      : typeof tf?.scale === "number" && tf.scale > 0
        ? tf.scale
        : typeof pin.scale === "number" && pin.scale > 0
          ? pin.scale
          : 1.0;

    return {
      ...pin,
      ...(override ? { x: override.x, y: override.y } : {}),
      rotation: finalRot,
      scale: finalScale,
    };
  });
}

/**
 * Trích xuất mã đối tượng tình nghi từ id hoặc detail ghim Nghi vấn.
 */
export function findFollowupCulprit(
  pinId: string,
  detail?: string,
  subjectKey?: string,
): string {
  if (subjectKey) return subjectKey;
  const id = pinId || "";

  // Chuẩn ID mới: case_slug:followup:key
  const parts = id.split(":");
  if (parts.length >= 3 && parts[1] === "followup") {
    return parts[2];
  }

  if (id.startsWith("followup-")) {
    return id.replace("followup-", "");
  }

  if (detail) {
    const d = detail.toLowerCase().trim();
    return d || id;
  }
  return id;
}

/**
 * Xác định ID Checkpoint tương ứng của một Ghim.
 */
export function detectCheckpointForPin(pin?: PinPoint): string | null {
  if (!pin) return null;
  if (pin.checkpointId) return pin.checkpointId;

  const id = pin.id || "";
  const parts = id.split(":");
  if (parts.length >= 3 && parts[1] === "followup") {
    return `cp-${parts[2]}-followup`;
  }

  return null;
}
