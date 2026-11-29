// File: shared/utils/tickets/visual.ts

import { encodeCode128B, type Code128Segment } from "#shared/utils/tickets/code128";
import { MAX_BENEFIT_KEY_LENGTH } from "#shared/utils/tickets/constants";

/**
 * Pembantu visual murni untuk E-Tiket fisik (Web SVG & Canvas PNG):
 * - Ekstraksi tanggal angka besar bergaya editorial (DD.MM), tahun, dan jam WIB
 * - Generator batang barcode 1D deterministik dari kode tiket
 * - Pembuat kunci kupon otomatis dari nama kupon
 */

const TIMEZONE = "Asia/Jakarta";

export type TicketDateParts = {
  bigDates: string[];
  year: string;
  timeLabel: string;
  shortDateLabel: string;
  dayDisplay: string;
  monthYearUpper: string;
  weekdayLabel: string;
  isMultiMonth: boolean;
  fullDateLabel: string;
  longDateOnlyLabel: string;
  consistentTimeLabel: string;
};

function parseValidDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function getWibParts(date: Date): {
  day: string;
  month: string;
  monthShort: string;
  monthLong: string;
  weekdayLong: string;
  year: string;
  hour: string;
  minute: string;
} {
  const numericParts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TIMEZONE,
  }).formatToParts(date);

  const monthShort = new Intl.DateTimeFormat("id-ID", {
    month: "short",
    timeZone: TIMEZONE,
  }).format(date);

  const monthLong = new Intl.DateTimeFormat("id-ID", {
    month: "long",
    timeZone: TIMEZONE,
  }).format(date);

  const weekdayLong = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    timeZone: TIMEZONE,
  }).format(date);

  const pick = (type: string) => numericParts.find((p) => p.type === type)?.value ?? "";
  const rawHour = pick("hour");
  const hour = rawHour === "24" ? "00" : rawHour;

  return {
    day: pick("day"),
    month: pick("month"),
    monthShort,
    monthLong,
    weekdayLong,
    year: pick("year"),
    hour,
    minute: pick("minute"),
  };
}

/**
 * Mengekstrak komponen tanggal besar (mis. ["10.11", "12.11"]), tahun ("2026"),
 * jam ("18.00 WIB"), tanggal ringkas, serta detail editorial untuk kartu & stub tiket.
 */
