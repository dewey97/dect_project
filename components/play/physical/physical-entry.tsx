"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRoomSync } from "@/components/investigation/room/room-sync-context";
import { normalizeRoomCode } from "@/lib/rooms/code";
import { readSavedRoomId } from "@/lib/rooms/client";
import { NICKNAME_MAX_LENGTH, cleanNickname } from "@/lib/rooms/nickname";
import { boxPath } from "@/lib/play/routes";
import { QrScanner } from "./qr-scanner";
import {
  PHYSICAL_ASSET,
  PhysicalButton,
  PhysicalError,
  PhysicalField,
  PhysicalPanel,
  PhysicalTextButton,
} from "./physical-ui";

const NICKNAME_KEY = "dect_player_nickname";
const DEFAULT_MAX_PLAYERS = 4;
const MAX_PLAYERS = 8;

// Box code: 12 ký tự, alphabet không có 0/O/1/I/L.
const BOX_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
function normalizeBoxInput(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}
function isBoxCode(normalized: string): boolean {
  return (
    normalized.length === 12 &&
    [...normalized].every((ch) => BOX_ALPHABET.includes(ch))
  );
}

/** Parse QR trên hộp game: URL dạng /play/<caseId>?ui=... hoặc plain box code. */
function parseBoxQr(raw: string): string | null {
  const text = raw.trim();
  // Plain box code
  const plain = normalizeBoxInput(text);
  if (isBoxCode(plain)) return plain;
  // URL with ?box= param
  try {
    const url = new URL(text);
    const boxParam = url.searchParams.get("box");
    if (boxParam) {
      const norm = normalizeBoxInput(boxParam);
      if (isBoxCode(norm)) return norm;
    }
  } catch {
    // not a URL
  }
  return null;
}

type Step = "activate" | "choose" | "create" | "join-code" | "join-name";

function savedNickname(): string {
  try {
    return localStorage.getItem(NICKNAME_KEY) ?? "";
  } catch {
    return "";
  }
}

function rememberNickname(nickname: string): void {
  try {
    localStorage.setItem(NICKNAME_KEY, nickname);
  } catch {
    // ignore
  }
}

/**
 * Màn vào game bản vật lý:
 * activate (QR/nhập box code) → choose (solo/tạo phòng/tham gia phòng)
 * → create (tên + số thám tử) hoặc join-code (nhập mã phòng) → join-name (tên).
 * Đã sở hữu → skip activate, vào thẳng choose.
 */
