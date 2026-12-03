import { STALE_AFTER_HOURS } from "./domain/constants";

export const DISPLAY_TIME_ZONE = "Asia/Manila";

const dateTimeFormat = new Intl.DateTimeFormat("en-PH", {
  timeZone: DISPLAY_TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: DISPLAY_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Current time as an ISO string (UTC). The single source of "now" for records. */
export function nowIso(): string {
  return new Date().toISOString();
}

/** "3 Dec 2026, 2:05 PM PHT" */
export function formatManila(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Unknown time";
  return `${dateTimeFormat.format(d)} PHT`;
}

/** Calendar date (YYYY-MM-DD) of a timestamp in Manila time. Used for date filters. */
export function manilaDateKey(iso: string): string {
  return dateFormat.format(new Date(iso));
}

export function formatRelative(iso: string, now: number = Date.now()): string {
  const diffMs = now - new Date(iso).getTime();
  const future = diffMs < 0;
  const mins = Math.round(Math.abs(diffMs) / 60000);
  let text: string;
  if (mins < 1) return "just now";
  if (mins < 60) text = `${mins} min`;
  else if (mins < 60 * 24) {
    const h = Math.round(mins / 60);
    text = `${h} hr${h === 1 ? "" : "s"}`;
  } else {
    const d = Math.round(mins / (60 * 24));
    text = `${d} day${d === 1 ? "" : "s"}`;
  }
  return future ? `in ${text}` : `${text} ago`;
}

export function hoursSince(iso: string, now: number = Date.now()): number {
  return (now - new Date(iso).getTime()) / 3_600_000;
}

export function isStale(iso: string, now: number = Date.now(), hours = STALE_AFTER_HOURS): boolean {
  return hoursSince(iso, now) > hours;
}
