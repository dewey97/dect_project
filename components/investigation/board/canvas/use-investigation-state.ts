"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { useCaseCheckpoints } from "@/lib/hooks/use-case-checkpoints";
import { useRoomSync } from "@/components/investigation/room/room-sync-context";
import { getCanonicalSuspectKey } from "@/lib/cases/characters";
import {
  getStorageItem,
  setStorageItem,
  getStorageJson,
  setStorageJson,
} from "@/lib/investigation/storage";
import {
  caseStorageKey,
  clearCaseProgress,
  normalizeCaseId,
} from "@/lib/cases/case-id";
import {
  getActiveVictim,
  isVictimReference,
} from "@/lib/cases/case-characters";
import { detectiveAudio } from "@/lib/investigation/investigation-audio";
import {
  emitInvestigationEvent,
  useInvestigationEvent,
} from "@/lib/investigation/investigation-events";
import {
  getUnlockedDossiers,
  unlockDossiers,
  type DossierUnlockedDetail,
} from "@/lib/progress/case-progress";
import {
  findCheckpointByKind,
  getNewlyOpenedCheckpoints,
  getOpenCheckpointIds,
  migrateLegacyProgress,
  type LegacyProgress,
} from "@/lib/progress/question-flow";
import { toast } from "@/components/ui/toast";

export interface SuspectItem {
  id: string;
  name: string;
  clueIds: string[];
  motiveClueIds?: string[];
  motiveReason?: string;
  alibiClueIds?: string[];
  alibiReason?: string;
  contradictionClueIds?: string[];
  contradictionReason?: string;
}

export type CulpritKey = string;

export function sanitizeSuspectsList(items: SuspectItem[]): SuspectItem[] {
  const map = new Map<string, SuspectItem>();
  for (const s of items) {
    if (!s || !s.name) continue;
    const { canonicalId, canonicalName } = getCanonicalSuspectKey(s);
    if (isVictimReference(canonicalId) || isVictimReference(s.name)) continue;
    map.set(canonicalId, {
      ...s,
      id: canonicalId,
      name: canonicalName || s.name,
    });
  }
  return Array.from(map.values());
}

/**
 * Key lưu danh sách checkpoint đã giải (nguồn tiến trình duy nhất).
 * Key kiểu cũ (`phone_solved`, `investigated_suspects`, `solved_followups`,
 * `indictment_solved`) chỉ được đọc để gộp vào đây.
 */
const SOLVED_KEY = "solved_checkpoints";

/**
 * State tiến trình vụ án theo flow câu hỏi.
 *
 * Nguồn sự thật: danh sách checkpoint đã giải. Câu hỏi đang mở, SĐT đã giải,
 * nghi phạm đã thẩm tra, câu phụ đã giải và cáo trạng đều suy ra từ danh sách
 * này cộng đồ thị `depends_on` (`lib/progress/question-flow.ts`).
 */
