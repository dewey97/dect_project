"use client";

import { useEffect, useState } from "react";
import { useRoomSync } from "@/components/investigation/room/room-sync-context";
import { RoomQr } from "@/components/play/room-qr";
import { roomInviteUrl } from "@/lib/rooms/client";
import { usePlayUi } from "@/lib/play/use-play-ui";
import type { PublicParticipant } from "@/lib/types/room";
import { cn } from "@/lib/utils";
import {
  PHYSICAL_ASSET,
  PhysicalButton,
  PhysicalError,
  PhysicalPanel,
  PhysicalTextButton,
  PhysicalToast,
} from "./physical-ui";

/**
 * Phòng chờ bản vật lý (Figma UIUX New 1.2.1. Host / 1.3.1. Member):
 * lưới ô thám tử, khối mã phòng + QR cho chủ phòng, hộp xác nhận rời phòng.
 * Chủ phòng bấm "Tiếp tục" để vào vụ án; thành viên chờ.
 */
export function PhysicalLobby({
  caseId,
  caseTitle,
}: {
  caseId: string;
  caseTitle: string;
}) {
  const {
    room,
    me,
    participants,
    onlineIds,
    isHost,
    advancePhase,
    enterRoom,
    hostAction,
  } = useRoomSync();
  const { ui } = usePlayUi();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [showWelcome, setShowWelcome] = useState(true);

  useEffect(() => {
    const id = window.setTimeout(() => setShowWelcome(false), 3500);
    return () => window.clearTimeout(id);
  }, []);

  if (!room || !me) return null;
  const started = room.phase !== "lobby";
  const shown = started
    ? participants.filter((p) => p.enteredAt)
    : participants;
  const inviteUrl = room.code
    ? roomInviteUrl(room.caseId || caseId, room.code, ui)
    : "";

  const act = async (
    fn: () => Promise<{ success: boolean; error?: string }>,
  ) => {
    setBusy(true);
    setError(null);
    const res = await fn();
    setBusy(false);
    if (!res.success) setError(res.error ?? "Không thực hiện được.");
  };

  const shareInvite = async () => {
    if (!inviteUrl) return;
    const shareData = {
      title: `Vào phòng ${caseTitle}`,
      text: `Vào phòng chơi "${caseTitle}" với mình, mã phòng ${room.code}`,
      url: inviteUrl,
    };
    try {
      if (
        typeof navigator.share === "function" &&
        navigator.canShare?.(shareData) !== false
      ) {
        await navigator.share(shareData);
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <>
      {showWelcome && (
        <PhysicalToast>
          Chào mừng thám tử{" "}
          <strong className="font-semibold text-(--px-accent)">
            {me.nickname}
          </strong>{" "}
          đến với vụ án {caseTitle}!
        </PhysicalToast>
      )}

      <PhysicalPanel
        title="Thông tin phòng chơi"
        footer={
          <PhysicalTextButton onClick={() => setConfirmLeave(true)}>
            Rời phòng
          </PhysicalTextButton>
        }
      >
        <div className="flex flex-col gap-[15px]">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-semibold leading-[22px]">
              Danh sách thành viên
            </h2>
            <span className="rounded-(--px-r-sm) border border-(--px-accent) bg-(--px-chip) px-2.5 py-[3px] text-sm font-semibold text-(--px-chip-ink)">
              {shown.length}/{room.maxPlayers}
            </span>
          </div>
          <ul className="grid grid-cols-3 gap-x-[15px] gap-y-[15px]">
            {shown.map((p) => (
              <MemberTile
                key={p.id}
                participant={p}
                online={p.id === me.id || onlineIds.has(p.id)}
                onKick={
                  isHost && !p.isHost
                    ? () => hostAction({ action: "kick", participantId: p.id })
                    : undefined
                }
              />
            ))}
            {!started &&
              Array.from({
                length: Math.max(0, room.maxPlayers - shown.length),
              }).map((_, i) => (
                <li key={`empty-${i}`} className="flex flex-col gap-[5px]">
                  <span className="aspect-[101/128] w-full rounded-(--px-r-sm) bg-(--px-deep)" />
                  <span className="text-center text-[13px] font-medium">
                    Chờ thám tử
                  </span>
                </li>
              ))}
          </ul>
        </div>

        {isHost && room.code && (
          <div className="flex flex-col gap-2 rounded-(--px-r) border-2 border-(--px-line) bg-(--px-panel-2) p-2.5">
            <div className="flex items-center gap-3">
              <div className="shrink-0 overflow-hidden rounded-(--px-r-sm) bg-white p-1.5">
                <RoomQr url={inviteUrl} size={148} />
              </div>
              <div className="flex min-w-0 flex-col gap-3">
                <div className="flex flex-col gap-[5px]">
                  <span className="text-lg font-semibold leading-[22px]">
                    Mã phòng
                  </span>
                  <span className="text-4xl font-bold leading-[43px] tracking-wide text-(--px-accent)">
                    {room.code}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={shareInvite}
                  className="flex min-h-11 items-center gap-1.5 rounded-(--px-r-sm) border border-(--px-line) bg-(--px-ink) px-2 text-[11px] text-(--px-accent)"
                >
                  <img
                    src={`${PHYSICAL_ASSET}/icon-share.svg`}
                    alt=""
                    className="h-[15px] w-[15px]"
                  />
                  {copied ? "Đã chép link mời" : "Chia sẻ link mời"}
                </button>
              </div>
            </div>
            <p className="text-[13px] leading-5">
              Bạn bè quét QR, nhập mã hoặc mở link mời để vào phòng
            </p>
          </div>
        )}

        <PhysicalError>{error}</PhysicalError>

        {!started && isHost && (
          <PhysicalButton disabled={busy} onClick={() => act(advancePhase)}>
            {busy ? "Đang mở vụ án…" : "Tiếp tục"}
          </PhysicalButton>
        )}
        {!started && !isHost && (
          <PhysicalButton
            tone="gray"
            disabled
            className="text-(--px-accent) disabled:opacity-100"
          >
            Đang chờ chủ phòng ...
          </PhysicalButton>
        )}
        {started && !me.enteredAt && (
          <PhysicalButton disabled={busy} onClick={() => act(enterRoom)}>
            Vào cuộc điều tra
          </PhysicalButton>
        )}
      </PhysicalPanel>

      {confirmLeave && <LeaveDialog onCancel={() => setConfirmLeave(false)} />}
    </>
  );
}

function MemberTile({
  participant,
  online,
  onKick,
}: {
  participant: PublicParticipant;
  online: boolean;
  onKick?: () => void;
}) {
  const host = Boolean(participant.isHost);
  return (
    <li
      className={cn("flex min-w-0 flex-col gap-[5px]", !online && "opacity-50")}
    >
      <div
        className={cn(
          "relative aspect-[101/128] w-full overflow-hidden rounded-(--px-r-sm) bg-(--px-deep)",
          host && "border border-(--px-accent)",
        )}
      >
        <img
          src={`${PHYSICAL_ASSET}/icon-people.svg`}
          alt=""
          className="absolute bottom-0 left-1/2 w-3/4 -translate-x-1/2 opacity-30"
        />
        {host && (
          <span
            className="absolute left-0 top-0 flex h-[23px] w-6 items-center justify-center bg-(--px-accent)"
            title="Chủ phòng"
          >
            <img
              src={`${PHYSICAL_ASSET}/icon-crown.svg`}
              alt="Chủ phòng"
              className="h-3.5 w-3.5"
            />
          </span>
        )}
        {onKick && (
          <button
            type="button"
            onClick={onKick}
            aria-label={`Mời ${participant.nickname} ra khỏi phòng`}
            className="absolute right-0 top-0 flex h-11 w-11 items-start justify-end p-1.5 text-sm text-(--px-cream)/70"
          >
            ✕
          </button>
        )}
      </div>
      <span className="truncate text-center text-[13px] font-medium">
        {participant.nickname}
      </span>
      {!online && (
        <span className="text-center text-[11px] text-(--px-error)">
          Mất kết nối
        </span>
      )}
    </li>
  );
}

/** Hộp xác nhận rời phòng (Figma 1.2.1. Rời phòng). */
function LeaveDialog({ onCancel }: { onCancel: () => void }) {
  const { leaveRoom, saveAndExitRoom } = useRoomSync();
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-14"
      role="dialog"
      aria-modal="true"
      aria-label="Rời phòng"
    >
      <div className="flex w-full max-w-[286px] flex-col gap-2.5 rounded-(--px-r-panel) border-[3px] border-(--px-line) bg-(--px-panel) p-[15px]">
        <PhysicalButton onClick={() => saveAndExitRoom()}>
          Lưu phòng &amp; Thoát
        </PhysicalButton>
        <PhysicalButton tone="red" onClick={() => leaveRoom()}>
          Rời hẳn
        </PhysicalButton>
        <PhysicalButton tone="gray" onClick={onCancel}>
          Hủy
        </PhysicalButton>
      </div>
    </div>
  );
}
