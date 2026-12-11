"use client";

import { Pencil } from "lucide-react";
import { useStudioEdit, type EditItemType } from "./studio-edit-context";

interface StudioEditableItemProps {
  type: EditItemType;
  id?: string;
  data: Record<string, unknown>;
  children: React.ReactNode;
  className?: string;
}

export function StudioEditableItem({
  type,
  id,
  data,
  children,
  className = "",
}: StudioEditableItemProps) {
  const ctx = useStudioEdit();

  if (!ctx || !ctx.isEditMode) {
    return <>{children}</>;
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation();
        ctx.openEdit({ type, id, data });
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.stopPropagation();
          ctx.openEdit({ type, id, data });
        }
      }}
      className={`relative group cursor-pointer ${className}`}
    >
      {children}
      <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
        <div className="size-5 rounded-full bg-sky-500/90 flex items-center justify-center shadow-lg">
          <Pencil className="size-2.5 text-white" />
        </div>
      </div>
      <div className="absolute inset-0 rounded border border-sky-500/0 group-hover:border-sky-500/40 transition-colors pointer-events-none" />
    </div>
  );
}
