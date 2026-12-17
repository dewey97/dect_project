"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronsUpDown, Folders, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { STUDIO_CASE_COOKIE, isCaseScopedPath } from "@/lib/studio/case-scope";

export interface SwitcherCase {
  slug: string;
  title: string;
}

/**
 * Sidebar Case picker. The chosen case is saved in a cookie and carried as
 * `?case=` so every case-scoped Studio page follows it.
 */
export function CaseSwitcher({
  cases,
  currentCaseId,
  isCollapsed,
}: {
  cases: SwitcherCase[];
  currentCaseId: string;
  isCollapsed: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const current = cases.find((c) => c.slug === currentCaseId);

  const choose = (slug: string) => {
    setOpen(false);
    document.cookie = `${STUDIO_CASE_COOKIE}=${encodeURIComponent(slug)}; path=/; max-age=31536000; samesite=lax`;
    // Stay on the same section; non-case pages go to Checkpoint Studio.
    const target = isCaseScopedPath(pathname)
      ? pathname
      : "/studio/checkpoints";
    router.push(`${target}?case=${encodeURIComponent(slug)}`);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={`Case: ${current?.title ?? currentCaseId}`}
        className={cn(
          "w-full rounded-lg text-zinc-200 transition-colors cursor-pointer",
          open
            ? "bg-zinc-800/90 text-white"
            : "bg-zinc-900/60 hover:bg-zinc-800/70",
          isCollapsed
            ? "flex items-center justify-center py-2"
            : "flex items-center gap-2.5 px-2.5 py-2 text-left",
        )}
      >
        <Folders className="size-4 shrink-0 text-zinc-400" />
        {!isCollapsed && (
          <>
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
              {current?.title ?? currentCaseId}
            </span>
            <ChevronsUpDown className="size-3.5 shrink-0 text-zinc-500" />
          </>
        )}
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Chọn case"
          className={cn(
            "absolute z-50 mt-1.5 w-64 overflow-hidden rounded-xl border border-white/10 bg-zinc-900/95 backdrop-blur-xl shadow-2xl p-1",
            isCollapsed ? "left-full top-0 ml-2 mt-0" : "left-0 right-0 w-auto",
          )}
        >
          <ul className="max-h-80 overflow-y-auto space-y-0.5">
            {cases.map((c) => {
              const selected = c.slug === currentCaseId;
              return (
                <li key={c.slug}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => choose(c.slug)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer",
                      selected
                        ? "bg-zinc-800 text-white font-medium"
                        : "text-zinc-300 hover:bg-zinc-800/60 hover:text-white",
                    )}
                  >
                    <Check
                      className={cn(
                        "size-3.5 shrink-0",
                        selected ? "text-sky-400" : "invisible",
                      )}
                    />
                    <span className="min-w-0 flex-1 truncate">{c.title}</span>
                    <span className="shrink-0 font-mono text-[10px] text-zinc-500">
                      {c.slug}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <Link
            href="/studio/cases"
            onClick={() => setOpen(false)}
            className="mt-1 flex items-center gap-2 rounded-lg border-t border-white/5 px-2.5 py-2 text-xs text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-100 transition-colors"
          >
            <Settings2 className="size-3.5" />
            Quản lý case
          </Link>
        </div>
      )}
    </div>
  );
}
