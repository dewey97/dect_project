"use client";

import { useState, useEffect, Suspense, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { isPhysicalUi, usePlayUi } from "@/lib/play/use-play-ui";
import { PhysicalPlayScreen } from "@/components/investigation/physical/physical-play-screen";
import { useRoomSync } from "@/components/investigation/room/room-sync-context";
import { boxPath, lobbyPath, playPath } from "@/lib/play/routes";
import { cleanNickname, NICKNAME_MAX_LENGTH } from "@/lib/rooms/nickname";
import { caseStorageKey, normalizeCaseId } from "@/lib/cases/case-id";
import { usePlayCaseId } from "@/lib/hooks/use-play-case-id";
import { useCheckpoints } from "@/components/investigation/contexts/checkpoints-context";
import { useCaseEvidence } from "@/lib/hooks/use-case-evidence";
import { BoardGameCompanionView } from "@/components/investigation/evidence/board-game-companion-view";
import { BoardLoadingStatus } from "@/components/investigation/board-loading-status";
import {
  PhaseUnlockedModal,
  type UnlockedModalData,
} from "@/components/investigation/evidence/phase-unlocked-modal";
import { EpilogueModal } from "@/components/investigation/modals/epilogue-modal";
import { JumpscareEndgame } from "@/components/investigation/jumpscare-endgame";
import { QuickActionFab } from "@/components/investigation/evidence/quick-action-fab";
import { PhoneModal } from "@/components/investigation/evidence/phone-modal";
import nextDynamic from "next/dynamic";
import { HintModal } from "@/components/investigation/modals/hint-modal";
import {
  getStorageItem,
  setStorageItem,
  clearInvestigationStorage,
} from "@/lib/investigation/storage";
import { useInvestigationEvent } from "@/lib/investigation/investigation-events";
// Modal khám xét hiện trường kéo theo three.js (Scene360Viewer) — chỉ tải khi cần.
const ReinvestigationModal = nextDynamic(
  () =>
    import("@/components/investigation/evidence/reinvestigation-modal").then(
      (m) => m.ReinvestigationModal,
    ),
  { ssr: false },
);

type ActiveModal = "phone" | "reinvestigate" | "epilogue" | "hint" | null;

function BoardGameCompanionContent() {
  const router = useRouter();
  const caseId = usePlayCaseId();

  useCheckpoints();

  // Single modal state
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [isJumpscareActive, setIsJumpscareActive] = useState(false);

  // Phase Unlocked Modal state
  const [unlockedModalData, setUnlockedModalData] =
    useState<UnlockedModalData | null>(null);

  const [activeHintCheckpointId, setActiveHintCheckpointId] = useState<
    string | undefined
  >(undefined);
  const [activeHintCategory, setActiveHintCategory] = useState<
    "motive" | "contradiction" | undefined
  >(undefined);

  // Event bus listeners
  useInvestigationEvent("OPEN_EPILOGUE", () => setActiveModal("epilogue"));
  useInvestigationEvent("OPEN_PHONE", () => setActiveModal("phone"));
  useInvestigationEvent("OPEN_HINT", (e: any) => {
    const cpId =
      e?.detail?.checkpointId ||
      (typeof e?.detail === "string" ? e.detail : undefined);
    const cat =
      e?.detail?.category ||
      (typeof e?.detail === "object" ? e.detail?.category : undefined);
    setActiveHintCheckpointId(cpId);
    setActiveHintCategory(cat);
    setActiveModal("hint");
  });
  useInvestigationEvent("OPEN_REINVESTIGATE", () =>
    setActiveModal("reinvestigate"),
  );

  const {
    pdfs: casePdfs,
    evidence: caseEvs,
    loading: isLoadingEvidence,
  } = useCaseEvidence(caseId);

  const [isBoardReady, setIsBoardReady] = useState(false);

  useEffect(() => {
    setStorageItem("play_experience", "boardgame");
    const isIntroSeen = getStorageItem(caseStorageKey(caseId, "intro_seen"));
    const initPdfs = casePdfs.filter((d) => d.phase === 0);
    const initEvidence = caseEvs.filter((e) => e.phase === 0);
    if (isIntroSeen !== "true" && (initPdfs.length > 0 || initEvidence.length > 0)) {
      setUnlockedModalData({
        unlockedPhase: 0,
        newPdfs: initPdfs,
        newEvidence: initEvidence,
      });
    }
  }, [caseId, casePdfs, caseEvs]);

  const resetFindingsProgress = () => {
    clearInvestigationStorage();
    window.location.reload();
  };

  const isGameplayReady = !isLoadingEvidence && isBoardReady;

  return (
    <div
      suppressHydrationWarning
      className="h-full w-full bg-[#0b0704] text-[#e5d8cb] font-sans selection:bg-[#d9a066]/30 selection:text-[#f4e8d8] overflow-hidden flex flex-col justify-start items-center p-0 sm:p-2 relative box-border flex-1 min-h-0"
    >
      {/* AMBIENT NOIR BANKERS SPOTLIGHT */}
      <div className="pointer-events-none fixed top-0 left-1/2 -translate-x-1/2 w-[900px] max-w-full h-[550px] bg-[radial-gradient(ellipse_at_top,rgba(217,160,102,0.13),transparent_75%)] z-0" />
      <div className="noir-scanlines pointer-events-none fixed inset-0 opacity-15 z-0" />

      <BoardGameCompanionView
        caseId={caseId}
        onOpenEpilogue={() => setActiveModal("epilogue")}
        onOpenPhoneSimulator={() => setActiveModal("phone")}
        onOpenReinvestigation={() => setActiveModal("reinvestigate")}
        onBoardReady={() => setIsBoardReady(true)}
      />

      {/* Màn chờ phủ kín tới khi hồ sơ và bàn nạp xong */}
      <BoardLoadingStatus
        isReady={isGameplayReady}
        statusText={
          !isBoardReady
            ? "Đang bố trí bàn chứng cứ & ảnh hiện trường..."
            : "Bàn điều tra đã sẵn sàng!"
        }
        progress={!isBoardReady ? 70 : 100}
      />

      {/* PHASE UNLOCKED CINEMATIC STORY MODAL */}
      <PhaseUnlockedModal
        unlockedModalData={isGameplayReady ? unlockedModalData : null}
        playExperience="boardgame"
        autoStartStory={false}
        onClose={() => setUnlockedModalData(null)}
        onSelectPdf={() => {}}
        onSelectEvidence={() => {}}
        onSetPhaseFilter={() => {}}
      />

      {/* JUMPSCARE ENDGAME SEQUENCE */}
      <JumpscareEndgame
        isActive={isJumpscareActive}
        onComplete={() => {
          setIsJumpscareActive(false);
          setActiveModal("epilogue");
        }}
      />

      {/* POST-CASE EPILOGUE STORIES MODAL */}
      <EpilogueModal
        isOpen={activeModal === "epilogue"}
        onClose={() => setActiveModal(null)}
        caseId={caseId}
      />

      {/* QUICK ACTION FAB MENU */}
      {activeModal !== "reinvestigate" && (
        <QuickActionFab
          onResetCase={resetFindingsProgress}
          onGoHome={() => router.push("/")}
        />
      )}

      {/* HINT SYSTEM MODAL */}
      <HintModal
        isOpen={activeModal === "hint"}
        checkpointId={activeHintCheckpointId}
        category={activeHintCategory}
        onClose={() => {
          setActiveModal(null);
          setActiveHintCheckpointId(undefined);
          setActiveHintCategory(undefined);
        }}
      />

      {/* VICTIM PHONE SIMULATOR MODAL */}
      <PhoneModal
        isOpen={activeModal === "phone"}
        onClose={() => setActiveModal(null)}
      />

      {/* RE-INVESTIGATION CRIME SCENE MODAL */}
      <ReinvestigationModal
        caseId={caseId}
        isOpen={activeModal === "reinvestigate"}
        onClose={() => setActiveModal(null)}
      />
    </div>
  );
}

/**
 * Màn nhập tên khi mở trực tiếp `/play/<case_id>/box?room=CODE` trên trình duyệt mới
 * (chưa có phiên trong localStorage).
 */
function JoinPendingRoomGate({
  caseId,
  roomCode,
}: {
  caseId: string;
  roomCode: string;
}) {
  const router = useRouter();
  const { joinRoom, enterRoom, isConnecting } = useRoomSync();
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("dect_player_nickname");
      if (saved) setNickname((cur) => cur || saved);
    } catch {
      // ignore
    }
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || isConnecting) return;
    const nick = cleanNickname(nickname);
    if (!nick) {
      setError("Vui lòng nhập tên hiển thị (1–20 ký tự).");
      return;
    }
    try {
      localStorage.setItem("dect_player_nickname", nick);
    } catch {
      // ignore
    }
    setBusy(true);
    setError(null);
    const res = await joinRoom(roomCode, nick);
    if (!res.success) {
      setBusy(false);
      setError(res.error ?? "Không vào được phòng.");
      return;
    }
    const targetCase = normalizeCaseId(res.caseId || caseId);
    const targetCode = res.roomCode || roomCode;
    if (res.phase === "lobby") {
      router.replace(lobbyPath(targetCase, targetCode));
      return;
    }
    const enterRes = await enterRoom();
    setBusy(false);
    if (!enterRes.success && enterRes.code === "NOT_STARTED") {
      router.replace(lobbyPath(targetCase, targetCode));
    }
  };

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[#09090b] px-4 text-zinc-100">
      <form
        onSubmit={submit}
        className="w-full max-w-[360px] rounded-xl border border-amber-500/30 bg-[#141418] p-6 shadow-2xl space-y-4"
      >
        <div className="text-center space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-amber-400">
            Tham gia phòng chơi nhóm
          </p>
          <h1 className="text-2xl font-bold tracking-widest text-white">
            {roomCode}
          </h1>
        </div>

        <label className="flex flex-col gap-1.5 text-xs font-medium text-zinc-300">
          <span>Tên thám tử của bạn</span>
          <input
            value={nickname}
            onChange={(e) => {
              setNickname(e.target.value);
              setError(null);
            }}
            placeholder="Ví dụ: An, Minh..."
            maxLength={NICKNAME_MAX_LENGTH}
            autoComplete="off"
            className="h-11 rounded-lg border border-white/15 bg-black/40 px-3.5 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-amber-400"
          />
        </label>

        {error && (
          <p role="alert" className="text-xs font-medium text-rose-400">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || isConnecting}
          className="h-11 w-full rounded-lg bg-amber-500 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-60"
        >
          {busy || isConnecting ? "Đang vào phòng..." : "Vào phòng"}
        </button>

        <button
          type="button"
          onClick={() => router.replace(boxPath(caseId))}
          className="block w-full text-center text-xs text-zinc-400 underline-offset-2 hover:text-zinc-200 hover:underline"
        >
          Chơi một mình (không vào phòng)
        </button>
      </form>
    </div>
  );
}

