"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import nextDynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { BookOpen } from "lucide-react";
import type { Checkpoint } from "@/lib/types";
import type { VerifyCheckpointResult } from "@/lib/checkpoints/client-verify";
import { useInvestigationState } from "@/components/investigation/board/canvas/use-investigation-state";
import { useRoomSync } from "@/components/investigation/room/room-sync-context";
import { PhoneSimulator } from "@/components/phone-engine/phone-simulator";
import { emitInvestigationEvent } from "@/lib/investigation/investigation-events";
import { EpilogueModal } from "@/components/investigation/modals/epilogue-modal";
import { detectiveAudio } from "@/lib/investigation/investigation-audio";
import { getStorageItem, setStorageItem } from "@/lib/investigation/storage";
import { caseStorageKey } from "@/lib/cases/case-id";
import { QuestionSheet } from "./question-sheet";
import { getQuestionNumbers, questionLabel } from "@/lib/progress/question-flow";
import { CaseCallIntro } from "./case-call-intro";
import { PhysicalInviteModal } from "./physical-invite-modal";
import { PhysicalNotebookSheet } from "./physical-notebook-sheet";

// Hiện trường 360 kéo theo three.js: chỉ tải khi mở.
const ReinvestigationModal = nextDynamic(
  () =>
    import("@/components/investigation/evidence/reinvestigation-modal").then(
      (m) => m.ReinvestigationModal,
    ),
  { ssr: false },
);

const ASSET = "/images/ui/physical";

/** Vị trí điểm câu hỏi trên cảnh nền (% khung), theo thứ tự câu đang mở. */
const DOT_SLOTS: [number, number][] = [
  [17, 76],
  [68, 60],
  [40, 46],
  [80, 34],
  [24, 32],
  [56, 82],
];

type Panel = "phone" | "scene" | "suspects" | null;
type Menu = "bell" | "settings" | null;

interface Reveal {
  title: string;
  text: string;
}

/**
 * Màn chơi mobile cho bản kết hợp vật lý (Figma XPLORE › UIUX New › "4. Main Gameplay").
 * Người chơi đọc tài liệu giấy; app chỉ giữ câu hỏi, điện thoại, hiện trường và bảng nghi phạm.
 * Tiến trình theo flow câu hỏi (`use-investigation-state`): mỗi câu đang mở là một điểm sáng.
 */
