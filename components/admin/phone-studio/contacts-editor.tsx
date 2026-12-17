"use client";

import React, { useState, useEffect, useTransition } from "react";
import {
  Plus,
  Trash2,
  AlertCircle,
  Pencil,
  X,
  Check,
} from "lucide-react";
import type { DbPhoneContact } from "@/lib/types/database";
import {
  upsertPhoneContact,
  deletePhoneContact,
} from "@/lib/actions/phone-actions";

interface ContactsEditorProps {
  caseId: string;
  initialContacts: DbPhoneContact[];
  onContactsChange: (contacts: DbPhoneContact[]) => void;
  onBusyChange?: (busy: boolean) => void;
}

const inputClass =
  "w-full px-2.5 py-1.5 bg-zinc-900 rounded-lg text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-sky-500/60";

export function ContactsEditor({
  caseId,
  initialContacts,
  onContactsChange,
  onBusyChange,
}: ContactsEditorProps) {
  const [contacts, setContacts] = useState<DbPhoneContact[]>(initialContacts);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onBusyChange?.(isPending);
  }, [isPending, onBusyChange]);

  const [name, setName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setDisplayName("");
    setPhoneNumber("");
    setCategory("");
    setNote("");
  };

  const handleEditContact = (c: DbPhoneContact) => {
    setEditingId(c.id);
    setName(c.name || "");
    setDisplayName(c.display_name || "");
    setPhoneNumber(c.phone_number || "");
    setCategory(c.category || "");
    setNote(c.note || "");
  };

  const handleAddContact = () => {
    if (!name.trim()) return;

    const editing = editingId
      ? contacts.find((c) => c.id === editingId)
      : undefined;
    const nextSlot = editing
      ? editing.slot_index
      : contacts.length > 0
        ? Math.max(...contacts.map((c) => c.slot_index)) + 1
        : 0;

    startTransition(async () => {
      setError(null);
      const res = await upsertPhoneContact({
        ...(editing ? { id: editing.id, avatar_url: editing.avatar_url } : {}),
        case_slug: caseId,
        name: name.trim(),
        display_name: displayName.trim() || null,
        phone_number: phoneNumber.trim() || null,
        category: category.trim() || null,
        note: note.trim() || null,
        // A contact with a name is a saved contact.
        is_saved: true,
        is_suspicious: false,
        ...(editing ? {} : { avatar_url: null }),
        slot_index: nextSlot,
      });

      if (res.success && res.data) {
        const saved = res.data;
        const updated = editing
          ? contacts.map((c) => (c.id === editing.id ? saved : c))
          : [...contacts, saved];
        setContacts(updated);
        onContactsChange(updated);
        resetForm();
      } else {
        setError(res.error || "Không lưu được liên hệ.");
      }
    });
  };

  const handleDeleteContact = (id: string) => {
    if (!confirm("Xóa liên hệ này?")) return;
    if (editingId === id) resetForm();

    const filtered = contacts.filter((c) => c.id !== id);
    setContacts(filtered);
    onContactsChange(filtered);

    startTransition(async () => {
      const res = await deletePhoneContact(id);
      if (!res.success) setError(res.error || "Lỗi xóa liên hệ.");
    });
  };

  return (
    <div className="space-y-3 text-sm">
      {/* Add form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAddContact();
        }}
        className="sticky -top-4 z-10 -mx-4 -mt-4 px-4 pt-4 pb-3 bg-zinc-950/95 backdrop-blur-sm space-y-2 border-b border-zinc-800/70"
      >
        <div className="flex items-center justify-end gap-2">
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-2 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 flex items-center justify-center gap-1 cursor-pointer"
            >
              <X className="size-3.5" /> Hủy sửa
            </button>
          )}
          <button
            type="submit"
            disabled={isPending || !name.trim()}
            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {editingId ? (
              <>
                <Check className="size-3.5" /> Lưu liên hệ
              </>
            ) : (
              <>
                <Plus className="size-3.5" /> Thêm liên hệ
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input
            type="text"
            placeholder="Họ tên"
            aria-label="Họ tên"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
          <input
            type="text"
            placeholder="Tên lưu trên máy (tùy chọn)"
            aria-label="Tên lưu trên máy"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className={inputClass}
          />
          <input
            type="text"
            placeholder="Số điện thoại"
            aria-label="Số điện thoại"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
          <input
            type="text"
            placeholder="Nhóm (Gia đình, Công việc...)"
            aria-label="Nhóm"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={inputClass}
          />
          <input
            type="text"
            placeholder="Ghi chú"
            aria-label="Ghi chú"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={inputClass}
          />
        </div>
      </form>

      {error && (
        <div className="text-red-400 text-xs flex items-center gap-1.5">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* List */}
      <div className="divide-y divide-zinc-800/60">
        {contacts.length === 0 ? (
          <div className="p-6 text-center text-zinc-500 text-xs">
            Chưa có liên hệ nào.
          </div>
        ) : (
          contacts.map((c) => (
            <div
              key={c.id}
              className={`group px-3 py-2 flex items-center justify-between gap-3 hover:bg-zinc-800/40 transition-colors ${
                editingId === c.id ? "bg-sky-950/30" : ""
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-zinc-100 truncate">
                    {c.display_name || c.name}
                  </span>
                  {c.display_name && c.display_name !== c.name && (
                    <span className="text-xs text-zinc-500 truncate">
                      {c.name}
                    </span>
                  )}
                  {c.category && (
                    <span className="text-[10px] text-zinc-400 bg-zinc-800 px-1.5 rounded shrink-0">
                      {c.category}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5 truncate">
                  <span className="tabular-nums">{c.phone_number || "—"}</span>
                  {c.note && <span className="text-zinc-500"> · {c.note}</span>}
                </div>
              </div>

              <div className="flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => handleEditContact(c)}
                  className="p-1.5 text-zinc-500 hover:text-sky-400 hover:bg-zinc-800 rounded transition-colors cursor-pointer"
                  aria-label={`Sửa ${c.name}`}
                >
                  <Pencil className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteContact(c.id)}
                  className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-zinc-800 rounded transition-colors cursor-pointer"
                  aria-label={`Xóa ${c.name}`}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
