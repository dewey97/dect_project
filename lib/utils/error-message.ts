/**
 * Readable message for anything caught in a try/catch.
 * Supabase returns errors as plain objects ({ message, details, hint, code }),
 * not Error instances, so String(error) would give "[object Object]".
 */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const e = error as {
      message?: unknown;
      details?: unknown;
      hint?: unknown;
      code?: unknown;
    };
    if (typeof e.message === "string" && e.message) {
      const extra = [e.details, e.hint].filter(
        (v): v is string => typeof v === "string" && v.length > 0,
      );
      const code = typeof e.code === "string" && e.code ? ` [${e.code}]` : "";
      return [e.message, ...extra].join(" — ") + code;
    }
    try {
      return JSON.stringify(error);
    } catch {
      // fall through
    }
  }
  return String(error);
}
