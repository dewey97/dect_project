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
  findAnswerCheckpoint,
  findCheckpointByKind,
  findInterrogationCheckpoint,
  getNewlyOpenedCheckpoints,
  getOpenCheckpointIds,
  isAnswerFlowKind,
  migrateLegacyProgress,
  solvedSubjectKeys,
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
  const [isEpilogueOpen, setIsEpilogueOpen] = useState(false);
  const [isFinalEpilogueOpen, setIsFinalEpilogueOpen] = useState(false);
  const [isFollowupQuestionOpen, setIsFollowupQuestionOpen] = useState(false);
  const [isGameplayGuideOpen, setIsGameplayGuideOpen] = useState(false);
  const [isWalkthroughOpen, setIsWalkthroughOpen] = useState(false);
  const [isPhoneNarrativeOpen, setIsPhoneNarrativeOpen] = useState(false);
  const [isDossierEOpen, setIsDossierEOpen] = useState(false);
  const [isInternalPhoneOpen, setIsInternalPhoneOpen] = useState(false);

  /** Checkpoint câu hỏi đang mở trong modal (ưu tiên hơn khớp theo nghi phạm). */
  const [activeCheckpointId, setActiveCheckpointId] = useState<string | null>(
    null,
  );
  const [activeFollowupCulprit, setActiveFollowupCulprit] =
    useState<CulpritKey | null>(null);
  const [narrativeCulprit, setNarrativeCulprit] = useState<CulpritKey | null>(
    null,
  );
  const [narrativeChoice, setNarrativeChoice] = useState<string | null>(null);

  const [isAddSuspectOpen, setIsAddSuspectOpen] = useState(false);
  const [editingSuspect, setEditingSuspect] = useState<SuspectItem | null>(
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
  const investigatedSuspects = useMemo(
    () =>
      solvedSubjectKeys(
        checkpoints,
        solvedCheckpointIds,
        (kind) => kind === "suspect_interrogation",
      ),
    [checkpoints, solvedCheckpointIds],
  );
  const solvedFollowupQuestions = useMemo(
    () => solvedSubjectKeys(checkpoints, solvedCheckpointIds, isAnswerFlowKind),
    [checkpoints, solvedCheckpointIds],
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

  /** Lưu bản nháp chứng cứ người chơi đã chọn cho một đối tượng. */
  const handleSaveSuspect = (savedSuspect: SuspectItem) => {
    if (!savedSuspect.name || isVictimReference(savedSuspect.name)) return;

    const { canonicalId, canonicalName } = getCanonicalSuspectKey(savedSuspect);
    if (isVictimReference(canonicalId)) return;

    const normalizedItem: SuspectItem = {
      ...savedSuspect,
      id: canonicalId,
      name: canonicalName || savedSuspect.name,
    };

    setSuspects((prev) => {
      const existingIndex = prev.findIndex(
        (s) => getCanonicalSuspectKey(s).canonicalId === canonicalId,
      );
      const updated =
        existingIndex >= 0
          ? prev.map((s, i) => (i === existingIndex ? normalizedItem : s))
          : [...prev, normalizedItem];
      const sanitized = sanitizeSuspectsList(updated);
      setStorageJson(sKey("canvas_suspects"), sanitized);
      return sanitized;
    });
  };

  /** Xóa bản nháp chứng cứ; không ảnh hưởng câu hỏi đã giải. */
  const handleDeleteSuspect = (id: string) => {
    const { canonicalId } = getCanonicalSuspectKey({ id, name: id });
    saveSuspectsState(
      suspects.filter(
        (s) =>
          s.id !== id && getCanonicalSuspectKey(s).canonicalId !== canonicalId,
      ),
    );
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

  /** Thẩm tra 2 lớp đạt: giải câu thẩm tra, mở lời khai của đối tượng. */
  const handleInterrogationSuccess = (culprit: CulpritKey) => {
    const cpId =
      (activeCheckpointId &&
      checkpoints.some(
        (cp) =>
          cp.id === activeCheckpointId && cp.kind === "suspect_interrogation",
      )
        ? activeCheckpointId
        : null) || findInterrogationCheckpoint(checkpoints, culprit)?.id;
    markCheckpointSolved(cpId, "đã hoàn thành thẩm tra nghi phạm");
    setNarrativeCulprit(culprit);
    setActiveFollowupCulprit(culprit);
    setIsEpilogueOpen(true);
  };

  const handleFollowupSuccess = (culprit: CulpritKey, choice?: string) => {
    const cpId =
      (activeCheckpointId &&
      checkpoints.some(
        (cp) => cp.id === activeCheckpointId && isAnswerFlowKind(cp.kind),
      )
        ? activeCheckpointId
        : null) || findAnswerCheckpoint(checkpoints, culprit)?.id;
    markCheckpointSolved(cpId, "đã giải xong một câu hỏi điều tra");
    if (choice) {
      setStorageItem(sKey(`followup_${culprit}_choice`), choice);
    }

    setIsFollowupQuestionOpen(false);
    setActiveCheckpointId(null);
    setNarrativeCulprit(culprit);
    setNarrativeChoice(choice || null);
    setIsEpilogueOpen(true);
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
    setActiveFollowupCulprit(null);
    setNarrativeChoice(null);
    setSolvedCulprit(null);
    setIsReinvestigateModalOpen(false);
    setHasOpenedReinvestigation(false);
    setIsEpilogueOpen(false);
    setIsFinalEpilogueOpen(false);
    setIsFollowupQuestionOpen(false);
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
    handleSaveSuspect,
    handleDeleteSuspect,
    isReinvestigateModalOpen,
    setIsReinvestigateModalOpen,
    hasOpenedReinvestigation,
    setHasOpenedReinvestigation,
    phoneLookupSuccess,
    isProgressLoaded,
    isCheckpointsLoading,
    isIndictmentSolved,
    solvedCulprit,
    isEpilogueOpen,
    setIsEpilogueOpen,
    isFinalEpilogueOpen,
    setIsFinalEpilogueOpen,
    isFollowupQuestionOpen,
    setIsFollowupQuestionOpen,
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
    investigatedSuspects,
    solvedFollowupQuestions,
    activeFollowupCulprit,
    setActiveFollowupCulprit,
    narrativeCulprit,
    setNarrativeCulprit,
    narrativeChoice,
    setNarrativeChoice,
    isAddSuspectOpen,
    setIsAddSuspectOpen,
    editingSuspect,
    setEditingSuspect,
    isPhoneLookupOpen,
    setIsPhoneLookupOpen,
    isIndictmentOpen,
    setIsIndictmentOpen,
    handlePhoneLookupSuccess,
    handleInterrogationSuccess,
    handleFollowupSuccess,
    handleSubmitIndictment,
    handleResetAll,
    handleOpenReinvestigation,
    effectiveReinvestigateUnlocked,
    effectivePhoneSolved,
    effectiveIndictmentSolved,
  };
}
