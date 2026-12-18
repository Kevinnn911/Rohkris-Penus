// File: server/utils/tickets/ticket-code.ts

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import type { TicketBenefitConfig } from "#shared/types/db";
import { allQuestions, type FormDefinition, type StoredAnswers } from "#shared/types/forms";
import { readCollectiveFromAnswers } from "#shared/utils/forms/collective";
import { readSchoolFromAnswers } from "#shared/utils/forms/school-quota";
import { isValidEmail } from "#shared/utils/forms/validate-answers";
import {
  DEFAULT_TICKET_BENEFITS,
  MAX_ATTENDEE_NAME_LENGTH,
  MAX_BENEFIT_KEY_LENGTH,
  MAX_BENEFIT_NAME_LENGTH,
} from "#shared/utils/tickets/constants";
import {
  getPreviousTicketSigningSecret,
  getTicketSigningSecret,
} from "~~/server/utils/env";

export {
  DEFAULT_TICKET_BENEFITS,
  MAX_ATTENDEE_NAME_LENGTH,
  MAX_BENEFIT_KEY_LENGTH,
  MAX_BENEFIT_NAME_LENGTH,
};

/**
 * Format kode tiket human-readable:
 * ROH-<EVENT_PREFIX>-<RANDOM_CHARS>
 * Contoh: ROH-NATAL-7X9B2C
 */
export function generateTicketCode(eventSlug: string): string {
  const cleanSlug = eventSlug
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 5)
    .toUpperCase();
  const prefix = cleanSlug || "EVT";
  // Karakter yang tidak ambigu (tanpa 0/O, 1/I) - tepat 32 simbol (bebas bias modulo)
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = randomBytes(6);
  let rand = "";
  for (let i = 0; i < 6; i += 1) {
    rand += chars[bytes[i]! % chars.length];
  }
  return `ROH-${prefix}-${rand}`;
}

function signWithSecret(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex").slice(0, 16);
}

function verifyPayloadSignature(payload: string, providedSignature: string | null | undefined): boolean {
  const primary = getTicketSigningSecret();
  if (!primary) return false;
  const cleanSig = (providedSignature ?? "").trim().toLowerCase();
  if (!cleanSig) return false;

  const candidates = [primary];
  const previous = getPreviousTicketSigningSecret();
  if (previous && previous !== primary) {
    candidates.push(previous);
  }

  const bufProvided = Buffer.from(cleanSig, "utf8");
  for (const secret of candidates) {
    const expectedSig = signWithSecret(secret, payload).toLowerCase();
    const bufExpected = Buffer.from(expectedSig, "utf8");
    if (bufProvided.length === bufExpected.length && timingSafeEqual(bufProvided, bufExpected)) {
      return true;
    }
  }
  return false;
}

/**
 * Membuat HMAC signature 16 karakter untuk validasi keaslian kode tiket.
 */
export function signTicketCode(ticketCode: string): string {
  const secret = getTicketSigningSecret();
  return signWithSecret(secret, ticketCode.trim().toUpperCase());
}

/**
 * Memverifikasi signature HMAC kode tiket untuk halaman publik /tiket/[code]?sig=...
 */
export function verifyTicketSignature(
  ticketCode: string,
  providedSignature: string | null | undefined,
): boolean {
  const cleanCode = ticketCode.trim().toUpperCase();
  if (!cleanCode) return false;
  return verifyPayloadSignature(cleanCode, providedSignature);
}

/**
 * Membuat HMAC signature 16 karakter untuk akses daftar seluruh tiket dalam satu kiriman rombongan.
 */
export function signResponseGroupToken(responseId: string): string {
  const secret = getTicketSigningSecret();
  return signWithSecret(secret, `GROUP:${responseId.trim()}`);
}

/**
 * Memverifikasi signature akses daftar tiket satu kiriman rombongan (?all=1&rsig=...).
 */
export function verifyResponseGroupSignature(
  responseId: string,
  providedSignature: string | null | undefined,
): boolean {
  const cleanId = responseId.trim();
  if (!cleanId) return false;
  return verifyPayloadSignature(`GROUP:${cleanId}`, providedSignature);
}

/**
 * Membangun URL resmi halaman publik unduh E-Tiket PNG bertanda tangan HMAC.
 */
export function buildPublicTicketUrl(
  siteUrl: string,
  ticketCode: string,
  options?: { responseId?: string; includeGroupAll?: boolean },
): string {
  const base = siteUrl.replace(/\/+$/, "");
  const code = ticketCode.trim().toUpperCase();
  const sig = signTicketCode(code);
  const params = new URLSearchParams({ sig });
  if (options?.includeGroupAll && options.responseId) {
    params.set("all", "1");
    params.set("rsig", signResponseGroupToken(options.responseId));
  }
  return `${base}/tiket/${encodeURIComponent(code)}?${params.toString()}`;
}

/**
 * Membangun URL langsung berkas gambar PNG E-Tiket bertanda tangan HMAC
 * (/tiket/[code]/png?sig=...). Bila siteUrl dikosongkan (""), menghasilkan path relatif.
 */
