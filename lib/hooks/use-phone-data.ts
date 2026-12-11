"use client";

import { getActiveCaseId } from "@/lib/cases/case-characters";
import { createContext, useContext, useState, useEffect } from "react";
import { normalizeCaseId } from "@/lib/cases/case-id";
import { caseIdFromPath } from "@/lib/play/routes";

export interface PhoneDataState<T> {
  data: T[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

// In-memory cache storage for instant tab switching without loading flicker
const memoryCache: Record<string, { data: unknown[]; timestamp: number }> = {};
// In-flight promise tracker to deduplicate simultaneous requests for the same tab
const inFlightPromises: Record<
  string,
  Promise<{ success?: boolean; data?: unknown[]; error?: string }>
> = {};
const CACHE_TTL_MS = 3_000; // 3 seconds fresh cache (instant update)

/** Studio đưa bản nháp chưa lưu vào preview điện thoại, theo tên tab. */
export const PhoneDataOverrideContext = createContext<Record<
  string,
  unknown[]
> | null>(null);

/** Xóa cache sau khi Studio sửa dữ liệu, buộc lần mount lại gọi API. */
export function invalidatePhoneDataCache(): void {
  for (const key of Object.keys(memoryCache)) delete memoryCache[key];
  for (const key of Object.keys(inFlightPromises)) delete inFlightPromises[key];
}

export function usePhoneData<T = any>(
  tab: string,
  /** Bỏ trống: lấy theo route `/play/<case_id>`, rồi vụ án đang chơi. */
  caseId?: string,
): PhoneDataState<T> {
  const urlCaseId =
    typeof window !== "undefined"
      ? caseIdFromPath(window.location.pathname)
      : null;
  const effectiveCaseId = normalizeCaseId(
    caseId || urlCaseId || getActiveCaseId(),
  );

  const cacheKey = `${tab}:${effectiveCaseId}`;
  const cached = memoryCache[cacheKey];
  const isCacheFresh = cached && Date.now() - cached.timestamp < CACHE_TTL_MS;

  const [data, setData] = useState<T[]>(cached ? (cached.data as T[]) : []);
  const [loading, setLoading] = useState<boolean>(!cached);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState<number>(0);

  const refetch = () => {
    delete memoryCache[cacheKey];
    delete inFlightPromises[cacheKey];
    setReloadToken((prev) => prev + 1);
  };

  useEffect(() => {
    let isMounted = true;

    // If cache is fresh and no explicit refetch requested, skip network call
    if (reloadToken === 0 && isCacheFresh) {
      setData(cached.data as T[]);
      setLoading(false);
      return;
    }

    if (!cached) {
      setLoading(true);
    }

    // Deduplicate in-flight fetch promise for identical cacheKey
    let requestPromise = inFlightPromises[cacheKey];
    const isForcedRefetch = reloadToken > 0;

    if (!requestPromise || isForcedRefetch) {
      requestPromise = (async () => {
        // Direct Supabase phone-data endpoint (Sheets runtime removed)
        const supabaseUrl = `/api/phone-data/${encodeURIComponent(tab)}?caseId=${encodeURIComponent(effectiveCaseId)}&_t=${Date.now()}`;
        const res = await fetch(supabaseUrl, { cache: "no-store" });
        if (!res.ok) {
          throw new Error(`Lỗi nạp dữ liệu phân hệ ${tab} (${res.status})`);
        }
        return res.json();
      })().finally(() => {
        delete inFlightPromises[cacheKey];
      });

      inFlightPromises[cacheKey] = requestPromise;
    }

    requestPromise
      .then((result) => {
        if (!isMounted) return;
        if (result.success && Array.isArray(result.data)) {
          memoryCache[cacheKey] = {
            data: result.data,
            timestamp: Date.now(),
          };
          setData(result.data as T[]);
          setError(null);
        } else {
          setError(result.error || "Failed to fetch data");
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        setError(err.message || "Network error");
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [tab, caseId, reloadToken, isCacheFresh, cacheKey]);

  const override = useContext(PhoneDataOverrideContext)?.[tab];
  if (override) {
    return { data: override as T[], loading: false, error: null, refetch };
  }
  return { data, loading, error, refetch };
}
