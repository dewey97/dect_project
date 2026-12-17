"use client";

import { useState } from "react";
import {
  Globe,
  BookOpen,
  Share,
  Layers,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Clock,
  Lock,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import type { BrowserHistory } from "@/lib/types";
import { cn } from "@/lib/utils";
import { usePhoneData } from "@/lib/hooks/use-phone-data";
import { StudioEditableItem } from "../studio/studio-editable-item";

interface SafariAppProps {
  history?: BrowserHistory[];
  onBackToHome?: () => void;
}

interface SafariItem {
  id?: string;
  type?: string;
  title_or_domain?: string;
  content_or_url?: string;
  timestamp?: string;
  category?: string;
  [key: string]: unknown;
}

function extractDomain(urlOrText: string): string {
  const trimmed = urlOrText.trim();
  if (!trimmed) return "safari";
  try {
    const withProto = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const u = new URL(withProto);
    if (u.hostname.includes(".")) return u.hostname.replace(/^www\./, "");
  } catch {
    // Not a URL, e.g. search query
  }
  return "google.com.vn";
}

export function SafariApp({}: SafariAppProps) {
  const { data: rawData, loading, error, refetch } = usePhoneData("browser");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItem, setSelectedItem] = useState<SafariItem | null>(null);

  const safariItems = (rawData as SafariItem[]).map((item) => ({
    ...item,
    id: item.id ? String(item.id) : undefined,
    title_or_domain: String(item.title || item.title_or_domain || "Trang web"),
    content_or_url: String(item.url || item.content_or_url || ""),
    timestamp: String(item.visited_at || item.timestamp || ""),
  }));

  const filteredItems = safariItems.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (item.title_or_domain || "").toLowerCase().includes(q) ||
      (item.content_or_url || "").toLowerCase().includes(q)
    );
  });

  const activeAddressLabel = selectedItem
    ? extractDomain(
        selectedItem.content_or_url || selectedItem.title_or_domain || "",
      )
    : "google.com.vn";

  return (
    <div className="flex flex-col h-full bg-[#000000] text-white select-none overflow-hidden font-sans">
      {/* Top Navigation Header */}
      <div className="px-3 pt-2.5 pb-2 bg-[#000000] shrink-0">
        {selectedItem ? (
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="flex items-center gap-0.5 text-[#0A84FF] text-[14px] font-normal cursor-pointer hover:opacity-80"
            >
              <ChevronLeft className="size-4 -ml-1" />
              <span>Lịch sử</span>
            </button>
            <span className="text-[13px] font-medium text-[#8E8E93] truncate max-w-[160px]">
              {activeAddressLabel}
            </span>
            <div className="w-12" />
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-center">
              <span className="text-[17px] font-semibold tracking-tight text-white">
                Lịch sử
              </span>
            </div>
            {safariItems.length > 0 && (
              <div className="h-8 rounded-[10px] bg-[#1C1C1E] px-2.5 flex items-center gap-1.5">
                <Search className="size-3.5 text-[#8E8E93] shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm Lịch sử"
                  className="w-full bg-transparent text-[13px] text-white placeholder:text-[#8E8E93] outline-none"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto px-3 py-2">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center text-[#8E8E93] space-y-2">
            <Loader2 className="size-6 animate-spin text-[#0A84FF]" />
            <span className="text-[12px]">Đang tải...</span>
          </div>
        ) : error ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 space-y-3">
            <p className="text-[13px] text-red-400">{error}</p>
            <button
              type="button"
              onClick={refetch}
              className="px-3 py-1.5 rounded-lg bg-[#1C1C1E] hover:bg-[#2C2C2E] text-[#0A84FF] text-[13px] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className="size-3.5" /> Thử lại
            </button>
          </div>
        ) : selectedItem ? (
          /* Selected Page Reader View */
          <div className="rounded-xl bg-[#1C1C1E] border border-white/10 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#8E8E93]">
              <span className="truncate">{activeAddressLabel}</span>
              {selectedItem.timestamp && (
                <span className="tabular-nums shrink-0">
                  {selectedItem.timestamp}
                </span>
              )}
            </div>
            <h2 className="text-[16px] font-semibold text-white leading-snug">
              {selectedItem.title_or_domain}
            </h2>
            {selectedItem.content_or_url && (
              <p className="text-[13px] text-[#D1D1D6] leading-relaxed whitespace-pre-wrap break-words">
                {selectedItem.content_or_url}
              </p>
            )}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center px-6 text-center pb-6">
            <Clock className="size-12 text-[#636366] stroke-[1.25] mb-3" />
            <h2 className="text-[17px] font-semibold text-white tracking-tight mb-1">
              {safariItems.length === 0
                ? "Không có lịch sử"
                : "Không có kết quả"}
            </h2>
            <p className="text-[13px] text-[#8E8E93] leading-snug max-w-[230px]">
              {safariItems.length === 0
                ? "Các trang web và tìm kiếm gần đây sẽ xuất hiện tại đây."
                : "Thử tìm với từ khóa khác."}
            </p>
          </div>
        ) : (
          <div className="rounded-xl bg-[#1C1C1E] divide-y divide-[#2C2C2E] overflow-hidden">
            {filteredItems.map((item, idx: number) => {
              const title = item.title_or_domain || "Trang web";
              const content = item.content_or_url || "";
              const timestamp = item.timestamp || "";
              const isSearch = !content.includes(".") && !content.startsWith("http");

              return (
                <StudioEditableItem
                  key={item.id || idx}
                  type="browser_history"
                  id={item.id}
                  data={{
                    title,
                    url: content,
                    visited_at: timestamp,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    className="w-full px-3 py-2.5 flex items-center gap-2.5 hover:bg-[#2C2C2E]/60 active:bg-[#2C2C2E] transition-colors text-left cursor-pointer"
                  >
                    <div className="size-8 rounded-lg bg-[#2C2C2E] flex items-center justify-center shrink-0 text-[#0A84FF]">
                      {isSearch ? (
                        <Search className="size-4" />
                      ) : (
                        <Globe className="size-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-normal text-white truncate leading-tight">
                        {title}
                      </div>
                      {content && (
                        <div className="text-[12px] text-[#8E8E93] truncate mt-0.5">
                          {content}
                        </div>
                      )}
                    </div>
                    {timestamp && (
                      <span className="text-[11px] text-[#636366] tabular-nums shrink-0">
                        {timestamp}
                      </span>
                    )}
                  </button>
                </StudioEditableItem>
              );
            })}
          </div>
        )}
      </div>

      {/* iOS Safari Bottom Address Bar & Toolbar */}
      <div className="shrink-0 bg-[#161618]/90 backdrop-blur-md border-t border-white/10 px-3 pt-2 pb-5 space-y-2">
        <div className="h-8 rounded-[10px] bg-[#2C2C2E] px-2.5 flex items-center justify-between text-[12px]">
          <span className="text-[12px] font-serif text-[#8E8E93] w-5">Aa</span>
          <div className="flex items-center gap-1.5 truncate flex-1 justify-center px-1">
            <Lock className="size-3 text-[#8E8E93] shrink-0" />
            <span className="text-white font-normal truncate">
              {activeAddressLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={refetch}
            title="Tải lại"
            className="w-5 flex justify-end text-[#8E8E93] hover:text-white cursor-pointer"
          >
            <RotateCw className="size-3.5" />
          </button>
        </div>

        <div className="flex items-center justify-between px-4 text-[#0A84FF]">
          <button
            type="button"
            disabled={!selectedItem}
            onClick={() => setSelectedItem(null)}
            className={cn(
              "transition-opacity",
              selectedItem
                ? "opacity-100 cursor-pointer"
                : "opacity-35 cursor-default",
            )}
          >
            <ChevronLeft className="size-5" />
          </button>
          <ChevronRight className="size-5 opacity-35" />
          <Share className="size-[18px] opacity-80" />
          <BookOpen className="size-[18px]" />
          <Layers className="size-[18px] opacity-80" />
        </div>
      </div>
    </div>
  );
}