export function buildPublicTicketPngUrl(
  siteUrl: string,
  ticketCode: string,
  options?: { download?: boolean; design?: string | null },
): string {
  const base = siteUrl.replace(/\/+$/, "");
  const code = ticketCode.trim().toUpperCase();
  const sig = signTicketCode(code);
  const params = new URLSearchParams({ sig });
  if (options?.design) {
    params.set("d", options.design.trim().toLowerCase());
  }
  if (options?.download) {
    params.set("download", "1");
  }
  return `${base}/tiket/${encodeURIComponent(code)}/png?${params.toString()}`;
}

/**
 * Memverifikasi keaslian HMAC signature pada payload QR ("ROHKRIS:TICKET:<code>:<sig>").
 * Jika input adalah kode manual ("ROH-XXXX-YYYYYY") atau URL, mengembalikan true.
 * Jika input berformat payload QR tetapi signature hilang atau tidak cocok, mengembalikan false.
 */
export function verifyScannedQrSignature(scannedText: string): boolean {
  if (!getTicketSigningSecret()) return false;
  const trimmed = scannedText.trim();
  if (!trimmed) return false;

  if (trimmed.toUpperCase().startsWith("ROHKRIS:TICKET:")) {
    const parts = trimmed.split(":");
    if (parts.length < 4 || !parts[2]?.trim() || !parts[3]?.trim()) {
      return false;
    }
    const code = parts[2].trim().toUpperCase();
    const providedSig = parts[3].trim().toLowerCase();
    return verifyTicketSignature(code, providedSig);
  }

  return true;
}

/**
 * Memvalidasi payload QR code / Barcode 1D dan mengekstrak kode tiket.
 * Menerima:
 * - "ROHKRIS:TICKET:<code_tiket>:<signature>"
 * - URL lengkap yang memuat kode tiket
 * - Kode tiket langsung "ROH-XXXX-YYYYYY"
 */
export function parseScannedTicketCode(scannedText: string): string | null {
  const trimmed = scannedText.trim();
  if (!trimmed) return null;

  // Format 1: ROHKRIS:TICKET:<code>:<sig>
  if (trimmed.toUpperCase().startsWith("ROHKRIS:TICKET:")) {
    const parts = trimmed.split(":");
    if (parts.length >= 3 && parts[2]?.trim()) {
      return parts[2].trim().toUpperCase();
    }
  }

  // Format 2: URL containing code query param or path
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      const url = new URL(trimmed);
      const codeParam = url.searchParams.get("code") || url.searchParams.get("ticket");
      if (codeParam) return codeParam.trim().toUpperCase();
      const segments = url.pathname.split("/").filter(Boolean);
      for (let i = segments.length - 1; i >= 0; i -= 1) {
        const seg = segments[i];
        if (seg && /^ROH-[A-Z0-9]+-[A-Z0-9]+$/i.test(seg)) {
          return seg.trim().toUpperCase();
        }
      }
    } catch {
      // bukan URL valid, abaikan
    }
  }

  // Format 3: Raw ticket code (dari scanner kamera Code-128B, alat gun scanner, atau ketikan panitia)
  const match = trimmed.match(/ROH-[A-Z0-9]+-[A-Z0-9]+/i);
  if (match) {
    return match[0].toUpperCase();
  }

  return null;
}

/**
 * Mengurai konfigurasi kupon/benefit dari teks JSON di event_forms.
 * Menghapus kunci duplikat dan membatasi panjang sesuai skema kolom database.
 * Mengizinkan array kosong ("[]") untuk tiket murni presensi tanpa kupon.
 */
export function parseBenefitsConfig(raw: string | null | undefined): TicketBenefitConfig[] {
  if (!raw || !raw.trim()) return DEFAULT_TICKET_BENEFITS;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const seen = new Set<string>();
      const valid: TicketBenefitConfig[] = [];
      for (const b of parsed) {
        if (
          typeof b === "object" &&
          b !== null &&
          "key" in b &&
          "name" in b &&
          typeof (b as { key: unknown }).key === "string" &&
          typeof (b as { name: unknown }).name === "string"
        ) {
          const cleanKey = (b as { key: string }).key
            .trim()
            .toLowerCase()
            .slice(0, MAX_BENEFIT_KEY_LENGTH);
          const cleanName = (b as { name: string }).name.trim().slice(0, MAX_BENEFIT_NAME_LENGTH);
          if (cleanKey.length > 0 && cleanName.length > 0 && !seen.has(cleanKey)) {
            seen.add(cleanKey);
            valid.push({ key: cleanKey, name: cleanName });
          }
        }
      }
      return valid;
    }
  } catch {
    // jika json invalid, fallback ke default
  }
  return DEFAULT_TICKET_BENEFITS;
}

/**
 * Mencari nama peserta / perwakilan dari isian jawaban formulir.
 * Mendahulukan data kolektif (bila ada), lalu `customQuestionId`, atau deteksi otomatis
 * pertanyaan berlabel "Nama / Nama Lengkap".
 */
