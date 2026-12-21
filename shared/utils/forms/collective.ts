// File: shared/utils/forms/collective.ts

import {
  allQuestions,
  type CollectiveParticipantInput,
  type CollectiveSubmissionData,
  type FormDefinition,
  type StoredAnswers,
} from "#shared/types/forms";
import { isValidPhoneNumber, stripInvisiblePhoneChars } from "#shared/utils/forms/validate-answers";

/**
 * Logika murni Mode Pendaftaran Perwakilan / Kolektif (bisa ON / OFF per kegiatan).
 *
 * Mendukung:
 * 1. Validasi data terstruktur _collective dari formulir publik (Perwakilan + Daftar Peserta).
 * 2. Ekstraksi cerdas daftar peserta dari jawaban teks/paragraf lama (kompatibilitas mundur
 *    untuk kegiatan yang sudah telanjur menerima pendaftaran sebelum Mode Kolektif diaktifkan).
 * 3. Konversi nomor WhatsApp perwakilan ke tautan wa.me siap klik bagi panitia.
 */

export const COLLECTIVE_MIN_PARTICIPANTS = 1;
export const COLLECTIVE_DEFAULT_MAX_PARTICIPANTS = 20;
export const COLLECTIVE_HARD_MAX_PARTICIPANTS = 100;
export const COLLECTIVE_NAME_MAX_LENGTH = 120;
export const COLLECTIVE_NOTE_MAX_LENGTH = 120;
export const COLLECTIVE_PHONE_MAX_LENGTH = 40;

const IGNORED_PLACEHOLDER = /^(?:-|tidak\s*ada|kosong|nihil|none|n\/a)$/i;

export type { CollectiveParticipantInput, CollectiveSubmissionData };

export type ResolvedCollectiveInfo = {
  isCollective: boolean;
  representativeName: string | null;
  representativePhone: string | null;
  representativeOrg: string | null;
  participants: CollectiveParticipantInput[];
  participantCount: number;
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Mengurai teks bebas (daftar nama per baris, bernomor "1. Nama", strip "- Nama",
 * atau dipisah titik koma / koma) menjadi array peserta bersih.
 */
export function parseLegacyParticipantList(rawText: string | null | undefined): CollectiveParticipantInput[] {
  if (!rawText || typeof rawText !== "string") return [];
  const normalized = rawText.replace(/\r\n?/g, "\n").trim();
  if (!normalized || IGNORED_PLACEHOLDER.test(normalized)) return [];

  let rawTokens: string[];
  if (normalized.includes("\n")) {
    rawTokens = normalized.split("\n");
  } else if (normalized.includes(";")) {
    rawTokens = normalized.split(";");
  } else if (normalized.includes(",")) {
    rawTokens = normalized.split(",");
  } else {
    rawTokens = [normalized];
  }

  const results: CollectiveParticipantInput[] = [];
  for (const token of rawTokens) {
    const cleaned = token
      .replace(/^\s*(?:\d+[\s.):-]+|[-*+]\s+|nama\s*:\s*)/i, "")
      .trim();
    if (!cleaned || IGNORED_PLACEHOLDER.test(cleaned)) continue;

    // Jika tertulis "Nama Peserta - Kelas/Catatan" atau "Nama Peserta (Catatan)"
    const dashMatch = cleaned.match(/^(.+?)\s+-\s+(.+)$/);
    if (dashMatch && dashMatch[1]?.trim() && dashMatch[2]?.trim()) {
      results.push({
        name: dashMatch[1].trim().slice(0, COLLECTIVE_NAME_MAX_LENGTH),
        note: dashMatch[2].trim().slice(0, COLLECTIVE_NOTE_MAX_LENGTH),
      });
      continue;
    }

    results.push({
      name: cleaned.slice(0, COLLECTIVE_NAME_MAX_LENGTH),
    });
  }

  return results.slice(0, COLLECTIVE_HARD_MAX_PARTICIPANTS);
}

/**
 * Membaca objek _collective yang tersimpan pada JSON answers secara aman.
 */
