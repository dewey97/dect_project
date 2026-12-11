"use client";

import React, { createContext, useContext, useState, useCallback } from "react";

export type EditItemType =
  | "message"
  | "call"
  | "contact"
  | "photo"
  | "note"
  | "bank_tx"
  | "browser_history";

export interface EditingItem {
  type: EditItemType;
  id?: string;
  data: Record<string, unknown>;
}

export interface StudioEditContextType {
  isEditMode: boolean;
  setEditMode: (on: boolean) => void;
  editingItem: EditingItem | null;
  openEdit: (item: EditingItem) => void;
  closeEdit: () => void;
  caseId: string;
  onDataChanged: () => void;
}

const StudioEditContext = createContext<StudioEditContextType | null>(null);

export function StudioEditProvider({
  children,
  caseId,
  onDataChanged,
}: {
  children: React.ReactNode;
  caseId: string;
  onDataChanged: () => void;
}) {
  const [isEditMode, setEditMode] = useState(false);
  const [editingItem, setEditingItem] = useState<EditingItem | null>(null);

  const openEdit = useCallback((item: EditingItem) => {
    setEditingItem(item);
  }, []);

  const closeEdit = useCallback(() => {
    setEditingItem(null);
  }, []);

  return (
    <StudioEditContext.Provider
      value={{
        isEditMode,
        setEditMode,
        editingItem,
        openEdit,
        closeEdit,
        caseId,
        onDataChanged,
      }}
    >
      {children}
    </StudioEditContext.Provider>
  );
}

export function useStudioEdit(): StudioEditContextType | null {
  return useContext(StudioEditContext);
}