export function resolveAttendeeName(
  answers: StoredAnswers,
  definition: FormDefinition,
  customQuestionId?: string | null,
): string {
  const collective = readCollectiveFromAnswers(answers);
  if (collective?.repName) {
    return collective.repName.slice(0, MAX_ATTENDEE_NAME_LENGTH);
  }

  if (customQuestionId && answers[customQuestionId]) {
    const val = answers[customQuestionId];
    if (typeof val === "string" && val.trim()) {
      return val.trim().slice(0, MAX_ATTENDEE_NAME_LENGTH);
    }
  }

  const questions = allQuestions(definition);
  for (const q of questions) {
    if (q.kind === "short_text" && /nama/i.test(q.title)) {
      const val = answers[q.id];
      if (typeof val === "string" && val.trim()) {
        return val.trim().slice(0, MAX_ATTENDEE_NAME_LENGTH);
      }
    }
  }

  for (const q of questions) {
    if (q.kind === "short_text") {
      const val = answers[q.id];
      if (typeof val === "string" && val.trim()) {
        return val.trim().slice(0, MAX_ATTENDEE_NAME_LENGTH);
      }
    }
  }

  return "Peserta Rohkris";
}

/**
 * Mencari alamat email peserta cadangan dari jawaban formulir apabila panitia
 * mematikan collect_email bawaan tetapi membuat pertanyaan teks email sendiri.
 */
export function resolveAttendeeEmail(
  answers: StoredAnswers,
  definition: FormDefinition,
): string | null {
  const questions = allQuestions(definition);
  for (const q of questions) {
    if (
      q.kind === "short_text" &&
      (q.validation?.type === "email" || /\b(e-?mail|surel)\b/i.test(q.title))
    ) {
      const val = answers[q.id];
      if (typeof val === "string") {
        const clean = val.trim();
        if (clean && isValidEmail(clean)) return clean;
      }
    }
  }
  return null;
}

/**
 * Mencari nomor telepon/WhatsApp peserta atau perwakilan dari isian jawaban formulir.
 */
export function resolveAttendeePhone(
  answers: StoredAnswers,
  definition: FormDefinition,
): string | null {
  const collective = readCollectiveFromAnswers(answers);
  if (collective?.repPhone) {
    return collective.repPhone;
  }

  const questions = allQuestions(definition);
  for (const q of questions) {
    if (
      q.kind === "short_text" &&
      /\b(wa|whatsapp|telepon|telp|hp|handphone|ponsel)\b/i.test(q.title)
    ) {
      const val = answers[q.id];
      if (typeof val === "string" && val.trim()) return val.trim();
    }
  }
  return null;
}

/**
 * Mencari asal sekolah/instansi/kelas peserta dari isian jawaban formulir.
 * Pada formulir khusus PJ (tanpa pertanyaan kustom), keterangan kelas per peserta
 * di Daftar Peserta dipakai sebagai cadangan. `attendeeName` (opsional) memilih
 * keterangan milik peserta tertentu pada mode tiket terpisah per peserta.
 */
export function resolveAttendeeOrg(
  answers: StoredAnswers,
  definition: FormDefinition,
  attendeeName?: string | null,
): string {
  const selectedSchool = readSchoolFromAnswers(answers)?.name ?? null;
  const collective = readCollectiveFromAnswers(answers);
  if (collective && attendeeName?.trim()) {
    const target = attendeeName.trim().toLowerCase();
    const match = collective.participants.find((p) => p.name.trim().toLowerCase() === target);
    if (match?.note?.trim()) {
      const note = match.note.trim();
      if (selectedSchool && !note.toLowerCase().includes(selectedSchool.toLowerCase())) {
        return `${selectedSchool} - ${note}`;
      }
      return note;
    }
  }
  if (selectedSchool) {
    const extraOrg = collective?.repOrg?.trim();
    if (extraOrg && !extraOrg.toLowerCase().includes(selectedSchool.toLowerCase())) {
      return `${selectedSchool} - ${extraOrg}`;
    }
    return selectedSchool;
  }
  if (collective?.repOrg) {
    return collective.repOrg;
  }
  const firstNote = collective?.participants.find((p) => p.note?.trim())?.note?.trim();

  const questions = allQuestions(definition);
  for (const q of questions) {
    if (
      (q.kind === "short_text" || q.kind === "multiple_choice" || q.kind === "dropdown") &&
      /(asal|sekolah|instansi|institusi|lembaga|kelas|jurusan)/i.test(q.title)
    ) {
      const val = answers[q.id];
      if (typeof val === "string" && val.trim()) return val.trim();
      if (
        (q.kind === "multiple_choice" || q.kind === "dropdown") &&
        typeof val === "object" &&
        val !== null &&
        "c" in val &&
        typeof (val as { c: unknown }).c === "string"
      ) {
        const chosenId = (val as { c: string }).c;
        const opt = q.options.find((o) => o.id === chosenId);
        if (opt?.label.trim()) return opt.label.trim();
      }
    }
  }
  if (firstNote) {
    return firstNote;
  }
  return "SMK PLUS PELITA NUSANTARA";
}
