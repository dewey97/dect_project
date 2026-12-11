/**
 * Message timestamps are free text authored in Studio: "20:15", "22/07 21:17",
 * "22/07/2016 20:30". A blank timestamp means "same time as the message
 * before it" and is not shown under the bubble.
 */

const TIME_RE = /(\d{1,2}):(\d{2})/;
const DATE_RE = /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/;

interface Parsed {
  date: number | null; // mmdd, year ignored: one case spans one year
  time: number | null; // hhmm
}

function parse(raw: string | null | undefined): Parsed | null {
  const s = (raw || "").trim();
  if (!s) return null;
  const d = DATE_RE.exec(s);
  const t = TIME_RE.exec(s.replace(DATE_RE, ""));
  if (!d && !t) return null;
  return {
    date: d ? Number(d[2]) * 100 + Number(d[1]) : null,
    time: t ? Number(t[1]) * 100 + Number(t[2]) : null,
  };
}

/** Each message's own timestamp, or the last non-blank one before it. */
export function effectiveTimestamps(
  timestamps: (string | null | undefined)[],
): string[] {
  let last = "";
  return timestamps.map((t) => {
    if (t && t.trim()) last = t.trim();
    return last;
  });
}

/**
 * Sortable key for a thread's latest message (higher = more recent).
 * Time-only stamps take the date of the message before them.
 * Returns -1 when the thread has no readable time.
 */
export function threadSortKey(
  timestamps: (string | null | undefined)[],
): number {
  let date = 0;
  let key = -1;
  for (const raw of timestamps) {
    const p = parse(raw);
    if (!p) continue;
    if (p.date !== null) date = p.date;
    key = date * 10000 + (p.time ?? 0);
  }
  return key;
}
