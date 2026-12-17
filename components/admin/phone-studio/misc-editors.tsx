"use client";

import { useState, useEffect, useTransition } from "react";
import {
  Globe,
  Plus,
  Trash2,
  Pencil,
  X,
  CheckCircle,
  AlertCircle,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type {
  DbPhoneNote,
  DbPhoneBankTx,
  DbPhoneBrowserHistory,
} from "@/lib/types/database";
import {
  upsertPhoneNote,
  deletePhoneNote,
  upsertPhoneBankTransaction,
  deletePhoneBankTransaction,
  upsertPhoneBrowserHistory,
  deletePhoneBrowserHistory,
} from "@/lib/actions/phone-actions";

interface MiscEditorsProps {
  section: "notes" | "bank" | "safari";
  caseId: string;
  initialNotes: DbPhoneNote[];
  initialBankTxs: DbPhoneBankTx[];
  initialHistory: DbPhoneBrowserHistory[];
  onNotesChange: (notes: DbPhoneNote[]) => void;
  onBankChange: (txs: DbPhoneBankTx[]) => void;
  onHistoryChange: (history: DbPhoneBrowserHistory[]) => void;
  onBusyChange?: (busy: boolean) => void;
}

export function MiscEditors({
  section,
  caseId,
  initialNotes,
  initialBankTxs,
  initialHistory,
  onNotesChange,
  onBankChange,
  onHistoryChange,
  onBusyChange,
}: MiscEditorsProps) {
  const subTab = section;
  const [notes, setNotes] = useState<DbPhoneNote[]>(initialNotes);
  const [bankTxs, setBankTxs] = useState<DbPhoneBankTx[]>(initialBankTxs);
  const [history, setHistory] =
    useState<DbPhoneBrowserHistory[]>(initialHistory);

  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    onBusyChange?.(isPending);
  }, [isPending, onBusyChange]);
  const [statusMsg, setStatusMsg] = useState<{
    type: "idle" | "success" | "error";
    text?: string;
  }>({ type: "idle" });

  // 1. Notes Form State
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteTimestamp, setNoteTimestamp] = useState("2023-07-23 15:40");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  // 2. Bank Form State
  const [txType, setTxType] = useState<"in" | "out">("out");
  const [txAmount, setTxAmount] = useState<number>(5000000);
  const [txPartner, setTxPartner] = useState("");
  const [txNote, setTxNote] = useState("");
  const [txTime, setTxTime] = useState("2023-07-23 19:15");
  const [editingTxId, setEditingTxId] = useState<string | null>(null);

  // 3. Safari Form State
  const [safariTitle, setSafariTitle] = useState("");
  const [safariUrl, setSafariUrl] = useState("");
  const [safariTime, setSafariTime] = useState("2023-07-23 20:30");
  const [editingSafariId, setEditingSafariId] = useState<string | null>(null);

  // --- Handlers for Notes ---
  const resetNoteForm = () => {
    setEditingNoteId(null);
    setNoteTitle("");
    setNoteContent("");
  };

  const handleEditNote = (n: DbPhoneNote) => {
    setEditingNoteId(n.id);
    setNoteTitle(n.title || "");
    setNoteContent(n.body || "");
  };

  const handleAddNote = () => {
    if (!noteTitle.trim()) {
      alert("Vui lòng nhập tiêu đề ghi chú");
      return;
    }

    const editing = editingNoteId
      ? notes.find((n) => n.id === editingNoteId)
      : undefined;
    const nextSlot = editing
      ? editing.slot_index
      : notes.length > 0
        ? Math.max(...notes.map((n) => n.slot_index)) + 1
        : 0;

    startTransition(async () => {
      const res = await upsertPhoneNote({
        ...(editing ? { id: editing.id } : {}),
        case_slug: caseId,
        title: noteTitle.trim(),
        body: noteContent.trim(),
        is_pinned: editing ? Boolean(editing.is_pinned) : false,
        slot_index: nextSlot,
      });

      if (res.success && res.data) {
        const saved = res.data;
        const updated = editing
          ? notes.map((n) => (n.id === editing.id ? saved : n))
          : [...notes, saved];
        setNotes(updated);
        onNotesChange(updated);
        resetNoteForm();
        setStatusMsg({
          type: "success",
          text: editing ? "Đã lưu ghi chú." : "Đã thêm ghi chú mới.",
        });
        setTimeout(() => setStatusMsg({ type: "idle" }), 3000);
      } else {
        setStatusMsg({
          type: "error",
          text: res.error || "Không thể thêm ghi chú.",
        });
      }
    });
  };

  const handleDeleteNote = (id: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa ghi chú này?")) return;
    if (editingNoteId === id) resetNoteForm();
    const filtered = notes.filter((n) => n.id !== id);
    setNotes(filtered);
    onNotesChange(filtered);

    startTransition(async () => {
      const res = await deletePhoneNote(id);
      if (!res.success)
        setStatusMsg({ type: "error", text: res.error || "Lỗi xóa ghi chú." });
    });
  };

  // --- Handlers for Bank Txs ---
  const resetBankForm = () => {
    setEditingTxId(null);
    setTxPartner("");
    setTxNote("");
  };

  const handleEditBankTx = (b: DbPhoneBankTx) => {
    setEditingTxId(b.id);
    setTxType(b.tx_type === "in" ? "in" : "out");
    setTxAmount(Number(b.amount) || 0);
    setTxPartner(b.counterparty);
    setTxNote(b.note || "");
    setTxTime(b.timestamp || "");
  };

  const handleAddBankTx = () => {
    if (!txPartner.trim()) {
      alert("Vui lòng nhập đối tác giao dịch");
      return;
    }

    const editing = editingTxId
      ? bankTxs.find((b) => b.id === editingTxId)
      : undefined;
    const nextSlot = editing
      ? editing.slot_index
      : bankTxs.length > 0
        ? Math.max(...bankTxs.map((b) => b.slot_index)) + 1
        : 0;

    startTransition(async () => {
      const res = await upsertPhoneBankTransaction({
        ...(editing ? { id: editing.id } : {}),
        case_slug: caseId,
        tx_type: txType,
        amount: Number(txAmount) || 0,
        counterparty: txPartner.trim(),
        note: txNote.trim() || null,
        timestamp: txTime.trim() || null,
        slot_index: nextSlot,
      });

      if (res.success && res.data) {
        const saved = res.data;
        const updated = editing
          ? bankTxs.map((b) => (b.id === editing.id ? saved : b))
          : [...bankTxs, saved];
        setBankTxs(updated);
        onBankChange(updated);
        resetBankForm();
        setStatusMsg({
          type: "success",
          text: editing ? "Đã lưu giao dịch." : "Đã thêm giao dịch ngân hàng.",
        });
        setTimeout(() => setStatusMsg({ type: "idle" }), 3000);
      } else {
        setStatusMsg({
          type: "error",
          text: res.error || "Không thể thêm giao dịch.",
        });
      }
    });
  };

  const handleDeleteBankTx = (id: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa giao dịch này?")) return;
    if (editingTxId === id) resetBankForm();
    const filtered = bankTxs.filter((b) => b.id !== id);
    setBankTxs(filtered);
    onBankChange(filtered);

    startTransition(async () => {
      const res = await deletePhoneBankTransaction(id);
      if (!res.success)
        setStatusMsg({
          type: "error",
          text: res.error || "Lỗi xóa giao dịch.",
        });
    });
  };

  // --- Handlers for Safari History ---
  const resetSafariForm = () => {
    setEditingSafariId(null);
    setSafariTitle("");
    setSafariUrl("");
  };

  const handleEditSafari = (h: DbPhoneBrowserHistory) => {
    setEditingSafariId(h.id);
    setSafariTitle(h.title || "");
    setSafariUrl(h.url || "");
    setSafariTime(h.visited_at || "");
  };

  const handleAddSafari = () => {
    if (!safariUrl.trim()) {
      alert("Vui lòng nhập địa chỉ URL trang web");
      return;
    }

    const editing = editingSafariId
      ? history.find((h) => h.id === editingSafariId)
      : undefined;
    const nextSlot = editing
      ? editing.slot_index
      : history.length > 0
        ? Math.max(...history.map((h) => h.slot_index)) + 1
        : 0;

    startTransition(async () => {
      const res = await upsertPhoneBrowserHistory({
        ...(editing ? { id: editing.id } : {}),
        case_slug: caseId,
        title: safariTitle.trim() || safariUrl.trim(),
        url: safariUrl.trim(),
        visited_at: safariTime.trim() || null,
        slot_index: nextSlot,
      });

      if (res.success && res.data) {
        const saved = res.data;
        const updated = editing
          ? history.map((h) => (h.id === editing.id ? saved : h))
          : [...history, saved];
        setHistory(updated);
        onHistoryChange(updated);
        resetSafariForm();
        setStatusMsg({
          type: "success",
          text: editing ? "Đã lưu lịch sử." : "Đã thêm lịch sử duyệt web.",
        });
        setTimeout(() => setStatusMsg({ type: "idle" }), 3000);
      } else {
        setStatusMsg({
          type: "error",
          text: res.error || "Không thể thêm lịch sử.",
        });
      }
    });
  };

  const handleDeleteSafari = (id: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa bản ghi lịch sử này?")) return;
    if (editingSafariId === id) resetSafariForm();
    const filtered = history.filter((h) => h.id !== id);
    setHistory(filtered);
    onHistoryChange(filtered);

    startTransition(async () => {
      const res = await deletePhoneBrowserHistory(id);
      if (!res.success)
        setStatusMsg({ type: "error", text: res.error || "Lỗi xóa lịch sử." });
    });
  };

  return (
    <div className="space-y-4 text-sm">
      {statusMsg.type === "success" && (
        <div className="text-emerald-400 text-xs flex items-center gap-1.5">
          <CheckCircle className="size-4 shrink-0" />
          <span>{statusMsg.text}</span>
        </div>
      )}
      {statusMsg.type === "error" && (
        <div className="text-red-400 text-xs flex items-center gap-1.5">
          <AlertCircle className="size-4 shrink-0" />
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* ────────────────── SUB-TAB 1: NOTES ────────────────── */}
      {subTab === "notes" && (
        <div className="space-y-4">
          {/* Add Note Form */}
          <div className="sticky -top-4 z-10 -mx-4 -mt-4 px-4 pt-4 pb-4 bg-zinc-950/95 backdrop-blur-sm space-y-3 border-b border-zinc-800/70">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-zinc-300">
                {editingNoteId ? "Sửa ghi chú" : "Tạo ghi chú mới"}
              </h3>
              {editingNoteId && (
                <button
                  type="button"
                  onClick={resetNoteForm}
                  className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  <X className="size-3.5" /> Hủy sửa
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">
                  Tiêu đề ghi chú
                </label>
                <input
                  type="text"
                  placeholder="VD: Mật khẩu két sắt, Lịch hẹn..."
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-zinc-900 rounded-lg text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-sky-500/60"
                />
              </div>

              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">
                  Thời gian tạo
                </label>
                <input
                  type="text"
                  placeholder="2023-07-23 15:40"
                  value={noteTimestamp}
                  onChange={(e) => setNoteTimestamp(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-zinc-900 rounded-lg text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-sky-500/60 tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-zinc-500 mb-1">
                Nội dung ghi chú
              </label>
              <textarea
                rows={4}
                placeholder="Nội dung chi tiết của ghi chú..."
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                className="w-full px-2.5 py-2 bg-zinc-900 rounded-lg text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-sky-500/60 resize-none"
              />
            </div>

            <div className="flex items-center justify-end pt-1">
              <button
                type="button"
                onClick={handleAddNote}
                disabled={isPending || !noteTitle.trim()}
                className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-medium text-xs flex items-center gap-1.5 cursor-pointer"
              >
                {editingNoteId ? (
                  <>
                    <CheckCircle className="size-4" /> Lưu ghi chú
                  </>
                ) : (
                  <>
                    <Plus className="size-4" /> Thêm ghi chú
                  </>
                )}
              </button>
            </div>
          </div>
          <div>
            <div className="pb-1.5 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Danh sách ghi chú ({notes.length})
              </h3>
            </div>

            <div className="divide-y divide-zinc-800/80">
              {notes.length === 0 ? (
                <div className="p-6 text-center text-zinc-500 text-xs">
                  Chưa có ghi chú nào.
                </div>
              ) : (
                notes.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3 flex items-start justify-between hover:bg-zinc-800/40 transition-colors ${
                      editingNoteId === n.id ? "bg-sky-950/30" : ""
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-zinc-100">
                          {n.title}
                        </span>
                        {n.is_pinned && (
                          <span className="text-[10px] text-amber-400 bg-amber-950/60 px-1.5 rounded">
                            Đã ghim
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400 line-clamp-2 whitespace-pre-wrap">
                        {n.body}
                      </p>
                    </div>

                    <div className="flex items-center shrink-0 ml-2">
                      <button
                        type="button"
                        onClick={() => handleEditNote(n)}
                        className="p-1.5 text-zinc-500 hover:text-sky-400 hover:bg-zinc-800 rounded transition-colors cursor-pointer"
                        title="Sửa"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(n.id)}
                        className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-zinc-800 rounded transition-colors cursor-pointer"
                        title="Xóa ghi chú"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ────────────────── SUB-TAB 2: BANK ────────────────── */}
      {subTab === "bank" && (
        <div className="space-y-4">
          {/* Add Bank Tx Form */}
          <div className="sticky -top-4 z-10 -mx-4 -mt-4 px-4 pt-4 pb-3 bg-zinc-950/95 backdrop-blur-sm space-y-2 border-b border-zinc-800/70">
            <div className="flex items-center justify-end gap-2">
              {editingTxId && (
                <button
                  type="button"
                  onClick={resetBankForm}
                  className="px-2 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 flex items-center gap-1 cursor-pointer"
                >
                  <X className="size-3.5" /> Hủy sửa
                </button>
              )}
              <button
                type="button"
                onClick={handleAddBankTx}
                disabled={isPending || !txPartner.trim()}
                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-medium text-xs flex items-center gap-1.5 cursor-pointer"
              >
                {editingTxId ? (
                  <>
                    <CheckCircle className="size-3.5" /> Lưu giao dịch
                  </>
                ) : (
                  <>
                    <Plus className="size-3.5" /> Thêm giao dịch
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <input
                type="text"
                placeholder="Đối tác giao dịch"
                aria-label="Đối tác giao dịch"
                value={txPartner}
                onChange={(e) => setTxPartner(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-zinc-900 rounded-lg text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-sky-500/60"
              />
              <input
                type="number"
                step={10000}
                placeholder="Số tiền (VNĐ)"
                aria-label="Số tiền (VNĐ)"
                value={txAmount}
                onChange={(e) => setTxAmount(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 bg-zinc-900 rounded-lg text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-sky-500/60 tabular-nums"
              />
              <div
                role="radiogroup"
                aria-label="Loại giao dịch"
                className="flex rounded-lg bg-zinc-900 p-0.5"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={txType === "out"}
                  onClick={() => setTxType("out")}
                  className={`flex-1 rounded-md py-1 text-[11px] font-semibold cursor-pointer ${
                    txType === "out"
                      ? "bg-zinc-700 text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Tiền ra (-)
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={txType === "in"}
                  onClick={() => setTxType("in")}
                  className={`flex-1 rounded-md py-1 text-[11px] font-semibold cursor-pointer ${
                    txType === "in"
                      ? "bg-zinc-700 text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Tiền vào (+)
                </button>
              </div>
              <input
                type="text"
                placeholder="Thời gian (15/02/2016 09:14:22)"
                aria-label="Thời gian giao dịch"
                value={txTime}
                onChange={(e) => setTxTime(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-zinc-900 rounded-lg text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-sky-500/60 tabular-nums"
              />
              <input
                type="text"
                placeholder="Nội dung chuyển khoản"
                aria-label="Nội dung chuyển khoản"
                value={txNote}
                onChange={(e) => setTxNote(e.target.value)}
                className="md:col-span-2 w-full px-2.5 py-1.5 bg-zinc-900 rounded-lg text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-sky-500/60"
              />
            </div>
          </div>
          <div>
            <div className="pb-1.5 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Lịch sử biến động số dư ({bankTxs.length})
              </h3>
            </div>

            <div className="divide-y divide-zinc-800/80">
              {bankTxs.length === 0 ? (
                <div className="p-6 text-center text-zinc-500 text-xs">
                  Chưa có giao dịch ngân hàng nào.
                </div>
              ) : (
                bankTxs.map((b) => (
                  <div
                    key={b.id}
                    className={`p-3 flex items-center justify-between hover:bg-zinc-800/40 transition-colors ${
                      editingTxId === b.id ? "bg-sky-950/30" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`size-8 rounded-full flex items-center justify-center shrink-0 ${
                          b.tx_type === "in"
                            ? "bg-emerald-950/60 text-emerald-400"
                            : "bg-red-950/60 text-red-400"
                        }`}
                      >
                        {b.tx_type === "in" ? (
                          <TrendingUp className="size-4" />
                        ) : (
                          <TrendingDown className="size-4" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-zinc-100">
                            {b.counterparty}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-zinc-400 mt-0.5">
                          {b.note && <span>{b.note}</span>}
                          {b.timestamp && (
                            <span className="text-zinc-500 tabular-nums">
                              • {b.timestamp}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          b.tx_type === "in"
                            ? "text-emerald-400"
                            : "text-zinc-100"
                        }`}
                      >
                        {b.tx_type === "in" ? "+" : "-"}
                        {new Intl.NumberFormat("vi-VN", {
                          style: "currency",
                          currency: "VND",
                        }).format(Number(b.amount) || 0)}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleEditBankTx(b)}
                        className="p-1.5 text-zinc-500 hover:text-sky-400 hover:bg-zinc-800 rounded transition-colors cursor-pointer"
                        title="Sửa giao dịch"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBankTx(b.id)}
                        className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-zinc-800 rounded transition-colors cursor-pointer"
                        title="Xóa giao dịch"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ────────────────── SUB-TAB 3: SAFARI ────────────────── */}
      {subTab === "safari" && (
        <div className="space-y-4">
          {/* Add Safari History Form */}
          <div className="sticky -top-4 z-10 -mx-4 -mt-4 px-4 pt-4 pb-4 bg-zinc-950/95 backdrop-blur-sm space-y-3 border-b border-zinc-800/70">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-zinc-300">
                {editingSafariId
                  ? "Sửa lịch sử duyệt web"
                  : "Thêm lịch sử duyệt web"}
              </h3>
              {editingSafariId && (
                <button
                  type="button"
                  onClick={resetSafariForm}
                  className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  <X className="size-3.5" /> Hủy sửa
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">
                  Tiêu đề trang web
                </label>
                <input
                  type="text"
                  placeholder="VD: Tìm kiếm Google: mua vé tàu đi Hải Phòng..."
                  value={safariTitle}
                  onChange={(e) => setSafariTitle(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-zinc-900 rounded-lg text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-sky-500/60"
                />
              </div>

              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">
                  Địa chỉ URL
                </label>
                <input
                  type="text"
                  placeholder="https://google.com/search?q=..."
                  value={safariUrl}
                  onChange={(e) => setSafariUrl(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-zinc-900 rounded-lg text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-sky-500/60 tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">
                  Thời gian truy cập
                </label>
                <input
                  type="text"
                  placeholder="2023-07-23 20:30"
                  value={safariTime}
                  onChange={(e) => setSafariTime(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-zinc-900 rounded-lg text-xs text-zinc-200 outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-sky-500/60 tabular-nums"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddSafari}
              disabled={isPending || !safariUrl.trim()}
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white font-medium text-xs flex items-center gap-1.5 cursor-pointer mt-2"
            >
              {editingSafariId ? (
                <>
                  <CheckCircle className="size-4" /> Lưu
                </>
              ) : (
                <>
                  <Plus className="size-4" /> Thêm vào lịch sử web
                </>
              )}
            </button>
          </div>
          <div>
            <div className="pb-1.5 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Lịch sử duyệt web ({history.length})
              </h3>
            </div>

            <div className="divide-y divide-zinc-800/80">
              {history.length === 0 ? (
                <div className="p-6 text-center text-zinc-500 text-xs">
                  Chưa có lịch sử web nào.
                </div>
              ) : (
                history.map((h) => (
                  <div
                    key={h.id}
                    className={`p-3 flex items-center justify-between hover:bg-zinc-800/40 transition-colors ${
                      editingSafariId === h.id ? "bg-sky-950/30" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="size-8 rounded-lg bg-zinc-800/70 flex items-center justify-center shrink-0 text-sky-400">
                        <Globe className="size-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-zinc-100">
                            {h.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-zinc-400 mt-0.5 tabular-nums">
                          <span className="text-sky-400/90 truncate max-w-[280px]">
                            {h.url}
                          </span>
                          {h.visited_at && (
                            <span className="text-zinc-500">
                              • {h.visited_at}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditSafari(h)}
                        className="p-1.5 text-zinc-500 hover:text-sky-400 hover:bg-zinc-800 rounded transition-colors cursor-pointer"
                        title="Sửa"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSafari(h.id)}
                        className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-zinc-800 rounded transition-colors cursor-pointer"
                        title="Xóa lịch sử"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