/**
 * Thử 2 giao diện trên cùng engine (`lib/play/use-play-ui.ts`): `new` là màn mobile
 * theo Figma (XPLORE › UIUX New), mặc định giữ bàn đồng hành hiện tại.
 */
function BoxUiSwitch() {
  const caseId = usePlayCaseId();
  const router = useRouter();
  const { ui, ready } = usePlayUi();
  const { room, me, pendingRoomCode, isConnecting, exitReason, enterRoom } =
    useRoomSync();

  useEffect(() => {
    if (!room || !me) return;
    const targetCase = normalizeCaseId(room.caseId || caseId);
    if (room.phase === "lobby") {
      if (room.code) router.replace(lobbyPath(targetCase, room.code));
      else router.replace(playPath(targetCase));
      return;
    }
    if (!me.enteredAt) {
      void enterRoom();
    }
  }, [room, me, caseId, router, enterRoom]);

  if (!ready) return <div className="h-full w-full bg-black" />;

  if (pendingRoomCode) {
    return <JoinPendingRoomGate caseId={caseId} roomCode={pendingRoomCode} />;
  }

  if (isConnecting && !room) {
    return (
      <div className="flex h-dvh w-full items-center justify-center bg-black text-xs text-zinc-400">
        Đang kết nối phòng…
      </div>
    );
  }

  if (exitReason === "kicked" || exitReason === "closed") {
    return (
      <div className="flex min-h-dvh w-full items-center justify-center bg-[#09090b] px-4 text-zinc-100">
        <div className="w-full max-w-[340px] rounded-xl border border-white/10 bg-[#141418] p-6 text-center space-y-4">
          <p className="text-sm font-medium text-zinc-200">
            {exitReason === "kicked"
              ? "Bạn đã bị chủ phòng mời ra khỏi phòng."
              : "Phòng đã đóng hoặc không còn tồn tại."}
          </p>
          <button
            type="button"
            onClick={() => router.replace(playPath(caseId))}
            className="h-11 w-full rounded-lg bg-amber-500 text-sm font-semibold text-zinc-950"
          >
            Về màn chọn chế độ
          </button>
        </div>
      </div>
    );
  }

  return isPhysicalUi(ui) ? (
    <PhysicalPlayScreen caseId={caseId} />
  ) : (
    <BoardGameCompanionContent />
  );
}

export function BoardGameClient() {
  return (
    <Suspense
      fallback={
        <div className="h-full w-full bg-[#0d0a08] flex items-center justify-center text-[#d9a066] font-mono text-xs">
          Đang nạp hồ sơ board game...
        </div>
      }
    >
      <BoxUiSwitch />
    </Suspense>
  );
}
