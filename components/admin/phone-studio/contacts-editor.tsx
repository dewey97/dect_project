"use client";

import React, { useState, useEffect, useTransition } from "react";
import { Users, Plus, Trash2, AlertCircle } from "lucide-react";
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
  "w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-sky-500";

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

  const handleAddContact = () => {
    if (!name.trim()) return;

    const nextSlot =
      contacts.length > 0
        ? Math.max(...contacts.map((c) => c.slot_index)) + 1
        : 0;

    startTransition(async () => {
      setError(null);
      const res = await upsertPhoneContact({
        case_slug: caseId,
        name: name.trim(),
        display_name: displayName.trim() || null,
        phone_number: phoneNumber.trim() || null,
        category: category.trim() || null,
        note: note.trim() || null,
        // A contact with a name is a saved contact.
        is_saved: true,
        is_suspicious: false,
        avatar_url: null,
        slot_index: nextSlot,
      });

      if (res.success && res.data) {
        const updated = [...contacts, res.data];
        setContacts(updated);
        onContactsChange(updated);
        setName("");
        setDisplayName("");
        setPhoneNumber("");
        setCategory("");
        setNote("");
      } else {
        setError(res.error || "Không thể thêm liên hệ.");
      }
    });
  };

  const handleDeleteContact = (id: string) => {
    if (!confirm("Xóa liên hệ này?")) return;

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
      <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
        <Users className="size-4 text-sky-400" />
        Contacts
      </h2>

      {/* Add form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAddContact();
        }}
        className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3 space-y-2"
      >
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
            className={`${inputClass} font-mono`}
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
          <button
            type="submit"
            disabled={isPending || !name.trim()}
            className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="size-3.5" /> Thêm liên hệ
          </button>
        </div>
      </form>

      {error && (
        <div className="p-2.5 rounded-lg bg-red-950/60 border border-red-700/60 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* List */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl overflow-hidden divide-y divide-zinc-800/80">
        {contacts.length === 0 ? (
          <div className="p-6 text-center text-zinc-500 text-xs">
            Chưa có liên hệ nào.
          </div>
        ) : (
          contacts.map((c) => (
            <div
              key={c.id}
              className="group px-3 py-2 flex items-center justify-between gap-3 hover:bg-zinc-800/40 transition-colors"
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
                    <span className="text-[10px] text-zinc-400 bg-zinc-800 px-1.5 rounded border border-zinc-700 shrink-0">
                      {c.category}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5 truncate">
                  <span className="font-mono">{c.phone_number || "—"}</span>
                  {c.note && <span className="text-zinc-500"> · {c.note}</span>}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDeleteContact(c.id)}
                className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-zinc-800 rounded transition-colors cursor-pointer shrink-0"
                aria-label={`Xóa ${c.name}`}
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
