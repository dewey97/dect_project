"use client";

import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from "react";
import { cn } from "@/lib/utils";

/**
 * Khối giao diện dùng chung cho các màn vào game bản vật lý
 * (Figma XPLORE › UIUX New, khung 402x874). Màu lấy đúng từ Figma.
 */
export const PHYSICAL_ASSET = "/images/ui/physical";

export function PhysicalShell({
  children,
  background = "wall",
  className,
}: {
  children: ReactNode;
  /** `wall`: tường hồ sơ (vào game, phòng chờ, loading). `door`: cánh cửa (intro). `plain`: nền đặc. */
  background?: "wall" | "door" | "plain";
  className?: string;
}) {
  return (
    <div className="relative h-dvh w-full overflow-y-auto overflow-x-hidden bg-(--px-ink) font-sans text-(--px-cream)">
      {background !== "plain" && (
        <>
          <div
            aria-hidden
            className="fixed inset-0 bg-cover bg-center"
            style={{
              backgroundImage: `url(${PHYSICAL_ASSET}/${background === "wall" ? "bg-wall" : "bg-door"}.webp)`,
            }}
          />
          <div
            aria-hidden
            className={cn(
              "fixed inset-0",
              background === "wall" ? "bg-black/65" : "bg-black/50",
            )}
          />
        </>
      )}
      <div
        className={cn(
          "relative mx-auto flex min-h-full w-full max-w-[402px] flex-col justify-center px-[11px] py-10 md:max-w-2xl md:px-6",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** Khung tối bo 25px viền xám, kèm nút chữ bên dưới (Quay lại / Rời phòng). */
export function PhysicalPanel({
  title,
  subtitle,
  children,
  footer,
}: {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex w-full flex-col gap-[15px]">
      <section className="flex flex-col gap-5 rounded-(--px-r-panel) border-[3px] border-(--px-line) bg-(--px-panel) p-5">
        {(title || subtitle) && (
          <header className="flex flex-col gap-1.5 text-center">
            {title && <h1 className="text-xl font-bold leading-6">{title}</h1>}
            {subtitle && (
              <p className="text-[13px] font-medium leading-4">{subtitle}</p>
            )}
          </header>
        )}
        {children}
      </section>
      {footer}
    </div>
  );
}

export function PhysicalButton({
  tone = "yellow",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: "yellow" | "red" | "gray" | "dark";
}) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "flex h-11 w-full items-center justify-center rounded-(--px-r) px-4 text-sm font-semibold transition-opacity disabled:opacity-60",
        tone === "yellow" && "bg-(--px-accent) text-(--px-on-accent)",
        tone === "red" && "bg-(--px-danger) text-(--px-cream)",
        tone === "gray" && "bg-(--px-line) text-(--px-text)",
        tone === "dark" && "bg-(--px-ink) text-(--px-accent)",
        className,
      )}
    />
  );
}

/** Nút chữ dưới khung: "Quay lại", "Rời phòng". */
export function PhysicalTextButton(
  props: ButtonHTMLAttributes<HTMLButtonElement>,
) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "mx-auto min-h-11 px-4 text-sm font-medium text-(--px-cream)",
        props.className,
      )}
    />
  );
}

export function PhysicalField({
  id,
  label,
  help,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  help?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-lg font-semibold leading-[22px]">
        {label}
      </label>
      <input
        id={id}
        {...input}
        className="h-[38px] w-full rounded-(--px-r) border border-(--px-field-line) bg-(--px-field) px-[15px] text-[13px] text-(--px-field-ink) outline-none placeholder:text-(--px-field-muted) focus-visible:ring-2 focus-visible:ring-(--px-accent)"
      />
      {help && (
        <p className="text-[11px] leading-[13px] text-(--px-cream)/80">
          {help}
        </p>
      )}
    </div>
  );
}

export function PhysicalError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-xs font-medium text-(--px-error)">
      {children}
    </p>
  );
}

/** Thông báo nổi ở mép trên (chào mừng, thành viên rời phòng). */
export function PhysicalToast({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="fixed left-1/2 top-9 z-50 w-[calc(100%-36px)] max-w-[366px] -translate-x-1/2 rounded-(--px-r) border-[1.2px] border-(--px-line) bg-(--px-panel-2)/90 px-[15px] py-3 text-center text-[13px] text-(--px-cream)"
    >
      {children}
    </div>
  );
}
