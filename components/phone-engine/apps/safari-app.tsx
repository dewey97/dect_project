"use client";

import { useState } from "react";
import {
  Globe,
  BookOpen,
  Share,
  Layers,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Clock,
  ShieldCheck,
  Loader2,
  RefreshCw,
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
  is_clue?: boolean;
  [key: string]: unknown;
}

export function SafariApp({ onBackToHome }: SafariAppProps) {
  const { data: rawData, loading, error, refetch } = usePhoneData("browser");

  const safariItems = (rawData as SafariItem[]).map((item) => ({
    ...item,
    id: item.id ? String(item.id) : undefined,
    title_or_domain: String(item.title || item.title_or_domain || "Trang web"),
    content_or_url: String(item.url || item.content_or_url || ""),
    timestamp: String(item.visited_at || item.timestamp || ""),
  }));

  const [selectedItem, setSelectedItem] = useState<SafariItem | null>(null);

  return (
    <div className="flex flex-col h-full bg-[#000000] text-white select-none overflow-hidden font-sans">
      {/* Top URL Bar */}
      <div className="px-3 pt-2.5 pb-2 bg-[#161618] border-b border-[#2C2C2E] shrink-0">
        <div className="h-8 rounded-lg bg-[#2C2C2E] border border-white/10 px-2.5 flex items-center justify-between text-[#8E8E93] text-[12px]">
          {/* Safari URL center title */}
          <div className="flex items-center gap-1.5 truncate flex-1 justify-center px-1">
            <ShieldCheck className="size-3.5 text-[#30D158] shrink-0" />
            <span className="text-white font-normal text-[12px] truncate">
              {selectedItem
                ? selectedItem.title_or_domain || "safari://view"
                : "google.com.vn"}
            </span>
          </div>
          <RotateCw className="size-3 text-[#8E8E93] shrink-0 cursor-pointer hover:text-white" />
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 pb-12">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-[#8E8E93] space-y-2">
            <Loader2 className="size-6 animate-spin text-[#0A84FF]" />
            <span className="text-[12px]">Đang tải...</span>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-12 text-center space-y-3">
            <div className="size-14 rounded-full bg-red-950/40 border border-red-500/30 flex items-center justify-center text-red-400">
              <Globe className="size-7 stroke-[1.5]" />
            </div>
            <div className="space-y-1 max-w-[240px]">
              <h2 className="text-[14px] font-bold text-white tracking-tight">
                Không thể tải lịch sử
              </h2>
              <p className="text-[11px] text-[#8E8E93]">{error}</p>
            </div>
            <button
              onClick={refetch}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[12px] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className="size-3.5" /> Thử lại
            </button>
          </div>
        ) : safariItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center space-y-3">
            <div className="size-14 rounded-full bg-[#1C1C1E] border border-white/10 flex items-center justify-center text-[#8E8E93]">
              <Globe className="size-7 stroke-[1.5]" />
            </div>
            <div className="space-y-1 max-w-[240px]">
              <h2 className="text-[14px] font-bold text-white tracking-tight">
                Lịch sử trống
              </h2>
              <p className="text-[11px] text-[#8E8E93]">
                Không tìm thấy dữ liệu tìm kiếm duyệt web.
              </p>
            </div>
            <button
              onClick={refetch}
              className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-[#8E8E93] hover:text-white text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
            >
              <RefreshCw className="size-3" /> Làm mới
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-bold tracking-wider uppercase text-[#8E8E93] flex items-center gap-1">
                <Clock className="size-3.5 text-[#0A84FF]" /> Lịch sử duyệt web
                & Tìm kiếm
              </span>
              <span className="text-[11px] text-[#636366] font-sans">
                {safariItems.length} mục
              </span>
            </div>

            <div className="space-y-1.5">
              {safariItems.map((item, idx: number) => {
                const title = item.title_or_domain || "Trang web";
                const content = item.content_or_url || "";
                const timestamp = item.timestamp || "";
                const category = item.category || "Lịch sử";

                return (
                  <StudioEditableItem
                    key={item.id || idx}
                    type="browser_history"
                    id={item.id}
                    data={{
                      title,
                      url: content,
                      visited_at: timestamp,
                      is_clue: Boolean(item.is_clue),
                    }}
                  >
                    <div
                      onClick={() =>
                        setSelectedItem(selectedItem === item ? null : item)
                      }
                      className={cn(
                        "p-2.5 rounded-xl border transition-all cursor-pointer text-left space-y-1.5",
                        selectedItem === item
                          ? "bg-[#1C1C1E] border-[#0A84FF]/60 ring-1 ring-[#0A84FF]/30 shadow-md"
                          : "bg-[#161618] border-[#2C2C2E] hover:bg-[#1C1C1E]",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 truncate">
                          <Globe className="size-3.5 text-[#0A84FF] shrink-0" />
                          <span className="text-[13px] font-semibold text-white truncate">
                            {title}
                          </span>
                        </div>
                        <span className="text-[10.5px] text-[#8E8E93] font-sans shrink-0">
                          {timestamp}
                        </span>
                      </div>

                      <p className="text-[12px] text-[#D1D1D6] line-clamp-2 leading-relaxed pl-5 font-mono">
                        {content}
                      </p>
                    </div>
                  </StudioEditableItem>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Safari Bottom Navigation Bar */}
      <div className="h-11 bg-[#161618]/90 backdrop-blur-md border-t border-[#2C2C2E] flex items-center justify-between px-6 shrink-0 text-[#0A84FF]">
        <ArrowLeft className="size-4 opacity-50" />
        <ArrowRight className="size-4 opacity-50" />
        <Share className="size-4" />
        <BookOpen className="size-4" />
        <Layers className="size-4" />
      </div>
    </div>
  );
}
