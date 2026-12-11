"use client";

import { useState, useTransition } from "react";
import { X, Save, Trash2, Loader2 } from "lucide-react";
import { useStudioEdit } from "./studio-edit-context";
import {
  upsertPhoneContact,
  deletePhoneContact,
  upsertPhoneCall,
  deletePhoneCall,
  upsertPhonePhoto,
  deletePhonePhoto,
  upsertPhoneNote,
  deletePhoneNote,
  upsertPhoneBrowserHistory,
  deletePhoneBrowserHistory,
  upsertPhoneBankTransaction,
  deletePhoneBankTransaction,
  upsertPhoneMessage,
  deletePhoneMessage,
} from "@/lib/actions/phone-actions";

function FieldRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
        {label}
      </label>
      {children}
    </div>
  );
}

function Input({
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  value: string | number;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-sky-500"
    />
  );
}

function TextArea({
  value,
  onChange,
  placeholder,
  rows = 3,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-sky-500 resize-none"
    />
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-center gap-2 cursor-pointer">
      <div
        onClick={() => onChange(!checked)}
        className={`w-8 h-4.5 rounded-full transition-colors relative cursor-pointer ${checked ? "bg-sky-500" : "bg-zinc-700"}`}
      >
        <div
          className={`absolute top-0.5 size-3.5 rounded-full bg-white transition-transform ${checked ? "translate-x-4" : "translate-x-0.5"}`}
        />
      </div>
      <span className="text-[11px] text-zinc-400">{label}</span>
    </label>
  );
}

function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-sky-500"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} className="bg-zinc-900">
          {o.label}
        </option>
      ))}
    </select>
  );
}

// ── Forms ─────────────────────────────

type FormProps = {
  data: Record<string, unknown>;
  setData: (d: Record<string, unknown>) => void;
};

function MessageForm({ data, setData }: FormProps) {
  const s = (k: string) => String(data[k] || "");
  const set = (k: string, v: unknown) => setData({ ...data, [k]: v });
  return (
    <div className="space-y-3">
      <FieldRow label="Body">
        <TextArea
          value={s("body")}
          onChange={(v) => set("body", v)}
          placeholder="Message text..."
          rows={3}
        />
      </FieldRow>
      <div className="grid grid-cols-2 gap-3">
        <FieldRow label="Direction">
          <Select
            value={s("role") || "received"}
            onChange={(v) => set("role", v)}
            options={[
              { value: "received", label: "Received" },
              { value: "sent", label: "Sent" },
            ]}
          />
        </FieldRow>
        <FieldRow label="Time">
          <Input
            value={s("timestamp")}
            onChange={(v) => set("timestamp", v)}
            placeholder="21:30"
          />
        </FieldRow>
      </div>
      <Toggle
        checked={Boolean(data.is_clue)}
        onChange={(v) => set("is_clue", v)}
        label="Clue"
      />
    </div>
  );
}

function CallForm({ data, setData }: FormProps) {
  const s = (k: string) => String(data[k] || "");
  const set = (k: string, v: unknown) => setData({ ...data, [k]: v });
  return (
    <div className="space-y-3">
      <FieldRow label="Contact Name">
        <Input
          value={s("contact_name")}
          onChange={(v) => set("contact_name", v)}
        />
      </FieldRow>
      <div className="grid grid-cols-2 gap-3">
        <FieldRow label="Phone">
          <Input
            value={s("phone_number")}
            onChange={(v) => set("phone_number", v)}
            placeholder="0901..."
          />
        </FieldRow>
        <FieldRow label="Type">
          <Select
            value={s("call_type") || "incoming"}
            onChange={(v) => set("call_type", v)}
            options={[
              { value: "incoming", label: "Incoming" },
              { value: "outgoing", label: "Outgoing" },
              { value: "missed", label: "Missed" },
            ]}
          />
        </FieldRow>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FieldRow label="Time">
          <Input
            value={s("timestamp")}
            onChange={(v) => set("timestamp", v)}
            placeholder="21:30"
          />
        </FieldRow>
        <FieldRow label="Duration">
          <Input
            value={s("duration")}
            onChange={(v) => set("duration", v)}
            placeholder="2:34"
          />
        </FieldRow>
      </div>
      <Toggle
        checked={Boolean(data.is_key_clue)}
        onChange={(v) => set("is_key_clue", v)}
        label="Key Clue"
      />
    </div>
  );
}