export function readCollectiveFromAnswers(answers: StoredAnswers): CollectiveSubmissionData | null {
  const raw = answers._collective;
  if (!isPlainObject(raw)) return null;
  const repName = typeof raw.repName === "string" ? raw.repName.trim() : "";
  const repPhone = typeof raw.repPhone === "string" ? stripInvisiblePhoneChars(raw.repPhone) : "";
  const repOrg = typeof raw.repOrg === "string" && raw.repOrg.trim() ? raw.repOrg.trim() : undefined;
  const repIncluded = Boolean(raw.repIncluded);
  const rawList = Array.isArray(raw.participants) ? raw.participants : [];

  const participants: CollectiveParticipantInput[] = [];
  for (const item of rawList) {
    if (!isPlainObject(item) || typeof item.name !== "string") continue;
    const cleanName = item.name.trim().slice(0, COLLECTIVE_NAME_MAX_LENGTH);
    if (!cleanName) continue;
    const cleanNote =
      typeof item.note === "string" && item.note.trim()
        ? item.note.trim().slice(0, COLLECTIVE_NOTE_MAX_LENGTH)
        : undefined;
    participants.push(cleanNote ? { name: cleanName, note: cleanNote } : { name: cleanName });
  }

  if (!repName || participants.length === 0) return null;
  return {
    repName: repName.slice(0, COLLECTIVE_NAME_MAX_LENGTH),
    repPhone: repPhone.slice(0, COLLECTIVE_PHONE_MAX_LENGTH),
    repOrg: repOrg?.slice(0, COLLECTIVE_NOTE_MAX_LENGTH),
    repIncluded,
    participants,
  };
}

/**
 * Memvalidasi kiriman blok Perwakilan & Daftar Peserta saat collectiveEnabled aktif.
 */
export function validateCollectivePayload(
  raw: unknown,
  maxParticipants = COLLECTIVE_DEFAULT_MAX_PARTICIPANTS,
): { ok: true; data: CollectiveSubmissionData } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const limit = Math.min(
    COLLECTIVE_HARD_MAX_PARTICIPANTS,
    Math.max(COLLECTIVE_MIN_PARTICIPANTS, Math.floor(maxParticipants || COLLECTIVE_DEFAULT_MAX_PARTICIPANTS)),
  );

  if (!isPlainObject(raw)) {
    return {
      ok: false,
      errors: {
        _rep_name: "Data perwakilan wajib diisi.",
        _rep_phone: "Nomor WhatsApp perwakilan wajib diisi.",
      },
    };
  }

  const repName = typeof raw.repName === "string" ? raw.repName.trim() : "";
  const repPhone = typeof raw.repPhone === "string" ? stripInvisiblePhoneChars(raw.repPhone) : "";
  const repOrg = typeof raw.repOrg === "string" && raw.repOrg.trim() ? raw.repOrg.trim() : undefined;
  const repIncluded = Boolean(raw.repIncluded);

  if (!repName) {
    errors._rep_name = "Nama perwakilan pendaftar wajib diisi.";
  } else if (repName.length > COLLECTIVE_NAME_MAX_LENGTH) {
    errors._rep_name = `Maksimal ${COLLECTIVE_NAME_MAX_LENGTH} karakter.`;
  }

  if (!repPhone) {
    errors._rep_phone = "Nomor WhatsApp perwakilan wajib diisi agar panitia dapat menghubungi.";
  } else if (repPhone.length > COLLECTIVE_PHONE_MAX_LENGTH || !isValidPhoneNumber(repPhone)) {
    errors._rep_phone = "Masukkan nomor WhatsApp/telepon yang valid (contoh: 081234567890).";
  }

  if (repOrg && repOrg.length > COLLECTIVE_NOTE_MAX_LENGTH) {
    errors._rep_org = `Maksimal ${COLLECTIVE_NOTE_MAX_LENGTH} karakter.`;
  }

  const rawParticipants = Array.isArray(raw.participants) ? raw.participants : [];
  if (rawParticipants.length === 0) {
    errors._participants = "Tambahkan minimal 1 peserta dalam daftar pendaftaran.";
  } else if (rawParticipants.length > limit) {
    errors._participants = `Maksimal ${limit} peserta per satu kiriman perwakilan.`;
  }

  const cleanParticipants: CollectiveParticipantInput[] = [];
  rawParticipants.slice(0, limit).forEach((entry, idx) => {
    const obj = isPlainObject(entry) ? entry : {};
    let name = typeof obj.name === "string" ? obj.name.trim() : "";
    if (idx === 0 && repIncluded && !name && repName) {
      name = repName;
    }
    const note = typeof obj.note === "string" && obj.note.trim() ? obj.note.trim() : undefined;

    if (!name) {
      errors[`_participant_${idx}`] = `Nama peserta ke-${idx + 1} wajib diisi (atau hapus baris kosong).`;
      return;
    }
    if (name.length > COLLECTIVE_NAME_MAX_LENGTH) {
      errors[`_participant_${idx}`] = `Nama peserta maksimal ${COLLECTIVE_NAME_MAX_LENGTH} karakter.`;
      return;
    }
    if (note && note.length > COLLECTIVE_NOTE_MAX_LENGTH) {
      errors[`_participant_${idx}`] = `Keterangan peserta maksimal ${COLLECTIVE_NOTE_MAX_LENGTH} karakter.`;
      return;
    }

    cleanParticipants.push(note ? { name, note } : { name });
  });

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      repName,
      repPhone,
      repOrg,
      repIncluded,
      participants: cleanParticipants,
    },
  };
}

