"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  PLAY_UI_LABEL,
  PLAY_UI_ORDER,
  hasChosenPlayUi,
  isPhysicalUi,
  setPlayUi,
  usePlayUi,
} from "@/lib/play/use-play-ui";

/**
 * Nút chuyển vòng Cũ → 2.1 → 2.2 trên mọi trang `/play/...`. Cùng một vị trí ở mọi
 * giao diện: mép phải, giữa màn hình. Gắn `data-play-ui` lên <html> để bật biến tông 2.2.
 * Bản production chỉ hiện khi người chơi đã từng chọn giao diện bằng `?ui=`.
 */
export function PlayUiToggle() {
  const pathname = usePathname();
  const router = useRouter();
  const { ui, ready } = usePlayUi();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    setAllowed(process.env.NODE_ENV !== "production" || hasChosenPlayUi());
  }, [ui]);

  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    root.dataset.playUi = PLAY_UI_LABEL[ui];
    return () => {
      delete root.dataset.playUi;
    };
  }, [ui, ready]);

  if (!ready || !allowed || !pathname?.startsWith("/play/")) return null;

  const next = PLAY_UI_ORDER[(PLAY_UI_ORDER.indexOf(ui) + 1) % PLAY_UI_ORDER.length];
  const toggle = () => {
    setPlayUi(next);
    // Bàn điều tra nhóm kiểu cũ (/board) không có bản mới: chuyển sang /box cùng phòng.
    if (isPhysicalUi(next) && pathname.endsWith("/board")) {
      router.replace(
        pathname.replace(/\/board$/, "/box") + window.location.search,
      );
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Chuyển sang giao diện ${PLAY_UI_LABEL[next]}`}
      className="fixed right-0 top-1/2 z-[100] flex min-h-11 -translate-y-1/2 flex-col items-center justify-center rounded-l-lg border border-r-0 border-[#7a7871] bg-[#2b2a26]/90 px-1.5 py-2 font-sans text-[10px] font-semibold leading-3 text-[#faca04] shadow-lg"
    >
      <span className="text-[#fef4d8]/60">UI</span>
      {PLAY_UI_LABEL[ui]}
    </button>
  );
}