function ContactForm({ data, setData }: FormProps) {
  const s = (k: string) => String(data[k] || "");
  const set = (k: string, v: unknown) => setData({ ...data, [k]: v });
  return (
    <div className="space-y-3">
      <FieldRow label="Name">
        <Input value={s("name")} onChange={(v) => set("name", v)} />
      </FieldRow>
      <FieldRow label="Phone">
        <Input
          value={s("phone_number")}
          onChange={(v) => set("phone_number", v)}
          placeholder="0901..."
        />
      </FieldRow>
      <FieldRow label="Category">
        <Input
          value={s("category")}
          onChange={(v) => set("category", v)}
          placeholder="Family, Friends..."
        />
      </FieldRow>
      <FieldRow label="Note">
        <TextArea value={s("note")} onChange={(v) => set("note", v)} rows={2} />
      </FieldRow>
    </div>
  );
}

function PhotoForm({ data, setData }: FormProps) {
  const s = (k: string) => String(data[k] || "");
  const set = (k: string, v: unknown) => setData({ ...data, [k]: v });
  return (
    <div className="space-y-3">
      <FieldRow label="Label">
        <Input value={s("label")} onChange={(v) => set("label", v)} />
      </FieldRow>
      <FieldRow label="Image URL">
        <Input
          value={s("image_url")}
          onChange={(v) => set("image_url", v)}
          placeholder="/images/cases/..."
        />
      </FieldRow>
      <FieldRow label="Description">
        <TextArea
          value={s("description")}
          onChange={(v) => set("description", v)}
          rows={2}
        />
      </FieldRow>
      <div className="grid grid-cols-2 gap-3">
        <FieldRow label="Taken At">
          <Input
            value={s("taken_at")}
            onChange={(v) => set("taken_at", v)}
            placeholder="2024-07-23 14:30"
          />
        </FieldRow>
        <div className="pt-5">
          <Toggle
            checked={Boolean(data.is_evidence)}
            onChange={(v) => set("is_evidence", v)}
            label="Evidence"
          />
        </div>
      </div>
    </div>
  );
}

function NoteForm({ data, setData }: FormProps) {
  const s = (k: string) => String(data[k] || "");
  const set = (k: string, v: unknown) => setData({ ...data, [k]: v });
  return (
    <div className="space-y-3">
      <FieldRow label="Title">
        <Input value={s("title")} onChange={(v) => set("title", v)} />
      </FieldRow>
      <FieldRow label="Body">
        <TextArea value={s("body")} onChange={(v) => set("body", v)} rows={4} />
      </FieldRow>
      <Toggle
        checked={Boolean(data.is_pinned)}
        onChange={(v) => set("is_pinned", v)}
        label="Pinned"
      />
    </div>
  );
}

function BrowserHistoryForm({ data, setData }: FormProps) {
  const s = (k: string) => String(data[k] || "");
  const set = (k: string, v: unknown) => setData({ ...data, [k]: v });
  return (
    <div className="space-y-3">
      <FieldRow label="Title">
        <Input value={s("title")} onChange={(v) => set("title", v)} />
      </FieldRow>
      <FieldRow label="URL">
        <Input
          value={s("url")}
          onChange={(v) => set("url", v)}
          placeholder="https://..."
        />
      </FieldRow>
      <div className="grid grid-cols-2 gap-3">
        <FieldRow label="Visited At">
          <Input
            value={s("visited_at")}
            onChange={(v) => set("visited_at", v)}
            placeholder="21:30"
          />
        </FieldRow>
        <div className="pt-5">
          <Toggle
            checked={Boolean(data.is_clue)}
            onChange={(v) => set("is_clue", v)}
            label="Clue"
          />
        </div>
      </div>
    </div>
  );
}

const TYPE_TITLES: Record<string, string> = {
  message: "Message",
  call: "Call",
  contact: "Contact",
  photo: "Photo",
  note: "Note",
  bank_tx: "Transaction",
  browser_history: "Browser History",
};

// ── Main Component (external modal) ─────────────────────────────

export function StudioEditSheet() {
  const ctx = useStudioEdit();
  if (!ctx || !ctx.editingItem) return null;
  return <SheetInner key={ctx.editingItem.id || "new"} />;
}