/**
 * Mengubah nomor telepon/WA Indonesia menjadi tautan langsung https://wa.me/62...
 */
export function toWhatsappChatUrl(rawPhone: string | null | undefined): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/[^0-9]/g, "");
  if (digits.length < 8 || digits.length > 18) return null;
  const intl = digits.startsWith("0")
    ? `62${digits.slice(1)}`
    : digits.startsWith("8")
      ? `62${digits}`
      : digits;
  return `https://wa.me/${intl}`;
}

/**
 * Membangun tautan https://wa.me/62... lengkap dengan teks pesan otomatis (ter-encode aman).
 */
export function toWhatsappMessageUrl(
  rawPhone: string | null | undefined,
  message: string,
): string | null {
  const base = toWhatsappChatUrl(rawPhone);
  if (!base) return null;
  const cleanMsg = message.trim();
  if (!cleanMsg) return base;
  return `${base}?text=${encodeURIComponent(cleanMsg)}`;
}

/**
 * Menyusun pesan WhatsApp siap kirim dari panitia kepada peserta / perwakilan rombongan
 * berisi kode tiket dan tautan resmi halaman E-Tiket PNG bertanda tangan HMAC.
 */
export function buildTicketWhatsappMessage(params: {
  attendeeName: string;
  eventTitle: string;
  ticketCode: string;
  ticketUrl: string;
  eventDate?: string | null;
  eventLocation?: string | null;
  participantCount?: number;
}): string {
  const name = params.attendeeName.trim() || "Peserta";
  const lines: string[] = [
    `Halo ${name},`,
    "",
    `Berikut E-Tiket resmi kegiatan *${params.eventTitle.trim()}*:`,
    `Kode Tiket: *${params.ticketCode.trim()}*`,
  ];

  const count = Math.max(1, Math.floor(params.participantCount ?? 1));
  if (count > 1) {
    lines.push(`Jumlah Peserta: ${count} orang`);
  }
  if (params.eventDate?.trim()) {
    lines.push(`Jadwal: ${params.eventDate.trim()}`);
  }
  if (params.eventLocation?.trim()) {
    lines.push(`Lokasi: ${params.eventLocation.trim()}`);
  }

  lines.push(
    "",
    "Buka dan simpan gambar E-Tiket melalui tautan resmi berikut:",
    params.ticketUrl.trim(),
    "",
    "Tunjukkan QR Code pada tiket saat registrasi ulang di lokasi. Terima kasih.",
  );

  return lines.join("\n");
}

function findStringAnswer(answers: StoredAnswers, questionId?: string | null): string | null {
  if (!questionId) return null;
  const val = answers[questionId];
  return typeof val === "string" && val.trim() ? val.trim() : null;
}

/**
 * Menentukan identitas perwakilan dan seluruh daftar peserta secara seragam untuk:
 * - Kiriman baru bermode kolektif (_collective tersedia)
 * - Kiriman lama yang disinkronkan melalui pemetaan pertanyaan / deteksi otomatis
 * - Kiriman individu standar (collectiveEnabled = false)
 */