export function extractTicketDateParts(
  startAt?: string | null,
  endAt?: string | null,
  fallbackDateText?: string | null,
): TicketDateParts {
  const start = parseValidDate(startAt);
  if (!start) {
    const fallbackClean = fallbackDateText?.trim() || "Jadwal menyusul";
    return {
      bigDates: ["TBA"],
      year: String(new Date().getFullYear()),
      timeLabel: "Sesuai jadwal",
      shortDateLabel: fallbackClean,
      dayDisplay: "TBA",
      monthYearUpper: fallbackClean.toUpperCase(),
      weekdayLabel: "",
      isMultiMonth: true,
      fullDateLabel: fallbackClean,
      longDateOnlyLabel: fallbackClean,
      consistentTimeLabel: "Sesuai jadwal",
    };
  }

  const s = getWibParts(start);
  const startBig = `${s.day}.${s.month}`;
  const startTime = `${s.hour}.${s.minute}`;
  const singleLongDate = `${Number(s.day)} ${s.monthLong} ${s.year}`;

  const end = parseValidDate(endAt);
  if (!end) {
    return {
      bigDates: [startBig],
      year: s.year,
      timeLabel: `${startTime} WIB`,
      shortDateLabel: `${Number(s.day)} ${s.monthShort} ${s.year}`,
      dayDisplay: s.day,
      monthYearUpper: `${s.monthLong.toUpperCase()} ${s.year}`,
      weekdayLabel: s.weekdayLong,
      isMultiMonth: false,
      fullDateLabel: `${s.weekdayLong}, ${singleLongDate}`,
      longDateOnlyLabel: singleLongDate,
      consistentTimeLabel: `${startTime} WIB`,
    };
  }

  const e = getWibParts(end);
  const endBig = `${e.day}.${e.month}`;
  const sameDay = s.year === e.year && s.month === e.month && s.day === e.day;

  if (sameDay) {
    const endTime = `${e.hour}.${e.minute}`;
    return {
      bigDates: [startBig],
      year: s.year,
      timeLabel: startTime === endTime ? `${startTime} WIB` : `${startTime}-${endTime} WIB`,
      shortDateLabel: `${Number(s.day)} ${s.monthShort} ${s.year}`,
      dayDisplay: s.day,
      monthYearUpper: `${s.monthLong.toUpperCase()} ${s.year}`,
      weekdayLabel: s.weekdayLong,
      isMultiMonth: false,
      fullDateLabel: `${s.weekdayLong}, ${singleLongDate}`,
      longDateOnlyLabel: singleLongDate,
      consistentTimeLabel:
        startTime === endTime ? `${startTime} WIB` : `${startTime} - ${endTime} WIB`,
    };
  }

  const sameMonthYear = s.month === e.month && s.year === e.year;
  const shortLabel = sameMonthYear
    ? `${Number(s.day)}-${Number(e.day)} ${s.monthShort} ${s.year}`
    : `${Number(s.day)} ${s.monthShort} - ${Number(e.day)} ${e.monthShort} ${s.year}`;
  const longRangeOnly = sameMonthYear
    ? `${Number(s.day)} - ${Number(e.day)} ${s.monthLong} ${s.year}`
    : `${Number(s.day)} ${s.monthLong} - ${Number(e.day)} ${e.monthLong} ${s.year}`;

  return {
    bigDates: [startBig, endBig],
    year: s.year,
    timeLabel: `${startTime} WIB`,
    shortDateLabel: shortLabel,
    dayDisplay: sameMonthYear ? `${Number(s.day)}-${Number(e.day)}` : `${Number(s.day)} ${s.monthShort}`,
    monthYearUpper: sameMonthYear
      ? `${s.monthLong.toUpperCase()} ${s.year}`
      : `S.D. ${Number(e.day)} ${e.monthShort.toUpperCase()} ${s.year}`,
    weekdayLabel: `${s.weekdayLong} - ${e.weekdayLong}`,
    isMultiMonth: !sameMonthYear,
    fullDateLabel: sameMonthYear ? `${s.weekdayLong} - ${e.weekdayLong}, ${longRangeOnly}` : longRangeOnly,
    longDateOnlyLabel: longRangeOnly,
    consistentTimeLabel: `${startTime} WIB`,
  };
}

export type BarcodeSegment = Code128Segment;

/**
 * Menghasilkan pola batang barcode 1D resmi sesuai standar ISO/IEC 15417 Code-128B
 * (termasuk Start Code B, Checksum Modulo-103, Stop 13-modul, dan Quiet Zone)
 * agar dapat dipindai langsung oleh kamera maupun alat pemindai barcode 1D.
 */
export function generateBarcodeBars(ticketCode: string): BarcodeSegment[] {
  const normalized = (ticketCode.trim().toUpperCase() || "ROH-TICKET").slice(0, 32);
  return encodeCode128B(normalized, { includeQuietZone: true });
}

/**
 * Membuat kunci kupon unik (a-z0-9_-) dari nama kupon tanpa meminta input kode manual dari admin.
 */
export function slugifyBenefitKey(
  name: string,
  fallbackIndex: number,
  usedKeys: ReadonlySet<string> = new Set(),
): string {
  const rawSlug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, MAX_BENEFIT_KEY_LENGTH - 6);

  const base = rawSlug || `kupon_${fallbackIndex}`;
  if (!usedKeys.has(base)) {
    return base.slice(0, MAX_BENEFIT_KEY_LENGTH);
  }

  let suffix = 2;
  while (usedKeys.has(`${base}_${suffix}`)) {
    suffix += 1;
  }
  return `${base}_${suffix}`.slice(0, MAX_BENEFIT_KEY_LENGTH);
}
