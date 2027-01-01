import type { Language } from "@/i18n/types";

export interface FormattedAuditTime {
  iso: string;
  dateLabel: string;
  timeLabel: string;
  fullLabel: string;
  utcLabel: string;
}

const SQLITE_UTC_PATTERN = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/;

// SQLite CURRENT_TIMESTAMP omits timezone markers even though values are stored in UTC.
export function parseUtcTimestamp(raw: string): Date | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const normalized = SQLITE_UTC_PATTERN.test(trimmed)
    ? `${trimmed.replace(" ", "T")}Z`
    : trimmed;

  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatAuditDateTime(
  raw: string,
  lang: Language,
  timeZone?: string,
): FormattedAuditTime {
  const date = parseUtcTimestamp(raw);
  if (!date) {
    return {
      iso: raw,
      dateLabel: raw,
      timeLabel: "",
      fullLabel: raw,
      utcLabel: raw,
    };
  }

  const locale = lang === "en" ? "en-US" : "id-ID";
  const tzOpt = timeZone ? { timeZone } : {};

  const dateLabel = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...tzOpt,
  }).format(date);

  const timeLabel = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short",
    ...tzOpt,
  }).format(date);

  const fullLabel = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short",
    ...tzOpt,
  }).format(date);

  const iso = date.toISOString();
  const utcLabel = `${iso.slice(0, 19).replace("T", " ")} UTC`;

  return {
    iso,
    dateLabel,
    timeLabel,
    fullLabel,
    utcLabel,
  };
}