export function PhysicalPlayScreen({ caseId }: { caseId: string }) {
  const router = useRouter();
  const { room, roomCode, memberCount, leaveRoom, events, participants, me } =
    useRoomSync();
  const [panel, setPanel] = useState<Panel>(null);
  const [menu, setMenu] = useState<Menu>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [epilogueOpen, setEpilogueOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  // Thông báo (Figma 554:247 / 554:289): chuông + toast cho sự kiện mới của đồng đội.
  const [toast, setToast] = useState<string | null>(null);
  const [seen, setSeen] = useState<Set<string>>(() => new Set());
  const seenKey = caseStorageKey(caseId, "notif_seen");
  // id sự kiện phòng lớn nhất đã xét để bật toast (theo room.id để room rỗng sự kiện ban đầu vẫn nhận toast đầu tiên).
  const lastEventId = useRef<number>(0);
  const seededRoomId = useRef<string | null>(null);
  // null: chưa đọc storage (tránh nháy màn chơi trước intro).
  const [introSeen, setIntroSeen] = useState<boolean | null>(null);

  const state = useInvestigationState({
    caseId,
    onOpenEpilogue: () => setEpilogueOpen(true),
  });
  const { checkpoints, openCheckpointIds, solvedCheckpointIds } = state;

  const openQuestions = useMemo(
    () =>
      checkpoints.filter(
        (cp) =>
          cp.kind !== "epilogue" &&
          openCheckpointIds.has(cp.id) &&
          !solvedCheckpointIds.includes(cp.id) &&
          cp.boardConfig?.hidden !== true,
      ),
    [checkpoints, openCheckpointIds, solvedCheckpointIds],
  );
  const solvedQuestions = useMemo(
    () =>
      solvedCheckpointIds
        .map((id) => checkpoints.find((cp) => cp.id === id))
        .filter(
          (cp): cp is Checkpoint => Boolean(cp) && cp?.kind !== "epilogue",
        )
        .reverse(),
    [checkpoints, solvedCheckpointIds],
  );
  const active = checkpoints.find((cp) => cp.id === activeId) || null;
  const questionNumbers = useMemo(
    () =>
      getQuestionNumbers(
        checkpoints.map((cp) => ({
          id: cp.id,
          kind: cp.kind,
          dependsOn: cp.dependsOn,
        })),
      ),
    [checkpoints],
  );

  // Nội dung thông báo dựng từ sự kiện server: tên người làm + tên câu hỏi đã giải / mở hồ sơ / vào-ra phòng.
  // Nhớ tên mọi thành viên từng thấy: người đã rời phòng vẫn hiện đúng tên.
  const names = useRef(new Map<string, string>());
  participants.forEach((p) => names.current.set(p.id, p.nickname));
  const describe = (e: (typeof events)[number]): string | null => {
    const mine = e.actorParticipantId === me?.id;
    const name = e.actorParticipantId
      ? names.current.get(e.actorParticipantId)
      : undefined;
    if (!mine && !name) {
      return e.type === "phase_changed" ? null : e.message;
    }
    const actor = mine ? "Bạn" : `Thám tử ${name}`;
    switch (e.type) {
      case "member_joined":
        return mine ? null : `${actor} vừa vào phòng`;
      case "member_entered":
        return mine ? null : `${actor} vừa vào cuộc điều tra`;
      case "member_left":
        return mine ? null : `${actor} vừa rời phòng`;
      case "member_kicked":
        return e.message;
      case "host_changed":
        return e.message;
      case "checkpoint_solved": {
        const cp = checkpoints.find((c) => c.id === e.targetRef);
        const title = cp?.boardConfig?.pin_title || cp?.title;
        return title ? `${actor} đã giải: ${title}` : `${actor} đã giải một câu hỏi`;
      }
      case "dossier_unlocked": {
        const ref = e.targetRef ? e.targetRef.replace(/_/g, " ").toUpperCase() : "";
        return ref
          ? `${actor} đã mở túi hồ sơ ${ref}`
          : `${actor} đã mở túi hồ sơ mới`;
      }
      case "phone_solved":
        return `${actor} đã mở khóa điện thoại nạn nhân`;
      case "conclusion_submitted":
        return `${actor} đã nộp bản kết luận điều tra`;
      case "phase_changed":
        return null;
      default:
        return e.message;
    }
  };

  const formatTime = (iso: string) => {
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return "";
      return d.toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "";
    }
  };

  // Phòng nhóm: nhật ký sự kiện của server (realtime, cả đồng đội). Chơi một mình: câu đã giải.
  const notifications = useMemo(
    () =>
      roomCode
        ? events
            .map((e) => ({
              key: `event:${e.id}`,
              text: describe(e),
              time: formatTime(e.createdAt),
            }))
            .filter(
              (n): n is { key: string; text: string; time: string } =>
                Boolean(n.text),
            )
            .reverse()
        : solvedQuestions.map((cp) => ({
            key: `solved:${cp.id}`,
            text: `${cp.boardConfig?.pin_title || cp.title || "Câu hỏi"} đã được giải quyết`,
            time: "",
          })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roomCode, events, solvedQuestions, checkpoints, participants, me?.id],
  );

  // Đã xem lưu theo vụ/phòng: tải lại trang không hiện lại chấm "mới".
  useEffect(() => {
    try {
      const raw = getStorageItem(seenKey);
      if (raw) setSeen(new Set(JSON.parse(raw) as string[]));
    } catch {
      // dữ liệu hỏng: coi như chưa xem
    }
  }, [seenKey]);

  // Toast cho sự kiện mới tới sau khi vào màn, trừ việc chính mình làm.
  useEffect(() => {
    const roomId = room?.id ?? null;
    if (!roomId) {
      seededRoomId.current = null;
      lastEventId.current = 0;
      return;
    }
    if (seededRoomId.current !== roomId) {
      seededRoomId.current = roomId;
      lastEventId.current = events.length ? events[events.length - 1].id : 0;
      return;
    }
    const since = lastEventId.current;
    const fresh = events.filter(
      (e) => e.id > since && e.actorParticipantId !== me?.id,
    );
    if (events.length) lastEventId.current = events[events.length - 1].id;
    const text = fresh.map(describe).filter(Boolean).pop();
    if (text) setToast(`${text}!`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, room?.id]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(id);
  }, [toast]);

  const hasUnread = notifications.some((n) => !seen.has(n.key));

  useEffect(() => setMuted(detectiveAudio.isMuted), []);
  useEffect(() => {
    setIntroSeen(
      getStorageItem(caseStorageKey(caseId, "intro_seen")) === "true",
    );
  }, [caseId]);

  const finishIntro = () => {
    setStorageItem(caseStorageKey(caseId, "intro_seen"), "true");
    setIntroSeen(true);
  };

  const handleSolved = (cp: Checkpoint, result: VerifyCheckpointResult) => {
    setActiveId(null);
    if (cp.kind === "indictment") {
      state.handleSubmitIndictment({
        culprit: result.culprit || "",
        suspectName: result.culprit || "",
        motive: "",
        selectedClueIds: [],
        reasoning: "",
      });
      return;
    }
    if (cp.kind === "phone_lookup") {
      // Ứng dụng điện thoại vẫn đọc cờ cũ để mở khóa.
      setStorageItem(caseStorageKey(caseId, "phone_solved"), "true");
    }
    state.markCheckpointSolved(cp.id, "đã giải xong một câu hỏi điều tra");
    const dossier = result.unlocksDossier || cp.unlocksDossier;
    const text = cp.storyConfig?.monologue || "";
    if (dossier || text) {
      setReveal({
        title: dossier
          ? `Mở túi hồ sơ ${dossier.replace(/^bộ\s*/i, "")}`
          : cp.title,
        text,
      });
    }
  };

  const toggleMenu = (next: Menu) => {
    // Đóng danh sách thông báo: đánh dấu mọi mục đã xem.
    if (menu === "bell") {
      const all = notifications.map((n) => n.key);
      setSeen(new Set(all));
      setStorageItem(seenKey, JSON.stringify(all.slice(0, 200)));
    }
    setMenu((cur) => (cur === next ? null : next));
  };
  const togglePanel = (next: Panel) =>
    setPanel((cur) => (cur === next ? null : next));

  const restart = () => {
    setMenu(null);
    state.handleResetAll();
    window.location.reload();
  };

  if (introSeen !== true) {
    return (
      <CaseCallIntro
        caseId={caseId}
        ready={introSeen === false && !state.isCheckpointsLoading}
        onDone={finishIntro}
      />
    );
  }

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-black font-sans text-(--px-cream)">
      <div
        aria-hidden
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${ASSET}/bg-door.webp)` }}
      />
      <div aria-hidden className="absolute inset-0 bg-black/50" />

      {/* Header (Figma ẩn header khi xem hiện trường 360) */}
      <header
        className={`${panel === "scene" ? "hidden " : ""}absolute inset-x-[18px] top-[30px] z-20 flex items-center justify-between`}
      >
        {/* Nhóm số người + Sổ tay chung đồng bộ */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMenu(null);
              setInviteOpen(true);
            }}
            className="flex h-11 items-center gap-1.5 rounded-(--px-r) bg-(--px-ink)/80 px-2.5"
            aria-label={
              roomCode
                ? `${memberCount}/${room?.maxPlayers ?? memberCount} người trong phòng — bấm để mời đồng đội`
                : "Chơi một mình — bấm để tạo phòng mời đồng đội"
            }
          >
            <img src={`${ASSET}/icon-people.svg`} alt="" className="h-6 w-6" />
            <span className="pr-1 text-[11px] font-semibold text-(--px-accent)">
              {roomCode
                ? `${Math.max(1, memberCount)}/${room?.maxPlayers ?? memberCount}`
                : "1/1"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMenu(null);
              setNotebookOpen(true);
            }}
            aria-label="Sổ tay chung"
            className="flex h-11 w-11 items-center justify-center rounded-(--px-r) bg-(--px-ink)/80 text-(--px-cream)"
          >
            <BookOpen className="h-5 w-5" />
          </button>
        </div>

        <div className="flex gap-2">
          <IconButton
            label={hasUnread ? "Thông báo (có mục mới)" : "Thông báo"}
            icon="icon-bell"
            badge={hasUnread}
            onClick={() => toggleMenu("bell")}
          />
          <IconButton
            label="Cài đặt"
            icon="icon-settings"
            onClick={() => toggleMenu("settings")}
          />
        </div>
      </header>

      {menu === "bell" && (
        <div className="absolute right-[47px] top-[78px] z-30 max-h-[60dvh] w-[264px] overflow-y-auto rounded-(--px-r) bg-(--px-ink)/90 p-3 backdrop-blur-sm">
          {notifications.length === 0 ? (
            <p className="text-[11px] text-(--px-text)/60">Chưa có thông báo.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-(--px-line)">
              {notifications.map((n) => {
                const unread = !seen.has(n.key);
                return (
                  <li
                    key={n.key}
                    className="flex items-start justify-between gap-2.5 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <span
                        className={`block text-[11px] leading-[15px] ${unread ? "font-medium text-(--px-text)" : "text-(--px-text)/65"}`}
                      >
                        {n.text}
                      </span>
                      {n.time && (
                        <span className="mt-0.5 block text-[10px] text-(--px-text)/45">
                          {n.time}
                        </span>
                      )}
                    </div>
                    {unread && (
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-(--px-accent)" />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {menu === "settings" && (
        <div className="absolute right-[18px] top-[78px] z-30 flex w-[156px] flex-col gap-1 rounded-(--px-r) bg-(--px-ink)/90 p-2 backdrop-blur-sm">
          <MenuItem
            icon="icon-share"
            label="Mời vào phòng"
            onClick={() => {
              setMenu(null);
              setInviteOpen(true);
            }}
          />
          <MenuItem icon="icon-replay" label="Chơi lại" onClick={restart} />
          <MenuItem
            icon="icon-sound"
            label={muted ? "Âm thanh (đang tắt)" : "Âm thanh"}
            onClick={() => setMuted(detectiveAudio.toggleMute())}
          />
          <MenuItem
            icon="icon-feedback"
            label="Góp ý"
            onClick={() => {
              setMenu(null);
              emitInvestigationEvent("OPEN_FEEDBACK");
            }}
          />
          <MenuItem
            icon="icon-home"
            label="Về trang chủ"
            onClick={() => router.push("/")}
          />
          {roomCode && (
            <MenuItem
              icon="icon-leave"
              label="Rời phòng"
              danger
              onClick={async () => {
                await leaveRoom();
                router.push("/");
              }}
            />
          )}
        </div>
      )}

      {/* Điểm câu hỏi đang mở */}
      {openQuestions.map((cp, i) => {
        const [x, y] = DOT_SLOTS[i % DOT_SLOTS.length];
        return (
          <button
            key={cp.id}
            type="button"
            onClick={() => {
              setMenu(null);
              setActiveId(cp.id);
            }}
            aria-label={`Mở ${questionLabel(questionNumbers, cp.id)}: ${cp.title || cp.question}`}
            className="group absolute z-10 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full border border-(--px-cream) bg-(--px-cream)/30 backdrop-blur-sm motion-safe:animate-pulse">
              <span className="h-[18px] w-[18px] rounded-full border border-(--px-cream) bg-(--px-text)" />
            </span>
          </button>
        );
      })}

      {/* Thanh công cụ dưới */}
      <nav
        className="absolute inset-x-[18px] bottom-[37px] z-20 flex justify-between gap-3"
        aria-label="Công cụ điều tra"
      >
        <TabButton
          icon="icon-phone"
          label="Điện thoại"
          active={panel === "phone"}
          onClick={() => togglePanel("phone")}
        />
        <TabButton
          icon="icon-360"
          label="Hiện trường"
          active={panel === "scene"}
          onClick={() => togglePanel("scene")}
        />
        <TabButton
          icon="icon-suspects"
          label="Nghi phạm"
          active={panel === "suspects"}
          onClick={() => togglePanel("suspects")}
        />
      </nav>

      {panel === "phone" && (
        <div
          className="absolute inset-x-0 bottom-[95px] top-[86px] z-10 flex touch-none items-center justify-center overflow-hidden"
          style={{ overscrollBehavior: "none" }}
        >
          <PhoneSimulator device={{ caseId }} onClose={() => setPanel(null)} />
        </div>
      )}

      {panel === "scene" && (
        <div className="absolute inset-0 z-10">
          <ReinvestigationModal
            caseId={caseId}
            isOpen
            inline
            bare
            onClose={() => setPanel(null)}
          />
        </div>
      )}

      {panel === "suspects" && (
        <button
          type="button"
          onClick={() => setPanel(null)}
          aria-label="Đóng bảng nghi phạm"
          className="absolute inset-x-[18px] bottom-[95px] top-[96px] z-10 flex items-center justify-center"
        >
          <img
            src={`${ASSET}/suspect-board.webp`}
            alt="Bảng nghi phạm"
            className="max-h-full max-w-full object-contain"
          />
        </button>
      )}

      {active && (
        <QuestionSheet
          key={active.id}
          caseId={caseId}
          checkpoint={active}
          number={questionNumbers.get(active.id)}
          onClose={() => setActiveId(null)}
          onSolved={(result) => handleSolved(active, result)}
        />
      )}

      {reveal && (
        <RevealScreen reveal={reveal} onClose={() => setReveal(null)} />
      )}

      {toast && !menu && (
        <div
          role="status"
          className="absolute inset-x-[33px] top-[78px] z-40 rounded-(--px-r) border border-(--px-line) bg-(--px-panel-2)/90 px-4 py-2 text-center text-[11px] text-(--px-text)"
        >
          {toast}
        </div>
      )}
      {inviteOpen && (
        <PhysicalInviteModal
          caseId={caseId}
          solvedCheckpointIds={solvedCheckpointIds}
          onClose={() => setInviteOpen(false)}
        />
      )}

      {notebookOpen && (
        <PhysicalNotebookSheet
          caseId={caseId}
          onClose={() => setNotebookOpen(false)}
        />
      )}

      <EpilogueModal
        isOpen={epilogueOpen}
        onClose={() => setEpilogueOpen(false)}
        caseId={caseId}
      />
    </div>
  );
}

function IconButton({
  label,
  icon,
  badge,
  onClick,
}: {
  label: string;
  icon: string;
  badge?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="relative flex h-11 w-11 items-center justify-center rounded-(--px-r) bg-(--px-ink)/80"
    >
      <img src={`${ASSET}/${icon}.svg`} alt="" className="h-6 w-6" />
      {badge && (
        <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-(--px-accent) ring-2 ring-(--px-ink)" />
      )}
    </button>
  );
}

function MenuItem({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: string;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-11 items-center gap-2 rounded-(--px-r-sm) px-1 text-left text-[11px] font-medium ${
        danger ? "text-(--px-error)" : "text-(--px-text)"
      }`}
    >
      <img src={`${ASSET}/${icon}.svg`} alt="" className="h-[18px] w-[18px]" />
      {label}
    </button>
  );
}