export function useInvestigationState(opts?: {
  caseId?: string;
  onOpenReinvestigation?: () => void;
  onOpenEpilogue?: () => void;
}) {
  const caseId = opts?.caseId || "case_000";
  const { roomCode, roomState, syncUpdate } = useRoomSync();

  const sKey = useCallback(
    (key: string) => caseStorageKey(caseId, key),
    [caseId],
  );

  const [suspects, setSuspects] = useState<SuspectItem[]>([]);
  const [solvedCheckpointIds, setSolvedCheckpointIds] = useState<string[]>([]);
  const solvedRef = useRef<string[]>([]);
  const legacyRef = useRef<LegacyProgress | null>(null);

  const [isReinvestigateModalOpen, setIsReinvestigateModalOpen] =
    useState(false);
  const [hasOpenedReinvestigation, setHasOpenedReinvestigation] =
    useState(false);

  const [isProgressLoaded, setIsProgressLoaded] = useState(false);
  const [solvedCulprit, setSolvedCulprit] = useState<CulpritKey | null>(null);
  const [isFinalEpilogueOpen, setIsFinalEpilogueOpen] = useState(false);
  const [isGameplayGuideOpen, setIsGameplayGuideOpen] = useState(false);
  const [isWalkthroughOpen, setIsWalkthroughOpen] = useState(false);
  const [isPhoneNarrativeOpen, setIsPhoneNarrativeOpen] = useState(false);
  const [isDossierEOpen, setIsDossierEOpen] = useState(false);
  const [isInternalPhoneOpen, setIsInternalPhoneOpen] = useState(false);

  /** Checkpoint câu hỏi đang mở trong modal (ưu tiên hơn khớp theo nghi phạm). */
  const [activeCheckpointId, setActiveCheckpointId] = useState<string | null>(
    null,
  );
  const [isPhoneLookupOpen, setIsPhoneLookupOpen] = useState(false);
  const [isIndictmentOpen, setIsIndictmentOpen] = useState(false);

  const { checkpoints, loading: isCheckpointsLoading } =
    useCaseCheckpoints(caseId);

  const applySolved = useCallback((next: string[]) => {
    solvedRef.current = next;
    setSolvedCheckpointIds(next);
  }, []);

  const reloadProgress = useCallback(() => {
    const rawSuspects = getStorageJson<SuspectItem[]>(
      sKey("canvas_suspects"),
      [],
    );
    const validList = rawSuspects.filter((s) => s && s.id && s.name);
    if (validList.length > 0) {
      setSuspects(sanitizeSuspectsList(validList));
    }

    applySolved(getStorageJson<string[]>(sKey(SOLVED_KEY), []));

    const legacy: LegacyProgress = {
      phoneSolved: getStorageItem(sKey("phone_solved")) === "true",
      investigatedSuspects: getStorageJson<string[]>(
        sKey("investigated_suspects"),
        [],
      ),
      solvedFollowups: getStorageJson<string[]>(sKey("solved_followups"), []),
      indictmentSolved: getStorageItem(sKey("indictment_solved")) === "true",
    };
    const hasLegacy =
      legacy.phoneSolved ||
      legacy.indictmentSolved ||
      (legacy.investigatedSuspects?.length ?? 0) > 0 ||
      (legacy.solvedFollowups?.length ?? 0) > 0;
    legacyRef.current = hasLegacy ? legacy : null;

    if (getStorageItem(sKey("reinvestigate_opened")) === "true") {
      setHasOpenedReinvestigation(true);
    }
    setSolvedCulprit(
      (getStorageItem(sKey("indictment_culprit")) as CulpritKey | null) || null,
    );
  }, [sKey, applySolved]);

  useEffect(() => {
    reloadProgress();
    setIsProgressLoaded(true);
  }, [reloadProgress]);

  useInvestigationEvent("REFRESH_CANVAS_STATE", () => {
    reloadProgress();
  });

  // Chuyển tiến độ kiểu cũ (theo nghi phạm) sang checkpoint đã giải, một lần.
  useEffect(() => {
    const legacy = legacyRef.current;
    if (!legacy || checkpoints.length === 0) return;
    legacyRef.current = null;
    const migrated = migrateLegacyProgress(checkpoints, legacy);
    const merged = Array.from(new Set([...solvedRef.current, ...migrated]));
    // Không xóa key cũ: modal tra SĐT, cáo trạng, Photos app và Studio playtest
    // vẫn đọc/ghi chúng. Gộp một chiều nên chạy lại nhiều lần vẫn an toàn.
    setStorageJson(sKey(SOLVED_KEY), merged);
    applySolved(merged);
  }, [checkpoints, sKey, applySolved]);

  // Phòng chơi nhóm: gộp checkpoint đồng đội đã giải (kể cả trường kiểu cũ).
  useEffect(() => {
    if (!roomCode || checkpoints.length === 0) return;
    const fromRoom = [
      ...(roomState.completedCheckpoints || []),
      ...migrateLegacyProgress(checkpoints, {
        phoneSolved: roomState.phoneSolved,
        investigatedSuspects: roomState.investigatedSuspects,
        solvedFollowups: roomState.solvedFollowups,
        indictmentSolved: roomState.indictmentSolved,
      }),
    ];
    const merged = Array.from(new Set([...solvedRef.current, ...fromRoom]));
    if (merged.length !== solvedRef.current.length) applySolved(merged);
    if (roomState.indictmentSolved && roomState.solvedCulprit) {
      setSolvedCulprit(roomState.solvedCulprit as CulpritKey);
    }
  }, [roomCode, roomState, checkpoints, applySolved]);

  // Dựng lại bộ hồ sơ đã mở từ checkpoint đã giải (giải ở thiết bị khác,
  // hoặc tiến độ lưu trước khi có `unlocksDossier`).
  useEffect(() => {
    if (checkpoints.length === 0 || solvedCheckpointIds.length === 0) return;
    const solved = new Set(solvedCheckpointIds);
    unlockDossiers(
      caseId,
      checkpoints
        .filter((cp) => solved.has(cp.id))
        .map((cp) => cp.unlocksDossier),
    );
  }, [caseId, checkpoints, solvedCheckpointIds]);

  // Phòng chơi nhóm: phát bộ hồ sơ mới mở lên phòng, nhận bộ do đồng đội mở.
  useInvestigationEvent("DOSSIER_UNLOCKED", (e) => {
    const detail = e.detail as DossierUnlockedDetail | undefined;
    if (
      !roomCode ||
      !detail ||
      detail.fromRoom ||
      normalizeCaseId(detail.caseId) !== normalizeCaseId(caseId)
    )
      return;
    const merged = Array.from(
      new Set([
        ...(roomState.unlockedDossiers || []),
        ...getUnlockedDossiers(caseId),
      ]),
    );
    syncUpdate({ unlockedDossiers: merged }, "đã mở khóa bộ hồ sơ mới");
  });

  useEffect(() => {
    if (!roomCode || !roomState.unlockedDossiers?.length) return;
    unlockDossiers(caseId, roomState.unlockedDossiers, { fromRoom: true });
  }, [caseId, roomCode, roomState.unlockedDossiers]);

  // ---------------------------------------------------------------------------
  // Suy ra từ checkpoint đã giải
  // ---------------------------------------------------------------------------

  const openCheckpointIds = useMemo(
    () => getOpenCheckpointIds(checkpoints, solvedCheckpointIds),
    [checkpoints, solvedCheckpointIds],
  );
  const phoneCheckpoint = useMemo(
    () => findCheckpointByKind(checkpoints, "phone_lookup"),
    [checkpoints],
  );
  const indictmentCheckpoint = useMemo(
    () => findCheckpointByKind(checkpoints, "indictment"),
    [checkpoints],
  );
  const phoneLookupSuccess = Boolean(
    phoneCheckpoint && solvedCheckpointIds.includes(phoneCheckpoint.id),
  );
  const isIndictmentSolved = Boolean(
    indictmentCheckpoint &&
    solvedCheckpointIds.includes(indictmentCheckpoint.id),
  );

  /**
   * Đánh dấu một câu hỏi đã giải: lưu (solo) hoặc đồng bộ phòng, báo các câu
   * vừa mở thêm. Bộ hồ sơ của câu đã mở trong `verifyCheckpointOnServer`.
   */
  const markCheckpointSolved = useCallback(
    (checkpointId: string | null | undefined, activityText?: string) => {
      if (!checkpointId) return;
      const prev = solvedRef.current;
      if (prev.includes(checkpointId)) return;
      const next = [...prev, checkpointId];
      applySolved(next);

      if (roomCode) {
        syncUpdate(
          { completedCheckpoints: next },
          activityText || "đã giải xong một câu hỏi điều tra",
        );
      } else {
        setStorageJson(sKey(SOLVED_KEY), next);
      }

      const opened = getNewlyOpenedCheckpoints(checkpoints, prev, next);
      if (opened.length > 0) {
        const titles = opened
          .map((cp) => checkpoints.find((c) => c.id === cp.id)?.title)
          .filter(Boolean)
          .join(", ");
        toast.info(
          `Mở thêm ${opened.length} câu hỏi mới${titles ? `: ${titles}` : ""}`,
        );
      }
    },
    [applySolved, roomCode, syncUpdate, sKey, checkpoints],
  );

  const isCheckpointOpen = useCallback(
    (checkpointId?: string | null) =>
      Boolean(checkpointId && openCheckpointIds.has(checkpointId)),
    [openCheckpointIds],
  );

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  const saveSuspectsState = (newSuspects: SuspectItem[]) => {
    const sanitized = sanitizeSuspectsList(newSuspects);
    setSuspects(sanitized);
    setStorageJson(sKey("canvas_suspects"), sanitized);
  };

  const handlePhoneLookupSuccess = (_phone: string, _info: string) => {
    markCheckpointSolved(
      phoneCheckpoint?.id,
      `đã bẻ khóa thành công điện thoại của ${getActiveVictim()?.name || "nạn nhân"}`,
    );
    if (roomCode) syncUpdate({ phoneSolved: true });
    setIsPhoneLookupOpen(false);
    setIsPhoneNarrativeOpen(true);
  };

  const handleSubmitIndictment = (data: {
    culprit: CulpritKey;
    suspectName: string;
    motive: string;
    selectedClueIds: string[];
    reasoning: string;
  }) => {
    markCheckpointSolved(
      indictmentCheckpoint?.id,
      "đã nộp bản kết luận điều tra",
    );
    setSolvedCulprit(data.culprit);
    setIsIndictmentOpen(false);

    if (roomCode) {
      syncUpdate(
        { indictmentSolved: true, solvedCulprit: data.culprit },
        "đã nộp bản kết luận điều tra và vạch trần hung thủ!",
      );
    } else {
      setStorageItem(sKey("indictment_culprit"), data.culprit);
    }

    setIsFinalEpilogueOpen(true);
    if (opts?.onOpenEpilogue) {
      opts.onOpenEpilogue();
    } else {
      emitInvestigationEvent("OPEN_EPILOGUE");
    }
  };

  const handleResetAll = () => {
    detectiveAudio.playGlassSound();
    setSuspects([]);
    applySolved([]);
    setActiveCheckpointId(null);
    setSolvedCulprit(null);
    setIsReinvestigateModalOpen(false);
    setHasOpenedReinvestigation(false);
    setIsFinalEpilogueOpen(false);
    setIsPhoneNarrativeOpen(false);
    clearCaseProgress(caseId);
  };

  const handleOpenReinvestigation = useCallback(() => {
    setIsReinvestigateModalOpen(true);
    setHasOpenedReinvestigation(true);
    setStorageItem(sKey("reinvestigate_opened"), "true");
    if (opts?.onOpenReinvestigation) {
      opts.onOpenReinvestigation();
    }
  }, [opts?.onOpenReinvestigation, sKey]);

  // Khám xét hiện trường mở sẵn từ đầu game (USP).
  const effectiveReinvestigateUnlocked = true;
  const effectivePhoneSolved = phoneLookupSuccess;
  const effectiveIndictmentSolved = isIndictmentSolved;

  return {
    caseId,
    checkpoints,
    solvedCheckpointIds,
    openCheckpointIds,
    isCheckpointOpen,
    markCheckpointSolved,
    activeCheckpointId,
    setActiveCheckpointId,
    suspects,
    setSuspects,
    saveSuspectsState,
    isReinvestigateModalOpen,
    setIsReinvestigateModalOpen,
    hasOpenedReinvestigation,
    setHasOpenedReinvestigation,
    phoneLookupSuccess,
    isProgressLoaded,
    isCheckpointsLoading,
    isIndictmentSolved,
    solvedCulprit,
    isFinalEpilogueOpen,
    setIsFinalEpilogueOpen,
    isGameplayGuideOpen,
    setIsGameplayGuideOpen,
    isWalkthroughOpen,
    setIsWalkthroughOpen,
    isPhoneNarrativeOpen,
    setIsPhoneNarrativeOpen,
    isDossierEOpen,
    setIsDossierEOpen,
    isInternalPhoneOpen,
    setIsInternalPhoneOpen,
    isPhoneLookupOpen,
    setIsPhoneLookupOpen,
    isIndictmentOpen,
    setIsIndictmentOpen,
    handlePhoneLookupSuccess,
    handleSubmitIndictment,
    handleResetAll,
    handleOpenReinvestigation,
    effectiveReinvestigateUnlocked,
    effectivePhoneSolved,
    effectiveIndictmentSolved,
  };
}