export function PhysicalEntry({
  caseId,
  access = null,
}: {
  caseId: string;
  access?: { online: boolean; box: boolean; groupCredits: number } | null;
}) {
  const router = useRouter();
  const ownsCase = !!access && (access.box || access.online);
  const canSolo = !access || ownsCase;
  const canCreate =
    !access || access.box || (access.online && access.groupCredits > 0);

  const {
    pendingRoomCode,
    savedSessions,
    createRoom,
    joinRoom,
    resumeRoom,
    isConnecting,
    exitReason,
    clearExitReason,
  } = useRoomSync();

  const needsActivation = !!access && !ownsCase;
  const initialStep: Step = pendingRoomCode
    ? "join-name"
    : needsActivation
      ? "activate"
      : "choose";

  const [step, setStep] = useState<Step>(initialStep);
  const [nickname, setNickname] = useState("");
  const [maxPlayers, setMaxPlayers] = useState(DEFAULT_MAX_PLAYERS);
  const [roomCode, setRoomCode] = useState(pendingRoomCode ?? "");
  const [boxCode, setBoxCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [savedRoomId, setSavedRoomId] = useState<string | null>(null);
  const [redeeming, setRedeeming] = useState(false);

  useEffect(() => {
    const saved = savedNickname();
    if (saved) setNickname((current) => current || saved);
  }, []);
  useEffect(() => {
    if (pendingRoomCode) {
      setRoomCode(pendingRoomCode);
      setStep("join-name");
    }
  }, [pendingRoomCode]);
  useEffect(() => setSavedRoomId(readSavedRoomId()), [savedSessions]);

  const oldRooms = savedSessions.filter(
    (s) => s.roomId === savedRoomId && s.caseId === caseId,
  );
  const exitMessage =
    exitReason === "kicked"
      ? "Bạn đã bị chủ phòng mời ra khỏi phòng."
      : exitReason === "closed"
        ? "Phòng đã bị hủy hoặc không còn tồn tại."
        : exitReason === "invalid" || exitReason === "left_elsewhere"
          ? "Phiên phòng trên thiết bị này không còn hợp lệ. Vào lại bằng mã phòng."
          : null;

  const go = (next: Step) => {
    setError(null);
    clearExitReason();
    setStep(next);
  };

  // --- Redeem box code ---
  const redeemBoxCode = async (code: string) => {
    setRedeeming(true);
    setError(null);
    try {
      const res = await fetch("/api/box/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (res.ok) {
        go("choose");
        return;
      }
      if (data.error === "not_logged_in") {
        setError("Vui lòng đăng nhập trước khi kích hoạt mã.");
      } else if (data.error === "invalid_code") {
        setError("Mã không hợp lệ. Kiểm tra lại mã trên hộp game.");
      } else if (data.error === "code_used") {
        setError("Mã này đã được sử dụng.");
      } else if (data.error === "rate_limited") {
        setError("Thử quá nhiều lần. Vui lòng đợi 1 phút.");
      } else {
        setError("Lỗi kích hoạt. Thử lại sau.");
      }
    } catch {
      setError("Không kết nối được máy chủ. Kiểm tra kết nối mạng.");
    } finally {
      setRedeeming(false);
    }
  };

  const submitBoxCode = (e: FormEvent) => {
    e.preventDefault();
    const normalized = normalizeBoxInput(boxCode);
    if (!isBoxCode(normalized)) {
      setError("Mã gồm 12 ký tự (XXXX-XXXX-XXXX). Kiểm tra lại.");
      return;
    }
    redeemBoxCode(normalized);
  };

  // --- Room ---
  const submitCreate = async (e: FormEvent) => {
    e.preventDefault();
    const nick = cleanNickname(nickname);
    if (!nick) return setError("Vui lòng nhập tên hiển thị (1–20 ký tự).");
    rememberNickname(nick);
    const res = await createRoom({ caseId, maxPlayers, nickname: nick });
    if (!res.success) setError(res.error ?? "Không tạo được phòng.");
  };

  const submitRoomCode = (e: FormEvent) => {
    e.preventDefault();
    if (!normalizeRoomCode(roomCode)) return setError("Mã phòng gồm 4 ký tự.");
    go("join-name");
  };

  const submitJoin = async (e: FormEvent) => {
    e.preventDefault();
    const normalized = normalizeRoomCode(roomCode);
    if (!normalized) return go("join-code");
    const nick = cleanNickname(nickname);
    if (!nick) return setError("Vui lòng nhập tên hiển thị (1–20 ký tự).");
    rememberNickname(nick);
    const res = await joinRoom(normalized, nick);
    if (!res.success) setError(res.error ?? "Không vào được phòng.");
  };

  const nicknameField = (
    <PhysicalField
      id="physical-nick"
      label="Tên hiển thị"
      help="Tên dùng để hiển thị trong phòng chờ và trên bảng vụ án"
      value={nickname}
      onChange={(e) => setNickname(e.target.value)}
      maxLength={NICKNAME_MAX_LENGTH}
      autoComplete="nickname"
      placeholder="Nhập tên của bạn"
    />
  );

  // ═══════════════ STEP: ACTIVATE ═══════════════
  if (step === "activate") {
    return (
      <form onSubmit={submitBoxCode}>
        <PhysicalPanel
          title="Kích hoạt hộp game"
          subtitle="Quét mã QR trên hộp hoặc nhập mã kích hoạt"
          footer={
            <Link
              href={`/cases/${caseId}`}
              className="mx-auto flex min-h-11 items-center px-4 text-sm font-medium"
            >
              Quay lại
            </Link>
          }
        >
          <div className="flex flex-col gap-5 md:flex-row md:items-start">
            <div className="md:flex-1">
              <QrScanner<string>
                parse={parseBoxQr}
                onResult={(code) => redeemBoxCode(code)}
                rejectMessage="Mã QR không hợp lệ. Quét mã trên hộp game."
                prompt="Quét mã QR trên hộp game"
                hint="Chạm để bật camera"
              />
            </div>
            <p className="text-center text-[13px] md:self-center">Hoặc</p>
            <div className="flex flex-col gap-1.5 md:flex-1">
              <label
                htmlFor="box-code"
                className="text-lg font-semibold leading-[22px]"
              >
                Mã kích hoạt
              </label>
              <input
                id="box-code"
                value={boxCode}
                onChange={(e) => {
                  setBoxCode(e.target.value.toUpperCase());
                  setError(null);
                }}
                maxLength={14}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                placeholder="XXXX-XXXX-XXXX"
                className="h-[38px] w-full rounded-(--px-r) border border-(--px-field-line) bg-(--px-field) px-[15px] text-[13px] font-semibold tracking-widest text-(--px-field-ink) outline-none placeholder:font-normal placeholder:tracking-normal placeholder:text-(--px-field-muted) focus-visible:ring-2 focus-visible:ring-(--px-accent)"
              />
              <p className="text-[11px] text-(--px-field-muted)">
                Mã 12 ký tự in trên hộp game
              </p>
            </div>
          </div>
          <PhysicalError>{error}</PhysicalError>
          <PhysicalButton type="submit" disabled={redeeming}>
            {redeeming ? "Đang kích hoạt…" : "Kích hoạt"}
          </PhysicalButton>
        </PhysicalPanel>
      </form>
    );
  }

  // ═══════════════ STEP: CREATE ═══════════════
  if (step === "create") {
    return (
      <form onSubmit={submitCreate}>
        <PhysicalPanel
          title="Tạo phòng chơi mới"
          subtitle="Khởi tạo phòng và mời đồng đội cùng tham gia"
          footer={
            <PhysicalTextButton onClick={() => go("choose")}>
              Quay lại
            </PhysicalTextButton>
          }
        >
          {nicknameField}
          <div className="flex items-center justify-between gap-6">
            <span
              id="max-players"
              className="text-lg font-semibold leading-[22px]"
            >
              Số thám tử tối đa
            </span>
            <div
              role="group"
              aria-labelledby="max-players"
              className="flex items-center gap-2"
            >
              <StepButton
                label="Giảm số người"
                onClick={() => setMaxPlayers((n) => Math.max(1, n - 1))}
              >
                -
              </StepButton>
              <span
                aria-live="polite"
                className="flex h-9 w-9 items-center justify-center rounded-(--px-r-xs) border border-(--px-line) bg-(--px-ink) text-lg font-semibold text-(--px-accent)"
              >
                {maxPlayers}
              </span>
              <StepButton
                label="Tăng số người"
                onClick={() =>
                  setMaxPlayers((n) => Math.min(MAX_PLAYERS, n + 1))
                }
              >
                +
              </StepButton>
            </div>
          </div>
          <PhysicalError>{error}</PhysicalError>
          <PhysicalButton type="submit" disabled={isConnecting || !canCreate}>
            {isConnecting ? "Đang tạo phòng…" : "Vào phòng chờ"}
          </PhysicalButton>
        </PhysicalPanel>
      </form>
    );
  }

  // ═══════════════ STEP: JOIN-CODE (nhập mã phòng, không QR) ═══════════════
  if (step === "join-code") {
    return (
      <form onSubmit={submitRoomCode}>
        <PhysicalPanel
          title="Tham gia phòng"
          subtitle="Nhập mã phòng từ trưởng phòng"
          footer={
            <PhysicalTextButton onClick={() => go("choose")}>
              Quay lại
            </PhysicalTextButton>
          }
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="room-code"
              className="text-lg font-semibold leading-[22px]"
            >
              Mã phòng
            </label>
            <input
              id="room-code"
              value={roomCode}
              onChange={(e) => {
                setRoomCode(e.target.value.toUpperCase());
                setError(null);
              }}
              maxLength={6}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              placeholder="Nhập mã phòng"
              className="h-[38px] w-full rounded-(--px-r) border border-(--px-field-line) bg-(--px-field) px-[15px] text-[13px] font-semibold tracking-widest text-(--px-field-ink) outline-none placeholder:font-normal placeholder:tracking-normal placeholder:text-(--px-field-muted) focus-visible:ring-2 focus-visible:ring-(--px-accent)"
            />
            <p className="text-[11px] text-(--px-field-muted)">
              Mã 4 ký tự từ trưởng phòng
            </p>
          </div>
          <PhysicalError>{error}</PhysicalError>
          <PhysicalButton type="submit">Xác nhận</PhysicalButton>
        </PhysicalPanel>
      </form>
    );
  }

  // ═══════════════ STEP: JOIN-NAME ═══════════════
  if (step === "join-name") {
    return (
      <form onSubmit={submitJoin}>
        <PhysicalPanel
          title="Tham gia phòng"
          subtitle={
            roomCode
              ? `Mã phòng ${normalizeRoomCode(roomCode) ?? roomCode}`
              : "Nhập mã phòng để tham gia"
          }
          footer={
            <PhysicalTextButton onClick={() => go("join-code")}>
              Quay lại
            </PhysicalTextButton>
          }
        >
          {nicknameField}
          <PhysicalError>{error}</PhysicalError>
          <PhysicalButton type="submit" disabled={isConnecting}>
            {isConnecting ? "Đang kết nối…" : "Vào phòng chờ"}
          </PhysicalButton>
        </PhysicalPanel>
      </form>
    );
  }

  // ═══════════════ STEP: CHOOSE ═══════════════
  const options = [
    canSolo && {
      title: "Chơi một mình",
      note: "Trải nghiệm phá án một mình",
      action: "Chơi ngay",
      onClick: () => router.push(boxPath(caseId)),
      disabled: false,
    },
    {
      title: "Tạo phòng chơi mới",
      note: canCreate
        ? "Chơi cùng đồng đội trên nhiều điện thoại"
        : "Chỉ người đã sở hữu vụ án mới tạo phòng",
      action: "Tạo phòng ngay",
      onClick: () => go("create"),
      disabled: !canCreate,
    },
    {
      title: "Tham gia phòng",
      note: "Nhập mã phòng từ trưởng phòng để vào phòng",
      action: "Tham gia ngay",
      onClick: () => go("join-code"),
      disabled: false,
    },
  ].filter((o): o is Exclude<typeof o, false> => Boolean(o));

  return (
    <PhysicalPanel
      title="Chọn cách tham gia vụ án"
      subtitle="Phá án một mình hay cùng đồng đội?"
      footer={
        <Link
          href={`/cases/${caseId}`}
          className="mx-auto flex min-h-11 items-center px-4 text-sm font-medium"
        >
          Quay lại
        </Link>
      }
    >
      {exitMessage && <PhysicalError>{exitMessage}</PhysicalError>}
      <div className="flex flex-col gap-5 md:flex-row">
        {options.map((option, i) => (
          <div
            key={option.title}
            className="flex flex-1 flex-col gap-3 rounded-(--px-r-panel) border-2 border-(--px-line-2) bg-(--px-panel-2) p-2.5"
          >
            <div className="flex items-center gap-[9px] md:flex-col md:items-start md:gap-3">
              <img
                src={`${PHYSICAL_ASSET}/badge-${i + 1}.svg`}
                alt=""
                className="h-[63px] w-[54px] shrink-0 md:h-10 md:w-9"
              />
              <div className="flex flex-col gap-[5px]">
                <h2 className="text-xl font-bold leading-6 md:text-base">
                  {option.title}
                </h2>
                <p className="text-[10px] font-medium leading-3 text-(--px-field-muted)">
                  {option.note}
                </p>
              </div>
            </div>
            <PhysicalButton onClick={option.onClick} disabled={option.disabled}>
              {option.action}
            </PhysicalButton>
          </div>
        ))}
      </div>
      {oldRooms.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-semibold">Tiếp tục phòng cũ</p>
          {oldRooms.map((s) => (
            <button
              key={s.roomId}
              type="button"
              disabled={isConnecting}
              onClick={async () => {
                setError(null);
                const res = await resumeRoom(s.roomId);
                if (!res.success)
                  setError(res.error ?? "Không mở lại được phòng.");
              }}
              className="flex min-h-11 items-center justify-between rounded-(--px-r) border border-(--px-line-2) bg-(--px-ink) px-4 text-left text-sm"
            >
              <span>{s.nickname}</span>
              <span className="font-semibold tracking-widest text-(--px-accent)">
                {s.code ?? "MỞ LẠI"}
              </span>
            </button>
          ))}
        </div>
      )}
      <PhysicalError>{error}</PhysicalError>
    </PhysicalPanel>
  );
}

function StepButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex h-11 w-6 items-center justify-center text-lg font-semibold"
    >
      {children}
    </button>
  );
}
