"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  QrCode,
  Receipt,
  RefreshCw,
  Smartphone,
  AlertCircle,
  Search,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { usePhoneData } from "@/lib/hooks/use-phone-data";
import { EvidenceAnchorItem } from "../core/evidence-anchor-item";

interface BankingAppProps {
  onBackToHome?: () => void;
}

interface BankTransaction {
  id: string;
  code: string;
  refId: string;
  counterparty: string;
  accountNo: string | null;
  amount: number;
  balanceAfter: number | null;
  time: string;
  dateKey: string;
  clock: string;
  sortKey: number;
  note: string;
}

const ACCOUNT_NO = "1903 8829 802";
const ACCOUNT_OWNER = "NGUYEN VAN KHANG";

const BRAND = "#0F3B5F";
const ACCENT = "#E8A317";

function formatVnd(n: number) {
  return Math.abs(n).toLocaleString("vi-VN");
}

/** Tách "2023-07-23 19:15" hoặc "23/07/2023 19:15" thành ngày, giờ, khóa sắp xếp. */
function splitTime(raw: string) {
  const text = raw.trim();
  const iso = text.match(
    /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/,
  );
  const vn = text.match(
    /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?:\s+(\d{1,2}):(\d{2}))?/,
  );
  let y: number,
    m: number,
    d: number,
    hh = 0,
    mm = 0;
  if (iso) {
    [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
    if (iso[4]) [hh, mm] = [Number(iso[4]), Number(iso[5])];
  } else if (vn) {
    [d, m] = [Number(vn[1]), Number(vn[2])];
    y = vn[3] ? Number(vn[3].length === 2 ? `20${vn[3]}` : vn[3]) : 0;
    if (vn[4]) [hh, mm] = [Number(vn[4]), Number(vn[5])];
  } else {
    return { dateKey: text, clock: "", sortKey: -1 };
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  const hasClock = Boolean(iso?.[4] || vn?.[4]);
  return {
    dateKey: y ? `${pad(d)}/${pad(m)}/${y}` : `${pad(d)}/${pad(m)}`,
    clock: hasClock ? `${pad(hh)}:${pad(mm)}` : "",
    sortKey: ((y * 13 + m) * 32 + d) * 1440 + hh * 60 + mm,
  };
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const last = parts[parts.length - 1][0] ?? "";
  const first = parts.length > 1 ? (parts[0][0] ?? "") : "";
  return (first + last).toUpperCase();
}

export function BankingApp({ onBackToHome }: BankingAppProps) {
  const [showBalance, setShowBalance] = useState(false);
  const [selectedTx, setSelectedTx] = useState<BankTransaction | null>(null);
  const [filterType, setFilterType] = useState<"all" | "in" | "out">("all");
  const [showFullHistory, setShowFullHistory] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const { data: rawData, loading, error, refetch } = usePhoneData("bank");

  const transactions: BankTransaction[] = useMemo(
    () =>
      rawData
        .map((item: Record<string, unknown>, idx: number) => {
          const rawAmount =
            typeof item.amount === "number"
              ? item.amount
              : Number(item.amount) || 0;
          const txType = String(item.tx_type || "").toLowerCase();
          const amount =
            txType === "out" && rawAmount > 0 ? -rawAmount : rawAmount;
          const time = String(item.timestamp || "");
          const seed = Math.abs(Math.round(amount) % 900000) + 100000;
          const autoRefId = `FT23${String(idx + 1).padStart(3, "0")}${seed}`;
          const balance = Number(item.balance_after);
          return {
            id: String(item.id || `tx-${idx + 1}`),
            code: String(item.code || autoRefId),
            refId: String(item.ref_id || autoRefId),
            counterparty: String(item.counterparty || "Không rõ"),
            accountNo: item.account_no ? String(item.account_no) : null,
            amount,
            balanceAfter:
              item.balance_after != null && Number.isFinite(balance)
                ? balance
                : null,
            time,
            note: String(item.note || ""),
            ...splitTime(time),
            slot: idx,
          };
        })
        // Mới nhất lên đầu; dòng không đọc được giờ giữ thứ tự nhập.
        .sort((a, b) => b.sortKey - a.sortKey || b.slot - a.slot),
    [rawData],
  );

  const balance = useMemo(() => {
    const latest = transactions.find((t) => t.balanceAfter != null);
    if (latest?.balanceAfter != null) return latest.balanceAfter;
    return Math.max(
      0,
      transactions.reduce((acc, t) => acc + t.amount, 0),
    );
  }, [transactions]);

  const groups = useMemo(() => {
    const q = showFullHistory ? searchQuery.trim().toLowerCase() : "";
    const visible = transactions.filter((tx) => {
      if (showFullHistory) {
        if (filterType === "in" && tx.amount <= 0) return false;
        if (filterType === "out" && tx.amount >= 0) return false;
      }
      if (q) {
        const match =
          tx.counterparty.toLowerCase().includes(q) ||
          tx.note.toLowerCase().includes(q) ||
          tx.dateKey.toLowerCase().includes(q) ||
          formatVnd(tx.amount).includes(q);
        if (!match) return false;
      }
      return true;
    });
    const map = new Map<string, BankTransaction[]>();
    for (const tx of visible) {
      const key = tx.dateKey || "Không rõ ngày";
      map.set(key, [...(map.get(key) ?? []), tx]);
    }
    return [...map.entries()];
  }, [transactions, filterType, showFullHistory, searchQuery]);

  const filteredTotals = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    let count = 0;
    for (const [, txs] of groups) {
      for (const tx of txs) {
        count += 1;
        if (tx.amount > 0) totalIn += tx.amount;
        else totalOut += Math.abs(tx.amount);
      }
    }
    return { totalIn, totalOut, count };
  }, [groups]);

  const renderTransactionGroups = (list: [string, BankTransaction[]][]) =>
    list.map(([date, txs]) => (
      <section key={date}>
        <div className="px-4 pb-1 pt-2 text-[11px] font-medium text-[#5B6878]">
          {date}
        </div>
        <div className="mx-3 overflow-hidden rounded-xl bg-white">
          {txs.map((tx, i) => {
            const isIncome = tx.amount > 0;
            return (
              <EvidenceAnchorItem key={tx.id} code={tx.code}>
                <button
                  type="button"
                  onClick={() => setSelectedTx(tx)}
                  className={cn(
                    "flex w-full items-center gap-2.5 px-3 py-2.5 text-left active:bg-[#F2F4F7] cursor-pointer",
                    i > 0 && "border-t border-[#EEF0F3]",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-full text-[11px] font-bold",
                      isIncome
                        ? "bg-[#E3F5EA] text-[#1E8E4E]"
                        : "bg-[#EAF1F7] text-[#0F3B5F]",
                    )}
                  >
                    {initials(tx.counterparty)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-medium">
                      {tx.counterparty}
                    </span>
                    <span className="block truncate text-[10.5px] text-[#5B6878]">
                      {tx.note || (isIncome ? "Nhận tiền" : "Chuyển tiền")}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span
                      className={cn(
                        "block text-[12.5px] font-semibold tabular-nums",
                        isIncome ? "text-[#1E8E4E]" : "text-[#14202E]",
                      )}
                    >
                      {isIncome ? "+" : "-"}
                      {formatVnd(tx.amount)}
                    </span>
                    <span className="block text-[10px] tabular-nums text-[#8A95A3]">
                      {tx.clock}
                    </span>
                  </span>
                </button>
              </EvidenceAnchorItem>
            );
          })}
        </div>
      </section>
    ));

  const flash = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(null), 1800);
  };

  const quickActions = [
    { icon: ArrowLeftRight, label: "Chuyển tiền" },
    { icon: QrCode, label: "QR Pay" },
    { icon: Smartphone, label: "Nạp ĐT" },
    { icon: Receipt, label: "Hóa đơn" },
  ];

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#F2F4F7] font-sans text-[#14202E] select-none">
      {/* Header + account card */}
      <div
        className="shrink-0 px-4 pb-14 pt-3 text-white"
        style={{ backgroundColor: BRAND }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {onBackToHome && (
              <button
                type="button"
                onClick={onBackToHome}
                aria-label="Về màn hình chính"
                className="-ml-1 grid size-8 place-items-center rounded-full hover:bg-white/10 cursor-pointer"
              >
                <ChevronLeft className="size-5" />
              </button>
            )}
            <div className="flex items-baseline gap-[1px] text-[15px] font-black tracking-tight">
              <span>LRP</span>
              <span style={{ color: ACCENT }}>BANK</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => flash("Không có thông báo mới")}
            aria-label="Thông báo"
            className="grid size-8 place-items-center rounded-full hover:bg-white/10 cursor-pointer"
          >
            <Bell className="size-[18px]" />
          </button>
        </div>
        <div className="mt-3 text-[11px] text-white/60">Xin chào,</div>
        <div className="text-[14px] font-semibold tracking-wide">
          {ACCOUNT_OWNER}
        </div>
      </div>

      <div className="relative z-10 -mt-11 mx-3 shrink-0 rounded-2xl bg-white p-3.5 shadow-[0_6px_20px_rgba(15,59,95,0.12)]">
        <div className="flex items-center justify-between text-[11px] text-[#5B6878]">
          <span>Tài khoản thanh toán</span>
          <button
            type="button"
            onClick={() => flash("Đã sao chép số tài khoản")}
            className="flex items-center gap-1 tabular-nums hover:text-[#14202E] cursor-pointer"
          >
            {ACCOUNT_NO} <Copy className="size-3" />
          </button>
        </div>
        <div className="mt-1.5 flex items-center justify-between">
          <div className="text-[21px] font-bold tabular-nums tracking-tight">
            {showBalance ? formatVnd(balance) : "******"}
            <span className="ml-1 text-[12px] font-semibold text-[#5B6878]">
              VND
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowBalance((v) => !v)}
            aria-label={showBalance ? "Ẩn số dư" : "Hiện số dư"}
            className="grid size-8 place-items-center rounded-full text-[#5B6878] hover:bg-[#F2F4F7] cursor-pointer"
          >
            {showBalance ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </button>
        </div>
        <div className="mt-3 grid grid-cols-4 border-t border-[#EEF0F3] pt-3">
          {quickActions.map(({ icon: Icon, label }) => (
            <button
              key={label}
              type="button"
              onClick={() => flash("Tài khoản đang ở chế độ chỉ xem")}
              className="flex flex-col items-center gap-1 cursor-pointer"
            >
              <span
                className="grid size-9 place-items-center rounded-xl"
                style={{ backgroundColor: "#EAF1F7", color: BRAND }}
              >
                <Icon className="size-[18px]" />
              </span>
              <span className="text-[10px] text-[#3A4756]">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* History */}
      <div className="mt-3 flex shrink-0 items-center justify-between px-4">
        <span className="text-[13px] font-semibold">Lịch sử giao dịch</span>
        {transactions.length > 0 && (
          <button
            type="button"
            onClick={() => setShowFullHistory(true)}
            className="flex items-center text-[11.5px] font-medium text-[#0F3B5F] hover:underline cursor-pointer"
          >
            Xem tất cả
            <ChevronRight className="size-3.5" />
          </button>
        )}
      </div>

      <div className="mt-2 flex-1 overflow-y-auto pb-10">
        {loading ? (
          <div className="flex flex-col items-center gap-2 py-12 text-[#5B6878]">
            <Loader2 className="size-5 animate-spin" style={{ color: BRAND }} />
            <span className="text-[11px]">Đang tải giao dịch...</span>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <AlertCircle className="size-6 text-[#D64545]" />
            <span className="px-6 text-[12px] text-[#D64545]">{error}</span>
            <button
              type="button"
              onClick={refetch}
              className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12px] shadow-sm cursor-pointer"
            >
              <RefreshCw className="size-3.5" /> Thử lại
            </button>
          </div>
        ) : groups.length === 0 ? (
          <div className="py-12 text-center text-[12px] text-[#5B6878]">
            Không có giao dịch
          </div>
        ) : (
          renderTransactionGroups(groups)
        )}
      </div>

      {/* Full-screen Transaction History / Statement */}
      {showFullHistory && (
        <div className="absolute inset-0 z-40 flex flex-col bg-[#F2F4F7] animate-in slide-in-from-right-8 fade-in-50 duration-200">
          <div
            className="shrink-0 px-2 py-2.5 text-white flex items-center justify-between"
            style={{ backgroundColor: BRAND }}
          >
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setShowFullHistory(false);
                  setSearchQuery("");
                  setFilterType("all");
                }}
                aria-label="Quay lại"
                className="grid size-8 place-items-center rounded-full hover:bg-white/10 cursor-pointer"
              >
                <ChevronLeft className="size-5" />
              </button>
              <span className="text-[14px] font-semibold">
                Toàn bộ lịch sử giao dịch ({filteredTotals.count})
              </span>
            </div>
          </div>

          {/* Search & Filter */}
          <div className="shrink-0 bg-white px-3 py-2.5 border-b border-[#E4E8EE] space-y-2">
            <div className="flex items-center gap-2 rounded-lg bg-[#F2F4F7] px-2.5 py-1.5">
              <Search className="size-3.5 text-[#5B6878] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên, nội dung, ngày, số tiền..."
                className="w-full bg-transparent text-[12px] text-[#14202E] placeholder:text-[#8A95A3] outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-[#8A95A3] hover:text-[#14202E] cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex rounded-full bg-[#E4E8EE] p-0.5 text-[10.5px] font-medium">
                {(
                  [
                    ["all", "Tất cả"],
                    ["in", "Tiền vào"],
                    ["out", "Tiền ra"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilterType(key)}
                    className={cn(
                      "rounded-full px-2.5 py-1 transition-colors cursor-pointer",
                      filterType === key
                        ? "bg-white text-[#14202E] shadow-sm"
                        : "text-[#5B6878]",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="text-right text-[10px] leading-tight tabular-nums">
                <div className="text-[#1E8E4E] font-medium">
                  +{formatVnd(filteredTotals.totalIn)}
                </div>
                <div className="text-[#5B6878]">
                  -{formatVnd(filteredTotals.totalOut)}
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto pb-10">
            {groups.length === 0 ? (
              <div className="py-12 text-center text-[12px] text-[#5B6878]">
                Không tìm thấy giao dịch phù hợp
              </div>
            ) : (
              renderTransactionGroups(groups)
            )}
          </div>
        </div>
      )}

      {notice && (
        <div className="pointer-events-none absolute inset-x-0 bottom-8 z-40 flex justify-center">
          <span className="rounded-full bg-[#14202E]/90 px-3 py-1.5 text-[11px] text-white">
            {notice}
          </span>
        </div>
      )}

      {/* Transaction detail (full screen, như app ngân hàng thật) */}
      {selectedTx && (
        <div className="absolute inset-0 z-50 flex flex-col bg-[#F2F4F7] animate-in slide-in-from-right-8 fade-in-50 duration-200">
          <div className="flex shrink-0 items-center gap-1 bg-white px-2 py-2.5">
            <button
              type="button"
              onClick={() => setSelectedTx(null)}
              aria-label="Quay lại"
              className="grid size-8 place-items-center rounded-full hover:bg-[#F2F4F7] cursor-pointer"
            >
              <ChevronLeft className="size-5" />
            </button>
            <span className="text-[14px] font-semibold">
              Chi tiết giao dịch
            </span>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-4">
            <div className="rounded-2xl bg-white px-4 pb-4 pt-5 text-center">
              <span className="mx-auto grid size-11 place-items-center rounded-full bg-[#E3F5EA] text-[#1E8E4E]">
                <Check className="size-6" strokeWidth={3} />
              </span>
              <div className="mt-2 text-[12px] text-[#5B6878]">
                Giao dịch thành công
              </div>
              <div
                className={cn(
                  "mt-1 text-[24px] font-bold tabular-nums tracking-tight",
                  selectedTx.amount > 0 ? "text-[#1E8E4E]" : "text-[#14202E]",
                )}
              >
                {selectedTx.amount > 0 ? "+" : "-"}
                {formatVnd(selectedTx.amount)}
                <span className="ml-1 text-[13px] font-semibold">VND</span>
              </div>
              <div className="text-[11px] tabular-nums text-[#8A95A3]">
                {[selectedTx.clock, selectedTx.dateKey]
                  .filter(Boolean)
                  .join(" - ")}
              </div>

              <dl className="mt-4 space-y-2.5 border-t border-dashed border-[#D9DEE5] pt-4 text-left text-[12px]">
                <DetailRow
                  label={selectedTx.amount > 0 ? "Người chuyển" : "Người nhận"}
                  value={selectedTx.counterparty}
                  strong
                />
                {selectedTx.accountNo && (
                  <DetailRow
                    label="Số tài khoản"
                    value={selectedTx.accountNo}
                  />
                )}
                <DetailRow
                  label={
                    selectedTx.amount > 0 ? "Đến tài khoản" : "Từ tài khoản"
                  }
                  value={ACCOUNT_NO}
                />
                <DetailRow label="Mã giao dịch" value={selectedTx.refId} />
                <DetailRow label="Phí giao dịch" value="Miễn phí" />
                {selectedTx.balanceAfter != null && (
                  <DetailRow
                    label="Số dư sau GD"
                    value={`${formatVnd(selectedTx.balanceAfter)} VND`}
                  />
                )}
                <div className="pt-1">
                  <dt className="text-[#5B6878]">Nội dung</dt>
                  <dd className="mt-1 rounded-lg bg-[#F2F4F7] px-2.5 py-2 leading-snug">
                    {selectedTx.note || "—"}
                  </dd>
                </div>
              </dl>
            </div>

            <button
              type="button"
              onClick={() => flash("Tài khoản đang ở chế độ chỉ xem")}
              className="mt-3 flex w-full items-center justify-between rounded-xl bg-white px-4 py-3 text-[12px] cursor-pointer"
            >
              <span>Lưu người nhận / Chuyển lại</span>
              <ChevronRight className="size-4 text-[#8A95A3]" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function DetailRow({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 text-[#5B6878]">{label}</dt>
      <dd
        className={cn(
          "text-right tabular-nums break-words",
          strong && "font-semibold uppercase",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
