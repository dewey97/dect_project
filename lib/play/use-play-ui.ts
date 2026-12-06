"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * Giao diện chơi đang thử nghiệm:
 * - `classic`: bàn điều tra hiện tại.
 * - `new` (UI 2.1): màn mobile bản vật lý đúng màu Figma XPLORE › UIUX New.
 * - `new2` (UI 2.2): cùng layout 2.1, đổi tông theo landing page (biến `--px-*` trong globals.css).
 *
 * Chọn bằng nút `PlayUiToggle` hoặc `?ui=classic|2.1|2.2` (`?ui=new` = 2.1) trên trang `/play/...`.
 * Lựa chọn lưu ở localStorage nên giữ nguyên qua phòng chờ, intro và màn chơi.
 * Server luôn render `ready: false` để HTML server và client khớp nhau.
 */
export type PlayUi = "classic" | "new" | "new2";

export const PLAY_UI_ORDER: PlayUi[] = ["classic", "new", "new2"];
export const PLAY_UI_LABEL: Record<PlayUi, string> = {
  classic: "Cũ",
  new: "2.1",
  new2: "2.2",
};

/** Màn bản vật lý (2.1 và 2.2 dùng chung component). */
export const isPhysicalUi = (ui: PlayUi) => ui !== "classic";

function parseUi(raw: string | null): PlayUi | null {
  if (raw === "new" || raw === "2.1") return "new";
  if (raw === "new2" || raw === "2.2") return "new2";
  if (raw === "classic") return "classic";
  return null;
}

const KEY = "play_ui";
const listeners = new Set<() => void>();

function read(): PlayUi {
  const fromUrl = parseUi(new URLSearchParams(window.location.search).get("ui"));
  if (fromUrl) return fromUrl;
  try {
    return parseUi(localStorage.getItem(KEY)) ?? "classic";
  } catch {
    return "classic";
  }
}

export function setPlayUi(ui: PlayUi) {
  try {
    localStorage.setItem(KEY, ui);
  } catch {
    // localStorage bị chặn: chỉ đổi trong phiên này không được, bỏ qua.
  }
  listeners.forEach((fn) => fn());
}

/** Người chơi đã từng chọn giao diện (qua nút hoặc `?ui=`). */
export function hasChosenPlayUi(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function usePlayUi(): { ui: PlayUi; ready: boolean } {
  useEffect(() => {
    // Lưu `?ui=` rồi bỏ khỏi URL để nút chuyển giao diện không bị URL đè lại.
    const url = new URL(window.location.href);
    const fromUrl = parseUi(url.searchParams.get("ui"));
    if (!fromUrl) return;
    url.searchParams.delete("ui");
    window.history.replaceState(window.history.state, "", url);
    setPlayUi(fromUrl);
  }, []);
  const ui = useSyncExternalStore<PlayUi | null>(subscribe, read, () => null);
  return { ui: ui ?? "classic", ready: ui !== null };
}
