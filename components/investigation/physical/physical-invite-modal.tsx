"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useRoomSync } from "@/components/investigation/room/room-sync-context";
import { RoomQr } from "@/components/play/room-qr";
import { roomInviteUrl } from "@/lib/rooms/client";
import { usePlayUi } from "@/lib/play/use-play-ui";
import { getStorageItem } from "@/lib/investigation/storage";
import { caseStorageKey } from "@/lib/cases/case-id";

const ASSET = "/images/ui/physical";

/**
 * Popup "Mời vào phòng" trong menu cài đặt của màn chơi vật lý (UI 2.1/2.2).
 * Nếu đang trong phòng: hiện mã QR, mã phòng, danh sách đồng đội và nút chia sẻ.
 * Nếu đang chơi một mình: cho phép tạo phòng ngay để mời đồng đội vào tiếp.
 */
export function PhysicalInviteModal({
  caseId,
  solvedCheckpointIds,
  onClose,
}: {
  caseId: string;
  solvedCheckpointIds: string[];
  onClose: () => void;
}) {
  const {
    room,
    me,
    participants,
    onlineIds,
    createRoom,
    advancePhase,
    syncUpdate,
  } = useRoomSync();

  const { ui } = usePlayUi();
  const [copied, setCopied] = useState<"url" | "code" | null>(null);
  const [nickname, setNickname] = useState("");
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inviteUrl = room?.code
    ? roomInviteUrl(room.caseId || caseId, room.code, ui)
    : "";

  const copyText = async (text: string, kind: "url" | "code") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      // ignore
    }
  };

  const shareInvite = async () => {
    if (!inviteUrl || !room?.code) return;
    const shareData = {
      title: "Mời vào phòng điều tra",
      text: `Vào phòng chơi cùng mình, mã phòng ${room.code}`,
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
    await copyText(inviteUrl, "url");
  };

  const handleCreateFromSolo = async () => {
    const clean = nickname.trim();
    if (!clean) {
      setError("Vui lòng nhập tên thám tử của bạn.");
      return;
    }
    setBusy(true);
    setError(null);

    const soloNotes =
      getStorageItem(`detective_notebook_${caseId}`) ||
      getStorageItem(caseStorageKey(caseId, "notebook")) ||
      "";
    const soloSolved = [...solvedCheckpointIds];

    const res = await createRoom({ caseId, maxPlayers, nickname: clean });
    if (!res.success) {
      setBusy(false);
      setError(res.error || "Không tạo được phòng.");
      return;
    }

    const phaseRes = await advancePhase();
    if (phaseRes.success) {
      const patch: {
        completedCheckpoints?: string[];
        teamNotes?: string;
      } = {};
      if (soloSolved.length > 0) patch.completedCheckpoints = soloSolved;
      if (soloNotes.trim()) patch.teamNotes = soloNotes;
      if (Object.keys(patch).length > 0) {
        await syncUpdate(patch);
      }
    }
    setBusy(false);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-[11px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-room-title"
    >
      <div className="relative w-full max-w-[380px] pb-[18px]">
        <div className="max-h-[calc(100dvh-80px)] overflow-y-auto rounded-(--px-r-panel) border-[3px] border-(--px-sheet-line) bg-(--px-sheet) px-5 pb-10 pt-5 text-(--px-sheet-ink)">
          <h2
            id="invite-room-title"
            className="text-center text-xl font-bold leading-6"
          >
            {room?.code ? "Mời vào phòng" : "Tạo phòng mời đồng đội"}
          </h2>

          {room?.code ? (
            <div className="mt-4 flex flex-col items-center gap-4">
              <div className="overflow-hidden rounded-(--px-r) border-2 border-(--px-sheet-line) bg-white p-2">
                <RoomQr url={inviteUrl} size={172} />
              </div>

              <div className="flex flex-col items-center gap-1">
                <span className="text-xs font-medium text-(--px-sheet-ink)/70">
                  Mã phòng (quét QR hoặc nhập mã)
                </span>
                <button
                  type="button"
                  onClick={() => copyText(room.code || "", "code")}
                  className="inline-flex items-center gap-2 rounded-(--px-r-sm) border border-(--px-sheet-line) bg-(--px-field) px-3.5 py-1.5 text-2xl font-bold tracking-widest text-(--px-accent)"
                >
                  <span>{room.code}</span>
                  {copied === "code" ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4 opacity-70" />
                  )}
                </button>
              </div>

              {participants.length > 0 && (
                <div className="w-full rounded-(--px-r) border border-(--px-sheet-line)/50 bg-(--px-field) p-3">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                    <span>Thành viên trong phòng</span>
                    <span>
                      {participants.length}/{room.maxPlayers}
                    </span>
                  </div>
                  <ul className="flex flex-wrap gap-1.5">
                    {participants.map((p) => {
                      const online = p.id === me?.id || onlineIds.has(p.id);
                      return (
                        <li
                          key={p.id}
                          className="inline-flex items-center gap-1.5 rounded-(--px-r-xs) border border-(--px-sheet-line)/40 bg-(--px-sheet) px-2 py-1 text-xs font-medium"
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${
                              online ? "bg-emerald-500" : "bg-zinc-400"
                            }`}
                          />
                          <span>{p.nickname}</span>
                          {p.isHost && (
                            <span className="text-[10px] font-semibold text-(--px-accent)">
                              (Chủ phòng)
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <button
                type="button"
                onClick={shareInvite}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-(--px-r) bg-(--px-accent) text-sm font-semibold text-(--px-on-accent)"
              >
                <img
                  src={`${ASSET}/icon-share.svg`}
                  alt=""
                  className="h-4 w-4 invert"
                />
                {copied === "url" ? "Đã chép link mời" : "Chia sẻ link mời"}
              </button>
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-3">
              <p className="text-center text-xs leading-[18px] text-(--px-sheet-ink)/80">
                Bạn đang chơi một mình. Tạo phòng nhóm ngay để nhận mã QR mời
                đồng đội (tiến trình hiện tại sẽ được giữ lại).
              </p>

              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Tên thám tử của bạn</span>
                <input
                  value={nickname}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    setError(null);
                  }}
                  placeholder="Ví dụ: An, Minh..."
                  maxLength={20}
                  autoComplete="off"
                  className="h-[38px] w-full rounded-(--px-r) border border-(--px-field-line) bg-(--px-field) px-3.5 text-[13px] text-(--px-field-ink) outline-none placeholder:text-(--px-field-muted) focus-visible:ring-2 focus-visible:ring-(--px-accent)"
                />
              </label>

              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Số người tối đa</span>
                <div className="flex items-center gap-1.5">
                  {[2, 3, 4, 5, 6].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setMaxPlayers(n)}
                      className={`h-8 w-8 rounded-(--px-r-sm) border text-xs font-bold ${
                        maxPlayers === n
                          ? "border-(--px-accent) bg-(--px-accent) text-(--px-on-accent)"
                          : "border-(--px-field-line) bg-(--px-field) text-(--px-field-ink)"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-(--px-danger)">
                  {error}
                </p>
              )}

              <button
                type="button"
                onClick={handleCreateFromSolo}
                disabled={busy}
                className="mt-1 h-11 w-full rounded-(--px-r) bg-(--px-accent) text-sm font-semibold text-(--px-on-accent) disabled:opacity-60"
              >
                {busy ? "Đang tạo phòng..." : "Tạo phòng & lấy mã QR"}
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="absolute bottom-0 left-1/2 min-h-11 -translate-x-1/2 rounded-(--px-r) border-2 border-(--px-close-line) bg-(--px-close-bg) px-5 py-2 text-sm font-semibold text-(--px-cream)"
        >
          Đóng
        </button>
      </div>
    </div>
  );
}