function TabButton({
  icon,
  label,
  active,
  onClick,
}: {
  icon: string;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex h-11 flex-1 items-center justify-center gap-1.5 rounded-(--px-r-sm) border-2 px-2 text-[11px] font-medium ${
        active
          ? "border-(--px-accent) bg-(--px-accent) text-(--px-on-accent)"
          : "border-(--px-line) bg-(--px-ink)/80 text-(--px-cream)"
      }`}
    >
      <img
        src={`${ASSET}/${icon}.svg`}
        alt=""
        className={`h-6 w-6 ${active ? "invert" : ""}`}
      />
      {label}
    </button>
  );
}

/** Màn "Mở túi hồ sơ X": chữ hiện dần như lời thoại, chạm để hiện hết rồi đóng. */
function RevealScreen({
  reveal,
  onClose,
}: {
  reveal: Reveal;
  onClose: () => void;
}) {
  const [shown, setShown] = useState(0);
  const done = shown >= reveal.text.length;

  useEffect(() => {
    if (done) return;
    const timer = window.setTimeout(() => setShown((n) => n + 2), 30);
    return () => window.clearTimeout(timer);
  }, [shown, done]);

  return (
    <button
      type="button"
      onClick={() => (done ? onClose() : setShown(reveal.text.length))}
      className="fixed inset-0 z-[70] flex flex-col items-center bg-black/85 px-8 pt-12 text-left"
      aria-label={done ? "Đóng" : "Hiện toàn bộ"}
    >
      <h2 className="text-center text-[22px] font-bold leading-[26px] text-(--px-accent)">
        {reveal.title}
      </h2>
      <p className="mt-2 w-full whitespace-pre-line text-base leading-6 text-(--px-text)">
        {reveal.text.slice(0, shown)}
      </p>
      {done && (
        <span className="mt-auto pb-10 text-xs text-(--px-cream)/60">
          Chạm để tiếp tục
        </span>
      )}
    </button>
  );
}
