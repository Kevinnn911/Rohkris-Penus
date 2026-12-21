// File: shared/utils/calendar.ts

/**
 * Pembantu kalender murni untuk menghasilkan tautan Google Calendar dan berkas
 * standar iCalendar (.ics, RFC 5545) bagi kegiatan Rohkris.
 */

export type CalendarEventInput = {
  title: string;
  startAt: string | null | undefined;
  endAt?: string | null;
  location?: string | null;
  description?: string | null;
  url?: string | null;
};

const DEFAULT_DURATION_MS = 2 * 60 * 60 * 1000;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Mengubah Date menjadi format UTC iCalendar/Google Calendar: YYYYMMDDTHHMMSSZ. */
export function formatCalendarUtcTimestamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  );
}

/**
 * Mengurai rentang waktu acara. Mengembalikan null bila startAt kosong/tidak valid.
 * Jika endAt kosong atau <= startAt, durasi otomatis disetel 2 jam.
 */
export function resolveCalendarRange(
  startAt: string | null | undefined,
  endAt?: string | null,
): { start: Date; end: Date } | null {
  if (!startAt) return null;
  const start = new Date(startAt);
  if (Number.isNaN(start.getTime())) return null;

  let end = endAt ? new Date(endAt) : null;
  if (!end || Number.isNaN(end.getTime()) || end.getTime() <= start.getTime()) {
    end = new Date(start.getTime() + DEFAULT_DURATION_MS);
  }
  return { start, end };
}

function composeEventDescription(input: CalendarEventInput): string {
  const parts: string[] = [];
  const desc = input.description?.trim();
  if (desc) parts.push(desc);
  const url = input.url?.trim();
  if (url) parts.push(`Info lengkap: ${url}`);
  return parts.join("\n\n");
}

/** Menghasilkan tautan "Tambah ke Google Calendar" siap buka di tab baru. */
export function buildGoogleCalendarUrl(input: CalendarEventInput): string | null {
  const range = resolveCalendarRange(input.startAt, input.endAt);
  if (!range) return null;

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: input.title.trim() || "Kegiatan Rohkris",
    dates: `${formatCalendarUtcTimestamp(range.start)}/${formatCalendarUtcTimestamp(range.end)}`,
  });

  const details = composeEventDescription(input);
  if (details) {
    params.set("details", details);
  }
  const location = input.location?.trim();
  if (location) {
    params.set("location", location);
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Meng-escape karakter khusus teks RFC 5545 (\, ;, ,, baris baru). */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

/** Menghasilkan isi berkas .ics (RFC 5545) dengan akhiran baris CRLF. */
export function buildIcsContent(
  input: CalendarEventInput,
  options?: { uid?: string; now?: Date },
): string | null {
  const range = resolveCalendarRange(input.startAt, input.endAt);
  if (!range) return null;

  const now = options?.now ?? new Date();
  const safeUid = (options?.uid?.trim() || `${range.start.getTime()}-rohkris`)
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .slice(0, 80);

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Rohkris SMK Plus Pelita Nusantara//Agenda//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${safeUid}@rohkrissmkpluspnb.biz.id`,
    `DTSTAMP:${formatCalendarUtcTimestamp(now)}`,
    `DTSTART:${formatCalendarUtcTimestamp(range.start)}`,
    `DTEND:${formatCalendarUtcTimestamp(range.end)}`,
    `SUMMARY:${escapeIcsText(input.title.trim() || "Kegiatan Rohkris")}`,
  ];

  const description = composeEventDescription(input);
  if (description) {
    lines.push(`DESCRIPTION:${escapeIcsText(description)}`);
  }
  const location = input.location?.trim();
  if (location) {
    lines.push(`LOCATION:${escapeIcsText(location)}`);
  }
  const url = input.url?.trim();
  if (url) {
    lines.push(`URL:${url.replace(/[\r\n]/g, "")}`);
  }

  lines.push("END:VEVENT", "END:VCALENDAR", "");
  return lines.join("\r\n");
}

/** Nama berkas unduhan kalender yang aman: "kegiatan-<slug>.ics". */
export function icsFileName(slugOrTitle: string): string {
  const clean = slugOrTitle
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 72);
  return `kegiatan-${clean || "rohkris"}.ics`;
}