export function resolveSubmissionParticipants(params: {
  answers: StoredAnswers;
  definition: FormDefinition;
  ticketNameQuestionId?: string | null;
  collectiveEnabled?: boolean;
  collectiveRepPhoneQuestionId?: string | null;
  collectiveParticipantsQuestionId?: string | null;
  fallbackName?: string;
}): ResolvedCollectiveInfo {
  const {
    answers,
    definition,
    ticketNameQuestionId,
    collectiveEnabled = false,
    collectiveRepPhoneQuestionId,
    collectiveParticipantsQuestionId,
    fallbackName = "Peserta Rohkris",
  } = params;

  const questions = allQuestions(definition);

  // Deteksi asal sekolah / kelas / instansi dari pertanyaan formulir bila ada
  let autoOrg: string | null = null;
  for (const q of questions) {
    if (
      (q.kind === "short_text" || q.kind === "multiple_choice" || q.kind === "dropdown") &&
      /(asal|sekolah|instansi|institusi|lembaga|kelas|jurusan|gereja)/i.test(q.title)
    ) {
      const v = answers[q.id];
      if (typeof v === "string" && v.trim()) {
        autoOrg = v.trim().slice(0, COLLECTIVE_NOTE_MAX_LENGTH);
        break;
      }
    }
  }

  // Deteksi nomor WA otomatis
  let autoPhone = findStringAnswer(answers, collectiveRepPhoneQuestionId);
  if (!autoPhone) {
    for (const q of questions) {
      if (q.kind === "short_text" && /\b(wa|whatsapp|telepon|telp|hp|handphone|ponsel)\b/i.test(q.title)) {
        const v = answers[q.id];
        if (typeof v === "string" && v.trim()) {
          autoPhone = v.trim().slice(0, COLLECTIVE_PHONE_MAX_LENGTH);
          break;
        }
      }
    }
  }

  // 1. Jika kiriman memiliki payload terstruktur _collective
  const structured = readCollectiveFromAnswers(answers);
  if (structured) {
    return {
      isCollective: true,
      representativeName: structured.repName,
      representativePhone: structured.repPhone || autoPhone,
      representativeOrg: structured.repOrg || autoOrg,
      participants: structured.participants,
      participantCount: structured.participants.length,
    };
  }

  // Deteksi nama utama / perwakilan dari pertanyaan
  let primaryName = findStringAnswer(answers, ticketNameQuestionId);
  let primaryQuestionId = primaryName ? ticketNameQuestionId : null;

  if (!primaryName) {
    for (const q of questions) {
      if (
        q.kind === "short_text" &&
        /(perwakilan|penanggung\s*jawab|\bpj\b|pendaftar|ketua|koordinator|nama)/i.test(q.title)
      ) {
        const v = answers[q.id];
        if (typeof v === "string" && v.trim()) {
          primaryName = v.trim();
          primaryQuestionId = q.id;
          break;
        }
      }
    }
  }
  if (!primaryName) {
    for (const q of questions) {
      if (q.kind === "short_text") {
        const v = answers[q.id];
        if (typeof v === "string" && v.trim()) {
          primaryName = v.trim();
          primaryQuestionId = q.id;
          break;
        }
      }
    }
  }

  const safePrimaryName = (primaryName || fallbackName).slice(0, COLLECTIVE_NAME_MAX_LENGTH);

  // 2. Mode Individu standar
  if (!collectiveEnabled) {
    return {
      isCollective: false,
      representativeName: null,
      representativePhone: autoPhone,
      representativeOrg: autoOrg,
      participants: [{ name: safePrimaryName }],
      participantCount: 1,
    };
  }

  // 3. Mode Kolektif aktif pada respons lama (tanpa _collective) -> ekstrak dari pertanyaan daftar peserta
  let rawListText = findStringAnswer(answers, collectiveParticipantsQuestionId);
  let matchedTitle = "";
  if (rawListText && collectiveParticipantsQuestionId) {
    matchedTitle = questions.find((q) => q.id === collectiveParticipantsQuestionId)?.title ?? "";
  } else {
    for (const q of questions) {
      if (q.id === primaryQuestionId) continue;
      if (
        (q.kind === "paragraph" || q.kind === "short_text") &&
        /(daftar\s*peserta|nama\s*peserta|anggota|teman|rombongan|delegasi|peserta\s*lain)/i.test(q.title)
      ) {
        const v = answers[q.id];
        if (typeof v === "string" && v.trim()) {
          rawListText = v.trim();
          matchedTitle = q.title;
          break;
        }
      }
    }
  }

  const parsedParticipants = parseLegacyParticipantList(rawListText);
  if (parsedParticipants.length > 0) {
    const mentionsOthersOnly = /lain/i.test(matchedTitle);
    const hasRepInList = parsedParticipants.some(
      (p) => p.name.toLowerCase() === safePrimaryName.toLowerCase(),
    );
    const finalParticipants =
      mentionsOthersOnly && !hasRepInList
        ? [{ name: safePrimaryName }, ...parsedParticipants]
        : parsedParticipants;

    return {
      isCollective: true,
      representativeName: safePrimaryName,
      representativePhone: autoPhone,
      representativeOrg: autoOrg,
      participants: finalParticipants,
      participantCount: finalParticipants.length,
    };
  }

  return {
    isCollective: true,
    representativeName: safePrimaryName,
    representativePhone: autoPhone,
    representativeOrg: autoOrg,
    participants: [{ name: safePrimaryName }],
    participantCount: 1,
  };
}