function SheetInner() {
  const ctx = useStudioEdit()!;
  const { editingItem, closeEdit, caseId, onDataChanged } = ctx;
  if (!editingItem) return null;

  const [data, setData] = useState<Record<string, unknown>>({
    ...editingItem.data,
  });
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const isNew = !editingItem.id;
  const title = `${isNew ? "New" : "Edit"} ${TYPE_TITLES[editingItem.type] || editingItem.type}`;

  const handleSave = () => {
    startTransition(async () => {
      setError(null);
      try {
        let result: { success: boolean; error?: string };
        const payload: Record<string, unknown> = {
          ...data,
          case_slug: caseId,
        };
        if (editingItem.id) payload.id = editingItem.id;

        switch (editingItem.type) {
          case "contact":
            result = await upsertPhoneContact(payload as never);
            break;
          case "call":
            result = await upsertPhoneCall(payload as never);
            break;
          case "photo":
            result = await upsertPhonePhoto(payload as never);
            break;
          case "note":
            result = await upsertPhoneNote(payload as never);
            break;
          case "browser_history":
            result = await upsertPhoneBrowserHistory(payload as never);
            break;
          case "bank_tx":
            result = await upsertPhoneBankTransaction(payload as never);
            break;
          case "message":
            result = await upsertPhoneMessage(payload as never);
            break;
          default:
            setError("Unsupported type");
            return;
        }

        if (result.success) {
          onDataChanged();
          closeEdit();
        } else {
          setError(result.error || "Unknown error");
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : String(err));
      }
    });
  };

  const handleDelete = () => {
    if (!editingItem.id) return;
    startTransition(async () => {
      setError(null);
      try {
        let result: { success: boolean; error?: string };
        switch (editingItem.type) {
          case "contact":
            result = await deletePhoneContact(editingItem.id!);
            break;
          case "call":
            result = await deletePhoneCall(editingItem.id!);
            break;
          case "photo":
            result = await deletePhonePhoto(editingItem.id!);
            break;
          case "note":
            result = await deletePhoneNote(editingItem.id!);
            break;
          case "browser_history":
            result = await deletePhoneBrowserHistory(editingItem.id!);
            break;
          case "bank_tx":
            result = await deletePhoneBankTransaction(editingItem.id!);
            break;
          case "message":
            result = await deletePhoneMessage(editingItem.id!);
            break;
        }
        if (result.success) {
          onDataChanged();
          closeEdit();
        } else {
          setError(result.error || "Failed to delete");
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : String(err));
      }
    });
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs"
        onClick={closeEdit}
      />

      {/* Modal */}
      <div className="fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md max-h-[80vh] flex flex-col bg-zinc-900 border border-zinc-700 rounded-2xl shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-zinc-800 shrink-0">
          <span className="text-sm font-semibold text-white">{title}</span>
          <div className="flex items-center gap-1.5">
            {editingItem.id && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={isPending}
                className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/20 cursor-pointer disabled:opacity-50"
                title="Delete"
              >
                <Trash2 className="size-4" />
              </button>
            )}
            <button
              type="button"
              onClick={handleSave}
              disabled={isPending}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 text-white text-xs font-semibold hover:bg-sky-400 cursor-pointer disabled:opacity-50"
            >
              {isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Save className="size-3.5" />
              )}
              Save
            </button>
            <button
              type="button"
              onClick={closeEdit}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-5 mt-3 px-3 py-2 rounded-lg bg-red-500/20 text-red-300 text-xs">
            {error}
          </div>
        )}

        {/* Form */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {editingItem.type === "message" && (
            <MessageForm data={data} setData={setData} />
          )}
          {editingItem.type === "call" && (
            <CallForm data={data} setData={setData} />
          )}
          {editingItem.type === "contact" && (
            <ContactForm data={data} setData={setData} />
          )}
          {editingItem.type === "photo" && (
            <PhotoForm data={data} setData={setData} />
          )}
          {editingItem.type === "note" && (
            <NoteForm data={data} setData={setData} />
          )}
          {editingItem.type === "browser_history" && (
            <BrowserHistoryForm data={data} setData={setData} />
          )}
        </div>
      </div>
    </>
  );
}
