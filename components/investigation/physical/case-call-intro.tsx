"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useCaseNarratives } from "@/lib/hooks/use-case-narratives";

const ASSET = "/images/ui/physical";

type Step = "loading" | "ringing" | "call" | "handover";

/**
 * Mở đầu vụ án bản vật lý (Figma UIUX New 2. Loading → 3. Intro - Tiếp nhận tin báo):
 * thanh đồng bộ, cuộc gọi đến (trượt để nghe), lời người báo án chạy chữ,
 * rồi lời bàn giao và nút "Bắt đầu điều tra".
 * Lời thoại lấy từ narrative phase 0 trên Supabase (đoạn cách nhau một dòng trống):
 * các đoạn đầu là lời người báo án, đoạn cuối là lời bàn giao.
 */
export function CaseCallIntro({
  caseId,
  ready,
  onDone,
}: {
  caseId: string;
  /** Dữ liệu vụ án đã nạp xong: thanh đồng bộ chạy tới 100% và hiện nút tiếp nhận. */
  ready: boolean;
  onDone: () => void;
}) {
  const { getPhaseNarrative } = useCaseNarratives(caseId);
  const paragraphs = (getPhaseNarrative(0).monologue || "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const callLines =
    paragraphs.length > 1 ? paragraphs.slice(0, -1) : paragraphs;
  const handover =
    paragraphs.length > 1
      ? paragraphs[paragraphs.length - 1]
      : "Chúng tôi tiếp nhận hồ sơ ban đầu và bàn giao cho nhóm thám tử.";

  const [step, setStep] = useState<Step>("loading");
  const [line, setLine] = useState(0);

  if (step === "loading")
    return <LoadingStep ready={ready} onNext={() => setStep("ringing")} />;
  if (step === "ringing")
    return <RingingStep onAnswer={() => setStep("call")} />;
  if (step === "call") {
    const text = callLines[line] || "Alo... cảnh sát phải không?";
    const last = line >= callLines.length - 1;
    return (
      <CallStep
        key={line}
        text={text}
        onNext={() => (last ? setStep("handover") : setLine((n) => n + 1))}
      />
    );
  }
  return <HandoverStep text={handover} onStart={onDone} />;
}

function Backdrop({ image }: { image: "wall" | "door" }) {
  return (
    <>
      <div
        aria-hidden
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${ASSET}/bg-${image}.webp)` }}
      />
      <div
        aria-hidden
        className={`absolute inset-0 ${image === "wall" ? "bg-black/65" : "bg-black/50"}`}
      />
    </>
  );
}

const screen =
  "fixed inset-0 z-[80] overflow-hidden bg-(--px-ink) font-sans text-(--px-text)";

function LoadingStep({
  ready,
  onNext,
}: {
  ready: boolean;
  onNext: () => void;
}) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const cap = ready ? 100 : 89;
    if (progress >= cap) return;
    const timer = window.setTimeout(
      () => setProgress((p) => Math.min(cap, p + (ready ? 6 : 3))),
      60,
    );
    return () => window.clearTimeout(timer);
  }, [progress, ready]);

  const done = progress >= 100;
  return (
    <div className={screen}>
      <Backdrop image="wall" />
      <div className="absolute inset-x-[26px] top-1/2 flex -translate-y-1/2 flex-col gap-3">
        <div className="flex items-center justify-between text-(--px-accent)">
          <span className="flex items-center gap-1.5 text-[13px] font-semibold">
            <img
              src={`${ASSET}/icon-signal.svg`}
              alt=""
              className="h-[9px] w-[13px]"
            />
            {done ? "Đã đồng bộ dữ liệu" : "Đang đồng bộ dữ liệu"}
          </span>
          <span className="text-[11px] font-bold tabular-nums">
            {progress}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Đồng bộ dữ liệu vụ án"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          className="h-4 w-full rounded bg-(--px-ink) p-0.5"
        >
          <div
            className="h-full rounded-sm bg-[repeating-linear-gradient(-45deg,var(--px-accent)_0_10px,var(--px-ink)_10px_20px)] transition-[width] duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
      {/* Chỉ hiện nút khi đã tải xong (ghi chú trong Figma). */}
      {done && (
        <button
          type="button"
          onClick={onNext}
          className="absolute inset-x-[26px] bottom-[97px] h-12 rounded-(--px-r) border-2 border-(--px-on-accent) bg-(--px-accent) text-sm font-semibold text-(--px-on-accent)"
        >
          Tiếp nhận tin báo
        </button>
      )}
    </div>
  );
}

function RingingStep({ onAnswer }: { onAnswer: () => void }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  const drag = useRef<{ start: number; max: number } | null>(null);

  const onDown = (e: PointerEvent<HTMLButtonElement>) => {
    const track = trackRef.current;
    if (!track) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { start: e.clientX - offset, max: track.clientWidth - 100 };
  };
  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag.current) return;
    setOffset(
      Math.max(0, Math.min(drag.current.max, e.clientX - drag.current.start)),
    );
  };
  const onUp = () => {
    const max = drag.current?.max ?? 1;
    drag.current = null;
    if (offset > max * 0.7) onAnswer();
    else setOffset(0);
  };

  return (
    <div className={screen}>
      <div className="absolute inset-x-0 top-[111px] flex flex-col items-center">
        <p className="text-4xl font-semibold leading-[54px] tracking-wide motion-safe:animate-pulse">
          Cuộc gọi đến
        </p>
        <p className="text-lg leading-[27px]">di động</p>
      </div>
      <div
        ref={trackRef}
        className="absolute inset-x-[26px] bottom-[99px] flex h-[100px] items-center rounded-[90px] bg-[#d9d9d9]/80 p-[5px]"
      >
        <span className="pointer-events-none absolute inset-y-0 left-[107px] right-4 flex items-center text-lg font-medium text-[#282828]">
          Trượt để trả lời khẩn cấp
        </span>
        <button
          type="button"
          aria-label="Trả lời cuộc gọi"
          onClick={() => offset === 0 && onAnswer()}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          className="relative z-10 flex h-[90px] w-[90px] touch-none items-center justify-center rounded-full bg-[#fcf8f0]"
          style={{ transform: `translateX(${offset}px)` }}
        >
          <img
            src={`${ASSET}/icon-call-answer.svg`}
            alt=""
            className="h-[71px] w-[71px]"
          />
        </button>
      </div>
    </div>
  );
}

/** Chữ hiện dần theo tốc độ đọc; chạm để hiện hết. */
function useTyping(text: string) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (shown >= text.length) return;
    const timer = window.setTimeout(() => setShown((n) => n + 1), 28);
    return () => window.clearTimeout(timer);
  }, [shown, text]);
  return {
    typed: text.slice(0, shown),
    done: shown >= text.length,
    finish: () => setShown(text.length),
  };
}

const WAVE = [
  12, 31, 37, 20, 22, 40, 31, 25, 16, 16, 17, 9, 13, 28, 35, 16, 17, 9, 13, 28,
  35, 27, 26, 18, 30, 12, 22, 34, 15, 26, 20,
];

function CallStep({ text, onNext }: { text: string; onNext: () => void }) {
  const { typed, done, finish } = useTyping(text);
  return (
    <button
      type="button"
      className={`${screen} text-left`}
      onClick={done ? onNext : finish}
      aria-label={done ? "Tiếp tục" : "Hiện toàn bộ"}
    >
      <Backdrop image="door" />
      <div
        aria-hidden
        className="absolute inset-x-0 top-[129px] flex h-10 items-center justify-center gap-[9px] overflow-hidden"
      >
        {WAVE.map((h, i) => (
          <span
            key={i}
            className="w-1 shrink-0 rounded-full bg-(--px-accent) motion-safe:animate-pulse"
            style={{ height: h, animationDelay: `${(i % 7) * 120}ms` }}
          />
        ))}
      </div>
      <div className="absolute inset-x-[26px] top-1/2 flex -translate-y-1/2 flex-col gap-1.5 rounded-(--px-r) border-[3px] border-(--px-line) bg-(--px-panel-2)/80 p-[15px]">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-(--px-cream)">
          <img
            src={`${ASSET}/icon-phone-call.svg`}
            alt=""
            className="h-[18px] w-[18px]"
          />
          Người báo án:
        </span>
        <p className="min-h-[100px] whitespace-pre-line text-[13px] leading-5">
          “{typed}
          {done ? "”" : ""}
        </p>
      </div>
      {done && (
        <span className="absolute inset-x-0 bottom-12 text-center text-xs text-(--px-cream)/60">
          Chạm để tiếp tục
        </span>
      )}
    </button>
  );
}

function HandoverStep({
  text,
  onStart,
}: {
  text: string;
  onStart: () => void;
}) {
  const { typed, done, finish } = useTyping(text);
  return (
    <div className={screen}>
      <Backdrop image="door" />
      <button
        type="button"
        onClick={finish}
        className="absolute inset-x-[26px] top-[43px] text-left"
        aria-label="Hiện toàn bộ"
      >
        <p className="whitespace-pre-line text-base font-medium leading-6">
          {typed}
        </p>
      </button>
      {done && (
        <button
          type="button"
          onClick={onStart}
          className="absolute inset-x-[26px] bottom-[97px] h-12 rounded-(--px-r) border-2 border-(--px-on-accent) bg-(--px-accent) text-sm font-semibold text-(--px-on-accent)"
        >
          Bắt đầu điều tra
        </button>
      )}
    </div>
  );
}
