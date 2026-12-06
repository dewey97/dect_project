"use client";

import { useEffect, useState } from "react";

/**
 * Màn chờ phủ kín bàn điều tra kiểu cũ (/board, /box) cho tới khi hồ sơ và bàn
 * nạp xong: người chơi chỉ vào phòng khi mọi thứ đã sẵn sàng. Bàn vẫn mount bên
 * dưới để tự nạp và báo `onBoardReady`.
 * Nếu quá lâu vẫn chưa xong (mạng chậm, ảnh lỗi), hiện nút vào bàn luôn.
 */
const SLOW_MS = 15000;

export function BoardLoadingStatus({
  isReady,
  statusText = "Đang nạp hồ sơ điều tra...",
  progress = 15,
}: {
  isReady: boolean;
  statusText?: string;
  progress?: number;
}) {
  const [slow, setSlow] = useState(false);
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    if (isReady) return;
    const id = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(id);
  }, [isReady]);

  if (isReady || skipped) return null;
  const pct = Math.round(progress);
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center gap-4 bg-[#0b0704] px-8 font-mono text-[#e5d8cb]"
    >
      <p className="text-center text-xs tracking-wide">{statusText}</p>
      <div
        role="progressbar"
        aria-label="Nạp bàn điều tra"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="h-1 w-full max-w-xs overflow-hidden rounded-full bg-white/10"
      >
        <div
          className="h-full bg-[#d9a066] transition-[width] duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-[11px] text-[#d9a066]">{pct}%</span>
      {slow && (
        <button
          type="button"
          onClick={() => setSkipped(true)}
          className="mt-2 min-h-11 rounded border border-[#d9a066]/40 px-4 text-xs text-[#d9a066]"
        >
          Mạng chậm? Vào bàn điều tra luôn
        </button>
      )}
    </div>
  );
}
